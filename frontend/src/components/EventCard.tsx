import { Calendar, MapPin, Ticket, Users } from 'lucide-react';
import type { EventItem } from '../types';
import {
  formatCurrency,
  formatEventDateTime,
  getCategoryBadgeClass,
} from '../utils/formatters';

interface EventCardProps {
  event: EventItem;
  rawQuantity: string;
  isBooking: boolean;
  onQuantityChange: (nextQuantity: string) => void;
  onBook: (event: EventItem) => void;
}

export default function EventCard({
  event,
  rawQuantity,
  isBooking,
  onQuantityChange,
  onBook,
}: EventCardProps) {
  const hasStarted = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable <= 0;
  const disabled = hasStarted || isSoldOut;
  const qty = Math.max(1, Number(rawQuantity) || 1);

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${getCategoryBadgeClass(
              event.category
            )}`}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium text-slate-400">
            {event.eventCode}
          </span>
        </div>

        <h2 className="text-lg font-bold text-slate-900">{event.name}</h2>

        <div className="mt-3 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formatEventDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <span
              className={
                isSoldOut
                  ? 'font-semibold text-rose-600'
                  : 'font-medium text-slate-700'
              }
            >
              {event.seatsAvailable} seats left
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-xs font-medium uppercase text-slate-400">
            Price per ticket
          </span>
          <span className="text-xl font-bold text-slate-900">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="number"
            aria-label={`Tickets for ${event.name}`}
            min={1}
            max={Math.max(1, event.seatsAvailable)}
            disabled={disabled}
            value={rawQuantity}
            onChange={(e) => onQuantityChange(e.target.value)}
            className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-center text-sm font-medium focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
          />
          <button
            type="button"
            disabled={disabled || isBooking}
            onClick={() => onBook(event)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            <Ticket className="h-4 w-4" />
            <span>
              {isSoldOut
                ? 'Sold Out'
                : hasStarted
                  ? 'Event Started'
                  : isBooking
                    ? 'Booking...'
                    : 'Book'}
            </span>
          </button>
        </div>

        {!disabled && (
          <p className="mt-2 text-right text-xs text-slate-500">
            Total: {formatCurrency(event.ticketPrice * qty)}
          </p>
        )}
      </div>
    </article>
  );
}
