/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ManualSessionForm from './ManualSessionForm';

const mocks = vi.hoisted(() => ({ logSession: vi.fn() }));
vi.mock('../data/sessionRepository', () => mocks);
vi.mock('../data/activityRepository', () => ({ listActivities: vi.fn().mockResolvedValue([]) }));

function fill(start: string, end: string) {
  fireEvent.change(screen.getByLabelText('Start time'), { target: { value: start } });
  fireEvent.change(screen.getByLabelText('End time'), { target: { value: end } });
}

describe('ManualSessionForm', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T20:00:00Z') });
  });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.clearAllMocks(); });

  it('previews the duration and saves the range', async () => {
    mocks.logSession.mockResolvedValue({});
    const onSaved = vi.fn();
    render(<ManualSessionForm onSaved={onSaved} onCancel={vi.fn()} />);
    fill('09:00', '10:30');
    expect(screen.getByRole('status').textContent).toBe('1h 30m');
    fireEvent.click(screen.getByRole('button', { name: 'Save session' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(mocks.logSession).toHaveBeenCalledWith(expect.objectContaining({
      startedAt: expect.any(Number), endedAt: expect.any(Number)
    }));
  });

  it('shows a repository error and keeps the form open', async () => {
    mocks.logSession.mockRejectedValue(new Error('This overlaps another session.'));
    const onSaved = vi.fn();
    render(<ManualSessionForm onSaved={onSaved} onCancel={vi.fn()} />);
    fill('09:00', '10:00');
    fireEvent.click(screen.getByRole('button', { name: 'Save session' }));
    expect((await screen.findByRole('alert')).textContent).toContain('overlaps');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('blocks saving a session that would end in the future', () => {
    render(<ManualSessionForm onSaved={vi.fn()} onCancel={vi.fn()} />);
    // 20:00 UTC is 23:30 in Tehran.
    fill('23:00', '23:45');
    expect(screen.getByRole('alert').textContent).toContain('future');
    expect((screen.getByRole('button', { name: 'Save session' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
