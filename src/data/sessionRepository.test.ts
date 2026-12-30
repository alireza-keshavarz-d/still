import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { database } from './database';
import {
  ActiveSessionExistsError, getAllIntervals, getAllSessions, getRecoveryCandidate,
  deleteManualSession, logSession, pauseSession, recoverInterruptedSession, resumeSession, startSession, stopSession, updateSessionDetails
} from './sessionRepository';

describe('session lifecycle persistence', () => {
  beforeEach(async () => {
    await database.delete();
    await database.open();
  });
  afterEach(async () => {
    await database.delete();
  });

  it('persists intervals and excludes paused time', async () => {
    const session = await startSession('Operating Systems', 'Scheduling notes', 1_000);
    await pauseSession(session.id, 11_000);
    await resumeSession(session.id, 21_000);
    await stopSession(session.id, 41_000);
    const [stored] = await getAllSessions();
    const intervals = (await getAllIntervals()).filter((item) => item.sessionId === session.id);
    expect(stored.status).toBe('completed');
    expect(intervals).toHaveLength(2);
    expect(intervals.reduce((sum, item) => sum + (item.endedAt! - item.startedAt), 0)).toBe(30_000);
    expect(stored.note).toBe('Scheduling notes');
  });

  it('allows only one running session at a time', async () => {
    await startSession('First', '', 1_000);
    await expect(startSession('Second', '', 2_000)).rejects.toBeInstanceOf(ActiveSessionExistsError);
  });

  it('resumes a paused session with a new interval', async () => {
    const session = await startSession('Algorithms', '', 1_000);
    await pauseSession(session.id, 5_000);
    await resumeSession(session.id, 9_000);
    const intervals = (await getAllIntervals()).filter((item) => item.sessionId === session.id);
    expect(intervals).toHaveLength(2);
    expect(intervals[1].startedAt).toBe(9_000);
    expect(intervals[1].endedAt).toBeNull();
  });

  it('does not resume a paused session while another session is running', async () => {
    const first = await startSession('First', '', 1_000);
    await pauseSession(first.id, 5_000);
    await startSession('Second', '', 6_000);
    await expect(resumeSession(first.id, 7_000)).rejects.toBeInstanceOf(ActiveSessionExistsError);
  });

  it('allows renaming and editing notes after a session is completed', async () => {
    const session = await startSession('Draft title', '', 1_000);
    await stopSession(session.id, 5_000);
    await updateSessionDetails(session.id, 'Operating Systems', 'Review process scheduling', 6_000);
    const stored = (await getAllSessions()).find((item) => item.id === session.id);
    expect(stored?.title).toBe('Operating Systems');
    expect(stored?.note).toBe('Review process scheduling');
    expect(stored?.status).toBe('completed');
  });

  it('excludes unconfirmed time after the persisted checkpoint', async () => {
    const session = await startSession('Databases', '', 1_000);
    const candidate = await getRecoveryCandidate();
    await database.intervals.update(candidate!.interval.id, { checkpointAt: 7_000 });
    await recoverInterruptedSession(session.id, false, 20_000);
    const intervals = (await getAllIntervals()).filter((item) => item.sessionId === session.id);
    const [stored] = await getAllSessions();
    expect(stored.status).toBe('paused');
    expect(intervals[0].endedAt).toBe(7_000);
  });

  it('can include the recovery gap and continue running', async () => {
    const session = await startSession('Compilers', '', 1_000);
    await recoverInterruptedSession(session.id, true, 20_000);
    const candidate = await getRecoveryCandidate();
    expect(candidate?.interval.checkpointAt).toBe(20_000);
  });
});

describe('manual session entry', () => {
  const hour = 3_600_000;
  const now = 100 * hour;

  beforeEach(async () => {
    await database.delete();
    await database.open();
  });
  afterEach(async () => {
    await database.delete();
  });

  it('saves a completed session with one closed interval and an activity', async () => {
    const session = await logSession({ title: 'Physics', note: 'Library', startedAt: hour, endedAt: 3 * hour }, now);
    const [stored] = await getAllSessions();
    const intervals = await getAllIntervals();
    expect(stored).toMatchObject({ id: session.id, status: 'completed', source: 'manual', title: 'Physics', note: 'Library' });
    expect(stored.activityId).not.toBe('');
    expect(intervals).toHaveLength(1);
    expect(intervals[0]).toMatchObject({ startedAt: hour, endedAt: 3 * hour });
  });

  it.each([
    ['the same range', 10, 12], ['a range inside', 10.5, 11], ['a range around', 9, 13],
    ['the start', 9, 10.5], ['the end', 11.5, 13]
  ])('rejects %s of recorded time', async (_name, from, to) => {
    await logSession({ title: 'First', startedAt: 10 * hour, endedAt: 12 * hour }, now);
    await expect(logSession({ title: 'Second', startedAt: from * hour, endedAt: to * hour }, now)).rejects.toThrow('overlaps');
    expect(await getAllSessions()).toHaveLength(1);
  });

  it('allows ranges that only touch', async () => {
    await logSession({ title: 'First', startedAt: 10 * hour, endedAt: 12 * hour }, now);
    await logSession({ title: 'Before', startedAt: 9 * hour, endedAt: 10 * hour }, now);
    await logSession({ title: 'After', startedAt: 12 * hour, endedAt: 13 * hour }, now);
    expect(await getAllSessions()).toHaveLength(3);
  });

  it('rejects time covered by a running session, but allows earlier time', async () => {
    await startSession('Live', '', 50 * hour);
    await expect(logSession({ title: 'Past', startedAt: 49 * hour, endedAt: 51 * hour }, now)).rejects.toThrow('overlaps');
    await logSession({ title: 'Past', startedAt: 48 * hour, endedAt: 49 * hour }, now);
    expect(await getAllSessions()).toHaveLength(2);
  });

  it.each([
    ['an empty range', 5, 5], ['a reversed range', 6, 5], ['a future end', 99, 101], ['more than 16 hours', 1, 18]
  ])('rejects %s', async (_name, from, to) => {
    await expect(logSession({ title: 'Bad', startedAt: from * hour, endedAt: to * hour }, now)).rejects.toThrow();
    expect(await getAllSessions()).toHaveLength(0);
  });

  it('deletes a manual session and its interval', async () => {
    const session = await logSession({ title: 'Physics', startedAt: hour, endedAt: 2 * hour }, now);
    await deleteManualSession(session.id);
    expect(await getAllSessions()).toHaveLength(0);
    expect(await getAllIntervals()).toHaveLength(0);
  });

  it('does not delete a timed session', async () => {
    const session = await startSession('Timed', '', hour);
    await stopSession(session.id, 2 * hour);
    await expect(deleteManualSession(session.id)).rejects.toThrow('manually added');
    expect(await getAllSessions()).toHaveLength(1);
  });
});
