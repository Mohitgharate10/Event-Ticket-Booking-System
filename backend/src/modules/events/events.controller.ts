import type { Request, Response } from 'express';
import { parsePositiveIntParam } from '../../utils/params';
import {
  createEvent,
  deleteEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from './events.service';
import {
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './events.validation';

export async function listEventsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const includePast =
    req.query.includePast === 'true' && req.user?.role === 'ADMIN';
  const events = await listEvents(includePast);
  res.status(200).json({ events });
}

export async function searchEventsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const query = searchEventsQuerySchema.parse(req.query);
  const events = await searchEvents(query);
  res.status(200).json({ events });
}

export async function createEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = createEventSchema.parse(req.body);
  const event = await createEvent(input);
  res.status(201).json({ event });
}

export async function updateEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const id = parsePositiveIntParam(req.params.id, 'event');
  const input = updateEventSchema.parse(req.body);
  const event = await updateEvent(id, input);
  res.status(200).json({ event });
}

export async function deleteEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const id = parsePositiveIntParam(req.params.id, 'event');
  await deleteEvent(id);
  res.status(200).json({ message: 'Event deleted successfully', id });
}
