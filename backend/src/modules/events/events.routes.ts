import { Router } from 'express';
import { authenticate, requireAdmin } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  addSeatsHandler,
  bookEventHandler,
} from '../bookings/bookings.controller';
import {
  createEventHandler,
  deleteEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from './events.controller';

export const eventsRouter = Router();

eventsRouter.use(authenticate);

eventsRouter.get('/', asyncHandler(listEventsHandler));
eventsRouter.get('/search', asyncHandler(searchEventsHandler));
eventsRouter.post('/', requireAdmin, asyncHandler(createEventHandler));
eventsRouter.put('/:id', requireAdmin, asyncHandler(updateEventHandler));
eventsRouter.delete('/:id', requireAdmin, asyncHandler(deleteEventHandler));
eventsRouter.post('/:id/book', asyncHandler(bookEventHandler));
eventsRouter.post('/:id/add-seats', requireAdmin, asyncHandler(addSeatsHandler));
