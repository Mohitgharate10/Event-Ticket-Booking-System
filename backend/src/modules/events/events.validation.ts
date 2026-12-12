import { z } from 'zod';

const isoDateSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid dateTime format; expected ISO 8601 date string',
  });

export const createEventSchema = z.object({
  eventCode: z
    .string()
    .trim()
    .min(1, 'Event code is required')
    .transform((val) => val.toUpperCase()),
  name: z.string().trim().min(1, 'Event name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z
    .string()
    .trim()
    .min(1, 'Category is required')
    .transform((val) => val.toLowerCase()),
  dateTime: isoDateSchema,
  ticketPrice: z.number().min(0, 'Ticket price must be non-negative'),
  seatsAvailable: z
    .number()
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

export const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1, 'Event code cannot be empty')
      .transform((val) => val.toUpperCase())
      .optional(),
    name: z.string().trim().min(1, 'Event name cannot be empty').optional(),
    venue: z.string().trim().min(1, 'Venue cannot be empty').optional(),
    category: z
      .string()
      .trim()
      .min(1, 'Category cannot be empty')
      .transform((val) => val.toLowerCase())
      .optional(),
    dateTime: isoDateSchema.optional(),
    ticketPrice: z
      .number()
      .min(0, 'Ticket price must be non-negative')
      .optional(),
    seatsAvailable: z
      .number()
      .int('Seats available must be a whole number')
      .min(0, 'Seats available cannot be negative')
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().optional(),
    venue: z.string().trim().optional(),
    category: z
      .string()
      .trim()
      .transform((val) => val.toLowerCase())
      .optional(),
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
  })
  .refine(
    (q) =>
      q.minPrice === undefined ||
      q.maxPrice === undefined ||
      q.minPrice <= q.maxPrice,
    { message: 'minPrice cannot be greater than maxPrice' }
  )
  .refine(
    (q) =>
      q.startDate === undefined ||
      q.endDate === undefined ||
      Date.parse(q.startDate) <= Date.parse(q.endDate),
    { message: 'startDate cannot be after endDate' }
  );
