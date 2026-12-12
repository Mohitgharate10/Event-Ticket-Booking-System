import type { Prisma } from '@prisma/client';
import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { authenticate, requireAdmin } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { BadRequestError, ConflictError, NotFoundError } from '../../utils/errors';
import {
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './events.validation';

export const eventsRouter = Router();

eventsRouter.use(authenticate);

eventsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const includePast =
      req.query.includePast === 'true' && req.user?.role === 'ADMIN';

    const events = await prisma.event.findMany({
      where: includePast ? undefined : { dateTime: { gt: new Date() } },
      orderBy: { dateTime: 'asc' },
    });

    res.status(200).json({ events });
  })
);

eventsRouter.get(
  '/search',
  asyncHandler(async (req, res) => {
    const query = searchEventsQuerySchema.parse(req.query);
    const now = new Date();

    const dateFilter: Prisma.DateTimeFilter = {
      gt: now,
    };

    if (query.startDate) {
      const start = new Date(query.startDate);
      dateFilter.gte = start > now ? start : now;
    }
    if (query.endDate) {
      dateFilter.lte = new Date(query.endDate);
    }

    const where: Prisma.EventWhereInput = {
      dateTime: dateFilter,
      ...(query.name ? { name: { contains: query.name } } : {}),
      ...(query.venue ? { venue: { contains: query.venue } } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined
        ? {
            ticketPrice: {
              ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
              ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
            },
          }
        : {}),
    };

    const events = await prisma.event.findMany({
      where,
      orderBy: { dateTime: 'asc' },
    });

    res.status(200).json({ events });
  })
);

eventsRouter.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = createEventSchema.parse(req.body);

    const existing = await prisma.event.findUnique({
      where: { eventCode: data.eventCode },
    });
    if (existing) {
      throw new ConflictError(
        `An event with event code "${data.eventCode}" already exists`
      );
    }

    const event = await prisma.event.create({
      data: {
        ...data,
        dateTime: new Date(data.dateTime),
      },
    });

    res.status(201).json({ event });
  })
);

eventsRouter.put(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestError('Invalid event ID');
    }

    const data = updateEventSchema.parse(req.body);

    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (data.eventCode && data.eventCode !== existing.eventCode) {
      const codeCollision = await prisma.event.findUnique({
        where: { eventCode: data.eventCode },
      });
      if (codeCollision) {
        throw new ConflictError(
          `An event with event code "${data.eventCode}" already exists`
        );
      }
    }

    const event = await prisma.event.update({
      where: { id },
      data: {
        ...data,
        ...(data.dateTime ? { dateTime: new Date(data.dateTime) } : {}),
      },
    });

    res.status(200).json({ event });
  })
);

eventsRouter.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestError('Invalid event ID');
    }

    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    await prisma.event.delete({ where: { id } });
    res.status(200).json({ message: 'Event deleted successfully', id });
  })
);
