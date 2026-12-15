import crypto from 'node:crypto';
import { withTransaction } from '../../config/db';
import type { AuthenticatedUser } from '../../types/express';
import { ApiError } from '../../utils/ApiError';
import { cartRepository } from '../cart/cart.repository';
import { getShippingMethodById } from '../shipping/shipping.types';
import { orderRepository } from './order.repository';
import type {
  CreateOrderInput,
  ListOrdersQuery,
  UpdateOrderStatusInput,
  ValidateCouponInput,
} from './order.schema';
import {
  VALID_COUPONS,
  type CouponDefinition,
  type ListOrdersResult,
  type Order,
  type PaymentStatus,
} from './order.types';

interface LockedProductRow {
  id: string;
  title: string;
  slug: string;
  image: string;
  sku: string;
  color: string;
  price: string | number;
  stock: number;
  is_active: boolean;
  created_by: string;
}

function generateOrderNumber(): string {
  const num = crypto.randomInt(100000, 999999);
  return `NCM-${num}`;
}

export const orderService = {
  validateCoupon(input: ValidateCouponInput): {
    coupon: CouponDefinition;
    discount: number;
  } {
    const normalized = input.code.trim().toUpperCase();
    const coupon = VALID_COUPONS[normalized];
    if (!coupon) {
      throw ApiError.badRequest(
        `Invalid coupon code "${normalized}". Try SAVE60, BLACKFRIDAY, or NCOM10.`,
      );
    }

    const discount =
      input.subtotal !== undefined
        ? Number(Math.min(coupon.discountAmount, input.subtotal).toFixed(2))
        : coupon.discountAmount;

    return { coupon, discount };
  },

  async createOrder(userId: string, input: CreateOrderInput): Promise<Order> {
    const billingAddress =
      input.sameAsShipping || !input.billingAddress ? input.shippingAddress : input.billingAddress;

    if (input.paymentMethod === 'online' && !input.paymentProvider) {
      throw ApiError.badRequest('Payment provider is required for online payment');
    }

    // Determine source items: explicit payload items OR user's server cart
    let requestedItems: Array<{
      productId: string;
      quantity: number;
      selectedColor?: string;
    }>;

    if (input.items && input.items.length > 0) {
      requestedItems = input.items;
    } else {
      const cartItems = await cartRepository.findByUserId(userId);
      if (cartItems.length === 0) {
        throw ApiError.badRequest('Your cart is empty');
      }
      requestedItems = cartItems.map((ci) => ({
        productId: ci.productId,
        quantity: ci.quantity,
        selectedColor: ci.selectedColor,
      }));
    }

    // Aggregate quantities per product to verify stock accurately even if multiple colors exist
    const totalQtyByProduct = new Map<string, number>();
    for (const item of requestedItems) {
      totalQtyByProduct.set(
        item.productId,
        (totalQtyByProduct.get(item.productId) ?? 0) + item.quantity,
      );
    }

    const normalizedCoupon = input.couponCode?.trim().toUpperCase() || null;
    const matchedCoupon = normalizedCoupon ? VALID_COUPONS[normalizedCoupon] : undefined;
    if (normalizedCoupon && !matchedCoupon) {
      throw ApiError.badRequest(`Invalid coupon code "${normalizedCoupon}"`);
    }

    const shippingMethod = getShippingMethodById(input.shippingMethod);

    return withTransaction(async (client) => {
      const lockedProducts = new Map<string, LockedProductRow>();
      const sortedProductIds = Array.from(totalQtyByProduct.keys()).sort();

      for (const productId of sortedProductIds) {
        const res = await client.query<LockedProductRow>(
          `
            SELECT id, title, slug, image, sku, color, price, stock, is_active, created_by
            FROM products
            WHERE id = $1 AND is_deleted = FALSE
            LIMIT 1
            FOR UPDATE
          `,
          [productId],
        );

        const product = res.rows[0];
        if (!product || !product.is_active) {
          throw ApiError.badRequest('One or more products in your cart are no longer available');
        }

        const neededQty = totalQtyByProduct.get(productId) ?? 0;
        if (product.stock < neededQty) {
          throw ApiError.badRequest(
            `Insufficient stock for "${product.title}" (available: ${product.stock}, requested: ${neededQty})`,
          );
        }

        lockedProducts.set(productId, product);
      }

      // Compute subtotal & prepare order item rows
      let subtotal = 0;
      const preparedItems = requestedItems.map((item) => {
        const product = lockedProducts.get(item.productId);
        if (!product) {
          throw ApiError.badRequest('Product missing during checkout');
        }
        const unitPrice = Number(product.price);
        const lineTotal = Number((unitPrice * item.quantity).toFixed(2));
        subtotal += lineTotal;

        return {
          productId: product.id,
          sellerId: product.created_by,
          title: product.title,
          slug: product.slug,
          image: product.image,
          sku: product.sku,
          selectedColor: item.selectedColor || product.color || 'Default',
          unitPrice,
          quantity: item.quantity,
          lineTotal,
        };
      });

      subtotal = Number(subtotal.toFixed(2));
      const discount = matchedCoupon
        ? Number(Math.min(matchedCoupon.discountAmount, subtotal).toFixed(2))
        : 0;
      const shippingCost = subtotal > 0 ? shippingMethod.cost : 0;
      const grandTotal = Number(Math.max(0, subtotal - discount + shippingCost).toFixed(2));

      // Decrement product stocks
      for (const [productId, neededQty] of totalQtyByProduct.entries()) {
        await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [
          neededQty,
          productId,
        ]);
      }

      const initialStatus = input.paymentMethod === 'online' ? 'confirmed' : 'pending';
      const initialPaymentStatus: PaymentStatus =
        input.paymentMethod === 'online' ? 'paid' : 'pending';

      const orderNumber = generateOrderNumber();

      const insertedOrder = await client.query<{ id: string }>(
        `
          INSERT INTO orders (
            order_number,
            user_id,
            status,
            payment_method,
            payment_provider,
            payment_status,
            shipping_method,
            shipping_address,
            billing_address,
            comment,
            coupon_code,
            subtotal,
            discount,
            shipping_cost,
            grand_total
          )
          VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb,
            $10, $11, $12, $13, $14, $15
          )
          RETURNING id
        `,
        [
          orderNumber,
          userId,
          initialStatus,
          input.paymentMethod,
          input.paymentMethod === 'online' ? (input.paymentProvider ?? 'credit-card') : null,
          initialPaymentStatus,
          shippingMethod.id,
          JSON.stringify(input.shippingAddress),
          JSON.stringify(billingAddress),
          input.comment ?? null,
          matchedCoupon ? matchedCoupon.code : null,
          subtotal,
          discount,
          shippingCost,
          grandTotal,
        ],
      );

      const orderId = insertedOrder.rows[0]?.id;
      if (!orderId) {
        throw new Error('Failed to create order');
      }

      for (const item of preparedItems) {
        await client.query(
          `
            INSERT INTO order_items (
              order_id, product_id, seller_id, title, slug, image, sku,
              selected_color, unit_price, quantity, line_total
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          `,
          [
            orderId,
            item.productId,
            item.sellerId,
            item.title,
            item.slug,
            item.image,
            item.sku,
            item.selectedColor,
            item.unitPrice,
            item.quantity,
            item.lineTotal,
          ],
        );
      }

      await cartRepository.clearByUserId(userId, client);

      const created = await orderRepository.findById(orderId, client);
      if (!created) {
        throw new Error('Failed to load created order');
      }

      return created;
    });
  },

  async listOrders(
    query: ListOrdersQuery,
    requester: AuthenticatedUser,
  ): Promise<ListOrdersResult> {
    const scopeUserId = requester.role === 'admin' ? undefined : requester.id;
    const offset = (query.page - 1) * query.limit;

    const [{ orders, total }, stats] = await Promise.all([
      orderRepository.findAll({
        userId: scopeUserId,
        status: query.status,
        search: query.search,
        limit: query.limit,
        offset,
      }),
      orderRepository.getStats(scopeUserId),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

    return {
      orders,
      stats,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  },

  async getOrderById(id: string, requester: AuthenticatedUser): Promise<Order> {
    const order = await orderRepository.findById(id);
    if (!order) {
      throw ApiError.notFound('Order not found');
    }

    if (requester.role !== 'admin' && order.userId !== requester.id) {
      throw ApiError.forbidden('You do not have permission to view this order');
    }

    return order;
  },

  async updateOrderStatus(id: string, input: UpdateOrderStatusInput): Promise<Order> {
    return withTransaction(async (client) => {
      const existing = await orderRepository.findById(id, client);
      if (!existing) {
        throw ApiError.notFound('Order not found');
      }

      // Restore stock if cancelling a non-cancelled order
      if (input.status === 'cancelled' && existing.status !== 'cancelled') {
        for (const item of existing.items) {
          if (item.productId) {
            await client.query('UPDATE products SET stock = stock + $1 WHERE id = $2', [
              item.quantity,
              item.productId,
            ]);
          }
        }
      }

      const nextPaymentStatus: PaymentStatus =
        input.paymentStatus ??
        (input.status === 'delivered'
          ? 'paid'
          : input.status === 'cancelled' && existing.paymentStatus === 'paid'
            ? 'refunded'
            : existing.paymentStatus);

      await client.query('UPDATE orders SET status = $1, payment_status = $2 WHERE id = $3', [
        input.status,
        nextPaymentStatus,
        id,
      ]);

      const updated = await orderRepository.findById(id, client);
      if (!updated) {
        throw ApiError.notFound('Order not found');
      }

      return updated;
    });
  },
};
