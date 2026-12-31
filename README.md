# QUELVIXA 0.8.0

A responsive Portuguese (Portugal) and English productivity web app prototype.

## Run locally

Requires Node.js 18 or later.

```bash
npm start
```

Open http://localhost:3000.

Run the dependency-free validation and server integration tests:

```bash
npm test
```

A release candidate must pass the complete `npm test` command in Node.js before it is merged or deployed. Syntax checks or isolated test-harness runs are useful diagnostics, but they do not replace this release gate.

## Included

- Responsive dashboard and Portuguese/English interface
- Task and goal management with local browser storage
- Real task-completion percentage
- Local JSON backup export and import, including scheduled task data
- In-app date and time selection for tasks using the browser's calendar/time controls, plus ICS event export to add scheduled tasks to Google Calendar, Apple Calendar, Outlook or another compatible calendar
- Task dates, times and 5/15/30-minute local reminder options with permission-based browser notifications
- Local usage insights on this device and an optional opt-in pipeline for pseudonymous aggregate analytics
- Private `/admin` dashboard with password-protected sessions and aggregate metrics across opted-in browsers
- Progressive Web App manifest with SVG and standard 192px/512px PNG icons
- Offline app-shell cache, including the local Creator Studio
- Local Creator Studio: exports vector SVG graphics, HTML slide decks, HTML website starters, simple web-app prototypes, and text video storyboards
- Server-side assistant endpoint with request validation, rate limiting, timeouts and safe error codes
- Free, Plus and Pro plan preview; paid checkout is deliberately disabled
- Automated translation, generator and server integration tests

## Creator Studio: what it does and does not do

The Creator Studio runs in the browser and does not send its title or brief to the QUELVIXA server. The image option creates a simple editable SVG graphic, not an AI photograph. The presentation, website and web-app options create standalone HTML files. The video option creates a written storyboard; it does not render an MP4 or generate video footage. These are local starter tools, not replacements for a full AI media generation service.

## Data and privacy in this prototype

Tasks, goals and language preference are stored in the user's browser. They are not synchronized to another device. Users should export backups regularly. Assistant messages are sent to the QUELVIXA server. Until an AI provider is configured, the server validates the message and returns a configuration error; it does not forward the message to an AI model. The hosting provider may process technical access data.

This is not a complete legal privacy policy. Before public launch, identify the responsible data controller, hosting and AI processors, retention periods, user rights and contact route, then obtain a suitable privacy and legal review.

## Configure an AI provider

The assistant does not connect to a provider until all three environment variables are configured on the hosting service:

- `AI_API_KEY`: secret API key.
- `AI_API_URL`: full HTTPS URL of an OpenAI Chat Completions-compatible endpoint.
- `AI_MODEL`: exact model identifier accepted by the provider.

Optional:

- `AI_SYSTEM_PROMPT`: custom assistant instructions.

For Render, values belong in the QUELVIXA service's Environment settings. Never put API keys in the browser, GitHub or chat messages. The adapter expects an OpenAI Chat Completions-compatible request and response. Check the provider's age requirements, region, free tier, billing and terms before any setup. A responsible adult must manage accounts or billing where required. No AI provider or media-generation API is configured in this version.

## Task reminders and usage analytics

Task due dates and reminder choices are stored in the user's browser with the task list. Goal deadlines, progress notes, steps, completion status and reminder choices are stored locally with goals. The task form uses the device/browser date and time picker. A scheduled task can be exported as a standard ICS calendar event, which the user can open/import in a compatible external calendar. The web app does not directly read or modify the user's private calendar account; that would require a separate provider integration and explicit authorization. The browser asks for notification permission only after the user presses the notification button. Local reminder timers run while the QUELVIXA page is open; browser suspension, closing the browser, device sleep, and platform-specific PWA behavior can delay or prevent a reminder. This prototype does not send Web Push notifications while the app is closed. Goal reminders have the same limitation and only run while the QUELVIXA page remains open.

The Settings usage panel shows statistics from the current browser only. The optional central analytics feature is separate: it sends only allow-listed events (screen views, fixed button IDs and simple task/goal event counts) after a user explicitly opts in. These records are pseudonymous, not fully anonymous, because a random browser identifier persists across visits. It does not send task names, task text, assistant messages, passwords, form contents, email addresses or account names. Each opted-in browser receives a random pseudonymous identifier. This is not a verified account identity: one person using multiple browsers or devices may be counted more than once.

