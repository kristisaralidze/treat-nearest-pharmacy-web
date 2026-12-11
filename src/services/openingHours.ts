import type { OpeningStatus } from '../types';

/**
 * A pragmatic parser for the subset of the OSM `opening_hours` syntax that
 * actually appears on pharmacies: weekday ranges with time spans, `24/7`,
 * and multiple rules separated by `;`. Anything it can't understand returns
 * `unknown` rather than guessing — we never tell someone a pharmacy is open
 * when we aren't sure.
 *
 * Grammar handled:
 *   24/7
 *   Mo-Fr 08:00-20:00
 *   Mo-Fr 08:00-20:00; Sa 09:00-18:00; Su off
 *   Mo,We,Fr 09:00-17:00
 *   Mo-Su 00:00-24:00
 */

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const DAY_INDEX: Record<string, number> = { Su: 0, Mo: 1, Tu: 2, We: 3, Th: 4, Fr: 5, Sa: 6 };

interface Interval {
  day: number; // 0=Sun..6=Sat
  start: number; // minutes from midnight
  end: number; // minutes from midnight (may exceed 1440 for overnight)
}

function parseDays(token: string): number[] | null {
  const out = new Set<number>();
  for (const part of token.split(',')) {
    const range = part.split('-');
    if (range.length === 1) {
      const d = DAY_INDEX[range[0]!];
      if (d === undefined) return null;
      out.add(d);
    } else if (range.length === 2) {
      const a = DAY_INDEX[range[0]!];
      const b = DAY_INDEX[range[1]!];
      if (a === undefined || b === undefined) return null;
      for (let i = a; ; i = (i + 1) % 7) {
        out.add(i);
        if (i === b) break;
      }
    } else {
      return null;
    }
  }
  return [...out];
}

function parseTime(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59) return null;
  return h * 60 + min;
}

export function parseOpeningHours(raw?: string): Interval[] | null {
  if (!raw) return null;
  const spec = raw.trim();
  if (spec === '24/7' || /^24\/7/.test(spec)) {
    return DAYS.map((_, day) => ({ day, start: 0, end: 1440 }));
  }
  const intervals: Interval[] = [];
  for (const rule of spec.split(';')) {
    const r = rule.trim();
    if (!r) continue;
    // "Mo-Fr 08:00-20:00" — split day part from time part.
    const m = /^([A-Za-z,\- ]+?)\s+([0-9:,\- ]+)$/.exec(r);
    if (!m) {
      // Bare time range with no day prefix => every day (e.g. "08:00-20:00").
      if (/^[0-9:,\- ]+$/.test(r)) {
        for (const span of r.split(',')) {
          const parsed = parseSpan(span);
          if (!parsed) return null;
          for (let day = 0; day < 7; day++) intervals.push({ day, ...parsed });
        }
        continue;
      }
      if (/\boff\b|\bclosed\b/i.test(r)) continue;
      return null;
    }
    const days = parseDays(m[1]!.replace(/\s+/g, ''));
    if (!days) return null;
    const timePart = m[2]!.trim();
    if (/off|closed/i.test(timePart)) continue;
    for (const span of timePart.split(',')) {
      const parsed = parseSpan(span);
      if (!parsed) return null;
      for (const day of days) intervals.push({ day, ...parsed });
    }
  }
  return intervals.length ? intervals : null;
}

function parseSpan(span: string): { start: number; end: number } | null {
  const [a, b] = span.split('-');
  if (!a || !b) return null;
  const start = parseTime(a);
  let end = parseTime(b);
  if (start === null || end === null) return null;
  if (end === 0) end = 1440; // "..-00:00" means midnight end-of-day
  if (end <= start) end += 1440; // overnight span
  return { start, end };
}

/** Evaluate open/closed status for `now` against parsed intervals. */
export function openingStatus(raw: string | undefined, now: Date): OpeningStatus {
  const intervals = parseOpeningHours(raw);
  if (!intervals) return { state: 'unknown' };

  const day = now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();

  // Check today and yesterday (for overnight spans crossing midnight).
  for (const offset of [0, -1]) {
    const checkDay = (day + offset + 7) % 7;
    for (const iv of intervals) {
      if (iv.day !== checkDay) continue;
      const start = iv.start + (offset === -1 ? -1440 : 0);
      const end = iv.end + (offset === -1 ? -1440 : 0);
      if (minutes >= start && minutes < end) {
        return {
          state: 'open',
          minutesUntilChange: end - minutes,
          note: formatUntil('closes', end % 1440),
        };
      }
    }
  }

  // Closed now — find the next opening within the next 7 days.
  for (let ahead = 0; ahead < 8; ahead++) {
    const checkDay = (day + ahead) % 7;
    const candidates = intervals
      .filter((iv) => iv.day === checkDay)
      .map((iv) => iv.start)
      .filter((start) => ahead > 0 || start > minutes)
      .sort((a, b) => a - b);
    if (candidates.length) {
      const start = candidates[0]!;
      const until = ahead * 1440 + start - minutes;
      return { state: 'closed', minutesUntilChange: until, note: formatUntil('opens', start % 1440) };
    }
  }
  return { state: 'closed' };
}

function formatUntil(verb: 'opens' | 'closes', minutesOfDay: number): string {
  const h = Math.floor(minutesOfDay / 60) % 24;
  const m = minutesOfDay % 60;
  return `${verb} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
