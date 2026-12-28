# QUELVIXA 0.4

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
- Local JSON backup export and import
- Installable Progressive Web App (PWA) shell with offline access after the first successful load
- Server-side assistant endpoint with request validation, rate limiting, timeouts and safe error codes
- Free, Plus and Pro plan preview; paid checkout is deliberately disabled
- Automated GitHub Actions validation and server integration tests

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

For Render, values belong in the QUELVIXA service's Environment settings. Never put API keys in the browser, GitHub or chat messages. The adapter expects an OpenAI Chat Completions-compatible request and response. Check the provider's age requirements, region, free tier, billing and terms before any setup. A responsible adult must manage accounts or billing where required.

## Plans and payments

The plans screen is a preview only. Plus and Pro prices are proposed examples, not active offers. There is no checkout, recurring billing, webhook, subscription state, refund handling, invoice generation or customer billing portal. Paid buttons are intentionally disabled.

Real payments require an approved payment account, verified business and bank details, a payment integration, secure webhook handling, subscription entitlement checks, cancellation/refund handling, tax and consumer disclosures, and provider fees. In-app digital subscriptions distributed through Google Play are subject to Google Play Billing rules unless a documented exception applies. Do not enable payments until the responsible adult has reviewed current platform terms and legal/tax requirements.

## Current release limitations

This is a prototype and is **not ready for a commercial launch or app-store submission**. It has no user accounts, authentication, cloud database, cross-device sync, payment processing, AI provider credentials, native Android/iOS packages, or complete legal/privacy documentation.

The PWA can be installed from a compatible browser; this is not the same as a native Play Store app. Offline mode caches the application shell only. The AI assistant still requires an internet connection and a configured provider.

The request limit is held in server memory and resets when the process restarts. It is not production-grade abuse or spend protection. Before public production use, add authentication, durable per-user quotas, persistent cloud storage, provider spend controls, monitoring, backups, data deletion/export, security review and age-appropriate protections.

The Render free service may sleep after inactivity. The GitHub Pages address is a static preview; use the Render URL for the version with the server endpoint.

## Security

The server serves only the public application assets; source files, scripts, the ZIP backup and environment data are not public web routes. API keys must stay only in the hosting provider's secret environment settings.
