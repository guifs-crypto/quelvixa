'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const errors = [];
const adminPath=path.join(root,'admin.html'),corePath=path.join(root,'analytics-core.js');
const match = html.match(/const translations=(\{[\s\S]*?\});\s*function safeReadLanguage/);
if (!match) { console.error('FAIL: translations object not found.'); process.exit(1); }
let translations;
try { translations = vm.runInNewContext('(' + match[1] + ')', Object.create(null), { timeout: 1000 }); }
catch (error) { console.error('FAIL: translations invalid:', error.message); process.exit(1); }
for (const locale of ['pt', 'en']) if (!translations[locale]) errors.push('Missing locale: ' + locale);
const errorCodes = ['GENERIC','REQUEST_TOO_LARGE','INVALID_JSON','INVALID_CONTENT_TYPE','INVALID_MESSAGE','RATE_LIMITED','AI_API_KEY_MISSING','AI_API_URL_MISSING','AI_MODEL_MISSING','AI_PROVIDER_URL_INVALID','AI_PROVIDER_URL_NOT_HTTPS','AI_AUTH_FAILED','AI_PROVIDER_RATE_LIMIT','AI_PROVIDER_ERROR','AI_EMPTY_RESPONSE','AI_TIMEOUT','AI_NETWORK_ERROR','INTERNAL_ERROR'];
for (const locale of ['pt','en']) for (const code of errorCodes) if (typeof translations[locale]?.['error_'+code] !== 'string') errors.push('Missing '+locale+' translation for '+code);
for (const attr of ['data-i','data-ph','data-aria','data-meta']) {
  const pattern = new RegExp(attr+'="([^"]+)"','g');
  for (const item of html.matchAll(pattern)) for (const locale of ['pt','en']) if (typeof translations[locale]?.[item[1]] !== 'string') errors.push('Missing '+locale+' translation for '+attr+'="'+item[1]+'"');
}
for (const control of html.match(/<(?:input|textarea)\b[^>]*>/g)||[]) if (/\bplaceholder=/.test(control)&&!/\bdata-ph=/.test(control)) errors.push('Untranslated input placeholder: '+control.slice(0,100));
const styleMatch=html.match(/<style>([\s\S]*?)<\/style>/);
if(!styleMatch)errors.push('Main stylesheet is missing.');
else if(styleMatch[1].includes('\\n'))errors.push('Stylesheet contains a literal backslash-n sequence.');
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if(scripts.length!==1)errors.push('Expected one inline script.');
for(const [i,script] of scripts.entries())try{new vm.Script(script[1],{filename:'index-inline-'+i+'.js'})}catch(error){errors.push('Browser script syntax error: '+error.message)}
const calendarPath=path.join(root,'calendar-export.js'),manifestPath=path.join(root,'manifest.webmanifest'),workerPath=path.join(root,'service-worker.js'),iconPath=path.join(root,'icon.svg'),icon192Path=path.join(root,'icon-192.png'),icon512Path=path.join(root,'icon-512.png'),studioPath=path.join(root,'creator-studio.js'),remindersPath=path.join(root,'task-reminders.js'),analyticsPath=path.join(root,'usage-analytics.js'),goalPlannerPath=path.join(root,'goal-planner.js');
if(!fs.existsSync(calendarPath))errors.push('Calendar export helper is missing.');else try{new vm.Script(fs.readFileSync(calendarPath,'utf8'),{filename:'calendar-export.js'})}catch(error){errors.push('Calendar export helper syntax error: '+error.message)}
if(!html.includes('src="/calendar-export.js"'))errors.push('Calendar export helper is not loaded by the app.');
if(!fs.existsSync(manifestPath))errors.push('PWA manifest is missing.');
if(!fs.existsSync(workerPath))errors.push('Service worker is missing.');
if(!fs.existsSync(iconPath))errors.push('PWA SVG icon is missing.');
if(!fs.existsSync(icon192Path)||!fs.existsSync(icon512Path))errors.push('PWA 192px/512px PNG icons are missing.');
if(!fs.existsSync(studioPath))errors.push('Creator Studio script is missing.');
if(fs.existsSync(studioPath))try{new vm.Script(fs.readFileSync(studioPath,'utf8'),{filename:'creator-studio.js'})}catch(error){errors.push('Creator Studio syntax error: '+error.message)}
for(const [file,label] of [[remindersPath,'task-reminders.js'],[analyticsPath,'usage-analytics.js']]){if(!fs.existsSync(file))errors.push(label+' is missing.');else try{new vm.Script(fs.readFileSync(file,'utf8'),{filename:label})}catch(error){errors.push(label+' syntax error: '+error.message)}}
if(!fs.existsSync(goalPlannerPath))errors.push('Goal planner script is missing.');else try{new vm.Script(fs.readFileSync(goalPlannerPath,'utf8'),{filename:'goal-planner.js'})}catch(error){errors.push('Goal planner syntax error: '+error.message)}
if(!html.includes('src="/goal-planner.js"'))errors.push('Goal planner script is not loaded by the app.');
if(fs.existsSync(manifestPath))try{const m=JSON.parse(fs.readFileSync(manifestPath,'utf8'));if(m.start_url!=='/'||m.display!=='standalone'||m.lang!=='pt-PT'||m.name!=='QUELVIXA — O teu próximo nível'||!Array.isArray(m.icons)||!m.icons.some(icon=>icon.sizes==='192x192')||!m.icons.some(icon=>icon.sizes==='512x512'))errors.push('PWA manifest incomplete, incorrectly localized or missing standard PNG icon sizes.')}catch(error){errors.push('PWA manifest invalid JSON.')}
if(fs.existsSync(workerPath))try{new vm.Script(fs.readFileSync(workerPath,'utf8'),{filename:'service-worker.js'})}catch(error){errors.push('Service worker syntax error: '+error.message)}
if(!html.includes("navigator.serviceWorker.register('/service-worker.js')"))errors.push('Service worker registration is missing.');
if(!html.includes('src="/creator-studio.js"'))errors.push('Creator Studio script is not loaded by the app.');
if(fs.existsSync(workerPath)&&!fs.readFileSync(workerPath,'utf8').includes('/creator-studio.js'))errors.push('Creator Studio script is not included in the offline app shell.');
if(!html.includes('id="exportBackup"')||!html.includes('id="importBackup"'))errors.push('Backup export/import controls are missing.');
for(const required of ['taskDueDate','taskDueTime','taskReminder','enableNotifications','notificationStatus','usageAnalyticsPanel','clearUsageAnalytics','centralAnalyticsConsent','acceptRemoteAnalytics','rejectRemoteAnalytics','analyticsConsentStatus'])if(!html.includes('id="'+required+'"'))errors.push('Missing reminder or local analytics UI: '+required);
if(!html.includes('src="/task-reminders.js"')||!html.includes('src="/calendar-export.js"')||!html.includes('src="/usage-analytics.js"'))errors.push('Reminder or usage analytics script is not loaded.');
if(!fs.existsSync(corePath))errors.push('Central analytics core is missing.');else try{new vm.Script(fs.readFileSync(corePath,'utf8'),{filename:'analytics-core.js'})}catch(error){errors.push('Central analytics core syntax error: '+error.message)}
if(!fs.existsSync(adminPath))errors.push('Private admin dashboard is missing.');else{const admin=fs.readFileSync(adminPath,'utf8');if(!admin.includes('id="loginForm"')||!admin.includes("/api/admin/analytics")||!admin.includes('noindex,nofollow'))errors.push('Private admin dashboard login or API controls are incomplete.');const adminScripts=[...admin.matchAll(/<script>([\s\S]*?)<\/script>/g)];if(adminScripts.length!==1)errors.push('Expected one inline admin script.');for(const [i,script] of adminScripts.entries())try{new vm.Script(script[1],{filename:'admin-inline-'+i+'.js'})}catch(error){errors.push('Admin dashboard script syntax error: '+error.message)}}
if(fs.existsSync(workerPath)&&(!fs.readFileSync(workerPath,'utf8').includes('/task-reminders.js')||!fs.readFileSync(workerPath,'utf8').includes('/calendar-export.js')||!fs.readFileSync(workerPath,'utf8').includes('/usage-analytics.js')))errors.push('Offline app shell does not include reminder, calendar and analytics scripts.');
if(!html.includes("localStorage.setItem('nx_tasks'")||!html.includes("localStorage.setItem('nx_goals'"))errors.push('Existing local storage keys were not preserved.');
if(!html.includes('id="completionRate"'))errors.push('Task completion percentage is missing.');
if(!html.includes('Pré-visualização: pagamentos ainda não estão ativos.')||!html.includes('Preview only: payments are not active.'))errors.push('Plan preview disclosure is missing.');
const disabled=html.match(/<button[^>]*disabled[^>]*data-i="planUnavailable"[^>]*>/g)||[];
if(disabled.length!==2)errors.push('Paid checkout buttons must remain disabled.');
if(html.includes('process.env.AI_API_KEY')||/sk_(?:live|test)_[A-Za-z0-9]+/.test(html))errors.push('A real secret appears in client-side HTML.');
if(html.includes('NEXORA'))errors.push('Old NEXORA branding remains in index.html.');
for(const required of ['dau','wau','mau','events','views','clicks','tasks','completed','tasksDeleted','goalsCreated','goalsDeleted','assistantMessages','studioCreated','studioDownloaded'])if(!fs.existsSync(adminPath)||!fs.readFileSync(adminPath,'utf8').includes('id="'+required+'"'))errors.push('Missing private dashboard metric: '+required);
if(!html.includes("setConsent('granted')")||!html.includes("setConsent('denied')"))errors.push('Optional analytics consent controls are not wired.');
if(!fs.readFileSync(workerPath,'utf8').includes("url.pathname === '/admin'"))errors.push('Private admin page must not be cached offline.');
if(!fs.readFileSync(path.join(root,'server.js'),'utf8').includes("ANALYTICS_ENABLED !== 'true'"))errors.push('Central analytics must remain disabled until explicitly enabled by the service owner.');
// Task creation and monthly calendar indicator regression checks.
if(!html.includes('id="addTask" type="button"')&&!html.includes('type="button" id="addTask"'))errors.push('Task add control must be an explicit button.');
if(!html.includes("document.getElementById('addTask').onclick=()=>"))errors.push('Task add button handler is missing.');
if(!html.includes("document.getElementById('newTask').addEventListener('keydown'"))errors.push('Enter key task submission is missing.');
for(const locale of ['pt','en'])if(typeof translations[locale]?.taskEmpty!=='string'||typeof translations[locale]?.taskInvalidReminder!=='string')errors.push('Task validation messages are missing for '+locale+'.');
if(!html.includes("task.dueAt||task.createdAt"))errors.push('Calendar must show newly created tasks even when no due date is set.');
if(!html.includes("dot.className='calendar-dot'"))errors.push('Calendar orange task indicator is missing.');
if(!html.includes("background:#ff9f43"))errors.push('Calendar task indicator must use the orange status color.');
if(!html.includes("filter(task=>!task.done)"))errors.push('Completed tasks must not keep an active orange calendar indicator.');
if(!html.includes("add.dataset.calendarTask=task.id"))errors.push('Calendar agenda export button must use a stable task ID.');
if(!html.includes("tasks.find(item=>item.id===calendarButton.dataset.calendarTask)"))errors.push('Calendar export click handler must resolve tasks by stable ID.');
if(!html.includes("add.setAttribute('aria-label'"))errors.push('Calendar export action needs an accessible label.');

if(errors.length){console.error('QUELVIXA checks failed:');errors.forEach(error=>console.error('- '+error));process.exit(1)}
const keys=new Set([...html.matchAll(/data-i="([^"]+)"/g)].map(m=>m[1]).concat([...html.matchAll(/data-ph="([^"]+)"/g)].map(m=>m[1]),[...html.matchAll(/data-aria="([^"]+)"/g)].map(m=>m[1])));
console.log('QUELVIXA checks passed. Both languages cover '+keys.size+' dynamic UI keys.');
console.log('PWA, backups, completion metric and disabled payment preview verified.');
