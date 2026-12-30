import type { PlannedSession } from '../domain/planning/types';
import { zonedDateTimeToEpoch } from '../domain/planning/dateMath';

export function getReminderDueAt(item: PlannedSession): number | null {
  if (!item.reminderEnabled || item.status !== 'scheduled' || item.reminderNotifiedAt) return null;
  if (item.scheduledTime) {
    return zonedDateTimeToEpoch(item.scheduledDate, item.scheduledTime, item.timezone) - (item.reminderMinutesBefore ?? 15) * 60_000;
  }
  if (item.reminderTime) return zonedDateTimeToEpoch(item.scheduledDate, item.reminderTime, item.timezone);
  return null;
}

export function findDueReminders(items: PlannedSession[], from: number, to: number): PlannedSession[] {
  return items.filter((item) => {
    const due = getReminderDueAt(item);
    return due !== null && due > from && due <= to;
  });
}
