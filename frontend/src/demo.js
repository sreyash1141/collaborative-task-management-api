export const statusLabels = {TODO:'To do',IN_PROGRESS:'In progress',DONE:'Complete'};
import {matchesKeywords} from './ticket-model.js';
export function demoData() {
  const workspace={id:'demo-workspace',name:'Studio workspace',ownerId:'demo-user'};
  const projects=[
    {id:'launch',workspaceId:workspace.id,name:'Website launch',description:'A thoughtful new home for everything we do.'},
    {id:'product',workspaceId:workspace.id,name:'Product experience',description:'Small details. Meaningful improvements.'},
    {id:'brand',workspaceId:workspace.id,name:'Brand system',description:'Make every touchpoint feel like us.'}
  ];
  const seed=[
    ['Map the new site architecture','TODO','HIGH','Strategy','Outline the pages and journeys that matter most.'],
    ['Write the homepage story','TODO','MEDIUM','Content','Give our visitors a clear reason to stay.'],
    ['Explore motion directions','TODO','LOW','Design','Subtle transitions that bring the interface to life.'],
    ['Build the component library','IN_PROGRESS','HIGH','Development','Reusable foundations for a consistent experience.'],
    ['Polish the landing page','IN_PROGRESS','MEDIUM','Design','Refine spacing, contrast, and those final details.'],
    ['Review mobile navigation','IN_PROGRESS','HIGH','Experience','Make moving through the site effortless.'],
    ['Kick off the project','DONE','MEDIUM','Planning','Align on the vision, scope, and milestones.'],
    ['Gather visual references','DONE','LOW','Research','Find a direction that feels unmistakably ours.']
  ];
  const types=['STORY','STORY','TASK','CHANGE_REQUEST','BUG','INCIDENT','CATALOGUE_TASK','SERVICE_REQUEST'];
  const tasks=seed.map((s,i)=>({id:'task-'+i,projectId:'launch',title:s[0],status:s[1],priority:s[2],category:s[3],description:s[4],ticketType:types[i],deploymentState:i===6?'READY_FOR_PRODUCTION':i===7?'DEPLOYED':'NOT_PLANNED',deployedAt:i===7?new Date().toISOString():null,assigneeId:i%3===2?null:'demo-user',dueAt:null,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}));
  const release = new Date();
  release.setHours(14, 0, 0, 0);
  tasks[6].deploymentStartAt = release.toISOString();
  release.setHours(16);
  tasks[6].deploymentEndAt = release.toISOString();
  tasks.push({...tasks[0],id:'product-task',projectId:'product',title:'Audit the onboarding flow'});
  return {workspace,projects,tasks};
}
export function filterTasks(tasks,{q='',priority='ALL',assignee='ALL'}={}) {
  return tasks.filter(t=>matchesKeywords(t,q)&&(priority==='ALL'||t.priority===priority)&&(assignee==='ALL'||(assignee==='UNASSIGNED'?!t.assigneeId:t.assigneeId===assignee)));
}
