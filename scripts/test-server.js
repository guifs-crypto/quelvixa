'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const net=require('node:net');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
async function getFreePort(){const probe=net.createServer();await new Promise((resolve,reject)=>{probe.once('error',reject);probe.listen(0,'127.0.0.1',resolve)});const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));return port}
function waitForServer(child,port){return new Promise((resolve,reject)=>{let output='';const timeout=setTimeout(()=>reject(new Error('Server startup timed out. '+output)),8000);child.stdout.on('data',chunk=>{output+=chunk.toString();if(output.includes('QUELVIXA running on port '+port)){clearTimeout(timeout);resolve()}});child.stderr.on('data',chunk=>{output+=chunk.toString()});child.once('error',error=>{clearTimeout(timeout);reject(error)});child.once('exit',code=>{if(code!==null){clearTimeout(timeout);reject(new Error('Server exited early: '+code+'. '+output))}})})}
async function main(){
 const port=await getFreePort();
 const child=spawn(process.execPath,[path.join(root,'server.js')],{cwd:root,env:{...process.env,PORT:String(port),AI_API_KEY:'',AI_API_URL:'',AI_MODEL:'',ANALYTICS_ENABLED:'',POSTHOG_PROJECT_TOKEN:'',POSTHOG_PROJECT_ID:'',POSTHOG_PERSONAL_API_KEY:'',ADMIN_PASSWORD:'test-only-password-12345678901234567890'},stdio:['ignore','pipe','pipe']});
 try{
  await waitForServer(child,port);const base='http://127.0.0.1:'+port;
  const health=await fetch(base+'/healthz');assert.equal(health.status,200);assert.deepEqual(await health.json(),{status:'ok',service:'QUELVIXA'});
  const page=await fetch(base+'/');assert.equal(page.status,200);assert.match(page.headers.get('content-type'),/text\/html/);assert.match(await page.text(),/QUELVIXA/);
  const adminPage=await fetch(base+'/admin');assert.equal(adminPage.status,200);const adminHtml=await adminPage.text();assert.match(adminHtml,/PAINEL PRIVADO DE ADMINISTRAÇÃO/);assert.match(adminHtml,/noindex,nofollow/);assert.equal(adminPage.headers.get('cache-control'),'no-store');
  const adminData=await fetch(base+'/api/admin/analytics');assert.equal(adminData.status,401);assert.equal((await adminData.json()).code,'ADMIN_AUTH_REQUIRED');
  const badAdminLogin=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'wrong-password'})});assert.equal(badAdminLogin.status,401);assert.equal((await badAdminLogin.json()).code,'ADMIN_LOGIN_FAILED');
  const adminLogin=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'test-only-password-12345678901234567890'})});assert.equal(adminLogin.status,200);const cookie=(adminLogin.headers.get('set-cookie')||'').split(';')[0];assert.match(cookie,/^qv_admin_session=[a-f0-9]{64}$/);assert.match(adminLogin.headers.get('set-cookie'),/HttpOnly/);assert.match(adminLogin.headers.get('set-cookie'),/Secure/);assert.match(adminLogin.headers.get('set-cookie'),/SameSite=Strict/);
  const authorizedButUnconfigured=await fetch(base+'/api/admin/analytics',{headers:{Cookie:cookie}});assert.equal(authorizedButUnconfigured.status,503);assert.equal((await authorizedButUnconfigured.json()).code,'ANALYTICS_NOT_CONFIGURED');
  for(let i=0;i<3;i++){const attempt=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'another-wrong-password'})});assert.equal(attempt.status,401);assert.equal((await attempt.json()).code,'ADMIN_LOGIN_FAILED')}
  const blockedAdminLogin=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'another-wrong-password'})});assert.equal(blockedAdminLogin.status,429);assert.equal((await blockedAdminLogin.json()).code,'ADMIN_RATE_LIMITED');
  await fetch(base+'/api/admin/logout',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:'{}'});const loggedOut=await fetch(base+'/api/admin/analytics',{headers:{Cookie:cookie}});assert.equal(loggedOut.status,401);
  const validAnalytics={event:'screen_view',screen:'home',distinctId:'qv-550e8400-e29b-41d4-a716-446655440000'};
  const disabledAnalytics=await fetch(base+'/api/analytics/ingest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(validAnalytics)});assert.equal(disabledAnalytics.status,503);assert.equal((await disabledAnalytics.json()).code,'ANALYTICS_NOT_CONFIGURED');
  const invalidAnalytics=await fetch(base+'/api/analytics/ingest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...validAnalytics,event:'private text supplied by user'})});assert.equal(invalidAnalytics.status,400);assert.equal((await invalidAnalytics.json()).code,'INVALID_ANALYTICS_EVENT');
  let rateLimited=false;for(let i=0;i<122;i++){const response=await fetch(base+'/api/analytics/ingest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(validAnalytics)});if(response.status===429){rateLimited=true;break}assert.equal(response.status,503)}assert.equal(rateLimited,true);
  const manifest=await fetch(base+'/manifest.webmanifest');assert.equal(manifest.status,200);assert.match(manifest.headers.get('content-type'),/manifest\+json/);
  const icon=await fetch(base+'/icon.svg');assert.equal(icon.status,200);assert.match(icon.headers.get('content-type'),/image\/svg\+xml/);
  const icon192=await fetch(base+'/icon-192.png');assert.equal(icon192.status,200);assert.match(icon192.headers.get('content-type'),/image\/png/);
  const icon512=await fetch(base+'/icon-512.png');assert.equal(icon512.status,200);assert.match(icon512.headers.get('content-type'),/image\/png/);
  const studio=await fetch(base+'/creator-studio.js');assert.equal(studio.status,200);assert.match(studio.headers.get('content-type'),/javascript/);assert.match(await studio.text(),/generateArtifact/);
  for(const asset of ['/task-reminders.js','/usage-analytics.js']){const response=await fetch(base+asset);assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/javascript/)}
  assert.equal((await fetch(base+'/server.js')).status,404);assert.equal((await fetch(base+'/quelvixa_backup.zip')).status,404);assert.equal((await fetch(base+'/scripts/check-translations.js')).status,404);
  const wrongType=await fetch(base+'/api/assistant',{method:'POST',body:'hello'});assert.equal(wrongType.status,415);assert.equal((await wrongType.json()).code,'INVALID_CONTENT_TYPE');
  const invalid=await fetch(base+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'   '})});assert.equal(invalid.status,400);assert.equal((await invalid.json()).code,'INVALID_MESSAGE');
  const oversized=await fetch(base+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'a'.repeat(13000)})});assert.equal(oversized.status,413);assert.equal((await oversized.json()).code,'REQUEST_TOO_LARGE');
  for(let i=0;i<7;i++){const response=await fetch(base+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'Hello '+i})});assert.equal(response.status,503);assert.equal((await response.json()).code,'AI_API_KEY_MISSING')}
  const limited=await fetch(base+'/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'One message too many'})});assert.equal(limited.status,429);assert.equal((await limited.json()).code,'RATE_LIMITED');
  console.log('QUELVIXA server integration tests passed: health, PWA/admin/reminder/analytics assets, admin login/session/logout and login rate limiting, disabled-by-default analytics, event validation and rate limits, private file blocking, body limits, no-key behavior and rate limiting.');
 }finally{child.kill('SIGTERM')}
}
main().catch(error=>{console.error('QUELVIXA server integration tests failed:',error);process.exitCode=1});
