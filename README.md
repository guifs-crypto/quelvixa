# QUELVIXA 0.3

A bilingual (Portuguese/English), responsive web prototype for the QUELVIXA productivity platform.

## Run locally

Requires Node.js 18 or later.

```bash
npm start
```

Open http://localhost:3000.

Run the dependency-free code, translation, and launch-safety checks with:

```bash
npm test
```

## Included

- Responsive dashboard and navigation
- Portuguese (Portugal) and English interface toggle
- Translated navigation, headings, placeholders, assistant messages, and server error messages
- Tasks and goals stored in browser localStorage
- AI assistant UI connected to the same-origin `/api/assistant` server endpoint
- Configurable server-side adapter for OpenAI Chat Completions-compatible providers
- Request validation, in-memory rate limiting, and provider request timeout
- Plans preview for Free, Plus, and Pro; paid plan buttons remain disabled because no payment processor is connected
- Automated GitHub Actions validation on pushes and pull requests

## Configure an AI provider

The assistant does not connect to a provider until all three environment variables below are configured on the hosting service:

- `AI_API_KEY`: secret API key for the selected provider.
- `AI_API_URL`: full HTTPS URL of that provider's Chat Completions-compatible endpoint.
- `AI_MODEL`: exact model identifier accepted by that provider.

Optional:

- `AI_SYSTEM_PROMPT`: replace the default QUELVIXA assistant instructions.

For Render, these values belong in the QUELVIXA web service's Environment settings. Never put the API key in `index.html`, browser JavaScript, GitHub, screenshots, or chat messages. The server sends the key only from the backend to the configured HTTPS provider.

The adapter expects an OpenAI Chat Completions-compatible request and response format. Check the selected provider's current API documentation, age requirements, regional availability, free-tier limits, and billing rules before configuring it. Do not assume that an API is free or suitable for a public commercial app. An adult should manage any provider account or billing configuration where required.

Until all required variables are configured, `/api/assistant` returns a translated configuration message and does not send the user's message to an AI provider.

## Plans and payments

The Plans page is a preview only. The displayed Plus and Pro prices are proposed examples, not active offers. No checkout, recurring billing, payment webhook, subscription state, refunds, invoices, or customer billing portal is implemented. Purchase buttons are intentionally disabled so users are not led to a non-working or misleading payment flow.

Real payments require an approved payment account, verified business and bank details, a payment integration, secure webhook handling, subscription entitlement checks, cancellation/refund handling, tax and consumer disclosures, and provider fees. For in-app digital subscriptions distributed through Google Play, Google Play's billing rules also apply unless a documented exception is available. Do not enable payments until the responsible adult has reviewed the provider's current terms and all legal, tax, and platform requirements.

## Current release limitations

This is a prototype and is **not ready for a commercial or app-store launch**. It has no user accounts, authentication, cloud database, cross-device sync, payment processing, or native Android/iOS packages. Tasks and goals remain in the browser's localStorage on that device.

The GitHub Pages address is a static preview. Use the Render service URL for the version that has the same-origin server endpoint.

The request limit is held in the running server's memory and resets when the process restarts. It is only a basic prototype safeguard, not production-grade abuse or spend protection. Before public production use, add authentication, durable per-user quotas, provider-side spending limits, data deletion/export, privacy and security review, monitoring, backups, and age-appropriate protections.

## Security

Never put API keys in client-side code or a public repository. Keep secrets only in the hosting provider's environment settings. Do not share API keys in chat.
