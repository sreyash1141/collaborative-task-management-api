import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesKeywords,productionSummary,workspaceTickets} from './ticket-model.js';

test('keywords combine across titles descriptions types and IDs as literal text',()=>{
 const ticket={id:'ticket-1',title:'Payment API',description:'Checkout 100% degraded',ticketType:'INCIDENT'};
 assert.equal(matchesKeywords(ticket,'checkout incident'),true);
 assert.equal(matchesKeywords(ticket,'100%'),true);
 assert.equal(matchesKeywords(ticket,'ticket-1'),true);
 assert.equal(matchesKeywords(ticket,'checkout missing'),false);
 assert.equal(matchesKeywords({title:'Access',ticketType:'SERVICE_REQUEST'},'service request'),true);
});
test('summary partitions all tickets and workspace data stays scoped',()=>{
 const demo={projects:[{id:'p',workspaceId:'w'},{id:'other',workspaceId:'outside'}],tasks:[
 {id:'1',projectId:'p',deploymentState:'READY_FOR_PRODUCTION'},
 {id:'2',projectId:'p',deploymentState:'DEPLOYED'},
 {id:'3',projectId:'p'},
 {id:'4',projectId:'other',deploymentState:'DEPLOYED'}]};
 assert.deepEqual(productionSummary(workspaceTickets(demo,'w')),{totalTickets:3,notPlanned:1,readyForProduction:1,deployed:1});
 assert.deepEqual(productionSummary([]),{totalTickets:0,notPlanned:0,readyForProduction:0,deployed:0});
});
