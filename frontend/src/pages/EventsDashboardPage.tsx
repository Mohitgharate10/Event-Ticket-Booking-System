import {
  Calendar,
  MapPin,
  Search,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { bookingsApi, eventsApi } from '../api/client';
import type { EventItem, SearchFilters } from '../types';

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-purple-100 text-purple-800',
  conference: 'bg-sky-100 text-sky-800',
  sports: 'bg-emerald-100 text-emerald-800',
  theatre: 'bg-amber-100 text-amber-800',
};

export default function EventsDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [ticketCounts, setTicketCounts] = useState<Record<number, string>>({});
  const [bookingIdInProgress, setBookingIdInProgress] = useState<number | null>(
    null
  );

  const [filters, setFilters] = useState<SearchFilters>({
    name: '',
    venue: '',
    category: '',
    startDate: '',
    endDate: '',
    minPrice: '',
    maxPrice: '',
  });

  async function loadUpcomingEvents() {
    setLoading(true);
    setError(null);
    try {
      const list = await eventsApi.list();
      setEvents(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadUpcomingEvents();
  }, []);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFeedback(null);

    try {
      const hasAnyFilter = Object.values(filters).some(
        (v) => v !== undefined && v.trim() !== ''
      );
      const list = hasAnyFilter
        ? await eventsApi.search(filters)
        : await eventsApi.list();
      setEvents(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetFilters() {
    setFilters({
      name: '',
      venue: '',
      category: '',
      startDate: '',
      endDate: '',
      minPrice: '',
      maxPrice: '',
    });
    setFeedback(null);
    await loadUpcomingEvents();
  }

  async function handleBook(event: EventItem) {
    const qty = Math.max(1, Number(ticketCounts[event.id] ?? '1') || 1);
    setError(null);
    setFeedback(null);
    setBookingIdInProgress(event.id);

    try {
      await bookingsApi.book(event.id, qty);
      setEvents((prev) =>
        prev.map((item) =>
          item.id === event.id
            ? { ...item, seatsAvailable: item.seatsAvailable - qty }
            : item
        )
      );
      setTicketCounts((prev) => ({ ...prev, [event.id]: '1' }));
      setFeedback(`Booked ${qty} ticket(s) for ${event.name}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed');
    } finally {
      setBookingIdInProgress(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Upcoming Live Experiences</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Explore & Book Events
            </h1>
            <p className="mt-1 text-sm text-indigo-100">
              Filter by category, venue, date, or budget and reserve your seats
              instantly.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <form onSubmit={handleSearch} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Event Name
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={filters.name}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="Search by event name..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Venue
              </label>
              <input
                type="text"
                value={filters.venue}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, venue: e.target.value }))
                }
                placeholder="City or venue..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Category
              </label>
              <select
                value={filters.category}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, category: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All Categories</option>
                <option value="concert">Concert</option>
                <option value="conference">Conference</option>
                <option value="sports">Sports</option>
                <option value="theatre">Theatre</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Min ₹
                </label>
                <input
                  type="number"
                  min={0}
                  value={filters.minPrice}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, minPrice: e.target.value }))
                  }
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Max ₹
                </label>
                <input
                  type="number"
                  min={0}
                  value={filters.maxPrice}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, maxPrice: e.target.value }))
                  }
                  placeholder="5000"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  From Date
                </label>
                <input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, startDate: e.target.value }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  To Date
                </label>
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, endDate: e.target.value }))
                  }
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Reset
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </form>
      </section>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading upcoming events...
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
          <p className="text-sm font-medium text-slate-600">
            No upcoming events match your search.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => {
            const hasStarted = new Date(event.dateTime) <= new Date();
            const isSoldOut = event.seatsAvailable <= 0;
            const disabled = hasStarted || isSoldOut;
            const rawQty = ticketCounts[event.id] ?? '1';
            const qty = Math.max(1, Number(rawQty) || 1);
            const badgeStyle =
              CATEGORY_STYLES[event.category.toLowerCase()] ||
              'bg-slate-100 text-slate-800';

            return (
              <article
                key={event.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
                    >
                      {event.category}
                    </span>
                    <span className="font-mono text-xs font-medium text-slate-400">
                      {event.eventCode}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {event.name}
                  </h2>

                  <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>{event.venue}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        {new Date(event.dateTime).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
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
                      ₹{event.ticketPrice.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      aria-label={`Tickets for ${event.name}`}
                      min={1}
                      max={Math.max(1, event.seatsAvailable)}
                      disabled={disabled}
                      value={rawQty}
                      onChange={(e) => {
                        setTicketCounts((prev) => ({
                          ...prev,
                          [event.id]: e.target.value,
                        }));
                      }}
                      className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-center text-sm font-medium focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
                    />
                    <button
                      type="button"
                      disabled={disabled || bookingIdInProgress === event.id}
                      onClick={() => handleBook(event)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
                    >
                      <Ticket className="h-4 w-4" />
                      <span>
                        {isSoldOut
                          ? 'Sold Out'
                          : hasStarted
                            ? 'Event Started'
                            : bookingIdInProgress === event.id
                              ? 'Booking...'
                              : 'Book'}
                      </span>
                    </button>
                  </div>

                  {!disabled && (
                    <p className="mt-2 text-right text-xs text-slate-500">
                      Total: ₹{(event.ticketPrice * qty).toLocaleString()}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
