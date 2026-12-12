import React, {useState} from 'react';

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function localInputValue(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(+date)) return '';
  const local = new Date(+date - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

export default function DeploymentWindowForm({ticket, onSave, onCancel}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(window) {
    setSaving(true);
    setError('');
    try {
      await onSave(ticket, window);
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const start = new Date(fields.get('startAt'));
    const end = new Date(fields.get('endAt'));
    if (!fields.get('startAt') || !fields.get('endAt') ||
        localInputValue(start) !== fields.get('startAt') || localInputValue(end) !== fields.get('endAt')) {
      setError('Choose a valid local start and end time.');
      return;
    }
    if (!(+end > +start)) {
      setError('Deployment window must end after it starts.');
      return;
    }
    save({startAt:start.toISOString(), endAt:end.toISOString()});
  }

  return <form className="deployment-window-form" aria-label="Deployment window" onSubmit={submit}>
    <h3>Deployment window for {ticket.title}</h3>
    <p>Local time · {zone}</p>
    <div className="deployment-window-fields">
      <label>Starts<input required type="datetime-local" name="startAt" defaultValue={localInputValue(ticket.deploymentStartAt)}/></label>
      <label>Ends<input required type="datetime-local" name="endAt" defaultValue={localInputValue(ticket.deploymentEndAt)}/></label>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    <div className="deployment-window-actions">
      <button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save window'}</button>
      {ticket.deploymentStartAt && <button type="button" className="secondary" disabled={saving} onClick={() => save(null)}>Remove window</button>}
      <button type="button" className="secondary" disabled={saving} onClick={onCancel}>Cancel</button>
    </div>
  </form>;
}
