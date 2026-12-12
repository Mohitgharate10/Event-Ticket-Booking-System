import { Router } from 'express';
import { authenticate, requireAdmin } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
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
