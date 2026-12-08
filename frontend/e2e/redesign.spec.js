import {test, expect} from '@playwright/test';

test('landing sandbox responds to drag, list selection, reset and theme changes', async ({page}) => {
  const apiRequests=[];
  page.on('request', request=>{if(new URL(request.url()).pathname.startsWith('/api/'))apiRequests.push(request.url());});
  await page.goto('/');
  const sandbox=page.getByRole('region',{name:'Interactive sandbox'});
  const ticket=sandbox.locator('.board-ticket').filter({hasText:'Draft the release notes'});
  const destination=sandbox.getByRole('region',{name:'In progress column'});
  await expect(ticket).toHaveAttribute('draggable','true');
  const dataTransfer=await page.evaluateHandle(()=>new DataTransfer());
  try {
    await ticket.dispatchEvent('dragstart',{dataTransfer});
    await destination.dispatchEvent('dragover',{dataTransfer});
    await expect(destination).toHaveClass(/drop-target/);
    await destination.dispatchEvent('drop',{dataTransfer});
  } finally {
    await dataTransfer.dispose();
  }
  await expect(destination).toContainText('Draft the release notes');
  await sandbox.getByRole('button',{name:'List',exact:true}).click();
  await sandbox.getByRole('combobox',{name:'Move Draft the release notes'}).selectOption('DONE');
  await expect(sandbox.getByRole('progressbar')).toHaveAttribute('value','2');
  await sandbox.getByRole('button',{name:'Reset sandbox'}).click();
  await expect(sandbox.getByRole('progressbar')).toHaveAttribute('value','1');
  await page.getByRole('button',{name:'Dark theme'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-appearance','dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-appearance','dark');
  await page.screenshot({path:'test-results/redesign-landing-dark.png',fullPage:true});
  expect(apiRequests).toEqual([]);
});

test('mobile theme, accessible moves, filters, and command navigation', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/');
  await page.getByRole('button',{name:'Light theme'}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:'test-results/redesign-landing-mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Explore the demo'}).click();
  const todo=page.getByRole('region',{name:'To do column'});
  const progress=page.getByRole('region',{name:'In progress column'});
  await todo.getByRole('combobox',{name:'Move Write the homepage story'}).selectOption('IN_PROGRESS');
  await expect(progress.getByRole('heading',{name:'Write the homepage story'})).toBeVisible();
  await page.getByRole('combobox',{name:'Filter task status'}).selectOption('DONE');
  await expect(progress.getByRole('heading',{name:'Write the homepage story'})).toHaveCount(0);
  await page.getByRole('button',{name:'Reset',exact:true}).click();
  await page.getByRole('button',{name:'Open command palette'}).click();
  const palette=page.getByRole('dialog',{name:'Command palette'});
  await palette.getByRole('textbox',{name:'Find a command'}).fill('list view');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button',{name:'List',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({path:'test-results/redesign-ticket-mobile.png'});
  await page.keyboard.press('Escape');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({path:'test-results/redesign-workspace-mobile.png',fullPage:true});
});

test('live moves use the current ticket and refresh when the tab becomes visible', async ({page}) => {
  const ticket={id:'ticket',projectId:'project',title:'Triage checkout',description:'Original description',
    status:'TODO',priority:'LOW',ticketType:'INCIDENT',deploymentState:'NOT_PLANNED'};
  let saved, reads=0;
  await page.route('**/api/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    let body={};
    if(path.endsWith('/login'))body={accessToken:'test-token'};
    else if(path.endsWith('/me'))body={id:'member',displayName:'Member'};
    else if(path.endsWith('/workspaces'))body=[{id:'workspace',name:'Support'}];
    else if(path.endsWith('/members'))body=[{userId:'member',role:'MEMBER'}];
    else if(path.endsWith('/projects'))body={content:[{id:'project',name:'Checkout'}],totalPages:1};
    else if(path.endsWith('/tasks')){reads++;body={content:[{...ticket}],totalPages:1};}
    else if(path.endsWith('/tasks/ticket')){
      expect(route.request().headers().authorization).toBe('Bearer test-token');
      if(route.request().method()==='PUT'){
        saved=route.request().postDataJSON();
        Object.assign(ticket,saved);
        body=ticket;
      }else body={...ticket,description:'Latest server description'};
    }else if(path.endsWith('/war-rooms'))body=[];
    else if(path.endsWith('/tickets'))body={content:[],totalPages:0,totalElements:0};
    else if(path.endsWith('/deployments/summary'))body={totalTickets:1,notPlanned:1,readyForProduction:0,deployed:0};
    await route.fulfill({json:body});
  });
  await page.goto('/');
  await page.getByLabel('Email address').fill('member@example.com');
  await page.getByLabel('Password',{exact:true}).fill('sample-password');
  await page.getByRole('button',{name:'Sign in to Orbit'}).click();
  await page.getByRole('combobox',{name:'Move Triage checkout'}).selectOption('IN_PROGRESS');
  await expect(page.getByRole('region',{name:'In progress column'})).toContainText('Triage checkout');
  expect(saved).toMatchObject({status:'IN_PROGRESS',description:'Latest server description',ticketType:'INCIDENT'});
  expect(saved).not.toHaveProperty('deploymentState');
  const before=reads;
  ticket.title='Updated by a teammate';
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByRole('heading',{name:'Updated by a teammate'})).toBeVisible();
  expect(reads).toBeGreaterThan(before);
});
