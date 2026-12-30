import { useState, type FormEvent } from 'react';
import { ActivityNameInput } from '../ActivityComponents';
import { logSession } from '../data/sessionRepository';
import { resolveManualRange, validateManualRange } from '../domain/manualSession';
import { formatCompactDuration, getDateKey } from '../domain/time';
import { DEFAULT_TIME_ZONE } from '../domain/types';
import JalaliDatePicker from './JalaliDatePicker';

interface ManualSessionFormProps {
  onSaved: () => Promise<void> | void;
  onCancel: () => void;
}

export default function ManualSessionForm({ onSaved, onCancel }: ManualSessionFormProps) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => getDateKey(Date.now(), DEFAULT_TIME_ZONE));
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  let preview = '';
  let problem = '';
  if (startTime && endTime) {
    try {
      const range = resolveManualRange(date, startTime, endTime, DEFAULT_TIME_ZONE);
      validateManualRange(range.startedAt, range.endedAt, Date.now());
      preview = formatCompactDuration(range.endedAt - range.startedAt) + (range.endsNextDay ? ' · ends the next day' : '');
    } catch (caught) {
      problem = caught instanceof Error ? caught.message : 'Check the date and times.';
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { startedAt, endedAt } = resolveManualRange(date, startTime, endTime, DEFAULT_TIME_ZONE);
      await logSession({ title, note, startedAt, endedAt });
      await onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the session.');
      setBusy(false);
    }
  }

  return (
    <form className="manual-session" aria-label="Add past session" onSubmit={(event) => void submit(event)}>
      <div className="manual-field manual-wide">
        <label htmlFor="session-title">Session name</label>
        <ActivityNameInput value={title} onChange={setTitle} disabled={busy} />
      </div>
      <div className="manual-field">
        <span>Date</span>
        <JalaliDatePicker label="Session date" value={date} onChange={setDate} required disabled={busy} />
      </div>
      <label className="manual-field">Start time
        <input type="time" value={startTime} required disabled={busy} onChange={(event) => { setStartTime(event.target.value); setError(''); }} />
      </label>
      <label className="manual-field">End time
        <input type="time" value={endTime} required disabled={busy} onChange={(event) => { setEndTime(event.target.value); setError(''); }} />
      </label>
      <label className="manual-field manual-wide">Note
        <textarea value={note} maxLength={4000} rows={2} disabled={busy} onChange={(event) => setNote(event.target.value)} />
      </label>
      {(error || problem) && <p className="manual-message manual-error" role="alert">{error || problem}</p>}
      {!error && preview && <p className="manual-message" role="status">{preview}</p>}
      <div className="manual-actions">
        <button type="submit" className="primary-button" disabled={busy || Boolean(problem)}>Save session</button>
        <button type="button" className="quiet-button" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
