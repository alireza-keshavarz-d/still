import { addCalendarDays, zonedDateTimeToEpoch } from './planning/dateMath';

export const MAX_MANUAL_SESSION_MS = 16 * 60 * 60 * 1000;

export interface ManualRange {
  startedAt: number;
  endedAt: number;
  endsNextDay: boolean;
}

/** An end time earlier than the start time means the session ran past midnight. */
export function resolveManualRange(date: string, startTime: string, endTime: string, timeZone: string): ManualRange {
  const startedAt = zonedDateTimeToEpoch(date, startTime, timeZone);
  const endsNextDay = endTime < startTime;
  const endDate = endsNextDay ? addCalendarDays(date, 1) : date;
  return { startedAt, endedAt: zonedDateTimeToEpoch(endDate, endTime, timeZone), endsNextDay };
}

export function validateManualRange(startedAt: number, endedAt: number, now: number): void {
  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) throw new Error('A start and end time are required.');
  if (endedAt <= startedAt) throw new Error('The end time must be different from and after the start time.');
  if (endedAt > now) throw new Error('A past session cannot end in the future.');
  if (endedAt - startedAt > MAX_MANUAL_SESSION_MS) throw new Error('A single session cannot be longer than 16 hours.');
}
