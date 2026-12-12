import React, {useEffect, useRef, useState} from 'react';
import {CalendarDays, ChevronLeft, ChevronRight, TriangleAlert} from 'lucide-react';
import {request} from './api';
import {conflictingIds, intersectingWindows} from './deployment-calendar';
import {workspaceTickets} from './ticket-model';
import './deployment-calendar.css';

const monthLabel = new Intl.DateTimeFormat(undefined, {month:'long', year:'numeric'});
const dayLabel = new Intl.DateTimeFormat(undefined, {dateStyle:'full'});
const windowTime = new Intl.DateTimeFormat(undefined, {dateStyle:'medium', timeStyle:'short'});
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function DeploymentCalendar({workspaceId, demo, revision, canManage, onEdit, onSelect, onError}) {
  const [selected, setSelected] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  });
  const [result, setResult] = useState(null);
  const errorHandler = useRef(onError);
  errorHandler.current = onError;
  const year = selected.getFullYear();
  const month = selected.getMonth();
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 1);
  const monthKey = start.toISOString();

  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    const range = new URLSearchParams({
      from: new Date(year, month, 1).toISOString(),
      to: new Date(year, month + 1, 1).toISOString()
    });
    let timer;
    async function load() {
      try {
        const windows = await request('/workspaces/' + workspaceId + '/deployments/calendar?' + range, {signal:controller.signal});
        if (!controller.signal.aborted) setResult({monthKey, windows});
      } catch (error) {
        if (controller.signal.aborted) return;
        setResult({monthKey, error:error.message});
        if (error.status === 401) errorHandler.current(error);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(load, 20000);
      }
    }
    load();
    return () => {controller.abort(); clearTimeout(timer);};
  }, [workspaceId, demo, revision, year, month, monthKey]);

  const monthResult = result?.monthKey === monthKey ? result : null;
  const windows = demo
    ? workspaceTickets(demo, workspaceId)
      .filter(ticket => ticket.deploymentState === 'READY_FOR_PRODUCTION' && ticket.deploymentStartAt && ticket.deploymentEndAt)
      .map(ticket => ({...ticket, projectName:demo.projects.find(project => project.id === ticket.projectId)?.name}))
    : (monthResult?.windows ?? []);
  const days = new Date(year, month + 1, 0).getDate();
  const offset = (start.getDay() + 6) % 7;
  const currentDay = new Date().toDateString();
  const selectedEnd = new Date(year, month, selected.getDate() + 1);
  const dailyWindows = intersectingWindows(windows, selected, selectedEnd);
  const monthConflicts = conflictingIds(windows, start, end);
  const dailyConflicts = conflictingIds(dailyWindows, selected, selectedEnd);
  const loading = !demo && !monthResult;

  return <section className="deployment-calendar" aria-label="Production deployment calendar">
    <header className="calendar-heading">
      <div>
        <h3><CalendarDays size={17}/> Deployment calendar</h3>
        <p>Times shown in {zone}. {canManage && 'Schedule a window from the ready queue.'}</p>
      </div>
      <button className="secondary" onClick={() => {
        const now = new Date();
        setSelected(new Date(now.getFullYear(), now.getMonth(), now.getDate()));
      }}>Today</button>
    </header>
    <div className="calendar-month">
      <button className="icon framed" aria-label="Previous deployment month" onClick={() => setSelected(new Date(year, month - 1, 1))}><ChevronLeft size={17}/></button>
      <strong aria-live="polite">{monthLabel.format(start)}</strong>
      <button className="icon framed" aria-label="Next deployment month" onClick={() => setSelected(new Date(year, month + 1, 1))}><ChevronRight size={17}/></button>
    </div>
    {monthConflicts.size > 0 && <p className="calendar-warning"><TriangleAlert size={16}/> {monthConflicts.size} deployment windows overlap this month.</p>}
    <div className="calendar-grid">
      {weekdays.map(day => <span className="calendar-weekday" key={day}>{day}</span>)}
      {Array.from({length:offset}, (_, index) => <span key={'offset-' + index} aria-hidden="true"/>)}
      {Array.from({length:days}, (_, index) => {
        const date = new Date(year, month, index + 1);
        const next = new Date(year, month, index + 2);
        const scheduled = intersectingWindows(windows, date, next);
        const overlaps = conflictingIds(scheduled, date, next).size > 0;
        const count = scheduled.length;
        return <button type="button" key={index} className={'calendar-day' + (overlaps ? ' calendar-conflict' : '')}
          aria-label={dayLabel.format(date) + ', ' + count + (count === 1 ? ' deployment' : ' deployments') + (overlaps ? ', overlapping windows' : '')}
          aria-pressed={+selected === +date} aria-current={date.toDateString() === currentDay ? 'date' : undefined} onClick={() => setSelected(date)}>
          <span>{date.getDate()}</span>
          {count > 0 && <small>{overlaps && <TriangleAlert size={12}/>} {count}</small>}
        </button>;
      })}
    </div>
    <div className="calendar-agenda">
      <h4>{dayLabel.format(selected)}</h4>
      {monthResult?.error && <p role="alert" className="error">{monthResult.error}</p>}
      {loading && <p role="status">Loading deployment windows…</p>}
      {!loading && !monthResult?.error && dailyWindows.length === 0 && <p>No deployments scheduled for this day.</p>}
      {dailyWindows.map(window => <div className="calendar-entry" key={window.id}>
        <div>
          <button className="calendar-ticket-link" onClick={() => onSelect(window)}>{window.title}</button>
          <small>{window.projectName} · {windowTime.formatRange(new Date(window.deploymentStartAt), new Date(window.deploymentEndAt))}</small>
          {dailyConflicts.has(window.id) && <small className="calendar-warning"><TriangleAlert size={14}/> Overlapping deployment</small>}
        </div>
        {canManage && <button className="secondary" onClick={() => onEdit(window)}>Edit window</button>}
      </div>)}
    </div>
  </section>;
}
