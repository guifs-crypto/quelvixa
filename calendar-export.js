'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.QUELVIXA_CALENDAR=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  function escapeText(value){
    return String(value==null?'':value).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
  }
  function utcStamp(value){
    const date=new Date(value);
    if(!Number.isFinite(date.getTime()))throw new Error('INVALID_DATE');
    return date.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  }
  function createGoogleCalendarUrl(task){
    if(!task||typeof task!=='object'||!task.dueAt||!String(task.text||'').trim())throw new Error('INVALID_TASK');
    const start=Date.parse(task.dueAt);
    if(!Number.isFinite(start))throw new Error('INVALID_DATE');
    const end=start+30*60_000;
    const dates=utcStamp(start)+'/'+utcStamp(end);
    const params=new URLSearchParams({action:'TEMPLATE',text:String(task.text).trim(),dates});
    return 'https://calendar.google.com/calendar/render?'+params.toString();
  }
  function createIcs(task){
    if(!task||typeof task!=='object'||!task.dueAt||!String(task.text||'').trim())throw new Error('INVALID_TASK');
    const start=Date.parse(task.dueAt);
    if(!Number.isFinite(start))throw new Error('INVALID_DATE');
    const end=start+30*60_000;
    const uid=String(task.id||'quelvixa-task').replace(/[^a-zA-Z0-9._-]/g,'').slice(0,100)||'quelvixa-task';
    const lines=[
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//QUELVIXA//Task Calendar//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:'+uid+'@quelvixa',
      'DTSTAMP:'+utcStamp(Date.now()),
      'DTSTART:'+utcStamp(start),
      'DTEND:'+utcStamp(end),
      'SUMMARY:'+escapeText(task.text),
      'END:VEVENT',
      'END:VCALENDAR',
      ''
    ];
    return lines.join('\r\n');
  }
  return {createIcs,createGoogleCalendarUrl,escapeText,utcStamp};
});
