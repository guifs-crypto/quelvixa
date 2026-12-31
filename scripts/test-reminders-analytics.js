'use strict';
const assert=require('node:assert/strict');
const reminders=require('../task-reminders.js');
const analytics=require('../usage-analytics.js');

const now=Date.now();
function localDateTime(timestamp){
  const local=new Date(timestamp-new Date(timestamp).getTimezoneOffset()*60_000);
  return local.toISOString().slice(0,16);
}
for(const minutes of [0,5,15,30]){
  const task=reminders.createTask('Study maths',localDateTime(now+60*60_000),String(minutes),now);
  assert.equal(task.text,'Study maths');
  assert.equal(task.reminderMinutes,minutes);
  assert.ok(Number.isFinite(Date.parse(task.createdAt)),'new tasks must retain their creation date for calendar indicators');
  assert.ok(Date.parse(task.dueAt)>now);
  if(minutes){
    const reminderAt=Date.parse(task.dueAt)-minutes*60_000;
    assert.equal(reminders.reminderTimestamp(task),reminderAt);
    assert.equal(reminders.isReminderDue(task,reminderAt),true);
    assert.equal(reminders.isReminderDue({...task,done:true},reminderAt),false);
    assert.equal(reminders.isReminderDue({...task,reminderSentAt:new Date().toISOString()},reminderAt),false);
  }else{
    assert.equal(reminders.reminderTimestamp(task),null);
  }
}
assert.equal(reminders.normalizeTask({text:'Legacy backup task',done:true},4).done,true);
assert.equal(reminders.normalizeTask({text:'Legacy backup task',done:true},4).reminderMinutes,0);
assert.throws(()=>reminders.createTask('Late task',localDateTime(now-60_000),'0',now),/PAST_DUE/);
assert.throws(()=>reminders.createTask('No time task','','5',now),/REMINDER_REQUIRES_DATE/);
assert.throws(()=>reminders.createTask('Invalid reminder',localDateTime(now+60*60_000),'20',now),/INVALID_REMINDER/);
assert.equal(reminders.reminderTimestamp({...reminders.createTask('Bad date',localDateTime(now+60*60_000),'5',now),dueAt:'not-a-date'}),null);

const values=new Map();
globalThis.localStorage={
  getItem:key=>values.has(key)?values.get(key):null,
  setItem:(key,value)=>values.set(key,String(value)),
  removeItem:key=>values.delete(key)
};
assert.equal(analytics.track('screen_view','home'),true);
assert.equal(analytics.track('click','tasks','addTask'),true);
assert.equal(analytics.track('click','tasks','MyPrivateTaskTitle'),true);
assert.equal(analytics.track('task_created','tasks'),true);
assert.equal(analytics.track('unknown_event','tasks'),false);
assert.equal(analytics.track('click','unknown_screen','addTask'),false);
assert.equal(analytics.track('click','tasks','A personal task title'),true);
const summary=analytics.getSummary();
assert.equal(summary.total,5);
assert.equal(summary.pageViews,1);
assert.equal(summary.clicks,3);
assert.equal(summary.byScreen.tasks,4);
const raw=values.get(analytics.storageKey);
assert.equal(raw.includes('Study maths'),false);
assert.equal(raw.includes('A personal task title'),false);
assert.equal(analytics.clear(),true);
assert.equal(analytics.getSummary().total,0);
assert.equal(analytics.getConsent(),'unset');
const remoteCalls=[];
globalThis.fetch=(url,options)=>{remoteCalls.push({url,options});return Promise.resolve({ok:true,status:202})};
assert.equal(analytics.setConsent('denied'),true);
assert.equal(analytics.track('click','tasks','addTask'),true);
assert.equal(remoteCalls.length,0);
assert.equal(analytics.setConsent('granted'),true);
assert.equal(analytics.track('click','tasks','addTask'),true);
assert.equal(remoteCalls.length,1);
assert.equal(remoteCalls[0].url,'/api/analytics/ingest');
const sent=JSON.parse(remoteCalls[0].options.body);
assert.equal(sent.event,'click');
assert.equal(sent.screen,'tasks');
assert.equal(sent.control,'addTask');
assert.match(sent.distinctId,/^qv-[a-zA-Z0-9_-]{8,100}$/);
assert.equal(analytics.track('click','tasks','A private task title'),true);
assert.equal(remoteCalls.length,2);
const sanitized=JSON.parse(remoteCalls[1].options.body);
assert.equal(sanitized.control,undefined);
assert.equal(remoteCalls[1].options.body.includes('A private task title'),false);
assert.equal(remoteCalls[1].options.body.includes('MyPrivateTaskTitle'),false);
assert.equal(analytics.setConsent('unset'),false);
assert.equal(analytics.setConsent('denied'),true);
assert.equal(analytics.getConsent(),'denied');

console.log('QUELVIXA reminder and local analytics tests passed: 0/5/15/30-minute options, due-date validation, completed/sent reminder suppression, backup compatibility, local-only defaults, explicit opt-in, opt-out and no free-text remote payloads.');
