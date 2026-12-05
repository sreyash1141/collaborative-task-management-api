import React, {useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {Layers,LayoutDashboard,Folder,Plus,Search,ChevronDown,ChevronRight,MoreHorizontal,SlidersHorizontal,Check,CheckCircle2,Circle,Clock3,CalendarDays,ArrowUpRight,LogOut,X,Users,Settings2,LayoutGrid,List,Flag,Trash2,Pencil,Loader2,Menu,Orbit,Sparkles,Command,Copy} from 'lucide-react';
import {request,allPages,setToken} from './api';
import {demoData,filterTasks,statusLabels} from './demo';
import WarRooms, {TicketWarRoom} from './WarRooms';
import TicketSearch from './TicketSearch';
import DeploymentPanel from './DeploymentPanel';
import {ticketTypes,deploymentLabels} from './ticket-model';
import './workspace-features.css';
import './styles.css';
import './motion.css';
import './theme.css';
import './ticket-effects.css';

const statuses=Object.keys(statusLabels);
const initials=name=>name?.split(' ').map(n=>n[0]).slice(0,2).join('').toUpperCase()||'U';
const short=id=>id?.slice(0,8);
const today=new Intl.DateTimeFormat('en',{month:'long',day:'numeric'}).format(new Date());
function App(){
 const [session,setSession]=useState(null),[authMode,setAuthMode]=useState('login'),[authError,setAuthError]=useState(''),[authBusy,setAuthBusy]=useState(false);
 const [demo,setDemo]=useState(null),[workspaces,setWorkspaces]=useState([]),[workspaceId,setWorkspaceId]=useState(''),[projects,setProjects]=useState([]),[projectId,setProjectId]=useState(''),[tasks,setTasks]=useState([]),[members,setMembers]=useState([]);
 const [loading,setLoading]=useState(false),[taskLoading,setTaskLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[revision,setRevision]=useState(0);
 const [query,setQuery]=useState(''),[priority,setPriority]=useState('ALL'),[assignee,setAssignee]=useState('ALL'),[view,setView]=useState('board'),[modal,setModal]=useState(null),[saving,setSaving]=useState(false),[modalError,setModalError]=useState(''),[mobile,setMobile]=useState(false);
 const isDemo=!!demo, workspace=workspaces.find(w=>w.id===workspaceId),project=projects.find(p=>p.id===projectId),role=members.find(m=>m.userId===session?.id)?.role;
 const canManage=role==='OWNER'||role==='ADMIN';
 const wsPath='/workspaces/'+workspaceId, projectPath=wsPath+'/projects/'+projectId;
  const [ticketTypeFilter,setTicketTypeFilter]=useState('ALL');
  const visible=filterTasks(tasks,{q:query,priority,assignee}).filter(t=>ticketTypeFilter==='ALL'||(t.ticketType||'TASK')===ticketTypeFilter),done=tasks.filter(t=>t.status==='DONE').length;
  const refresh=()=>setRevision(r=>r+1);
  useEffect(()=>setTicketTypeFilter('ALL'),[projectId,workspaceId]);
  const selectTicket=ticket=>{setProjectId(ticket.projectId);open({type:'task',item:ticket});};
  const demoDeployment=ticket=>setDemo(d=>({...d,tasks:d.tasks.map(t=>t.id===ticket.id?{...t,deploymentState:'DEPLOYED',deployedAt:new Date().toISOString()}:t)}));
 useEffect(()=>{const key=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();document.querySelector('input[aria-label="Search all workspace tickets"]')?.focus();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
 function open(value){setModalError('');setModal(value);}
 function fail(e){if(e.status===401){setToken('');setSession(null);setAuthError(e.message);}else setError(e.message);}
 function startDemo(){
  const data=demoData();setDemo(data);setSession({id:'demo-user',email:'alex@orbit.demo',displayName:'Alex Morgan'});
  setWorkspaces([data.workspace]);setWorkspaceId(data.workspace.id);setProjectId('launch');setError('');setAuthError('');
 }
 function signOut(){setToken('');setSession(null);setDemo(null);setProjects([]);setTasks([]);setWorkspaces([]);setWorkspaceId('');setProjectId('');setMembers([]);setError('');setModal(null);}
 async function authenticate(e){
  e.preventDefault();setAuthBusy(true);setAuthError('');const values=Object.fromEntries(new FormData(e.currentTarget));
  try{
   if(authMode==='register')await request('/auth/register',{method:'POST',body:values});
   const result=await request('/auth/login',{method:'POST',body:{email:values.email,password:values.password}});
   setToken(result.accessToken);const user=await request('/auth/me');
   const list=await request('/workspaces');setSession(user);setWorkspaces(list);setWorkspaceId(list[0]?.id||'');
  }catch(e){setToken('');setAuthError(e.message);}finally{setAuthBusy(false);}
 }
 useEffect(()=>{
  if(!session||!workspaceId)return;
  let active=true;setLoading(true);setProjects([]);setTasks([]);setMembers([]);setError('');
  if(demo){
   setProjects(demo.projects.filter(p=>p.workspaceId===workspaceId));
   setMembers([{userId:session.id,role:'OWNER'}]);setLoading(false);return;
  }
  Promise.all([allPages(wsPath+'/projects'),request(wsPath+'/members')]).then(([p,m])=>{
   if(!active)return;setProjects(p);setMembers(m);setProjectId(current=>p.some(item=>item.id===current)?current:p[0]?.id||'');
  }).catch(e=>active&&fail(e)).finally(()=>active&&setLoading(false));
  return()=>{active=false};
 },[session,workspaceId,revision,demo]);
 useEffect(()=>{
  if(!session||!workspaceId||!projectId)return;
  let active=true;setTaskLoading(true);setTasks([]);
  if(demo){setTasks(demo.tasks.filter(t=>t.projectId===projectId));setTaskLoading(false);return;}
  allPages(projectPath+'/tasks').then(t=>active&&setTasks(t)).catch(e=>active&&fail(e)).finally(()=>active&&setTaskLoading(false));
  return()=>{active=false};
 },[session,workspaceId,projectId,revision,demo]);
 useEffect(()=>{if(notice){const timeout=setTimeout(()=>setNotice(''),3500);return()=>clearTimeout(timeout);}},[notice]);
 async function save(e){
  e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));setSaving(true);setModalError('');
  try{
   if(modal.type==='workspace'){
    const w=isDemo?{id:crypto.randomUUID(),name:values.name,ownerId:session.id}:await request('/workspaces',{method:'POST',body:values});
    setWorkspaces(list=>[...list,w]);setWorkspaceId(w.id);setProjectId('');
   }else if(modal.type==='project'){
    const item=modal.item;
    if(isDemo){const p={...item,id:item?.id||crypto.randomUUID(),workspaceId,...values};setDemo(d=>({...d,projects:item?d.projects.map(x=>x.id===p.id?p:x):[...d.projects,p]}));setProjectId(p.id);}
    else {const p=await request(wsPath+'/projects'+(item?'/'+item.id:''),{method:item?'PUT':'POST',body:values});setProjectId(p.id);refresh();}
   }else if(modal.type==='task'){
    const item=modal.item;const body={...values,assigneeId:values.assigneeId||null,dueAt:values.dueAt?new Date(values.dueAt).toISOString():null};
     if(isDemo){
       body.deploymentState??=item?.deploymentState||'NOT_PLANNED';
       if(body.deploymentState!=='NOT_PLANNED'&&body.status!=='DONE')throw new Error('Complete the ticket before planning or recording production deployment.');
       if(item?.deploymentState==='DEPLOYED'&&body.deploymentState!=='DEPLOYED')throw new Error('Deployed tickets cannot be moved back.');
       if(body.deploymentState==='DEPLOYED'&&!['READY_FOR_PRODUCTION','DEPLOYED'].includes(item?.deploymentState))throw new Error('Move the ticket to Ready for production first.');
       if(body.deploymentState==='DEPLOYED')body.deployedAt=item?.deployedAt||new Date().toISOString();
     }
    if(isDemo){const t={...item,...body,id:item?.id||crypto.randomUUID(),projectId,createdAt:item?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};setDemo(d=>({...d,tasks:item?d.tasks.map(x=>x.id===t.id?t:x):[...d.tasks,t]}));}
    else {await request(projectPath+'/tasks'+(item?'/'+item.id:''),{method:item?'PUT':'POST',body});refresh();}
   }else if(modal.type==='member'){
    await request(wsPath+'/members',{method:'POST',body:values});refresh();
   }else if(modal.type==='rename'){
    if(isDemo)setWorkspaces(ws=>ws.map(w=>w.id===workspaceId?{...w,name:values.name}:w));
    else{const w=await request(wsPath,{method:'PATCH',body:values});setWorkspaces(ws=>ws.map(x=>x.id===w.id?w:x));}
   }
   setModal(null);setNotice('Changes saved');
  }catch(e){setModalError(e.message);}finally{setSaving(false);}
 }
 async function remove(){
  setSaving(true);setModalError('');
  try{
   if(modal.target==='task'){
    if(isDemo)setDemo(d=>({...d,tasks:d.tasks.filter(t=>t.id!==modal.item.id)}));
    else await request(projectPath+'/tasks/'+modal.item.id,{method:'DELETE'});
   }else{
    if(isDemo)setDemo(d=>({...d,projects:d.projects.filter(p=>p.id!==projectId),tasks:d.tasks.filter(t=>t.projectId!==projectId)}));
    else await request(projectPath,{method:'DELETE'});
    setProjectId('');
   }
   refresh();setModal(null);setNotice('Deleted successfully');
  }catch(e){setModalError(e.message);}finally{setSaving(false);}
 }
 async function changeMember(member,newRole){
  setSaving(true);setModalError('');
  try{await request(wsPath+'/members/'+member.userId,{method:newRole?'PATCH':'DELETE',...(newRole?{body:{role:newRole}}:{})});refresh();}catch(e){setModalError(e.message);}finally{setSaving(false);}
 }
 const person=id=>id===session?.id?session.displayName:'Member '+short(id);
 function Avatar({id,className=''}){return <span title={id?person(id):'Unassigned'} className={'avatar '+(!id?'unassigned ':'')+className}>{id?initials(person(id)):<Users size={13}/>}</span>}
 function TaskCard({task}){return <button className={"task-card " + (modal?.type === "task" && modal.item?.id === task.id ? "ticket-selected" : "")} onClick={()=>open({type:'task',item:task})}>
  <div className="card-top"><span className={'category '+(task.status==='DONE'?'finished':'')}>{ticketTypes[task.ticketType]||task.category||'Task'}</span><MoreHorizontal size={18}/></div>
  <h3>{task.title}</h3><p>{task.description||'Add a little context for your team.'}</p>
  <div className="card-bottom"><span className={'priority '+task.priority.toLowerCase()}><Flag size={12}/>{task.priority.toLowerCase()}</span><span className="card-people">{task.dueAt&&<span className="due"><CalendarDays size={12}/>{new Date(task.dueAt).toLocaleDateString('en',{month:'short',day:'numeric'})}</span>}<Avatar id={task.assigneeId}/></span></div>
 </button>}
 if(!session)return <div className="auth-page"><div className="ambient"/><header className="auth-header"><div className="brand"><span className="brand-icon"><Orbit size={24}/></span>orbit<span className="brand-period">.</span></div><span>Less noise. More momentum.</span></header>
  <main className="auth-layout"><section className="auth-story"><span className="eyebrow"><span/> A SPACE FOR YOUR BEST WORK</span><h1>Great things.<br/>Better together<span>.</span></h1><p>Bring your people, projects, and priorities into one beautifully calm workspace.</p><div className="auth-orbit"><div className="orbit-ring"/><div className="orbit-center"><Orbit size={64}/></div><div className="floating-note note-one"><CheckCircle2 size={20}/> A little more clarity.</div><div className="floating-note note-two"><Layers size={20}/> A lot more possibility.</div></div><small>BUILT FOR FOCUS. DESIGNED FOR FLOW.</small></section>
  <section className="auth-panel"><span className="panel-icon"><Sparkles size={24}/></span><h2>{authMode==='login'?'Welcome to your orbit.':'Make room for great work.'}</h2><p>{authMode==='login'?'Sign in and pick up where you left off.':'Create your account. Build something together.'}</p><div className="auth-tabs"><button className={authMode==='login'?'active':''} onClick={()=>{setAuthMode('login');setAuthError('')}}>Sign in</button><button className={authMode==='register'?'active':''} onClick={()=>{setAuthMode('register');setAuthError('')}}>Create account</button></div><form onSubmit={authenticate}>{authMode==='register'&&<label>Your name<input name="displayName" required maxLength={120} autoComplete="name" placeholder="Alex Morgan"/></label>}<label>Email address<input name="email" type="email" required maxLength={255} autoComplete="email" placeholder="you@company.com"/></label><label>Password<input name="password" type="password" required minLength={authMode==='register'?12:1} maxLength={128} autoComplete={authMode==='register'?'new-password':'current-password'} placeholder={authMode==='register'?'At least 12 characters':'Enter your password'}/></label>{authError&&<div role="alert" className="error">{authError}</div>}<button className="primary wide" disabled={authBusy}>{authBusy?<Loader2 className="spin" size={18}/>:authMode==='login'?'Sign in to Orbit':'Create your account'}</button></form><div className="divider"><span>just looking around?</span></div><button className="secondary wide" onClick={startDemo}><LayoutDashboard size={17}/> Explore the demo</button><p className="auth-footnote">Demo changes stay in this session.<br/>Your real workspace connects to the team API.</p></section></main><footer className="auth-footer">ORBIT / WORK, IN HARMONY <span>Your next great idea starts here.</span></footer></div>;
 return <div className="app-shell">
 <aside className={'sidebar '+(mobile?'mobile-open':'')}><div className="brand"><span className="brand-icon"><Orbit size={25}/></span>orbit<span className="brand-period">.</span><button className="icon mobile-close" aria-label="Close navigation" onClick={()=>setMobile(false)}><X size={20}/></button></div>
 <div className="workspace-switch"><span className="workspace-avatar">{initials(workspace?.name||'Workspace')}</span><label className="sr-only" htmlFor="workspace-switch">Workspace</label><select id="workspace-switch" value={workspaceId} onChange={e=>{setWorkspaceId(e.target.value);setProjectId('');setMobile(false)}}>{!workspaces.length&&<option value="">Create a workspace</option>}{workspaces.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select><ChevronDown size={14}/></div>
 <button className="nav-item overview" onClick={()=>{setView('board');setQuery('');setPriority('ALL');setAssignee('ALL');setTicketTypeFilter('ALL');setMobile(false)}}><LayoutDashboard size={18}/> Project overview</button>
 <div className="nav-heading">WORKSPACE<button className="icon" aria-label="Create workspace" onClick={()=>open({type:'workspace'})}><Plus size={15}/></button></div>
 <button className="nav-item" disabled={!workspaceId} onClick={()=>open({type:'members'})}><Users size={18}/> Team members<span className="nav-count">{members.length}</span></button>
 <div className="nav-heading">YOUR PROJECTS{canManage&&<button className="icon" aria-label="Create project" onClick={()=>open({type:'project'})}><Plus size={16}/></button>}</div>
 <nav aria-label="Projects">{projects.map((p,i)=><button key={p.id} className={'nav-item project-nav '+(p.id===projectId?'active':'')} onClick={()=>{setProjectId(p.id);setQuery('');setMobile(false)}}><span className={'project-dot dot-'+i%3}/>{p.name}{p.id===projectId&&<ChevronRight size={15}/>}</button>)}</nav>
 {!projects.length&&!loading&&<p className="sidebar-empty">Your next big idea<br/>starts with a project.</p>}
 <div className="sidebar-bottom"><div className="focus-card"><span className="focus-symbol"><Sparkles size={20}/></span><h4>A little space to focus.</h4><p>One team. A shared direction.<br/>Make something that matters.</p><span className="focus-line"/></div>
 <button className="nav-item" disabled={!workspaceId} onClick={()=>open({type:'rename'})}><Settings2 size={17}/> Workspace settings</button>
 <div className="user-profile"><Avatar id={session.id}/><div><strong>{session.displayName}</strong><small>{isDemo?'Demo workspace':role?.toLowerCase()||'Your account'}</small></div><button className="icon" aria-label="Sign out" onClick={signOut}><LogOut size={17}/></button></div></div></aside>
 <div className="main-area"><header className="topbar"><div className="breadcrumb"><button className="icon mobile-toggle" aria-label="Open navigation" onClick={()=>setMobile(true)}><Menu size={20}/></button><span>Workspace</span><ChevronRight size={13}/><strong>{project?.name||'Overview'}</strong></div><div className="topbar-right">{isDemo?<span className="demo-badge"><span/>Demo mode</span>:<span className="live-badge">Team workspace</span>}<span className="topbar-divider"/><span className="date">{today}</span><Avatar id={session.id}/></div></header>
 <main className="content">{isDemo&&<div className="demo-strip"><Sparkles size={14}/><span>You’re exploring a demo. Make yourself at home — changes are temporary.</span><button onClick={signOut}>Use my account</button></div>}
 <section className="project-heading"><div><div className="eyebrow">YOUR TEAM, IN SYNC</div><h1>{project?.name||'A fresh start'}<span className="heading-dot">.</span></h1><p>{project?.description||'A little clarity. A shared direction. Your best work starts here.'}</p></div><div className="heading-actions">{project&&canManage&&<button className="icon framed" aria-label="Edit project" onClick={()=>open({type:'project',item:project})}><Pencil size={17}/></button>}{project?<button className="primary" onClick={()=>open({type:'task',status:'TODO'})}><Plus size={17}/> New task</button>:canManage?<button className="primary" onClick={()=>open({type:'project'})}><Plus size={17}/> New project</button>:!workspaceId?<button className="primary" onClick={()=>open({type:'workspace'})}><Plus size={17}/> Create workspace</button>:null}</div></section>
 {error&&<div role="alert" className="error page-error">{error}<button onClick={()=>{setError('');refresh()}}>Try again</button></div>}
 <TicketSearch key={'search-'+workspaceId} workspaceId={workspaceId} revision={revision} demo={demo} onSelect={selectTicket} onError={fail}/>
  <DeploymentPanel key={'deployment-'+workspaceId} workspaceId={workspaceId} revision={revision} demo={demo} canManage={canManage} onSelect={selectTicket} onChanged={refresh} onError={fail} onDemoChange={demoDeployment}/><WarRooms workspaceId={workspaceId} revision={revision} demo={demo} onError={fail}/>
<section className="stats" aria-label="Project summary">{[[Layers,'Total tasks',tasks.length,'Everything in one place','mint'],[Clock3,'In progress',tasks.filter(t=>t.status==='IN_PROGRESS').length,'Good things take shape','amber'],[CheckCircle2,'Completed',done,'A little closer to the goal','green']].map(([Icon,label,value,caption,color])=><div className="stat" key={label}><span className={'stat-icon '+color}><Icon size={20}/></span><div><span className="stat-label">{label}</span><strong>{taskLoading?'—':String(value).padStart(2,'0')}</strong><small>{caption}</small></div></div>)}<div className="stat progress-stat"><div className="progress-top"><span>Project momentum</span><strong>{tasks.length?Math.round(done/tasks.length*100):0}<small>%</small></strong></div><div className="progress-track"><span style={{width:(tasks.length?done/tasks.length*100:0)+'%'}}/></div><small>{done?'Every finish is a new beginning.':'Great work starts with a first step.'}</small></div></section>
 <section className="work-surface"><div className="surface-header"><div className="view-tabs"><button className={view==='board'?'selected':''} onClick={()=>setView('board')}><LayoutGrid size={16}/> Board</button><button className={view==='list'?'selected':''} onClick={()=>setView('list')}><List size={17}/> List</button></div><div className="team-preview"><span>Made for teamwork</span><Avatar id={session.id}/><button className="icon" aria-label="View team" onClick={()=>open({type:'members'})}><Plus size={15}/></button></div></div>
 <div className="toolbar"><div className="search-box"><Search size={17}/><input aria-label="Search tasks" placeholder="Search tasks…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="icon" aria-label="Clear search" onClick={()=>setQuery('')}><X size={14}/></button>}<span className="search-key"><Command size={10}/> K</span></div><div className="filter-group"><label className="ticket-type-filter"><select aria-label="Filter project ticket type" value={ticketTypeFilter} onChange={e=>setTicketTypeFilter(e.target.value)}><option value="ALL">All types</option>{Object.entries(ticketTypes).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label><Flag size={14}/><select aria-label="Filter priority" value={priority} onChange={e=>setPriority(e.target.value)}><option value="ALL">All priorities</option>{['HIGH','MEDIUM','LOW'].map(p=><option key={p} value={p}>{p[0]+p.slice(1).toLowerCase()}</option>)}</select></label><label><Users size={15}/><select aria-label="Filter assignee" value={assignee} onChange={e=>setAssignee(e.target.value)}><option value="ALL">Everyone</option><option value={session.id}>Assigned to me</option><option value="UNASSIGNED">Unassigned</option></select></label>{(query||priority!=='ALL'||assignee!=='ALL'||ticketTypeFilter!=='ALL')&&<button className="text-button" onClick={()=>{setQuery('');setPriority('ALL');setAssignee('ALL');setTicketTypeFilter('ALL')}}>Reset</button>}</div></div>
 {loading||taskLoading?<div className="empty-state"><Loader2 className="spin" size={28}/><h3>Gathering your workspace…</h3></div>:!project?<div className="empty-state"><Folder size={34}/><h2>{workspaceId?'Make space for your next idea.':'Welcome to your orbit.'}</h2><p>{canManage?'Create your first project to start organizing work.':workspaceId?'Ask your workspace owner to create a project.':'Create a workspace and bring your team together.'}</p><button className="secondary" onClick={()=>open({type:workspaceId?'project':'workspace'})} disabled={!!workspaceId&&!canManage}><Plus size={16}/>{workspaceId?'Create project':'Create workspace'}</button></div>:view==='board'?<div className="kanban">{statuses.map((status,i)=><section className={'column column-'+i} key={status}><div className="column-title"><div>{i===0?<Circle size={15}/>:i===1?<Clock3 size={15}/>:<CheckCircle2 size={15}/>}<h2>{statusLabels[status]}</h2><span>{visible.filter(t=>t.status===status).length}</span></div><button className="icon" aria-label={'Add task to '+statusLabels[status]} onClick={()=>open({type:'task',status})}><Plus size={17}/></button></div><div className="column-cards">{visible.filter(t=>t.status===status).map(t=><TaskCard key={t.id} task={t}/>)}{!visible.filter(t=>t.status===status).length&&<div className="column-empty">{tasks.length?'Nothing here just yet.':'A clean slate. A fresh start.'}</div>}<button className="add-task" onClick={()=>open({type:'task',status})}><Plus size={16}/> Add task</button></div></section>)}</div>:<div className="task-list">{visible.length?visible.map(t=><button key={t.id} className={"task-row " + (modal?.type === "task" && modal.item?.id === t.id ? "ticket-selected" : "")} onClick={()=>open({type:'task',item:t})}><span className={'task-status '+t.status}>{t.status==='DONE'?<CheckCircle2 size={18}/>:<Circle size={18}/>}</span><span className="task-row-title">{t.title}<small>{statusLabels[t.status]}</small></span><span className={'priority '+t.priority.toLowerCase()}>{t.priority.toLowerCase()}</span><Avatar id={t.assigneeId}/></button>):<div className="empty-state"><Search size={25}/><h3>No tasks match these filters.</h3></div>}</div>}
 </section><footer className="board-footer"><span><span className="footer-dot"/> A calmer space for your best work.</span><span>ORBIT / WORK, IN HARMONY</span></footer></main></div>
 {notice&&<div className="toast" role="status"><CheckCircle2 size={18}/>{notice}</div>}
 {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!saving)setModal(null)}}><section className={"modal " + (modal.type === "task" && modal.item ? "ticket-reveal" : "")} role="dialog" aria-modal="true" aria-labelledby="modal-title" onKeyDown={e=>{if(e.key==='Escape'&&!saving)setModal(null);if(e.key==='Tab'){const fields=[...e.currentTarget.querySelectorAll('button:not(:disabled),input,select,textarea')];const first=fields[0],last=fields.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
 <header><div><span className="eyebrow">YOUR WORKSPACE</span><h2 id="modal-title">{modal.type==='task'?(modal.item?'Task details':'A new possibility'):modal.type==='project'?(modal.item?'Project settings':'Create a project'):modal.type==='workspace'?'Create a workspace':modal.type==='members'?'Your team':modal.type==='member'?'Add a teammate':modal.type==='delete'?'Make it official?':'Workspace settings'}</h2></div><button autoFocus className="icon" aria-label="Close dialog" disabled={saving} onClick={()=>setModal(null)}><X size={21}/></button></header>
 {modalError&&<div className="error" role="alert">{modalError}</div>}
 {modal.type==='members'?<div className="members-panel"><p>Good work happens together.</p>{members.map(m=><div className="member-row" key={m.userId}><Avatar id={m.userId}/><div><strong>{person(m.userId)}</strong><small>{m.userId}</small></div>{role==='OWNER'&&m.role!=='OWNER'&&!isDemo?<select aria-label={'Role for '+person(m.userId)} disabled={saving} value={m.role} onChange={e=>changeMember(m,e.target.value)}><option>ADMIN</option><option>MEMBER</option></select>:<span className="role-tag">{m.role}</span>}{m.role!=='OWNER'&&(role==='OWNER'||role==='ADMIN'&&m.role==='MEMBER')&&!isDemo&&<button className="icon danger" aria-label={'Remove '+person(m.userId)} onClick={()=>{if(window.confirm('Remove this member? Their assignments will be cleared.'))changeMember(m,null)}}><Trash2 size={16}/></button>}</div>)}{canManage&&!isDemo&&<button className="primary wide" onClick={()=>open({type:'member'})}><Plus size={17}/> Add teammate</button>}{isDemo&&<p className="muted">Team management is available in your connected workspace.</p>}</div>
 :modal.type==='delete'?<><p className="delete-copy">{modal.target==='project'?'This permanently deletes this project and every task inside it.':'This permanently deletes this task.'}</p><div className="modal-actions"><button className="secondary" disabled={saving} onClick={()=>setModal(null)}>Keep it</button><button className="danger-button" disabled={saving} onClick={remove}>{saving?'Deleting…':'Delete '+modal.target}</button></div></>
  :<form onSubmit={save}>
  {modal.type==='task'&&<TicketWarRoom task={modal.item} isDemo={isDemo}/>}
{modal.type==='task'&&<div className="form-grid ticket-metadata">
    <label>Ticket type<select name="ticketType" defaultValue={modal.item?.ticketType||'TASK'}>{Object.entries(ticketTypes).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    {canManage?<label>Production status<select name="deploymentState" defaultValue={modal.item?.deploymentState||'NOT_PLANNED'}>{Object.entries(deploymentLabels).map(([value,label])=><option key={value} value={value} disabled={value==='DEPLOYED'&&!['READY_FOR_PRODUCTION','DEPLOYED'].includes(modal.item?.deploymentState)||modal.item?.deploymentState==='DEPLOYED'&&value!=='DEPLOYED'}>{label}</option>)}</select></label>:<div className="production-readonly"><span>Production status</span><strong>{deploymentLabels[modal.item?.deploymentState||'NOT_PLANNED']}</strong><small>Managed by owners and admins</small></div>}
    <p className="ticket-metadata-help">Complete the ticket before marking it ready for production. Production status tracks your release; it does not deploy code.</p>
  </div>}
 {['workspace','rename','project'].includes(modal.type)&&<><label>Name<input name="name" required maxLength={120} defaultValue={modal.type==='rename'?workspace?.name:modal.item?.name} placeholder={modal.type==='project'?'Something worth building':'Your team’s space'} disabled={modal.type==='rename'&&!canManage}/></label>{modal.type==='project'&&<label>Description<textarea name="description" maxLength={10000} defaultValue={modal.item?.description||''} placeholder="What are we working toward?" rows={3}/></label>}{modal.type==='rename'&&<label>Your user ID<div className="copy-id"><input readOnly value={session.id}/><button type="button" className="icon" aria-label="Copy your user ID" onClick={()=>navigator.clipboard.writeText(session.id).then(()=>setNotice('User ID copied')).catch(()=>setModalError('Select and copy the ID manually.'))}><Copy size={17}/></button></div><small>Share this with an owner to join another workspace.</small></label>}</>}
 {modal.type==='task'&&<><label>Task title<input name="title" required maxLength={200} defaultValue={modal.item?.title||''} placeholder="What needs to happen?"/></label><label>Description<textarea name="description" maxLength={10000} defaultValue={modal.item?.description||''} rows={3} placeholder="Give your team a little context…"/></label><div className="form-grid"><label>Status<select name="status" defaultValue={modal.item?.status||modal.status||'TODO'}>{statuses.map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></label><label>Priority<select name="priority" defaultValue={modal.item?.priority||'MEDIUM'}>{['LOW','MEDIUM','HIGH'].map(s=><option key={s}>{s}</option>)}</select></label><label>Assignee<select name="assigneeId" defaultValue={modal.item?.assigneeId||''}><option value="">Unassigned</option>{members.map(m=><option key={m.userId} value={m.userId}>{person(m.userId)}</option>)}</select></label><label>Due date<input type="date" name="dueAt" defaultValue={modal.item?.dueAt?.slice(0,10)||''}/></label></div></>}
 {modal.type==='member'&&<><p>Add an existing registered user to this workspace. They can copy their user ID from workspace settings.</p><label>User ID<input name="userId" required placeholder="Registered user UUID" pattern="[0-9a-fA-F-]{36}"/></label><label>Role<select name="role"><option>MEMBER</option>{role==='OWNER'&&<option>ADMIN</option>}</select></label></>}
 <div className="modal-actions">{modal.item&&(modal.type==='task'||canManage)&&<button type="button" className="icon danger" aria-label={'Delete '+modal.type} onClick={()=>open({type:'delete',target:modal.type,item:modal.item})}><Trash2 size={19}/></button>}<button type="button" className="secondary" disabled={saving} onClick={()=>setModal(null)}>Cancel</button><button className="primary" disabled={saving||modal.type==='rename'&&!canManage}>{saving?'Saving…':modal.item||modal.type==='rename'?'Save changes':modal.type==='task'?'Create task':modal.type==='member'?'Add teammate':'Create'}</button></div></form>}
 </section></div>}
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
