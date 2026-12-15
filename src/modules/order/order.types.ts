import type { CheckoutAddress, ShippingMethodId } from '../shipping/shipping.types';

export type OrderStatus =
  'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled';

export type PaymentMethodId = 'cod' | 'online' | 'pos';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string | null;
  sellerId: string | null;
  title: string;
  slug: string;
  image: string;
  sku: string;
  selectedColor: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  createdAt: Date;
}

export interface OrderCustomer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customer: OrderCustomer;
  status: OrderStatus;
  paymentMethod: PaymentMethodId;
  paymentProvider: string | null;
  paymentStatus: PaymentStatus;
  shippingMethod: ShippingMethodId;
  shippingAddress: CheckoutAddress;
  billingAddress: CheckoutAddress;
  comment: string | null;
  couponCode: string | null;
  subtotal: number;
  discount: number;
  shippingCost: number;
  grandTotal: number;
  items: OrderItem[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderStats {
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
}

export interface OrderPaginationMeta extends Record<string, unknown> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListOrdersResult {
  orders: Order[];
  stats: OrderStats;
  meta: OrderPaginationMeta;
}

export interface CouponDefinition {
  code: string;
  label: string;
  discountAmount: number;
}

export const VALID_COUPONS: Readonly<Record<string, CouponDefinition>> = {
  SAVE60: { code: 'SAVE60', label: 'SAVE60 (BDT 60 off)', discountAmount: 60 },
  BLACKFRIDAY: { code: 'BLACKFRIDAY', label: 'BLACKFRIDAY (BDT 60 off)', discountAmount: 60 },
  NCOM10: { code: 'NCOM10', label: 'NCOM10 (BDT 25 off)', discountAmount: 25 },
};
