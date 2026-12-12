import React,{useState,useEffect,useRef} from 'react';
import {Rocket,CheckCircle2,Clock3,ChevronLeft,ChevronRight,RefreshCw,Loader2,CalendarDays} from 'lucide-react';
import {request} from './api';
import {ticketTypes,workspaceTickets,productionSummary} from './ticket-model';
import DeploymentCalendar from './DeploymentCalendar';
import DeploymentWindowForm from './DeploymentWindowForm';

function AnimatedCount({value}) {
 const [shown,setShown]=useState(0),previous=useRef(0);
 useEffect(()=>{
  const startValue=previous.current;previous.current=value;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){setShown(value);return;}
  let frame,start;
  function animate(now){start??=now;const progress=Math.min((now-start)/500,1);setShown(Math.round(startValue+(value-startValue)*(1-Math.pow(1-progress,3))));if(progress<1)frame=requestAnimationFrame(animate);}
  frame=requestAnimationFrame(animate);return()=>cancelAnimationFrame(frame);
 },[value]);return shown;
}
export default function DeploymentPanel({workspaceId,demo,revision,canManage,onSelect,onChanged,onError,onDemoChange,onDemoSchedule}) {
 const [summary,setSummary]=useState(null),[data,setData]=useState({content:[],totalPages:0,totalElements:0});
 const [tab,setTab]=useState('READY_FOR_PRODUCTION'),[page,setPage]=useState(0),[error,setError]=useState(''),[loading,setLoading]=useState(false),[retry,setRetry]=useState(0);
 const [confirm,setConfirm]=useState(null),[saving,setSaving]=useState(false),[actionError,setActionError]=useState('');
 const [showCalendar,setShowCalendar]=useState(false),[schedule,setSchedule]=useState(null),[scheduleNotice,setScheduleNotice]=useState('');
 const handler=useRef(onError);handler.current=onError;
 const ticketRequest=useRef(null);
 useEffect(()=>()=>ticketRequest.current?.abort(),[workspaceId]);
 useEffect(()=>{setSummary(null);setData({content:[],totalPages:0,totalElements:0});setPage(0);setConfirm(null);setActionError('');},[workspaceId]);
 useEffect(()=>{
  if(!workspaceId)return;
  let alive=true,timer;setLoading(true);setError('');
  async function load(){
   try{
    let stats,list;
    if(demo){
     const tickets=workspaceTickets(demo,workspaceId);
     const filtered=tickets.filter(t=>(t.deploymentState||'NOT_PLANNED')===tab);
     stats=productionSummary(tickets);list={content:filtered.slice(page*5,page*5+5),totalElements:filtered.length,totalPages:Math.ceil(filtered.length/5)};
    }else{
     [stats,list]=await Promise.all([request('/workspaces/'+workspaceId+'/deployments/summary'),request('/workspaces/'+workspaceId+'/tickets?deploymentState='+tab+'&page='+page+'&size=5')]);
    }
    if(alive){setSummary(stats);setData(list);setError('');}
   }catch(e){if(alive){setError(e.message);setData({content:[],totalPages:0,totalElements:0});if(e.status===401)handler.current(e);}}
   finally{if(alive){setLoading(false);if(!demo)timer=setTimeout(load,20000);}}
  }
  load();return()=>{alive=false;clearTimeout(timer)};
 },[workspaceId,demo,revision,tab,page,retry]);
 async function recordDeployment(ticket){
  setSaving(true);setActionError('');
  try{
   if(demo)onDemoChange(ticket);
   else await request('/workspaces/'+workspaceId+'/projects/'+ticket.projectId+'/tasks/'+ticket.id+'/deployment',{method:'PATCH',body:{deploymentState:'DEPLOYED'}});
   setConfirm(null);onChanged();setRetry(n=>n+1);
  }catch(e){setActionError(e.message);if(e.status===401)handler.current(e);}
  finally{setSaving(false);}
 }
 function editWindow(ticket, source) {
  setScheduleNotice('');
  setConfirm(null);
  setSchedule({ticket, source});
 }
 async function saveWindow(ticket, window) {
  try {
   if (demo) onDemoSchedule(ticket, window);
   else await request('/workspaces/'+workspaceId+'/projects/'+ticket.projectId+'/tasks/'+ticket.id+'/deployment/window',
     window ? {method:'PUT',body:window} : {method:'DELETE'});
   setSchedule(null);
   setScheduleNotice(window ? 'Deployment window saved.' : 'Deployment window removed.');
   onChanged();
  } catch (error) {
   if (error.status === 401) handler.current(error);
   throw error;
  }
 }
 async function selectWindow(window) {
  ticketRequest.current?.abort();
  const controller=new AbortController();
  ticketRequest.current=controller;
  try {
   const ticket = demo ? demo.tasks.find(task => task.id === window.id)
     : await request('/workspaces/'+workspaceId+'/projects/'+window.projectId+'/tasks/'+window.id,{signal:controller.signal});
   if (ticket && !controller.signal.aborted) onSelect(ticket);
  } catch (error) {
   if (!controller.signal.aborted) handler.current(error);
  }
 }
 if(!workspaceId)return null;
 const editor = canManage && schedule && <DeploymentWindowForm key={schedule.ticket.id} ticket={schedule.ticket} onSave={saveWindow} onCancel={()=>setSchedule(null)}/>;
 const count=summary||{totalTickets:0,readyForProduction:0,deployed:0,notPlanned:0};
 const total=count.totalTickets, circumference=251.327,ready=total?count.readyForProduction/total*circumference:0,deployed=total?count.deployed/total*circumference:0;
 const tabs=[['READY_FOR_PRODUCTION','Ready for production',count.readyForProduction],['DEPLOYED','Deployed',count.deployed],['NOT_PLANNED','Not planned',count.notPlanned]];
 return <section className="deployment-panel" aria-label="Production deployment dashboard">
  <header className="deployment-header"><div><span className="eyebrow"><Rocket size={14}/> DELIVERY AT A GLANCE</span><h2>From done to delivered<span>.</span></h2><p>Track production readiness across your workspace.</p></div>
   <div className="deployment-header-actions">
    <button className="secondary" aria-expanded={showCalendar} onClick={()=>{setShowCalendar(value=>!value);if(schedule?.source==='calendar')setSchedule(null)}}><CalendarDays size={16}/> Calendar</button>
    <button className="icon framed" aria-label="Refresh deployment dashboard" onClick={()=>{setRetry(n=>n+1);onChanged()}}><RefreshCw size={17}/></button>
   </div>
  </header>
  {error?<div role="alert" className="error">{error}</div>:<div className="deployment-overview">
   <div className="deployment-chart" role="img" aria-label={total+' tickets: '+count.readyForProduction+' ready for production, '+count.deployed+' deployed, '+count.notPlanned+' not planned'}>
    <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" fill="none" stroke="#344058" strokeWidth="10"/>
     <circle className="chart-segment segment-ready" cx="50" cy="50" r="40" fill="none" stroke="#b59aff" strokeWidth="10" strokeDasharray={ready+' '+circumference} transform="rotate(-90 50 50)"/>
     <circle className="chart-segment segment-deployed" cx="50" cy="50" r="40" fill="none" stroke="#78efc4" strokeWidth="10" strokeDasharray={deployed+' '+circumference} strokeDashoffset={-ready} transform="rotate(-90 50 50)"/>
    </svg><div><strong>{summary?<AnimatedCount value={total}/>:<span>—</span>}</strong><small>Total tickets</small></div>
   </div>
   <div className="deployment-metrics">{tabs.map(([key,label,value],i)=><button key={key} className={'deployment-metric metric-'+i+(tab===key?' active':'')} onClick={()=>{setTab(key);setPage(0);setConfirm(null);if(schedule?.source==='queue')setSchedule(null)}}><span>{i===0?<Clock3 size={16}/>:i===1?<CheckCircle2 size={16}/>:<Rocket size={16}/>} {label}</span><strong>{summary?<AnimatedCount value={value}/>:<span>—</span>}</strong><small>{i===0?'Completed work awaiting release':i===1?'Recorded as live in production':'Not in the production queue'}</small></button>)}</div>
  </div>}
  {showCalendar&&<DeploymentCalendar workspaceId={workspaceId} demo={demo} revision={revision} canManage={canManage} onEdit={ticket=>editWindow(ticket,'calendar')} onSelect={selectWindow} onError={onError}/>}
  {schedule?.source==='calendar'&&editor}
  {scheduleNotice&&<p className="deployment-schedule-notice" role="status">{scheduleNotice}</p>}
  <div className="deployment-table">
   <div className="deployment-table-title"><h3>{tabs.find(t=>t[0]===tab)[1]}</h3><span>{data.totalElements} {data.totalElements===1?"ticket":"tickets"}</span>{loading&&<Loader2 size={15} className="spin"/>}</div>
   {data.content.map(ticket=><React.Fragment key={ticket.id}><div className="deployment-ticket">
    <button className="deployment-ticket-main" onClick={()=>onSelect(ticket)}><span className={'ticket-type-badge type-'+(ticket.ticketType||'TASK').toLowerCase()}>{ticketTypes[ticket.ticketType||'TASK']}</span><strong>{ticket.title}</strong><small>{ticket.deployedAt?'Deployed '+new Date(ticket.deployedAt).toLocaleDateString():ticket.status==='DONE'?'Complete':ticket.status==='TODO'?'To do':'In progress'}</small></button>
    {tab==='READY_FOR_PRODUCTION'&&canManage&&(confirm===ticket.id?<div className="deployment-confirm"><span>Record as deployed?</span><button className="secondary" disabled={saving} onClick={()=>recordDeployment(ticket)}>{saving?'Saving…':'Confirm deployed'}</button><button className="icon" disabled={saving} aria-label="Cancel deployment update" onClick={()=>setConfirm(null)}>×</button></div>:
      <div className="deployment-ticket-actions">
       <button className="secondary" onClick={()=>editWindow(ticket,'queue')}>{ticket.deploymentStartAt?'Edit window':'Schedule window'}</button>
       <button className="secondary" onClick={()=>{setConfirm(ticket.id);setActionError('');setSchedule(null)}}>Mark deployed</button>
      </div>)}
   </div>{tab==='READY_FOR_PRODUCTION'&&schedule?.source==='queue'&&schedule.ticket.id===ticket.id&&editor}</React.Fragment>)}
   {!loading&&!data.content.length&&!error&&<p className="deployment-empty">{tab==='READY_FOR_PRODUCTION'?'Nothing waiting for production. Complete a ticket, then mark it Ready for production.':tab==='DEPLOYED'?'Your next release starts here. Deployed tickets will appear in this panel.':'A clear runway. All tickets are already in your delivery workflow.'}</p>}
   {actionError&&<p role="alert" className="error">{actionError}</p>}
   {data.totalPages>1&&<footer><span>Page {page+1} of {data.totalPages}</span><button className="icon" disabled={page===0||loading} aria-label="Previous deployment page" onClick={()=>setPage(n=>n-1)}><ChevronLeft size={17}/></button><button className="icon" disabled={page+1>=data.totalPages||loading} aria-label="Next deployment page" onClick={()=>setPage(n=>n+1)}><ChevronRight size={17}/></button></footer>}
  </div>
  <p className="deployment-footnote">Status tracking only. Recording a deployment does not release code. {canManage?'You can manage production status.':'Owners and admins manage production status.'}</p>
 </section>;
}
