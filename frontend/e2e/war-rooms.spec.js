import {test,expect} from '@playwright/test';
test('members can join the shared room and polling removes resolved rooms',async({page})=>{
 await page.clock.install();
 const meeting='https://meet.jit.si/OrbitWarRoom-11111111-1111-4111-8111-111111111111';
 let active=true;
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  let body={};
  if(path.endsWith('/auth/login'))body={accessToken:'test-token'};
  else if(path.endsWith('/auth/me'))body={id:'user',displayName:'Test User',email:'test@example.com'};
  else if(path==='/api/workspaces')body=[{id:'ws',name:'Team',ownerId:'user'}];
  else if(path.endsWith('/members'))body=[{userId:'user',role:'MEMBER'}];
  else if(path.endsWith('/projects'))body={content:[],totalPages:0};
  else if(path.endsWith('/tickets'))body={content:[],totalPages:0,totalElements:0};
  else if(path.endsWith('/deployments/summary'))body={totalTickets:0,notPlanned:0,readyForProduction:0,deployed:0};
  else if(path.endsWith('/war-rooms')){
   expect(route.request().headers().authorization).toBe('Bearer test-token');
   body=active?[{id:'task',projectId:'project',title:'Production incident',status:'TODO',priority:'HIGH',warRoom:{id:'room',state:'ACTIVE',joinUrl:meeting}}]:[];
  }
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('/');
 await page.getByLabel('Email address').fill('test@example.com');
 await page.getByLabel('Password',{exact:true}).fill('correct-password');
 await page.getByRole('button',{name:'Sign in to Orbit'}).click();
 const panel=page.getByRole('region',{name:'Active war rooms'});
 await expect(panel).toContainText('Production incident');
 const join=panel.getByRole('link',{name:'Join war room'});
 await expect(join).toHaveAttribute('href',meeting);
 await expect(join).toHaveAttribute('target','_blank');
 active=false;
 await page.clock.fastForward(11000);
 await expect(panel).toHaveCount(0);
});
