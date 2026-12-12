import type {
  BookingItem,
  CreateEventPayload,
  EventItem,
  SearchFilters,
  UpdateEventPayload,
  User,
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '';
const TOKEN_STORAGE_KEY = 'eventpass_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Request failed. Please try again.');
  }
  return data as T;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export const authApi = {
  login(email: string, password: string): Promise<AuthResponse> {
    return apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  register(payload: {
    name: string;
    email: string;
    password: string;
    adminCode?: string;
  }): Promise<AuthResponse> {
    return apiFetch<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me(): Promise<{ user: User }> {
    return apiFetch<{ user: User }>('/api/auth/me');
  },
};

export const eventsApi = {
  async list(includePast = false): Promise<EventItem[]> {
    const query = includePast ? '?includePast=true' : '';
    const data = await apiFetch<{ events: EventItem[] }>(`/api/events${query}`);
    return data.events;
  },

  async search(filters: SearchFilters): Promise<EventItem[]> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && String(value).trim() !== '') {
        params.set(key, String(value).trim());
      }
    });
    const qs = params.toString();
    const data = await apiFetch<{ events: EventItem[] }>(
      `/api/events/search${qs ? `?${qs}` : ''}`
    );
    return data.events;
  },

  async create(payload: CreateEventPayload): Promise<EventItem> {
    const data = await apiFetch<{ event: EventItem }>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.event;
  },

  async update(id: number, payload: UpdateEventPayload): Promise<EventItem> {
    const data = await apiFetch<{ event: EventItem }>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return data.event;
  },

  async remove(id: number): Promise<void> {
    await apiFetch(`/api/events/${id}`, { method: 'DELETE' });
  },
};

export const bookingsApi = {
  async book(eventId: number, tickets: number): Promise<BookingItem> {
    const data = await apiFetch<{ booking: BookingItem }>(
      `/api/events/${eventId}/book`,
      {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      }
    );
    return data.booking;
  },

  async addSeats(eventId: number, seats: number): Promise<EventItem> {
    const data = await apiFetch<{ event: EventItem }>(
      `/api/events/${eventId}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats }),
      }
    );
    return data.event;
  },

  async myBookings(): Promise<BookingItem[]> {
    const data = await apiFetch<{ bookings: BookingItem[] }>('/api/bookings/me');
    return data.bookings;
  },

  async cancel(bookingId: number): Promise<BookingItem> {
    const data = await apiFetch<{ booking: BookingItem }>(
      `/api/bookings/${bookingId}/cancel`,
      {
        method: 'POST',
      }
    );
    return data.booking;
  },
};
