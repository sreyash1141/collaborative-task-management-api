import React,{useState,useEffect,useRef} from 'react';
import {Search,X,Loader2,ChevronLeft,ChevronRight,FileSearch} from 'lucide-react';
import {request} from './api';
import {ticketTypes,matchesKeywords,workspaceTickets} from './ticket-model';

export default function TicketSearch({workspaceId,demo,revision,onSelect,onError}) {
 const [query,setQuery]=useState(''),[type,setType]=useState(''),[page,setPage]=useState(0);
 const [results,setResults]=useState({content:[],totalElements:0,totalPages:0});
 const [loading,setLoading]=useState(false),[error,setError]=useState(''),[expanded,setExpanded]=useState(false),[active,setActive]=useState(-1),[focused,setFocused]=useState(false);
 const handler=useRef(onError);handler.current=onError;
 const input=useRef(null),scope=useRef(workspaceId);scope.current=workspaceId;
 useEffect(()=>{setQuery('');setType('');setPage(0);setExpanded(false);setResults({content:[],totalElements:0,totalPages:0});},[workspaceId]);
 useEffect(()=>{
  let alive=true;setError('');setActive(-1);setResults({content:[],totalElements:0,totalPages:0});
  if(!workspaceId||(!query.trim()&&!type&&!expanded)){setLoading(false);return;}
  setLoading(true);
  const scopeId=workspaceId;
  const timer=setTimeout(async()=>{
   try{
    let data;
    if(demo){
     const tickets=workspaceTickets(demo,workspaceId).filter(t=>matchesKeywords(t,query)&&(!type||(t.ticketType||'TASK')===type));
     data={content:tickets.slice(page*8,page*8+8),totalElements:tickets.length,totalPages:Math.ceil(tickets.length/8)};
    }else{
     const params=new URLSearchParams({q:query,ticketType:type,page:String(page),size:'8'});
     if(!type)params.delete('ticketType');
     data=await request('/workspaces/'+workspaceId+'/tickets?'+params);
    }
    if(alive&&scope.current===scopeId)setResults(data);
   }catch(e){if(alive){setError(e.message);if(e.status===401)handler.current(e);}}
   finally{if(alive)setLoading(false);}
  },300);
  return()=>{alive=false;clearTimeout(timer)};
 },[query,type,page,workspaceId,demo,revision,expanded]);
 function choose(ticket){setFocused(false);setActive(-1);onSelect(ticket);}
 const show=(focused||expanded)&&!!(query.trim()||type||expanded);
 return <section className="workspace-search" aria-label="Search workspace tickets">
  <div className="workspace-search-bar">
   <Search size={20}/>
   <input ref={input} role="combobox" aria-label="Search all workspace tickets" aria-autocomplete="list" aria-expanded={show} aria-controls="ticket-search-results" aria-activedescendant={active>=0?'ticket-result-'+active:undefined} placeholder="Find tickets by keywords, description or type…" maxLength={200} value={query}
    onFocus={()=>setFocused(true)} onChange={e=>{setQuery(e.target.value);setPage(0);setFocused(true)}}
    onKeyDown={e=>{
     if(e.key==='Escape'){setFocused(false);setExpanded(false);setActive(-1);}
     if(e.key==='ArrowDown'){e.preventDefault();setFocused(true);setActive(i=>Math.min(i+1,results.content.length-1));}
     if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(0,i-1));}
     if(e.key==='Enter'){e.preventDefault();if(active>=0&&results.content[active])choose(results.content[active]);else{setExpanded(true);setFocused(true);}}
    }}/>
   {loading?<Loader2 size={17} className="spin"/>:query&&<button className="icon" aria-label="Clear workspace search" onClick={()=>{setQuery('');setPage(0);input.current?.focus()}}><X size={16}/></button>}
   <select aria-label="Search ticket type" value={type} onChange={e=>{setType(e.target.value);setPage(0);setFocused(true)}}><option value="">All ticket types</option>{Object.entries(ticketTypes).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select>
   <button className="search-browse" onClick={()=>{setExpanded(v=>!v);setFocused(false);setPage(0)}}>{expanded?'Close results':'Browse tickets'}</button>
  </div>
  {show&&<div className="workspace-search-results">
   <header><span>{loading?'Searching your workspace…':error?'Search unavailable':results.totalElements+' matching '+(results.totalElements===1?'ticket':'tickets')}</span><button className="icon" aria-label="Close search results" onClick={()=>{setFocused(false);setExpanded(false)}}><X size={16}/></button></header>
   {error?<p role="alert">{error}</p>:<><div id="ticket-search-results" role="listbox" aria-label="Ticket search results">
    {results.content.map((ticket,i)=><button role="option" aria-selected={i===active} id={'ticket-result-'+i} className="ticket-search-result" key={ticket.id} onClick={()=>choose(ticket)}>
      <span className={'ticket-type-badge type-'+(ticket.ticketType||'TASK').toLowerCase()}>{ticketTypes[ticket.ticketType||'TASK']}</span>
      <span className="result-body"><strong>{ticket.title}</strong><small>{ticket.description||'No description yet'}</small></span>
      <span className={'priority '+ticket.priority?.toLowerCase()}>{ticket.priority}</span>
    </button>)}
   </div>{!loading&&!results.content.length&&<div className="search-empty"><FileSearch size={23}/><p>No matching tickets. Try fewer keywords or a different type.</p></div>}
   {results.totalPages>1&&<footer><span>Page {page+1} of {results.totalPages}</span><button className="icon" disabled={page===0||loading} aria-label="Previous search page" onClick={()=>setPage(n=>n-1)}><ChevronLeft size={18}/></button><button className="icon" disabled={page+1>=results.totalPages||loading} aria-label="Next search page" onClick={()=>setPage(n=>n+1)}><ChevronRight size={18}/></button></footer>}</>}
  </div>}
 </section>;
}
