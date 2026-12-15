import type { PoolClient } from 'pg';
import { query } from '../../config/db';
import type { CheckoutAddress, ShippingMethodId } from '../shipping/shipping.types';
import type {
  Order,
  OrderItem,
  OrderStats,
  OrderStatus,
  PaymentMethodId,
  PaymentStatus,
} from './order.types';

interface OrderJoinedRow {
  id: string;
  order_number: string;
  user_id: string;
  status: OrderStatus;
  payment_method: PaymentMethodId;
  payment_provider: string | null;
  payment_status: PaymentStatus;
  shipping_method: ShippingMethodId;
  shipping_address: CheckoutAddress;
  billing_address: CheckoutAddress;
  comment: string | null;
  coupon_code: string | null;
  subtotal: string | number;
  discount: string | number;
  shipping_cost: string | number;
  grand_total: string | number;
  created_at: Date;
  updated_at: Date;
  u_name: string;
  u_email: string;
  u_phone: string | null;
}

interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string | null;
  seller_id: string | null;
  title: string;
  slug: string;
  image: string;
  sku: string;
  selected_color: string;
  unit_price: string | number;
  quantity: number;
  line_total: string | number;
  created_at: Date;
}

interface CountRow {
  total: number;
}

interface StatsRow {
  total_orders: number;
  pending_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  total_revenue: string | number;
}

const ORDER_SELECT = `
  SELECT
    o.id,
    o.order_number,
    o.user_id,
    o.status,
    o.payment_method,
    o.payment_provider,
    o.payment_status,
    o.shipping_method,
    o.shipping_address,
    o.billing_address,
    o.comment,
    o.coupon_code,
    o.subtotal,
    o.discount,
    o.shipping_cost,
    o.grand_total,
    o.created_at,
    o.updated_at,
    u.name AS u_name,
    u.email AS u_email,
    u.phone AS u_phone
  FROM orders o
  INNER JOIN users u ON u.id = o.user_id
`;

function mapOrderItemRow(row: OrderItemRow): OrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    productId: row.product_id,
    sellerId: row.seller_id,
    title: row.title,
    slug: row.slug,
    image: row.image,
    sku: row.sku,
    selectedColor: row.selected_color,
    unitPrice: Number(row.unit_price),
    quantity: row.quantity,
    lineTotal: Number(row.line_total),
    createdAt: row.created_at,
  };
}

function mapOrderRow(row: OrderJoinedRow, items: OrderItem[]): Order {
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    customer: {
      id: row.user_id,
      name: row.u_name,
      email: row.u_email,
      phone: row.u_phone,
    },
    status: row.status,
    paymentMethod: row.payment_method,
    paymentProvider: row.payment_provider,
    paymentStatus: row.payment_status,
    shippingMethod: row.shipping_method,
    shippingAddress: row.shipping_address,
    billingAddress: row.billing_address,
    comment: row.comment,
    couponCode: row.coupon_code,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    shippingCost: Number(row.shipping_cost),
    grandTotal: Number(row.grand_total),
    items,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function fetchItemsForOrders(
  orderIds: string[],
  client?: PoolClient,
): Promise<Map<string, OrderItem[]>> {
  const map = new Map<string, OrderItem[]>();
  if (orderIds.length === 0) return map;

  const sql = `
    SELECT
      id, order_id, product_id, seller_id, title, slug, image, sku,
      selected_color, unit_price, quantity, line_total, created_at
    FROM order_items
    WHERE order_id = ANY($1::uuid[])
    ORDER BY created_at ASC
  `;

  const result = client
    ? await client.query<OrderItemRow>(sql, [orderIds])
    : await query<OrderItemRow>(sql, [orderIds]);

  for (const row of result.rows) {
    const item = mapOrderItemRow(row);
    const list = map.get(row.order_id);
    if (list) {
      list.push(item);
    } else {
      map.set(row.order_id, [item]);
    }
  }

  return map;
}

export const orderRepository = {
  async findById(id: string, client?: PoolClient): Promise<Order | null> {
    const sql = `${ORDER_SELECT} WHERE o.id = $1 LIMIT 1`;
    const result = client
      ? await client.query<OrderJoinedRow>(sql, [id])
      : await query<OrderJoinedRow>(sql, [id]);

    const row = result.rows[0];
    if (!row) return null;

    const itemsMap = await fetchItemsForOrders([row.id], client);
    return mapOrderRow(row, itemsMap.get(row.id) ?? []);
  },

  async findAll(filters: {
    userId?: string;
    status?: OrderStatus;
    search?: string;
    limit: number;
    offset: number;
  }): Promise<{ orders: Order[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.userId) {
      params.push(filters.userId);
      conditions.push(`o.user_id = $${params.length}`);
    }

    if (filters.status) {
      params.push(filters.status);
      conditions.push(`o.status = $${params.length}`);
    }

    if (filters.search) {
      params.push(`%${filters.search}%`);
      const idx = params.length;
      conditions.push(
        `(o.order_number ILIKE $${idx} OR u.name ILIKE $${idx} OR u.email ILIKE $${idx})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const [rowsResult, countResult] = await Promise.all([
      query<OrderJoinedRow>(
        `
          ${ORDER_SELECT}
          ${whereClause}
          ORDER BY o.created_at DESC
          LIMIT $${limitIdx} OFFSET $${offsetIdx}
        `,
        [...params, filters.limit, filters.offset],
      ),
      query<CountRow>(
        `
          SELECT COUNT(*)::int AS total
          FROM orders o
          INNER JOIN users u ON u.id = o.user_id
          ${whereClause}
        `,
        params,
      ),
    ]);

    const orderIds = rowsResult.rows.map((r) => r.id);
    const itemsMap = await fetchItemsForOrders(orderIds);

    return {
      orders: rowsResult.rows.map((row) => mapOrderRow(row, itemsMap.get(row.id) ?? [])),
      total: countResult.rows[0]?.total ?? 0,
    };
  },

  async getStats(userId?: string): Promise<OrderStats> {
    const params: unknown[] = [];
    const whereClause = userId ? 'WHERE user_id = $1' : '';
    if (userId) params.push(userId);

    const result = await query<StatsRow>(
      `
        SELECT
          COUNT(*)::int AS total_orders,
          COUNT(*) FILTER (WHERE status IN ('pending', 'confirmed', 'processing', 'shipped'))::int AS pending_orders,
          COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered_orders,
          COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_orders,
          COALESCE(SUM(grand_total) FILTER (WHERE status <> 'cancelled'), 0) AS total_revenue
        FROM orders
        ${whereClause}
      `,
      params,
    );

    const row = result.rows[0];
    return {
      totalOrders: row?.total_orders ?? 0,
      pendingOrders: row?.pending_orders ?? 0,
      deliveredOrders: row?.delivered_orders ?? 0,
      cancelledOrders: row?.cancelled_orders ?? 0,
      totalRevenue: Number(row?.total_revenue ?? 0),
    };
  },
};
