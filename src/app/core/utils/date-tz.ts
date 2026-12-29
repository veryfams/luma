import { Invitation } from '../models/luma.models';

/**
 * Obtiene YYYY-MM-DD actual en la zona horaria indicada (por defecto America/Guayaquil).
 */
export function getTodayIsoInZone(timezone = 'America/Guayaquil', now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function diffDaysIso(targetIso: string, baseIso: string): number {
  const [ty, tm, td] = targetIso.split('-').map(Number);
  const [by, bm, bd] = baseIso.split('-').map(Number);
  const t = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const b = Date.UTC(by, (bm || 1) - 1, bd || 1);
  return Math.round((t - b) / 86_400_000);
}

export function formatSpanishDate(iso: string, includeWeekday = true): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Fecha por definir';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('es-EC', {
    timeZone: 'UTC',
    weekday: includeWeekday ? 'long' : undefined,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatSpanishShortDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Por definir';
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('es-EC', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function formatTimeDisplay(hhmm: string): string {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return 'Hora por definir';
  const [h, m] = hhmm.split(':').map(Number);
  const period = h >= 12 ? 'p. m.' : 'a. m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function getRelativeQuestion(eventDate: string, timezone = 'America/Guayaquil'): string {
  const today = getTodayIsoInZone(timezone);
  const delta = diffDaysIso(eventDate, today);
  if (delta === 0) return '¿Tienes tiempo hoy?';
  if (delta === 1) return '¿Tienes tiempo mañana?';
  if (delta === 2) return '¿Tienes tiempo pasado mañana?';
  if (delta > 2 && delta <= 6) {
    const [y, m, d] = eventDate.split('-').map(Number);
    const weekday = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', weekday: 'long' }).format(
      new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
    );
    return `¿Tienes tiempo este ${weekday}?`;
  }
  if (delta > 6) {
    const [y, m, d] = eventDate.split('-').map(Number);
    const short = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(
      new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
    );
    return `¿Tienes tiempo el ${short}?`;
  }
  return `¿Recuerdas el ${formatSpanishShortDate(eventDate)}?`;
}

export function getRelativeConfirmation(eventDate: string, timezone = 'America/Guayaquil'): string {
  const today = getTodayIsoInZone(timezone);
  const delta = diffDaysIso(eventDate, today);
  if (delta === 0) return 'Nos vemos hoy.';
  if (delta === 1) return 'Nos vemos mañana.';
  if (delta === 2) return 'Nos vemos pasado mañana.';
  if (delta > 2 && delta <= 6) {
    const [y, m, d] = eventDate.split('-').map(Number);
    const weekday = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', weekday: 'long' }).format(
      new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
    );
    return `Nos vemos el ${weekday}.`;
  }
  if (delta > 6) {
    const [y, m, d] = eventDate.split('-').map(Number);
    const short = new Intl.DateTimeFormat('es-EC', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(
      new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
    );
    return `Nos vemos el ${short}.`;
  }
  return 'Qué bonito plan guardado.';
}

export function getCountdownLabel(eventDate: string, startTime: string, timezone = 'America/Guayaquil'): string {
  const today = getTodayIsoInZone(timezone);
  const delta = diffDaysIso(eventDate, today);
  if (delta === 0) return startTime ? `Hoy · ${formatTimeDisplay(startTime)}` : 'Es hoy';
  if (delta === 1) return startTime ? `Mañana · ${formatTimeDisplay(startTime)}` : 'Es mañana';
  if (delta > 1) return `En ${delta} días`;
  if (delta === -1) return 'Ayer';
  return `Hace ${Math.abs(delta)} días`;
}

function escapeIcsText(value: string): string {
  return (value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toCompactDate(iso: string): string {
  return iso.replace(/-/g, '');
}

function toUtcBasic(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Construye un archivo .ics estándar (RFC 5545) sin incluir tokens privados.
 */
export function buildIcsContent(inv: Invitation): string {
  const uid = `luma-event-${inv.id}@luma.local`;
  const dtStamp = toUtcBasic(new Date());
  const summary = escapeIcsText(inv.title || 'Plan en LUMA');
  const locationParts = [inv.venueName, inv.address].filter(Boolean);
  const location = escapeIcsText(locationParts.join(' — ') || 'Por definir');
  const descLines = [
    inv.copy.subtitle,
    inv.description,
    inv.copy.ticketNotes,
    inv.organizerName ? `Organiza: ${inv.organizerName}` : '',
    `Personas: ${inv.peopleCount}`,
  ].filter(Boolean);
  const description = escapeIcsText(descLines.join('\n'));

  let dtStartLine: string;
  let dtEndLine: string;

  if (inv.startTime && /^\d{2}:\d{2}$/.test(inv.startTime)) {
    const startCompact = `${toCompactDate(inv.eventDate)}T${inv.startTime.replace(':', '')}00`;
    dtStartLine = `DTSTART;TZID=${inv.timezone || 'America/Guayaquil'}:${startCompact}`;

    if (inv.endTime && /^\d{2}:\d{2}$/.test(inv.endTime)) {
      const endCompact = `${toCompactDate(inv.eventDate)}T${inv.endTime.replace(':', '')}00`;
      dtEndLine = `DTEND;TZID=${inv.timezone || 'America/Guayaquil'}:${endCompact}`;
    } else {
      const [h, m] = inv.startTime.split(':').map(Number);
      const endDate = new Date(Date.UTC(2026, 0, 1, h + 2, m));
      const eh = String(endDate.getUTCHours()).padStart(2, '0');
      const em = String(endDate.getUTCMinutes()).padStart(2, '0');
      const endDay = h + 2 >= 24 ? addDaysIso(inv.eventDate, 1) : inv.eventDate;
      dtEndLine = `DTEND;TZID=${inv.timezone || 'America/Guayaquil'}:${toCompactDate(endDay)}T${eh}${em}00`;
    }
  } else {
    dtStartLine = `DTSTART;VALUE=DATE:${toCompactDate(inv.eventDate)}`;
    dtEndLine = `DTEND;VALUE=DATE:${toCompactDate(addDaysIso(inv.eventDate, 1))}`;
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LUMA//Invitaciones Interactivas//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    dtStartLine,
    dtEndLine,
    `SUMMARY:${summary}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcsFile(inv: Invitation): void {
  const content = buildIcsContent(inv);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = (inv.title || 'plan-luma').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  a.href = url;
  a.download = `${slug || 'plan'}-${inv.eventDate}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Construye un enlace para abrir la creación del evento en Google Calendar.
 * No incluye tokens privados.
 */
export function buildGoogleCalendarUrl(inv: Invitation): string {
  let dates: string;
  if (inv.startTime && /^\d{2}:\d{2}$/.test(inv.startTime)) {
    const startCompact = `${toCompactDate(inv.eventDate)}T${inv.startTime.replace(':', '')}00`;
    let endCompact: string;
    if (inv.endTime && /^\d{2}:\d{2}$/.test(inv.endTime)) {
      endCompact = `${toCompactDate(inv.eventDate)}T${inv.endTime.replace(':', '')}00`;
    } else {
      const [h, m] = inv.startTime.split(':').map(Number);
      const endDate = new Date(Date.UTC(2026, 0, 1, h + 2, m));
      const endDay = h + 2 >= 24 ? addDaysIso(inv.eventDate, 1) : inv.eventDate;
      endCompact = `${toCompactDate(endDay)}T${String(endDate.getUTCHours()).padStart(2, '0')}${String(endDate.getUTCMinutes()).padStart(2, '0')}00`;
    }
    dates = `${startCompact}/${endCompact}`;
  } else {
    dates = `${toCompactDate(inv.eventDate)}/${toCompactDate(addDaysIso(inv.eventDate, 1))}`;
  }

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: inv.title || 'Plan en LUMA',
    dates,
    ctz: inv.timezone || 'America/Guayaquil',
    details: [inv.copy.subtitle, inv.description].filter(Boolean).join('\n'),
    location: [inv.venueName, inv.address].filter(Boolean).join(' — '),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Prepara un enlace wa.me genérico y privado para que el usuario decida enviarlo.
 */
export function buildWhatsAppShareUrl(shareUrl: string, customMessage?: string): string {
  const message = customMessage || `Hey, te preparé una pequeña sorpresa. Abre este enlace cuando tengas un minuto: ${shareUrl}`;
  return buildWhatsAppUrl(message);
}
export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
