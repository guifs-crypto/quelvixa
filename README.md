# QUELVIXA 0.6.0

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

## Included

- Responsive dashboard and Portuguese/English interface
- Task and goal management with local browser storage
- Real task-completion percentage
- Local JSON backup export and import, including scheduled task data
- Task dates, times and 5/15/30-minute local reminder options with permission-based browser notifications
- Local-only usage insights for this device (screen visits and fixed button IDs; no user text or IP collection)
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

Task due dates and reminder choices are stored in the user's browser with the task list. The browser asks for notification permission only after the user presses the notification button. Local reminder timers run while the QUELVIXA page is open; browser suspension, closing the browser, device sleep, and platform-specific PWA behavior can delay or prevent a reminder. This prototype does not yet send Web Push notifications while the app is closed.

The Settings usage panel shows statistics from the current browser only. It stores a limited rolling list of screen views and fixed control IDs in local storage. It does not collect task titles, free-form text, IP addresses, account identities or send analytics events to a third party. It is not a company-wide dashboard and does not show activity from other users or devices.

For aggregate analytics across real users, the project still needs a parent-managed Google Analytics 4 property (or another approved analytics service), a measurement ID, a consent interface and a reviewed privacy notice. Do not enable external tracking until the data controller, purposes, retention, legal basis, user rights and applicable consent requirements have been checked. Google documents consent states and consent updates for Analytics tags: https://developers.google.com/tag-platform/security/guides/consent. Google Analytics custom events can capture specific controls and feature actions: https://support.google.com/analytics/answer/12229021.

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
