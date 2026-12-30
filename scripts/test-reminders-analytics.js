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
assert.equal(analytics.track('task_created','tasks'),true);
assert.equal(analytics.track('unknown_event','tasks'),false);
assert.equal(analytics.track('click','unknown_screen','addTask'),false);
assert.equal(analytics.track('click','tasks','A personal task title'),true);
const summary=analytics.getSummary();
assert.equal(summary.total,4);
assert.equal(summary.pageViews,1);
assert.equal(summary.clicks,2);
assert.equal(summary.byScreen.tasks,3);
const raw=values.get(analytics.storageKey);
assert.equal(raw.includes('Study maths'),false);
assert.equal(raw.includes('A personal task title'),false);
assert.equal(analytics.clear(),true);
assert.equal(analytics.getSummary().total,0);

console.log('QUELVIXA reminder and local analytics tests passed: 0/5/15/30-minute options, time validation, completed/sent reminders, legacy backup compatibility, allow-listed local events, summary and clear.');
