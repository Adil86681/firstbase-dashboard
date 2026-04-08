# Firstbase Orders Dashboard

Live read-only dashboard for Firstbase order data, powered by the Firstbase GraphQL API.

## Quick Start

```bash
# Install dependencies
npm install

# Discover the API schema (run this first to see what's available)
node discover-schema.js

# Start the dashboard
npm start
```

Then open **http://localhost:3000** in your browser.

## How It Works

- **Backend** (`server.js`): Handles OAuth2 token management and proxies GraphQL requests to the Firstbase API. Tokens are cached and auto-refreshed.
- **Frontend** (`public/index.html`): Single-page dashboard with live order table, filters for Order Item Status and Assignee, pagination, and CSV export.
- **Schema Discovery** (`discover-schema.js`): Run this to inspect the full GraphQL schema and available queries/types.

## Filters

- **Order Item Status**: Filter by status (Ordered, Approved, Submitted, Awaiting Approval, etc.)
- **Assignee**: Filter by team member assigned to the order

## Sharing with Team

To share with your team, deploy to any Node.js hosting (Render, Railway, Heroku, etc.) or run on a shared server. The app runs on port 3000 by default (configurable via `PORT` env variable).

## Important

- Uses **read-only** API credentials — no data can be modified
- Tokens are short-lived and auto-refreshed server-side
- All API calls are proxied through the backend (never exposed to the browser)
