# QUELVIXA 0.3

A bilingual (Portuguese/English), responsive web prototype for the QUELVIXA productivity platform.

## Run locally

Requires Node.js 18 or later.

```bash
npm start
```

Open http://localhost:3000.

## Included

- Responsive dashboard and navigation
- Portuguese/English interface toggle
- Tasks and goals stored in browser localStorage
- AI assistant UI connected to the server endpoint at `/api/assistant`
- Configurable server-side adapter for OpenAI Chat Completions-compatible providers
- Request validation, in-memory rate limiting, and provider request timeout

## Configure an AI provider

The assistant does not connect to a provider until all three environment variables below are configured on the hosting service:

- `AI_API_KEY`: secret API key for the selected provider.
- `AI_API_URL`: full HTTPS URL of that provider's Chat Completions-compatible endpoint.
- `AI_MODEL`: exact model identifier accepted by that provider.

Optional:

- `AI_SYSTEM_PROMPT`: replace the default QUELVIXA assistant instructions.

For Render, add these values to the QUELVIXA web service's Environment settings. Never put the API key in `index.html`, browser JavaScript, GitHub, screenshots, or ChatGPT messages. The server sends the key only from the backend to the configured HTTPS provider.

The adapter expects an OpenAI Chat Completions-compatible request and response format. Check the selected provider's current API documentation, age requirements, regional availability, free-tier limits, and billing rules before configuring it. Do not assume that an API is free or suitable for a public commercial app. An adult should manage any provider account or billing configuration where required.

Until all required variables are configured, `/api/assistant` returns a clear configuration message and does not send the user's message to an AI provider.

## Current limitations

This is still a prototype. It has no user accounts, cloud database, cross-device sync, payments, or mobile app packages. Tasks and goals remain in the browser's localStorage on that device.

The request limit is held in the running server's memory and resets when the process restarts. It is only a basic prototype safeguard, not production-grade abuse or spend protection. Before public production use, add authentication, durable per-user quotas, provider-side spending limits, data deletion/export, privacy and security review, and suitable age protections.

## Security

Never put API keys in client-side code or a public repository. Keep secrets only in the hosting provider's environment settings. Do not share API keys in chat.