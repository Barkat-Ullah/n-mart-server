import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { shippingRepository } from './shipping.repository';
import { shippingAddressIdParamsSchema, type CreateShippingAddressInput } from './shipping.schema';
import { SHIPPING_METHODS } from './shipping.types';

export const shippingController = {
  getMethods: asyncHandler((_req, res) => {
    sendSuccess(res, 200, 'Shipping methods retrieved successfully', {
      methods: SHIPPING_METHODS,
    });
  }),

  getAddresses: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const addresses = await shippingRepository.findByUserId(req.user.id);
    sendSuccess(res, 200, 'Shipping addresses retrieved successfully', { addresses });
  }),

  createAddress: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const input = req.body as CreateShippingAddressInput;
    const address = await shippingRepository.create(req.user.id, input);
    sendSuccess(res, 201, 'Shipping address saved successfully', { address });
  }),

  deleteAddress: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const { id } = shippingAddressIdParamsSchema.parse(req.params);
    const deleted = await shippingRepository.remove(id, req.user.id);
    if (!deleted) {
      throw ApiError.notFound('Shipping address not found');
    }
    sendSuccess(res, 200, 'Shipping address deleted successfully', { id });
  }),
};
