'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.QUELVIXA_ANALYTICS=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const STORAGE_KEY='qv_usage_events_v1';
  const CONSENT_KEY='qv_analytics_consent_v1';
  const ID_KEY='qv_analytics_device_id_v1';
  const MAX_EVENTS=500;
  const MAX_AGE_MS=30*24*60*60*1000;
  const EVENTS=new Set(['screen_view','click','task_created','task_completed','task_deleted','goal_created','goal_deleted','assistant_message_sent','creator_artifact_created','creator_artifact_downloaded','notification_permission']);
  const SCREENS=new Set(['home','assistant','tasks','goals','creator','learning','business','settings','plans']);
  const CONTROLS=new Set(['installBtn','langBtn','send','addTask','enableNotifications','addGoal','studioCreate','studioDownload','exportBackup','importBackup','reset','clearUsageAnalytics','acceptRemoteAnalytics','rejectRemoteAnalytics','home','assistant','tasks','goals','creator','learning','business','settings','plans','deleteTask','deleteGoal','button']);
  function safeGet(key){try{return globalThis.localStorage.getItem(key)}catch(error){return null}}
  function readEvents(){
    try{
      const parsed=JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY)||'[]');
      if(!Array.isArray(parsed))return [];
      const cutoff=Date.now()-MAX_AGE_MS;
      return parsed.filter(item=>item&&Number.isFinite(item.at)&&item.at>=cutoff&&EVENTS.has(item.event)&&SCREENS.has(item.screen)).slice(-MAX_EVENTS);
    }catch(error){return []}
  }
  function getConsent(){const value=safeGet(CONSENT_KEY);return value==='granted'||value==='denied'?value:'unset'}
  function setConsent(value){
    if(value!=='granted'&&value!=='denied')return false;
    try{globalThis.localStorage.setItem(CONSENT_KEY,value);if(value==='denied')globalThis.localStorage.removeItem(ID_KEY);return true}catch(error){return false}
  }
  function getDistinctId(){
    try{
      const existing=globalThis.localStorage.getItem(ID_KEY);
      if(typeof existing==='string'&&/^qv-[a-zA-Z0-9_-]{8,100}$/.test(existing))return existing;
      let id='';
      if(globalThis.crypto&&typeof globalThis.crypto.randomUUID==='function')id='qv-'+globalThis.crypto.randomUUID();
      else id='qv-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,14);
      globalThis.localStorage.setItem(ID_KEY,id);
      return id;
    }catch(error){return null}
  }
  function sendRemote(item){
    if(getConsent()!=='granted'||typeof globalThis.fetch!=='function')return;
    const distinctId=getDistinctId();if(!distinctId)return;
    const payload={event:item.event,screen:item.screen,distinctId};
    if(item.control)payload.control=item.control;
    try{globalThis.fetch('/api/analytics/ingest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true,credentials:'same-origin'}).catch(()=>{});}catch(error){}
  }
  function track(event,screen,control){
    if(!EVENTS.has(event)||!SCREENS.has(screen))return false;
    try{
      const events=readEvents(),item={at:Date.now(),event:event,screen:screen};
      if(typeof control==='string'&&CONTROLS.has(control))item.control=control;
      events.push(item);
      globalThis.localStorage.setItem(STORAGE_KEY,JSON.stringify(events.slice(-MAX_EVENTS)));
      sendRemote(item);
      return true;
    }catch(error){return false}
  }
  function getSummary(){
    const events=readEvents(),byScreen=Object.create(null),byEvent=Object.create(null);
    for(const item of events){byScreen[item.screen]=(byScreen[item.screen]||0)+1;byEvent[item.event]=(byEvent[item.event]||0)+1;}
    return {total:events.length,pageViews:byEvent.screen_view||0,clicks:byEvent.click||0,byScreen:byScreen,byEvent:byEvent,lastEventAt:events.length?events[events.length-1].at:null};
  }
  function clear(){try{globalThis.localStorage.removeItem(STORAGE_KEY);return true}catch(error){return false}}
  return {track,getSummary,clear,getConsent,setConsent,storageKey:STORAGE_KEY};
});