The private aggregate dashboard is served at `/admin`. Access requires a password configured by the responsible adult. The dashboard shows daily/weekly/monthly active pseudonymous browsers, visits, clicks, task counts, daily activity and the most-used screens and controls. The dashboard API is protected by an HttpOnly, Secure, SameSite=Strict session cookie. The browser never receives the PostHog personal API key.

### Central analytics configuration (optional)

Central collection is **off by default**. It starts only when the responsible adult has reviewed the privacy notice and the app's data-controller responsibilities, set the server variables below in Render, and a user has opted in from Settings:

- `ANALYTICS_ENABLED=true`
- `POSTHOG_REGION=eu` (the default is the EU Cloud; set `us` only if the project is in the US region)
- `POSTHOG_PROJECT_TOKEN`: the PostHog project capture token.
- `POSTHOG_PROJECT_ID`: the numeric PostHog project ID.
- `POSTHOG_PERSONAL_API_KEY`: a PostHog API key with only the `query:read` scope needed by the dashboard.
- `ADMIN_PASSWORD`: a strong password of at least 20 characters; use 32 or more random characters.

Create and manage the PostHog project under the responsible adult's account. Set the project to discard client IP data and keep GeoIP enrichment disabled. The server uses PostHog Capture API v1, sends `$geoip_disable` as an event property, and sets `options.process_person_profile=false` so events are recorded without creating person profiles. Both the browser and server accept only fixed control identifiers; unknown controls are omitted. The server rate-limits analytics per pseudonymous browser and per source address (the source address is used in memory only for abuse prevention and is not included in the PostHog event). Keep the personal API key and admin password only in Render Environment settings; never put them in GitHub, browser code, screenshots or chat. The project token (normally prefixed `phc_`) is used only by the server's event-ingestion route and is not sufficient to read analytics data. The personal API key (normally prefixed `phx_`) is used only by the private dashboard's query route and never leaves the server.

If the variables are missing or `ANALYTICS_ENABLED` is not exactly `true`, the ingestion route returns `ANALYTICS_NOT_CONFIGURED` and stores nothing. If the user has not opted in, the browser does not send events. Existing local activity is never uploaded retroactively.

This dashboard and code do not replace a privacy policy or legal review. Before enabling collection, the responsible adult must document the data controller, purposes, legal basis, recipients/processors, retention period, user rights and a contact/deletion request route, and verify any consent or age-related requirements that apply. Do not enable central tracking for children or other users until the required review and notices are in place. The current PostHog Free plan lists 1 million product analytics events per month and one-year data retention. The no-card Free plan stops ingestion after its free quota rather than automatically billing for extra events. Keep the project on that Free plan to target a €0 analytics budget, and re-check pricing and plan limits before enabling the service because provider terms can change. Query API is currently documented as public beta; review its current terms as well. Configure retention and deletion in the PostHog project and check its current plan and terms before launch.


## Plans and payments

The plans screen is a preview only. Plus and Pro prices are proposed examples, not active offers. There is no checkout, recurring billing, webhook, subscription state, refund handling, invoice generation or customer billing portal. Paid buttons are intentionally disabled.

Real payments require an approved payment account, verified business and bank details, a payment integration, secure webhook handling, subscription entitlement checks, cancellation/refund handling, tax and consumer disclosures, and provider fees. In-app digital subscriptions distributed through Google Play are subject to Google Play Billing rules unless a documented exception applies. Do not enable payments until the responsible adult has reviewed current platform terms and legal/tax requirements.

## Current release limitations

This is a prototype and is **not ready for a commercial launch or app-store submission**. It has no user accounts, authentication, cloud database, cross-device sync, payment processing, AI provider credentials, native Android/iOS packages, or complete legal/privacy documentation.

The PWA can be installed from a compatible browser; this is not the same as a native Play Store app. Offline mode caches the application shell and local Creator Studio only. The AI assistant still requires an internet connection and a configured provider.

The request limit is held in server memory and resets when the process restarts. It is not production-grade abuse or spend protection. Before public production use, add authentication, durable per-user quotas, persistent cloud storage, provider spend controls, monitoring, backups, data deletion/export, security review and age-appropriate protections.

The Render free service may sleep after inactivity. The GitHub Pages address is a static preview; use the Render URL for the version with the server endpoint.

## Security

The QUELVIXA GitHub repository is public. Files committed to it—including source code and any backup ZIP still in the repository—can be viewed or downloaded from GitHub. The web server does not serve private source/test routes or the backup archive, but that does not make public GitHub content private. Never commit API keys, passwords, personal data or private backups. The Creator Studio browser script is intentionally served as a public app asset. API keys must stay only in the hosting provider's secret environment settings.
