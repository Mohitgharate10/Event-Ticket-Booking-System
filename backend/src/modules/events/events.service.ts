import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ConflictError, NotFoundError } from '../../utils/errors';
import type { z } from 'zod';
import type {
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from './events.validation';

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;

async function assertUniqueEventCode(
  eventCode: string,
  excludeEventId?: number
): Promise<void> {
  const existing = await prisma.event.findUnique({
    where: { eventCode },
  });
  if (existing && existing.id !== excludeEventId) {
    throw new ConflictError(
      `An event with event code "${eventCode}" already exists`
    );
  }
}

function buildSearchWhereClause(query: SearchEventsQuery): Prisma.EventWhereInput {
  const now = new Date();
  const dateFilter: Prisma.DateTimeFilter = { gt: now };

  if (query.startDate) {
    const start = new Date(query.startDate);
    dateFilter.gte = start > now ? start : now;
  }
  if (query.endDate) {
    dateFilter.lte = new Date(query.endDate);
  }

  return {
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
}

export async function listEvents(includePast = false) {
  return prisma.event.findMany({
    where: includePast ? undefined : { dateTime: { gt: new Date() } },
    orderBy: { dateTime: 'asc' },
  });
}

export async function searchEvents(query: SearchEventsQuery) {
  return prisma.event.findMany({
    where: buildSearchWhereClause(query),
    orderBy: { dateTime: 'asc' },
  });
}

export async function createEvent(input: CreateEventInput) {
  await assertUniqueEventCode(input.eventCode);

  return prisma.event.create({
    data: {
      ...input,
      dateTime: new Date(input.dateTime),
    },
  });
}

export async function updateEvent(id: number, input: UpdateEventInput) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  if (input.eventCode) {
    await assertUniqueEventCode(input.eventCode, id);
  }

  return prisma.event.update({
    where: { id },
    data: {
      ...input,
      ...(input.dateTime ? { dateTime: new Date(input.dateTime) } : {}),
    },
  });
}

export async function deleteEvent(id: number) {
  const existing = await prisma.event.findUnique({ where: { id } });
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  await prisma.event.delete({ where: { id } });
}
