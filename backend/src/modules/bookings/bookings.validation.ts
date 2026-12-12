import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z
    .number({ message: 'Ticket count must be a whole number' })
    .int('Ticket count must be a whole number')
    .min(1, 'At least 1 ticket must be booked'),
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ message: 'Seats must be a whole number' })
    .int('Seats must be a whole number')
    .min(1, 'At least 1 seat must be added'),
});
