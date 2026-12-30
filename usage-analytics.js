'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.QUELVIXA_ANALYTICS=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const STORAGE_KEY='qv_usage_events_v1';
  const MAX_EVENTS=500;
  const MAX_AGE_MS=30*24*60*60*1000;
  const EVENTS=new Set(['screen_view','click','task_created','task_completed','task_deleted','goal_created','notification_permission']);
  const SCREENS=new Set(['home','assistant','tasks','goals','creator','learning','business','settings','plans']);
  function readEvents(){
    try{
      const parsed=JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY)||'[]');
      if(!Array.isArray(parsed))return [];
      const cutoff=Date.now()-MAX_AGE_MS;
      return parsed.filter(item=>item&&Number.isFinite(item.at)&&item.at>=cutoff&&EVENTS.has(item.event)&&SCREENS.has(item.screen)).slice(-MAX_EVENTS);
    }catch(error){return []}
  }
  function track(event,screen,control){
    if(!EVENTS.has(event)||!SCREENS.has(screen))return false;
    try{
      const events=readEvents(),item={at:Date.now(),event:event,screen:screen};
      if(typeof control==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(control))item.control=control;
      events.push(item);
      globalThis.localStorage.setItem(STORAGE_KEY,JSON.stringify(events.slice(-MAX_EVENTS)));
      return true;
    }catch(error){return false}
  }
  function getSummary(){
    const events=readEvents(),byScreen=Object.create(null),byEvent=Object.create(null);
    for(const item of events){
      byScreen[item.screen]=(byScreen[item.screen]||0)+1;
      byEvent[item.event]=(byEvent[item.event]||0)+1;
    }
    return {total:events.length,pageViews:byEvent.screen_view||0,clicks:byEvent.click||0,byScreen:byScreen,byEvent:byEvent,lastEventAt:events.length?events[events.length-1].at:null};
  }
  function clear(){
    try{globalThis.localStorage.removeItem(STORAGE_KEY);return true}catch(error){return false}
  }
  return {track,getSummary,clear,storageKey:STORAGE_KEY};
});
