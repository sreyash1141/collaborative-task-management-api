import {test,expect} from '@playwright/test';
test('live search forwards keywords and members cannot change production status',async({page})=>{
 const queries=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const ticket={id:'ticket',projectId:'project',title:'Reset customer password',description:'Access restoration for support',status:'DONE',priority:'MEDIUM',ticketType:'SERVICE_REQUEST',deploymentState:'READY_FOR_PRODUCTION',warRoom:null};
 await page.route('**/api/**',async route=>{
  const url=new URL(route.request().url()),path=url.pathname;
  let body={};
  if(path.endsWith('/auth/login'))body={accessToken:'test-token'};
  else if(path.endsWith('/auth/me'))body={id:'member',displayName:'Member',email:'member@example.com'};
  else if(path==='/api/workspaces')body=[{id:'ws',name:'Support workspace',ownerId:'owner'}];
  else if(path.endsWith('/members'))body=[{userId:'member',role:'MEMBER'}];
  else if(path.endsWith('/projects'))body={content:[{id:'project',workspaceId:'ws',name:'Support',description:'Customer issues'}],totalPages:1,totalElements:1};
  else if(path.endsWith('/tasks'))body={content:[ticket],totalPages:1,totalElements:1};
  else if(path.endsWith('/war-rooms'))body=[];
  else if(path.endsWith('/deployments/summary'))body={totalTickets:1,notPlanned:0,readyForProduction:1,deployed:0};
  else if(path.endsWith('/tickets')){
   expect(route.request().headers().authorization).toBe('Bearer test-token');
   if(url.searchParams.has('q'))queries.push(url.searchParams.get('q'));
   body={content:[ticket],totalPages:1,totalElements:1};
  }
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('/');
 await page.getByLabel('Email address').fill('member@example.com');await page.getByLabel('Password',{exact:true}).fill('correct-password');
 await page.getByRole('button',{name:'Sign in to Orbit'}).click();
 const panel=page.getByRole('region',{name:'Production deployment dashboard'});
 await expect(panel).toContainText('Reset customer password');
 await expect(panel.getByRole('button',{name:'Mark deployed',exact:true})).toHaveCount(0);
 await page.keyboard.press('Control+k');
 await page.getByRole('dialog',{name:'Command palette'}).getByRole('button',{name:/Search workspace tickets/}).click();
 await expect(page.getByRole('combobox',{name:'Search all workspace tickets'})).toBeFocused();
 await page.getByRole('combobox',{name:'Search all workspace tickets'}).fill('password reset');
 await page.getByRole('option').filter({hasText:'Reset customer password'}).click();
 expect(queries).toContain('password reset');
 await expect(page.getByRole('dialog')).toBeVisible();
 await expect(page.getByRole('combobox',{name:'Production status',exact:true})).toHaveCount(0);
 await expect(page.getByText('Managed by owners and admins')).toBeVisible();
 expect(errors).toEqual([]);
});
