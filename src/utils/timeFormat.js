/** Canonical display formats — storage stays 24h `HH:mm`. */
export const TIME_12H = 'hh:mm A';
export const DATETIME_12H = 'MMM D, YYYY h:mm A';
export const DATETIME_12H_SHORT = 'DD MMM YY h:mm A';
export const DATETIME_12H_SECONDS = 'MMM D, YYYY h:mm:ss A';

const pad = (value) => String(value).padStart(2, '0');

/**
 * Format a stored `HH:mm` / `H:mm` / `HH:mm:ss` string as `hh:mm AM|PM`.
 */
export const formatTime12h = (time, empty = '—') => {
  if (time == null || time === '') return empty;
  const match = String(time).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return String(time);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || hours > 23 || minutes > 59) {
    return String(time);
  }
  const period = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 || 12;
  return `${pad(hour12)}:${pad(minutes)} ${period}`;
};

export const formatTimeRange12h = (start, end, empty = '—') => {
  if (!start && !end) return empty;
  return `${formatTime12h(start, '—')} – ${formatTime12h(end, '—')}`;
};
