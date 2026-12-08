import React, {useEffect, useRef, useState} from 'react';
import {Video, Radio, Copy, RefreshCw} from 'lucide-react';
import {request} from './api';
import './war-rooms.css';

function JoinRoom({room}) {
  const [copied,setCopied]=useState(false);
  // Only the server's expected Jitsi origin may become an external link.
  const url=room?.joinUrl?.startsWith('https://meet.jit.si/OrbitWarRoom-') ? room.joinUrl : null;
  if(!url) return null;
  return <div className="war-room-actions">
    <a className="primary" href={url} target="_blank" rel="noopener noreferrer"><Video size={17}/> Join war room</a>
    <button type="button" className="icon" aria-label="Copy war room link" onClick={()=>navigator.clipboard.writeText(url).then(()=>setCopied(true)).catch(()=>setCopied(false))}><Copy size={16}/></button>
    {copied&&<span role="status">Link copied</span>}
  </div>;
}
export function TicketWarRoom({task,isDemo}) {
  if(!task) return null;
  const active=task.priority==='HIGH'&&task.status!=='DONE';
  if(!active&&!task.warRoom) return null;
  return <section className="ticket-war-room" aria-label="Ticket war room">
    <div className="war-room-title"><Video size={19}/><strong>{active?'Bring the team together':'War room '+(task.status==='DONE'?'resolved':'inactive')}</strong></div>
    {active?<><p>A shared call for this high-priority ticket. The first host signs in to Jitsi; teammates join the same link.</p>
    {isDemo?<span className="war-room-note">Demo preview — sign in to use real calls.</span>:<JoinRoom room={task.warRoom}/>}</>
    :<p>Join is hidden while this ticket is resolved or below HIGH priority. Existing calls must be ended in Jitsi.</p>}
  </section>;
}
export default function WarRooms({workspaceId,revision,demo,onError,showEmpty=false}) {
  const [rooms,setRooms]=useState([]),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  const errorHandler=useRef(onError);errorHandler.current=onError;
  useEffect(()=>{
    setRooms([]);setError('');
    if(!workspaceId||demo) return;
    let active=true,timer;
    async function load(){
      try{const data=await request('/workspaces/'+workspaceId+'/war-rooms');if(active){setRooms(data);setError('');}}
      catch(e){if(active){setRooms([]);setError('Could not refresh war rooms.');if(e.status===401)errorHandler.current(e);}}
      finally{if(active)timer=setTimeout(load,10000);}
    }
    load();return()=>{active=false;clearTimeout(timer);};
  },[workspaceId,revision,demo,retry]);
  const display=demo?demo.tasks.filter(t=>t.priority==='HIGH'&&t.status!=='DONE'&&demo.projects.some(p=>p.id===t.projectId&&p.workspaceId===workspaceId)):rooms;
  if(error)return <div className="war-room-error" role="status">{error}<button type="button" className="text-button" onClick={()=>setRetry(n=>n+1)}><RefreshCw size={14}/> Retry</button></div>;
  if(!display.length&&!showEmpty) return null;
  return <section className="war-rooms" aria-label="Active war rooms">
    <header><div><span className="eyebrow"><Radio size={13}/> HIGH PRIORITY / TEAM RESPONSE</span><h2>{display.length} active war {display.length===1?'room':'rooms'}</h2></div><span className="war-room-note">{demo?'Demo preview':'Across your workspace · refreshes every 10s'}</span></header>
    <div className="war-room-list">{display.map(task=><article className="war-room-row" key={task.id}><span className="war-room-symbol"><Video size={19}/></span><div className="war-room-info"><strong>{task.title}</strong><p>HIGH priority · {task.status==='TODO'?'To do':'In progress'}</p></div>{demo?<span className="war-room-note">Preview only</span>:<JoinRoom room={task.warRoom}/>}</article>)}</div>
    <p className="war-room-help">{display.length?'Calls open in Jitsi. The first host signs in to start.':'War Rooms appear here when a high-priority ticket is open.'}</p>
  </section>;
}
