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
- AI assistant demonstration UI
- Minimal Node.js server scaffold and `/api/assistant` validation endpoint

## Important limitations

The assistant is still a demo. No AI provider is connected. The endpoint deliberately returns a configuration message until a provider adapter is implemented. No user accounts, cloud database, cross-device sync, payments, or mobile app packages are included. Browser task and goal data stays on that browser/device.

## Security

Never put API keys in `index.html`, client-side JavaScript, or a public GitHub repository. Add secrets only to the server/hosting provider's environment settings. Before public production use, add authentication, request rate limiting, provider spend limits, logging controls, data deletion/export, and security review.
