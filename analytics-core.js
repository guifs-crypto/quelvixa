'use strict';

const EVENTS = Object.freeze(['screen_view','click','task_created','task_completed','task_deleted','goal_created','goal_deleted','assistant_message_sent','creator_artifact_created','creator_artifact_downloaded','notification_permission']);
const SCREENS = Object.freeze(['home','assistant','tasks','goals','creator','learning','business','settings','plans']);
const EVENT_SET = new Set(EVENTS);
const SCREEN_SET = new Set(SCREENS);
const CONTROL_IDS = new Set(['installBtn','langBtn','send','addTask','enableNotifications','addGoal','studioCreate','studioDownload','exportBackup','importBackup','reset','clearUsageAnalytics','acceptRemoteAnalytics','rejectRemoteAnalytics','home','assistant','tasks','goals','creator','learning','business','settings','plans','deleteTask','deleteGoal','button']);
const DISTINCT_ID_RE = /^qv-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeEvent(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  if (!EVENT_SET.has(input.event) || !SCREEN_SET.has(input.screen)) return null;
  if (typeof input.distinctId !== 'string' || !DISTINCT_ID_RE.test(input.distinctId)) return null;
  const control = typeof input.control === 'string' && CONTROL_IDS.has(input.control) ? input.control : null;
  return { event: input.event, screen: input.screen, distinctId: input.distinctId, control };
}

function getRegion(value) {
  const region = String(value || 'eu').toLowerCase();
  return region === 'eu' || region === 'us' ? region : null;
}

function buildCapturePayload(event, eventUuid, timestamp) {
  if (!event || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(eventUuid || ''))) {
    throw new Error('INVALID_ANALYTICS_EVENT');
  }
  const createdAt = typeof timestamp === 'string' && Number.isFinite(Date.parse(timestamp))
    ? new Date(timestamp).toISOString()
    : new Date().toISOString();
  const properties = { screen: event.screen, '$geoip_disable': true };
  if (event.control) properties.control = event.control;
  return {
    created_at: createdAt,
    batch: [{
      event: event.event,
      uuid: String(eventUuid).toLowerCase(),
      distinct_id: event.distinctId,
      timestamp: createdAt,
      options: { process_person_profile: false },
      properties
    }]
  };
}

const QUERIES = Object.freeze({
  metrics: "SELECT uniqExactIf(distinct_id, timestamp >= now() - INTERVAL 1 DAY) AS daily_active, uniqExactIf(distinct_id, timestamp >= now() - INTERVAL 7 DAY) AS weekly_active, uniqExact(distinct_id) AS monthly_active, count() AS events, countIf(event = 'screen_view') AS page_views, countIf(event = 'click') AS clicks, countIf(event = 'task_created') AS tasks_created, countIf(event = 'task_completed') AS tasks_completed, countIf(event = 'task_deleted') AS tasks_deleted, countIf(event = 'goal_created') AS goals_created, countIf(event = 'goal_deleted') AS goals_deleted, countIf(event = 'assistant_message_sent') AS assistant_messages, countIf(event = 'creator_artifact_created') AS studio_created, countIf(event = 'creator_artifact_downloaded') AS studio_downloaded FROM events WHERE timestamp >= now() - INTERVAL 30 DAY AND event IN ('screen_view','click','task_created','task_completed','task_deleted','goal_created','goal_deleted','assistant_message_sent','creator_artifact_created','creator_artifact_downloaded','notification_permission')",
  daily: "SELECT toDate(timestamp) AS day, uniqExact(distinct_id) AS users, count() AS events FROM events WHERE timestamp >= now() - INTERVAL 30 DAY AND event IN ('screen_view','click','task_created','task_completed','task_deleted','goal_created','goal_deleted','assistant_message_sent','creator_artifact_created','creator_artifact_downloaded','notification_permission') GROUP BY day ORDER BY day",
  screens: "SELECT properties.screen AS screen, countIf(event = 'screen_view') AS views, countIf(event = 'click') AS clicks FROM events WHERE timestamp >= now() - INTERVAL 30 DAY AND event IN ('screen_view','click','task_created','task_completed','task_deleted','goal_created','goal_deleted','assistant_message_sent','creator_artifact_created','creator_artifact_downloaded','notification_permission') GROUP BY screen ORDER BY views DESC LIMIT 10",
  controls: "SELECT properties.control AS control, count() AS clicks FROM events WHERE event = 'click' AND timestamp >= now() - INTERVAL 30 DAY AND properties.control IS NOT NULL GROUP BY control ORDER BY clicks DESC LIMIT 10"
});

function rowsFromQueryResponse(response) {
  return response && Array.isArray(response.results) ? response.results.slice(0, 100) : [];
}

function metricsFromRows(rows) {
  const values = Array.isArray(rows) && Array.isArray(rows[0]) ? rows[0] : [];
  const keys = ['dailyActive','weeklyActive','monthlyActive','events','pageViews','clicks','tasksCreated','tasksCompleted','tasksDeleted','goalsCreated','goalsDeleted','assistantMessages','studioCreated','studioDownloaded'];
  const output = {};
  for (let i = 0; i < keys.length; i++) {
    const value = Number(values[i] || 0);
    output[keys[i]] = Number.isFinite(value) && value >= 0 ? value : 0;
  }
  return output;
}

module.exports = { EVENTS, SCREENS, CONTROL_IDS, normalizeEvent, getRegion, buildCapturePayload, QUERIES, rowsFromQueryResponse, metricsFromRows };