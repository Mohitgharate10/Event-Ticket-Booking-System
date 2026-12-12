import { Pencil, PlusCircle, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { bookingsApi, eventsApi } from '../api/client';
import type { EventItem } from '../types';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const INITIAL_FORM: EventFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: 'concert',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

function toDateTimeLocalInput(iso: string): string {
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function AdminPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [form, setForm] = useState<EventFormState>(INITIAL_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadEvents() {
    setLoading(true);
    setError(null);
    try {
      const list = await eventsApi.list(true);
      setEvents(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadEvents();
  }, []);

  function startEdit(event: EventItem) {
    setEditingId(event.id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toDateTimeLocalInput(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
    setFeedback(null);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(INITIAL_FORM);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const payload = {
      eventCode: form.eventCode,
      name: form.name,
      venue: form.venue,
      category: form.category,
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice: Number(form.ticketPrice),
      seatsAvailable: Number(form.seatsAvailable),
    };

    try {
      if (editingId !== null) {
        const updated = await eventsApi.update(editingId, payload);
        setEvents((prev) =>
          prev.map((ev) => (ev.id === editingId ? updated : ev))
        );
        setFeedback(`Updated event "${updated.name}".`);
        cancelEdit();
      } else {
        const created = await eventsApi.create(payload);
        setEvents((prev) => [...prev, created]);
        setFeedback(`Created event "${created.name}".`);
        setForm(INITIAL_FORM);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event');
    }
  }

  async function handleDelete(event: EventItem) {
    setError(null);
    setFeedback(null);
    try {
      await eventsApi.remove(event.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== event.id));
      if (editingId === event.id) cancelEdit();
      setFeedback(`Deleted event "${event.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  }

  async function handleAddSeats(event: EventItem) {
    const seats = Math.max(1, Number(seatInputs[event.id] ?? '10') || 1);
    setError(null);
    setFeedback(null);
    try {
      const updated = await bookingsApi.addSeats(event.id, seats);
      setEvents((prev) =>
        prev.map((ev) => (ev.id === event.id ? updated : ev))
      );
      setFeedback(`Added ${seats} seats to "${event.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Admin Event Management
        </h1>
        <p className="text-sm text-slate-500">
          Create new events, update details, remove listings, or add extra
          seats.
        </p>
      </div>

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

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          {editingId !== null ? 'Edit Event' : 'Create New Event'}
        </h2>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label
              htmlFor="admin-event-code"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              value={form.eventCode}
              onChange={(e) =>
                setForm((f) => ({ ...f, eventCode: e.target.value }))
              }
              placeholder="CONF-2026"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-name"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Event Name
            </label>
            <input
              id="admin-event-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Tech Summit 2026"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-venue"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Venue
            </label>
            <input
              id="admin-event-venue"
              type="text"
              required
              value={form.venue}
              onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))}
              placeholder="Bengaluru Expo"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-category"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="admin-event-category"
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-event-datetime"
              className="mb-1 block text-sm font-medium text-slate-700"
            >
              Date & Time
            </label>
            <input
              id="admin-event-datetime"
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={(e) =>
                setForm((f) => ({ ...f, dateTime: e.target.value }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-event-price"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Ticket Price
              </label>
              <input
                id="admin-event-price"
                type="number"
                required
                min={0}
                step="0.01"
                value={form.ticketPrice}
                onChange={(e) =>
                  setForm((f) => ({ ...f, ticketPrice: e.target.value }))
                }
                placeholder="499"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-event-seats"
                className="mb-1 block text-sm font-medium text-slate-700"
              >
                Initial Seats
              </label>
              <input
                id="admin-event-seats"
                type="number"
                required
                min={0}
                value={form.seatsAvailable}
                onChange={(e) =>
                  setForm((f) => ({ ...f, seatsAvailable: e.target.value }))
                }
                placeholder="100"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{editingId !== null ? 'Save Changes' : 'Create Event'}</span>
            </button>
            {editingId !== null && (
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-bold text-slate-900">
          Manage Events ({events.length})
        </h2>

        {loading ? (
          <p className="text-sm text-slate-500">Loading events...</p>
        ) : events.length === 0 ? (
          <p className="text-sm text-slate-500">No events created yet.</p>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-4 lg:flex-row lg:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {event.eventCode}
                    </span>
                    <span className="text-xs font-semibold uppercase text-indigo-600">
                      {event.category}
                    </span>
                  </div>
                  <h3 className="mt-1 font-bold text-slate-900">{event.name}</h3>
                  <p className="text-sm text-slate-600">
                    {event.venue} •{' '}
                    {new Date(event.dateTime).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    • ₹{event.ticketPrice} •{' '}
                    <strong className="text-slate-900">
                      {event.seatsAvailable} seats
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      aria-label={`Add seats for ${event.name}`}
                      min={1}
                      value={seatInputs[event.id] ?? '10'}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({
                          ...prev,
                          [event.id]: e.target.value,
                        }))
                      }
                      className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-center text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddSeats(event)}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      Add Seats
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEdit(event)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(event)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
