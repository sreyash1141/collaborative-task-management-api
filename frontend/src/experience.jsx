import React, {useEffect, useRef, useState} from 'react';
import {Check, Circle, Clock3, Command, LayoutGrid, List, Monitor, Moon, Orbit, Plus, Search, Sun} from 'lucide-react';
import {statusLabels} from './demo';

export const statuses = Object.keys(statusLabels);
const statusIcons = {TODO: Circle, IN_PROGRESS: Clock3, DONE: Check};

export function useAppearance() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('orbit.appearance') || 'system'; }
    catch { return 'system'; }
  });
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    function apply() {
      document.documentElement.dataset.appearance = theme === 'light' || (theme === 'system' && !media.matches) ? 'light' : 'dark';
    }
    apply();
    media.addEventListener('change', apply);
    try { localStorage.setItem('orbit.appearance', theme); } catch { /* Storage can be disabled. */ }
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  return {theme, setTheme};
}

export function Appearance({theme, setTheme}) {
  return <div className="appearance" role="group" aria-label="Color theme">
    {[[Sun,'light'],[Moon,'dark'],[Monitor,'system']].map(([Icon,value]) => <button type="button" key={value}
      aria-label={value[0].toUpperCase()+value.slice(1)+' theme'} aria-pressed={theme===value}
      title={value+' theme'} onClick={()=>setTheme(value)}><Icon size={16}/></button>)}
  </div>;
}

export function Brand() {
  return <span className="orbit-brand"><span className="orbit-mark"><Orbit size={21}/></span>Orbit</span>;
}

export function StatusIcon({status}) {
  const Icon = statusIcons[status] || Circle;
  return <Icon className={'status-icon status-'+status.toLowerCase()} size={16} aria-hidden="true"/>;
}

export function Kanban({tickets, renderTicket, onAdd, onMove, busy=false}) {
  const [drag, setDrag] = useState(null);
  const [target, setTarget] = useState(null);
  function clearDrag() { setDrag(null); setTarget(null); }
  return <div className="kanban">
    {statuses.map((status,i) => {
      const cards = tickets.filter(ticket => ticket.status === status);
      return <section key={status} className={`column column-${i}${target===status?' drop-target':''}`}
        aria-label={statusLabels[status]+' column'}
        onDragOver={event=>{if(drag && !busy && drag.status!==status){event.preventDefault();event.dataTransfer.dropEffect='move';setTarget(status);}}}
        onDragLeave={event=>{
          if(!(event.relatedTarget instanceof Node)||!event.currentTarget.contains(event.relatedTarget))setTarget(null);
        }}
        onDrop={event=>{event.preventDefault();if(drag && !busy && drag.status!==status)onMove(drag,status);clearDrag();}}>
        <div className="column-title"><div><StatusIcon status={status}/><h2>{statusLabels[status]}</h2><span>{cards.length}</span></div>
          {onAdd && <button className="icon" aria-label={'Add task to '+statusLabels[status]} onClick={()=>onAdd(status)}><Plus size={16}/></button>}
        </div>
        <div className="column-cards">
          {cards.map(ticket=><div key={ticket.id} className={'board-ticket'+(drag?.id===ticket.id?' dragging':'')} draggable={!busy}
            onDragStart={event=>{event.dataTransfer.setData('text/plain',ticket.id);event.dataTransfer.effectAllowed='move';setDrag(ticket);}}
            onDragEnd={clearDrag}>{renderTicket(ticket)}
            <select value={ticket.status} className="ticket-move" disabled={busy} aria-label={'Move '+ticket.title}
              onChange={event=>onMove(ticket,event.target.value)}
              onDragStart={event=>event.preventDefault()}>
              {statuses.map(value=><option key={value} value={value}>{statusLabels[value]}</option>)}
            </select>
          </div>)}
          {!cards.length && <p className="column-empty">No tickets</p>}
        </div>
      </section>;
    })}
  </div>;
}

export function ViewToggle({view,onChange}) {
  return <div className="view-tabs" role="group" aria-label="Task view">
    <button className={view==='board'?'selected':''} aria-pressed={view==='board'} onClick={()=>onChange('board')}><LayoutGrid size={15}/> Board</button>
    <button className={view==='list'?'selected':''} aria-pressed={view==='list'} onClick={()=>onChange('list')}><List size={15}/> List</button>
  </div>;
}

export function BoardSkeleton() {
  return <div role="status" aria-label="Loading tickets" className="board-skeleton">
    {statuses.map(status=><div key={status}>{[0,1,2].map(row=><span key={row}/>)}</div>)}
  </div>;
}

export function Palette({actions,onClose}) {
  const dialog = useRef(null);
  const [query,setQuery] = useState('');
  const [index,setIndex] = useState(0);
  const filtered = actions.filter(action=>action.label.toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{
    const previous=document.activeElement;
    const element=dialog.current;
    element.showModal();
    return ()=>{element.close();previous?.focus();};
  },[]);
  function run(action) { if(action){onClose();requestAnimationFrame(action.run);} }
  return <dialog ref={dialog} className="command-dialog" aria-label="Command palette" onCancel={onClose} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="command-content">
      <label className="command-input"><Search size={18}/><input autoFocus aria-label="Find a command" placeholder="Find a command…" value={query}
        onChange={event=>{setQuery(event.target.value);setIndex(0);}}
        onKeyDown={event=>{
          if(event.key==='ArrowDown'){event.preventDefault();setIndex(i=>Math.min(i+1,Math.max(0,filtered.length-1)));}
          if(event.key==='ArrowUp'){event.preventDefault();setIndex(i=>Math.max(0,i-1));}
          if(event.key==='Enter'){event.preventDefault();run(filtered[index]);}
        }}/><kbd>Esc</kbd></label>
      <div className="command-results">
        {filtered.map((action,i)=><button key={action.label} className={i===index?'current':''} onClick={()=>run(action)}>
          <span>{action.label}</span>{action.shortcut&&<kbd>{action.shortcut}</kbd>}
        </button>)}
        {!filtered.length&&<p>No matching commands</p>}
      </div>
      <footer><Command size={14}/> Use ↑ ↓ to navigate and Enter to select</footer>
    </div>
  </dialog>;
}
