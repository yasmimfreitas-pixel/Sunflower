import {
  GoogleAuthProvider,
  linkWithPopup,
  reauthenticateWithPopup,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from './firebase';

export const SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

function buildCalendarProvider(loginHint?: string | null): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
  };
  if (loginHint) {
    params.login_hint = loginHint;
  }
  provider.setCustomParameters(params);
  return provider;
}

// Strictly in-memory token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export function getCalendarAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearCalendarAccessToken(): void {
  cachedAccessToken = null;
}

function getFirebaseAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const msg = err instanceof Error ? err.message : '';
  const match = msg.match(/\((auth\/[a-z0-9-]+)\)/i);
  return match ? match[1] : '';
}

function formatCalendarAuthError(err: unknown, currentEmail?: string | null): string {
  const code = getFirebaseAuthErrorCode(err);
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'A janela de autorização foi fechada antes de concluir. Tente novamente.';
    case 'auth/cancelled-popup-request':
      return 'Já existe uma solicitação de conexão aberta. Aguarde um instante e tente novamente.';
    case 'auth/popup-blocked':
      return 'O navegador bloqueou a janela do Google. Permita pop-ups para este site e tente novamente.';
    case 'auth/unauthorized-domain':
      return `Domínio (${host || 'atual'}) não autorizado no Firebase Authentication para abrir a conexão com o Google Calendar.`;
    case 'auth/user-mismatch':
      return currentEmail
        ? `Selecione a mesma conta Google já conectada no app (${currentEmail}) para liberar o Google Calendar.`
        : 'A conta Google selecionada não corresponde à conta conectada no momento.';
    case 'auth/network-request-failed':
      return 'Sem conexão no momento para autorizar o Google Calendar.';
    default: {
      const msg = err instanceof Error ? err.message : '';
      return msg || 'Não foi possível conectar ao Google Calendar.';
    }
  }
}

export async function connectGoogleCalendar(): Promise<string> {
  const currentUser = auth.currentUser;
  const provider = buildCalendarProvider(currentUser?.email);

  try {
    let result;
    if (currentUser) {
      const hasGoogleProvider = currentUser.providerData.some(
        (p) => p.providerId === 'google.com'
      );
      if (hasGoogleProvider) {
        result = await reauthenticateWithPopup(currentUser, provider);
      } else {
        try {
          result = await linkWithPopup(currentUser, provider);
        } catch (linkErr) {
          const linkCode = getFirebaseAuthErrorCode(linkErr);
          if (linkCode === 'auth/credential-already-in-use' || linkCode === 'auth/provider-already-linked') {
            result = await signInWithPopup(auth, provider);
          } else {
            throw linkErr;
          }
        }
      }
    } else {
      result = await signInWithPopup(auth, provider);
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Não foi possível obter o token de acesso do Google Calendar. Verifique se a permissão foi aceita na janela do Google.'
      );
    }
    cachedAccessToken = credential.accessToken;
    return cachedAccessToken;
  } catch (err) {
    throw new Error(formatCalendarAuthError(err, currentUser?.email));
  }
}

async function parseGoogleApiError(res: Response, fallbackMsg: string): Promise<string> {
  try {
    const body = (await res.json()) as {
      error?: {
        message?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };
    const reason = body?.error?.errors?.[0]?.reason || '';
    const detail = body?.error?.message || body?.error?.errors?.[0]?.message || '';

    if (res.status === 403) {
      if (reason === 'insufficientPermissions' || detail.toLowerCase().includes('insufficient')) {
        return 'Permissão do Google Calendar não concedida. Conecte novamente e marque a caixa de acesso aos eventos do calendário.';
      }
      if (reason === 'accessNotConfigured' || detail.toLowerCase().includes('has not been used')) {
        return 'A API do Google Calendar ainda não está ativada ou propagada no projeto Google Cloud.';
      }
      if (reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
        return 'Muitas solicitações seguidas ao Google Calendar. Aguarde alguns segundos e tente novamente.';
      }
      return detail
        ? `Acesso recusado pelo Google Calendar (403): ${detail}`
        : 'Acesso recusado pelo Google Calendar (403).';
    }

    return detail ? `${fallbackMsg} (${res.status}): ${detail}` : `${fallbackMsg} (${res.status}).`;
  } catch {
    return `${fallbackMsg} (${res.status}).`;
  }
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

  // Pad by 1 day on both ends so timezone offsets never clip first/last day events
  const timeMin = new Date(year, monthIndex, 0, 0, 0, 0).toISOString();
  const timeMax = new Date(year, monthIndex + 1, 2, 0, 0, 0).toISOString();

  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', '250');

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    if (res.status === 403) {
      cachedAccessToken = null;
    }
    throw new Error(await parseGoogleApiError(res, 'Erro ao carregar eventos do Google Calendar'));
  }

  const data = (await res.json()) as { items?: RawGoogleEvent[] };
  const items = Array.isArray(data.items) ? data.items : [];
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;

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
    .filter((ev) => Boolean(ev.dateKey) && ev.dateKey.startsWith(monthPrefix));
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
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: params.summary,
      description: 'Sincronizado a partir do Lumi Planner.',
      start: { dateTime: startDt.toISOString(), timeZone },
      end: { dateTime: endDt.toISOString(), timeZone },
    }),
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok) {
    if (res.status === 403) {
      cachedAccessToken = null;
    }
    throw new Error(await parseGoogleApiError(res, 'Não foi possível criar evento no Google Calendar'));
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

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('TOKEN_EXPIRED');
  }

  if (!res.ok && res.status !== 204) {
    if (res.status === 403) {
      cachedAccessToken = null;
    }
    throw new Error(await parseGoogleApiError(res, 'Não foi possível remover o evento do Google Calendar'));
  }
}
