import type { Request, Response } from 'express';
import { parsePositiveIntParam } from '../../utils/params';
import {
  addEventSeats,
  bookEventTickets,
  cancelUserBooking,
  getUserBookings,
} from './bookings.service';
import { addSeatsSchema, bookTicketsSchema } from './bookings.validation';

export async function myBookingsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const bookings = await getUserBookings(req.user!.userId);
  res.status(200).json({ bookings });
}

export async function cancelBookingHandler(
  req: Request,
  res: Response
): Promise<void> {
  const bookingId = parsePositiveIntParam(req.params.id, 'booking');
  const booking = await cancelUserBooking(req.user!.userId, bookingId);
  res.status(200).json({ booking });
}

export async function bookEventHandler(
  req: Request,
  res: Response
): Promise<void> {
  const eventId = parsePositiveIntParam(req.params.id, 'event');
  const { tickets } = bookTicketsSchema.parse(req.body);
  const booking = await bookEventTickets(req.user!.userId, eventId, tickets);
  res.status(201).json({ booking });
}

export async function addSeatsHandler(
  req: Request,
  res: Response
): Promise<void> {
  const eventId = parsePositiveIntParam(req.params.id, 'event');
  const { seats } = addSeatsSchema.parse(req.body);
  const event = await addEventSeats(eventId, seats);
  res.status(200).json({ event });
}
