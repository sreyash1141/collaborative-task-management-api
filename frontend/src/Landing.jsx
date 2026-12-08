import React, {useState} from 'react';
import {Check, Layers3, Radio, Rocket, RotateCcw} from 'lucide-react';
import {Appearance,Brand,Kanban,StatusIcon,ViewToggle} from './experience';
import {statusLabels} from './demo';

const sample = [
 {id:'ORB-101',title:'Draft the release notes',status:'TODO',type:'Story',priority:'Medium'},
 {id:'ORB-102',title:'Review account permissions',status:'TODO',type:'Task',priority:'Medium'},
 {id:'ORB-103',title:'Investigate checkout latency',status:'IN_PROGRESS',type:'Incident',priority:'High'},
 {id:'ORB-104',title:'Verify production rollback',status:'DONE',type:'Change request',priority:'Low'},
];

function Sandbox({onExplore}) {
 const [tickets,setTickets]=useState(sample);
 const [view,setView]=useState('board');
 const [notice,setNotice]=useState('');
 const done=tickets.filter(ticket=>ticket.status==='DONE').length;
 function move(ticket,status) {
   setTickets(items=>items.map(item=>item.id===ticket.id?{...item,status}:item));
   setNotice(ticket.title+' moved to '+statusLabels[status]);
 }
 return <section className="landing-sandbox" id="sandbox" aria-label="Interactive sandbox">
   <header className="sandbox-frame"><span><Layers3 size={16}/> Release operations</span><span className="sandbox-label">Interactive sandbox</span></header>
   <div className="sandbox-inner">
     <div className="sandbox-heading"><div><h2>Checkout reliability</h2><p>Drag a ticket or use its status menu.</p></div>
       <button className="icon framed" title="Reset sandbox" aria-label="Reset sandbox" onClick={()=>{setTickets(sample);setNotice('Sandbox reset');}}><RotateCcw size={17}/></button>
     </div>
     <div className="sandbox-toolbar"><ViewToggle view={view} onChange={setView}/><div className="sandbox-progress">
       <span>{done} of {tickets.length} complete</span><progress value={done} max={tickets.length} aria-label="Sandbox completion"/>
     </div></div>
     {view==='board'?<Kanban tickets={tickets} onMove={move} renderTicket={ticket=><div className="task-card sandbox-ticket">
       <span className="ticket-key">{ticket.id}</span><h3>{ticket.title}</h3><span className={'priority '+ticket.priority.toLowerCase()}>{ticket.priority}</span>
     </div>}/>:<div className="sandbox-list">{tickets.map(ticket=><div key={ticket.id}><StatusIcon status={ticket.status}/><strong>{ticket.title}</strong>
       <select aria-label={'Move '+ticket.title} value={ticket.status} onChange={event=>move(ticket,event.target.value)}>
         {Object.entries(statusLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
       </select></div>)}</div>}
     <div className="sandbox-footer"><span role="status">{notice||'Sample tickets · changes stay in this demo'}</span><button className="text-button" onClick={onExplore}>Explore the demo</button></div>
   </div>
 </section>;
}

export default function Landing({appearance,onExplore,auth}) {
 return <div className="landing">
   <header className="landing-nav"><a href="#" aria-label="Orbit home"><Brand/></a><nav aria-label="Landing navigation"><a href="#sandbox">Sandbox</a><Appearance {...appearance}/><a className="secondary" href="#account">Account</a></nav></header>
   <main>
     <section className="landing-hero"><p className="editorial-label">The workspace for software teams</p><h1>From the first ticket<br/>to <em>production.</em></h1>
       <p>Plan releases, coordinate incidents, and track what ships. Keep the work and the people who own it in one place.</p>
       <div className="hero-actions"><a className="primary" href="#account">Open workspace</a><a className="secondary" href="#sandbox">Try the board</a></div>
     </section>
     <Sandbox onExplore={onExplore}/>
     <section className="landing-capabilities" aria-label="Workspace features">
       <article><Layers3/><h2>Track the work</h2><p>Switch between board and list views, or search across every project in your workspace.</p></article>
       <article><Radio/><h2>Coordinate incidents</h2><p>High-priority tickets get a shared War Room link so the team can join the same call.</p></article>
       <article><Rocket/><h2>Know what shipped</h2><p>See which tickets are ready for production and which have already deployed.</p></article>
     </section>
     <section className="landing-account" id="account"><div><Brand/><h2>Your team’s workspace.</h2><p>Sign in to pick up where you left off or create an account to start a workspace.</p></div>{auth}</section>
   </main>
   <footer className="landing-footer"><Brand/><a href="#sandbox">Explore the sandbox</a></footer>
 </div>;
}
