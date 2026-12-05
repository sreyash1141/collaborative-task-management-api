import {test,expect} from '@playwright/test';
test('demo board, search, create, edit, delete and workspace creation',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await page.screenshot({path:'test-results/orbit-signin.png',fullPage:true});
 await page.getByRole('button',{name:'Explore the demo'}).click();
 await expect(page.getByRole('heading',{name:'Website launch.'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Map the new site architecture'})).toBeVisible();
 await page.screenshot({path:'test-results/orbit-desktop.png',fullPage:true});
 await page.getByRole('textbox',{name:'Search tasks'}).fill('homepage');
 await expect(page.getByRole('heading',{name:'Write the homepage story'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Build the component library'})).toHaveCount(0);
 await page.getByRole('button',{name:'Reset',exact:true}).click();
 await page.getByRole('button',{name:'New task',exact:true}).click();
 await page.getByLabel('Task title').fill('Ship the polished UI');
 await page.getByLabel('Description',{exact:true}).fill('Validate the user experience');
 await page.getByRole('button',{name:'Create task',exact:true}).click();
 await page.getByRole('heading',{name:'Ship the polished UI'}).click();
 await page.getByRole('combobox',{name:'Status',exact:true}).selectOption('DONE');
 await page.getByRole('button',{name:'Save changes'}).click();
 const complete=page.locator('.column').filter({has:page.getByRole('heading',{name:'Complete',exact:true})});
 await expect(complete.getByRole('heading',{name:'Ship the polished UI'})).toBeVisible();
 await complete.getByRole('heading',{name:'Ship the polished UI'}).click();
 await page.getByRole('button',{name:'Delete task',exact:true}).click();
 await page.getByRole('button',{name:'Delete task',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Ship the polished UI'})).toHaveCount(0);
 await page.getByRole('button',{name:'Create workspace',exact:true}).click();
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('New studio');
 await page.getByRole('button',{name:'Create',exact:true}).click();
 await expect(page.getByRole('heading',{name:'A fresh start.'})).toBeVisible();
 await page.getByRole('button',{name:'New project',exact:true}).click();
 await page.getByRole('textbox',{name:'Name',exact:true}).fill('Fresh project');
 await page.getByRole('button',{name:'Create',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Fresh project.'})).toBeVisible();
 expect(errors).toEqual([]);
});
test('mobile navigation and responsive layout',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/');await page.getByRole('button',{name:'Explore the demo'}).click();
 await expect(page.getByRole('heading',{name:'Website launch.'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/orbit-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Open navigation'}).click();
 await page.getByRole('button',{name:'Product experience',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Product experience.'})).toBeVisible();
});
test('live sign in uses bearer auth and surfaces failures',async({page})=>{
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  let body={};let status=200;
  if(path.endsWith('/auth/login'))body={accessToken:'test-token'};
  else if(path.endsWith('/auth/me')){expect(route.request().headers().authorization).toBe('Bearer test-token');body={id:'real-user',displayName:'Test User',email:'test@example.com'};}
  else if(path==='/api/workspaces')body=[{id:'real-workspace',name:'Real workspace',ownerId:'real-user'}];
  else if(path.endsWith('/members'))body=[{userId:'real-user',role:'OWNER'}];
  else if(path.endsWith('/war-rooms'))body=[];
  else if(path.endsWith('/tickets'))body={content:[],totalPages:0,totalElements:0};
  else if(path.endsWith('/deployments/summary'))body={totalTickets:0,notPlanned:0,readyForProduction:0,deployed:0};
  else if(path.includes('/projects')){status=503;body={detail:'Service temporarily unavailable'};}
  await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.goto('/');await page.getByLabel('Email address').fill('test@example.com');
 await page.getByLabel('Password',{exact:true}).fill('correct-password');
 await page.getByRole('button',{name:'Sign in to Orbit'}).click();
 await expect(page.getByRole('alert')).toContainText('Service temporarily unavailable');
 await expect(page.getByText('Demo mode',{exact:true})).toHaveCount(0);
});
