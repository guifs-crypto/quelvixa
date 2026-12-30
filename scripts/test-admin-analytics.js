'use strict';
const assert=require('node:assert/strict');
const core=require('../analytics-core.js');

const valid={event:'click',screen:'tasks',distinctId:'qv-550e8400-e29b-41d4-a716-446655440000',control:'addTask'};
assert.deepEqual(core.normalizeEvent(valid),valid);
assert.equal(core.normalizeEvent({...valid,event:'task title typed by user'}),null);
assert.equal(core.normalizeEvent({...valid,screen:'private-notes'}),null);
assert.equal(core.normalizeEvent({...valid,distinctId:'real-name@example.com'}),null);
assert.equal(core.normalizeEvent({...valid,control:'My private task title'}).control,null);
assert.equal(core.normalizeEvent({...valid,control:'studioCreate'}).control,'studioCreate');
assert.equal(core.normalizeEvent({...valid,control:'privateTask123'}).control,null);
assert.equal(core.normalizeEvent({...valid,unexpected:'private data'}).unexpected,undefined);

assert.equal(core.getRegion(undefined),'eu');
assert.equal(core.getRegion('EU'),'eu');
assert.equal(core.getRegion('us'),'us');
assert.equal(core.getRegion('unknown'),null);

const event=core.normalizeEvent(valid);
const eventUuid='019b7f4a-9c2d-7a41-8a11-223344556677';
const eventTime='2026-12-30T12:00:00.000Z';
const payload=core.buildCapturePayload(event,eventUuid,eventTime);
assert.equal(payload.created_at,eventTime);
assert.equal(payload.batch.length,1);
assert.equal(payload.batch[0].event,'click');
assert.equal(payload.batch[0].uuid,eventUuid);
assert.equal(payload.batch[0].distinct_id,valid.distinctId);
assert.equal(payload.batch[0].timestamp,eventTime);
assert.equal(payload.batch[0].options.process_person_profile,false);
assert.equal(payload.batch[0].properties.screen,'tasks');
assert.equal(payload.batch[0].properties.control,'addTask');
assert.equal(payload.batch[0].properties.$geoip_disable,true);
assert.equal(JSON.stringify(payload).includes('api_key'),false);
assert.throws(()=>core.buildCapturePayload(event,'not-a-uuid',eventTime),/INVALID_ANALYTICS_EVENT/);

assert.match(core.QUERIES.metrics,/uniqExactIf/);
assert.match(core.QUERIES.daily,/GROUP BY day/);
assert.match(core.QUERIES.screens,/properties\.screen/);
assert.match(core.QUERIES.controls,/properties\.control/);
const rows=core.rowsFromQueryResponse({results:[[1,2],[3,4]]});
assert.deepEqual(rows,[[1,2],[3,4]]);
assert.deepEqual(core.rowsFromQueryResponse({results:'not-an-array'}),[]);
assert.deepEqual(core.metricsFromRows([[1,7,30,100,20,40,8,5,2,4,1,6,3,2]]),{
 dailyActive:1,weeklyActive:7,monthlyActive:30,events:100,pageViews:20,clicks:40,tasksCreated:8,tasksCompleted:5,tasksDeleted:2,goalsCreated:4,goalsDeleted:1,assistantMessages:6,studioCreated:3,studioDownloaded:2
});
assert.deepEqual(core.metricsFromRows([]),{
 dailyActive:0,weeklyActive:0,monthlyActive:0,events:0,pageViews:0,clicks:0,tasksCreated:0,tasksCompleted:0,tasksDeleted:0,goalsCreated:0,goalsDeleted:0,assistantMessages:0,studioCreated:0,studioDownloaded:0
});

console.log('QUELVIXA central analytics core tests passed: allow-listed event validation, pseudonymous ID format, control sanitization, EU/US region validation, PostHog Capture v1 envelope and privacy options, fixed dashboard queries and response normalization.');
