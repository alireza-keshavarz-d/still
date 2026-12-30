import { zonedDateTimeToEpoch } from '../domain/planning/dateMath';
import type { StudyInterval } from '../domain/types';

const DAY_MS = 24 * 60 * 60 * 1000;

interface DayStripProps { date: string; intervals: StudyInterval[]; now: number; timeZone: string }

/** Where today's study time falls on a 24-hour line. */
export default function DayStrip({ date, intervals, now, timeZone }: DayStripProps) {
  const dayStart = zonedDateTimeToEpoch(date, '00:00', timeZone);
  const percent = (timestamp: number) => Math.min(100, Math.max(0, ((timestamp - dayStart) / DAY_MS) * 100));
  const segments = intervals
    .map((interval) => ({ id: interval.id, from: percent(interval.startedAt), to: percent(interval.endedAt ?? now) }))
    .filter((segment) => segment.to > segment.from);

  return (
    <div className="day-strip" aria-hidden="true">
      <div className="day-strip-track">
        {segments.map((segment) => (
          <span key={segment.id} className="day-strip-block" style={{ left: segment.from + '%', width: (segment.to - segment.from) + '%' }} />
        ))}
        <i className="day-strip-now" style={{ left: percent(now) + '%' }} />
      </div>
      <div className="day-strip-hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
  );
}
