export const ticketTypes = {
  TASK:'Task', STORY:'Story', JIRA:'Jira ticket', INCIDENT:'Incident',
  SERVICE_REQUEST:'Service request', CATALOGUE_TASK:'Catalogue task',
  CHANGE_REQUEST:'Change request', BUG:'Bug'
};
export const deploymentLabels = {
  NOT_PLANNED:'Not planned', READY_FOR_PRODUCTION:'Ready for production', DEPLOYED:'Deployed'
};
export function matchesKeywords(ticket,q='') {
  const words=q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text=[ticket.title,ticket.description,ticketTypes[ticket.ticketType||'TASK'],ticket.id].filter(Boolean).join(' ').toLowerCase();
  return words.every(word=>text.includes(word));
}
export function workspaceTickets(demo,workspaceId) {
  const projects=new Set(demo.projects.filter(p=>p.workspaceId===workspaceId).map(p=>p.id));
  return demo.tasks.filter(t=>projects.has(t.projectId));
}
export function productionSummary(tickets) {
  const result={totalTickets:tickets.length,notPlanned:0,readyForProduction:0,deployed:0};
  tickets.forEach(t=>{
    if(t.deploymentState==='DEPLOYED')result.deployed++;
    else if(t.deploymentState==='READY_FOR_PRODUCTION')result.readyForProduction++;
    else result.notPlanned++;
  });return result;
}
