'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.QUELVIXA_REMINDERS=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const ALLOWED_REMINDERS=[0,5,15,30];
  function makeId(){
    try{if(globalThis.crypto&&typeof globalThis.crypto.randomUUID==='function')return 'qvt-'+globalThis.crypto.randomUUID()}catch(error){}
    return 'qvt-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
  }
  function validIso(value){
    if(typeof value!=='string'||!value)return '';
    const time=Date.parse(value);
    return Number.isFinite(time)?new Date(time).toISOString():'';
  }
  function normalizeTask(item,index){
    if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.text!=='string'||!item.text.trim())return null;
    const minutes=Number(item.reminderMinutes);
    return {
      id:typeof item.id==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(item.id)?item.id:'legacy-'+String(index),
      text:item.text.trim().slice(0,160),
      done:Boolean(item.done),
      dueAt:validIso(item.dueAt),
      createdAt:validIso(item.createdAt),
      reminderMinutes:Number.isInteger(minutes)&&ALLOWED_REMINDERS.includes(minutes)?minutes:0,
      reminderSentAt:validIso(item.reminderSentAt)
    };
  }
  function createTask(text,localDateTime,reminderValue,now){
    const value=String(text==null?'':text).trim().slice(0,160);
    if(!value)throw new Error('EMPTY_TASK');
    const minutes=Number(reminderValue);
    if(!Number.isInteger(minutes)||!ALLOWED_REMINDERS.includes(minutes))throw new Error('INVALID_REMINDER');
    let dueAt='';
    if(localDateTime){
      const timestamp=new Date(localDateTime).getTime();
      if(!Number.isFinite(timestamp))throw new Error('INVALID_DATE');
      if(timestamp<=Number(now||Date.now()))throw new Error('PAST_DUE');
      dueAt=new Date(timestamp).toISOString();
    }else if(minutes>0)throw new Error('REMINDER_REQUIRES_DATE');
    return {id:makeId(),text:value,done:false,dueAt,createdAt:new Date(Number(now||Date.now())).toISOString(),reminderMinutes:minutes,reminderSentAt:''};
  }
  function reminderTimestamp(task){
    if(!task||task.done||!task.dueAt||!ALLOWED_REMINDERS.includes(Number(task.reminderMinutes))||Number(task.reminderMinutes)<=0||task.reminderSentAt)return null;
    const due=Date.parse(task.dueAt);
    return Number.isFinite(due)?due-Number(task.reminderMinutes)*60_000:null;
  }
  function isReminderDue(task,now){
    const current=Number(now||Date.now());
    const at=reminderTimestamp(task);
    const due=task&&task.dueAt?Date.parse(task.dueAt):NaN;
    return at!==null&&Number.isFinite(due)&&due>current&&at<=current&&!task.reminderSentAt&&!task.done;
  }
  return {ALLOWED_REMINDERS,normalizeTask,createTask,reminderTimestamp,isReminderDue,validIso};
});
