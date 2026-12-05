import test from 'node:test';
import assert from 'node:assert/strict';
import {demoData,filterTasks} from './demo.js';
test('demo starts fresh and filters combine',()=>{
 const a=demoData(); const b=demoData(); a.tasks[0].title='Changed';
 assert.notEqual(a.tasks[0].title,b.tasks[0].title);
 assert.equal(filterTasks(b.tasks,{q:'component',priority:'HIGH'}).length,1);
 assert.equal(filterTasks(b.tasks,{q:'component',priority:'LOW'}).length,0);
 assert.ok(filterTasks(b.tasks,{assignee:'UNASSIGNED'}).every(t=>!t.assigneeId));
});
