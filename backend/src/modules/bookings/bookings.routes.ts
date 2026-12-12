import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  cancelBookingHandler,
  myBookingsHandler,
} from './bookings.controller';

export const bookingsRouter = Router();

bookingsRouter.use(authenticate);

bookingsRouter.get('/me', asyncHandler(myBookingsHandler));
bookingsRouter.post('/:id/cancel', asyncHandler(cancelBookingHandler));
