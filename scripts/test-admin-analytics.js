'use strict';
const assert=require('node:assert/strict');
const core=require('../analytics-core.js');

const valid={event:'click',screen:'tasks',distinctId:'qv-device-1234567890',control:'addTask'};
assert.deepEqual(core.normalizeEvent(valid),valid);
assert.equal(core.normalizeEvent({...valid,event:'task title typed by user'}),null);
assert.equal(core.normalizeEvent({...valid,screen:'private-notes'}),null);
assert.equal(core.normalizeEvent({...valid,distinctId:'real-name@example.com'}),null);
assert.equal(core.normalizeEvent({...valid,control:'My private task title'}),null);
assert.equal(core.normalizeEvent({...valid,unexpected:'private data'}).unexpected,undefined);

assert.equal(core.getRegion(undefined),'eu');
assert.equal(core.getRegion('EU'),'eu');
assert.equal(core.getRegion('us'),'us');
assert.equal(core.getRegion('unknown'),null);

const event=core.normalizeEvent(valid);
const payload=core.buildCapturePayload(event,'phc_test_project_token');
assert.equal(payload.event,'click');
assert.equal(payload.distinct_id,valid.distinctId);
assert.equal(payload.api_key,'phc_test_project_token');
assert.equal(payload.properties.screen,'tasks');
assert.equal(payload.properties.control,'addTask');
assert.equal(payload.properties.$geoip_disable,true);
assert.equal(payload.properties.$process_person_profile,false);
assert.throws(()=>core.buildCapturePayload(event,''),/ANALYTICS_NOT_CONFIGURED/);

assert.match(core.QUERIES.metrics,/uniqExactIf/);
assert.match(core.QUERIES.daily,/GROUP BY day/);
assert.match(core.QUERIES.screens,/properties\.screen/);
assert.match(core.QUERIES.controls,/properties\.control/);
const rows=core.rowsFromQueryResponse({results:[[1,2],[3,4]]});
assert.deepEqual(rows,[[1,2],[3,4]]);
assert.deepEqual(core.rowsFromQueryResponse({results:'not-an-array'}),[]);
assert.deepEqual(core.metricsFromRows([[1,7,30,100,20,40,8,5]]),{
 dailyActive:1,weeklyActive:7,monthlyActive:30,events:100,pageViews:20,clicks:40,tasksCreated:8,tasksCompleted:5
});
assert.deepEqual(core.metricsFromRows([]),{
 dailyActive:0,weeklyActive:0,monthlyActive:0,events:0,pageViews:0,clicks:0,tasksCreated:0,tasksCompleted:0
});

console.log('QUELVIXA central analytics core tests passed: allow-listed event validation, pseudonymous ID format, control sanitization, EU/US region validation, PostHog payload privacy properties, fixed dashboard queries and response normalization.');
