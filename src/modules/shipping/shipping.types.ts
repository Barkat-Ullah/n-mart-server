export type ShippingMethodId = 'free' | 'regular' | 'express';

export interface ShippingMethodOption {
  id: ShippingMethodId;
  label: string;
  description: string;
  cost: number;
}

const FREE_SHIPPING_METHOD: ShippingMethodOption = {
  id: 'free',
  label: 'Free Shipping',
  description: '7-30 business days',
  cost: 0,
};

export const SHIPPING_METHODS: readonly ShippingMethodOption[] = [
  FREE_SHIPPING_METHOD,
  {
    id: 'regular',
    label: 'Regular Shipping',
    description: '7-14 business days',
    cost: 7.5,
  },
  {
    id: 'express',
    label: 'Express Shipping',
    description: '1-3 business days',
    cost: 12.5,
  },
] as const;

export function getShippingMethodById(id: ShippingMethodId): ShippingMethodOption {
  return SHIPPING_METHODS.find((method) => method.id === id) ?? FREE_SHIPPING_METHOD;
}

export interface CheckoutAddress {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  street: string;
  city: string;
  region: string;
  postalCode: string;
}

export interface SavedShippingAddress extends CheckoutAddress {
  id: string;
  userId: string;
  label: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}
