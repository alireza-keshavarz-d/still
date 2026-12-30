import { describe, expect, it } from 'vitest';
import { resolveManualRange } from './manualSession';

describe('resolveManualRange', () => {
  it('reads times as Asia/Tehran', () => {
    const range = resolveManualRange('2026-12-30', '09:00', '10:30', 'Asia/Tehran');
    expect(range.startedAt).toBe(Date.parse('2026-12-30T05:30:00Z'));
    expect(range.endedAt).toBe(Date.parse('2026-12-30T07:00:00Z'));
    expect(range.endsNextDay).toBe(false);
  });

  it('rolls an earlier end time over to the next day', () => {
    const range = resolveManualRange('2026-12-31', '23:00', '01:00', 'Asia/Tehran');
    expect(range.endsNextDay).toBe(true);
    expect(range.endedAt - range.startedAt).toBe(2 * 3_600_000);
  });
});
