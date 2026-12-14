import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from './firebase';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const calendarProvider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  calendarProvider.addScope(scope);
}

// Strictly in-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export function getCalendarAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearCalendarAccessToken(): void {
  cachedAccessToken = null;
}

export async function connectGoogleCalendar(): Promise<string> {
  const result = await signInWithPopup(auth, calendarProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Não foi possível obter autorização para o Google Calendar.');
  }
  cachedAccessToken = credential.accessToken;
  return cachedAccessToken;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  dateKey: string;
  startTimeLabel: string;
  isAllDay: boolean;
  htmlLink?: string;
}

interface RawGoogleEvent {
  id?: string;
  summary?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}

function parseEventDateAndTime(raw: RawGoogleEvent): {
  dateKey: string;
  startTimeLabel: string;
  isAllDay: boolean;
} {
  if (raw.start?.date) {
    return {
      dateKey: raw.start.date,
      startTimeLabel: 'Dia inteiro',
      isAllDay: true,
    };
  }
  if (raw.start?.dateTime) {
    const dt = new Date(raw.start.dateTime);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const mm = String(dt.getMinutes()).padStart(2, '0');
    return {
      dateKey: `${y}-${m}-${d}`,
      startTimeLabel: `${hh}:${mm}`,
      isAllDay: false,
    };
  }
  return { dateKey: '', startTimeLabel: '', isAllDay: false };
}

export async function fetchGoogleCalendarMonthEvents(
  year: number,
  monthIndex: number
): Promise<GoogleCalendarEventItem[]> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('TOKEN_MISSING');
  }

  const timeMin = new Date(year, monthIndex, 1, 0, 0, 0).toISOString();
  const timeMax = new Date(year, monthIndex + 1, 0, 23, 59, 59).toISOString();

  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', '250');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    throw new Error(`Erro ao carregar eventos (${res.status}).`);
  }

  const data = (await res.json()) as { items?: RawGoogleEvent[] };
  const items = Array.isArray(data.items) ? data.items : [];

  return items
    .map((ev) => {
      const parsed = parseEventDateAndTime(ev);
      return {
        id: ev.id || `g-${Math.random().toString(36).slice(2, 8)}`,
        summary: ev.summary || '(Sem título)',
        dateKey: parsed.dateKey,
        startTimeLabel: parsed.startTimeLabel,
        isAllDay: parsed.isAllDay,
        htmlLink: ev.htmlLink,
      };
    })
    .filter((ev) => Boolean(ev.dateKey));
}

export async function createGoogleCalendarEvent(params: {
  summary: string;
  dateKey: string;
  startHour: number;
  durationMinutes: number;
}): Promise<GoogleCalendarEventItem> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('TOKEN_MISSING');
  }

  const [y, m, d] = params.dateKey.split('-').map((n) => parseInt(n, 10));
  const hour = params.startHour >= 0 && params.startHour <= 23 ? params.startHour : 9;
  const startDt = new Date(y, m - 1, d, hour, 0, 0);
  const endDt = new Date(startDt.getTime() + Math.max(15, params.durationMinutes) * 60000);

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: params.summary,
      description: 'Sincronizado a partir do Lume Planner.',
      start: { dateTime: startDt.toISOString() },
      end: { dateTime: endDt.toISOString() },
    }),
  });

  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    throw new Error(`Não foi possível criar evento no Google Calendar (${res.status}).`);
  }

  const created = (await res.json()) as RawGoogleEvent;
  const parsed = parseEventDateAndTime(created);

  return {
    id: created.id || `g-${Date.now()}`,
    summary: created.summary || params.summary,
    dateKey: parsed.dateKey || params.dateKey,
    startTimeLabel: parsed.startTimeLabel || `${String(hour).padStart(2, '0')}:00`,
    isAllDay: parsed.isAllDay,
    htmlLink: created.htmlLink,
  };
}

export async function deleteGoogleCalendarEvent(eventId: string): Promise<void> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('TOKEN_MISSING');
  }

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (res.status === 401 || res.status === 403) {
    cachedAccessToken = null;
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok && res.status !== 204) {
    throw new Error(`Não foi possível remover o evento (${res.status}).`);
  }
}
