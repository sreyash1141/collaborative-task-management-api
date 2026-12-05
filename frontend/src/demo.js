export const statusLabels = {TODO:'To do',IN_PROGRESS:'In progress',DONE:'Complete'};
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
  const tasks=seed.map((s,i)=>({id:'task-'+i,projectId:'launch',title:s[0],status:s[1],priority:s[2],category:s[3],description:s[4],assigneeId:i%3===2?null:'demo-user',dueAt:null,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}));
  tasks.push({...tasks[0],id:'product-task',projectId:'product',title:'Audit the onboarding flow'});
  return {workspace,projects,tasks};
}
export function filterTasks(tasks,{q='',priority='ALL',assignee='ALL'}={}) {
  return tasks.filter(t=>t.title.toLowerCase().includes(q.toLowerCase())&&(priority==='ALL'||t.priority===priority)&&(assignee==='ALL'||(assignee==='UNASSIGNED'?!t.assigneeId:t.assigneeId===assignee)));
}
