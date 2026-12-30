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
      const valid=/^qv-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      const existing=globalThis.localStorage.getItem(ID_KEY);
      if(typeof existing==='string'&&valid.test(existing))return existing;
      const cryptoApi=globalThis.crypto;
      if(!cryptoApi)return null;
      let uuid='';
      if(typeof cryptoApi.randomUUID==='function'){
        uuid=cryptoApi.randomUUID();
      }else if(typeof cryptoApi.getRandomValues==='function'){
        const bytes=new Uint8Array(16);cryptoApi.getRandomValues(bytes);
        bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
        const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
        uuid=hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20);
      }else return null;
      const id='qv-'+uuid.toLowerCase();
      if(!valid.test(id))return null;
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