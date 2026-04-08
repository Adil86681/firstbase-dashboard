const express = require('express');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
app.use(express.json());

// --- Configuration (uses environment variables in production) ---
const CONFIG = {
  tokenUrl: process.env.TOKEN_URL || 'https://auth.firstbasehq.com/oauth2/default/v1/token',
  graphqlUrl: process.env.GRAPHQL_URL || 'https://api.firstbasehq.com/graphql',
  clientId: process.env.CLIENT_ID || '0oau04j3bsve6vpjw5d7',
  clientSecret: process.env.CLIENT_SECRET || 'MiwE0mSx9MiCDT5sc9NRCfKM2svJ0dgGYQljA77dxd5CneM-JzfH_OKW6oP3fMGI',
  scope: process.env.SCOPE || 'firstbase:m2m:read-only',
  port: process.env.PORT || 3000
};

// --- Token Management ---
let cachedToken = null;
let tokenExpiresAt = 0;

async function getToken() {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt - 60000) {
    return cachedToken;
  }

  const basicAuth = Buffer.from(`${CONFIG.clientId}:${CONFIG.clientSecret}`).toString('base64');

  const res = await fetch(CONFIG.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${basicAuth}`
    },
    body: `grant_type=client_credentials&scope=${encodeURIComponent(CONFIG.scope)}`
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Token request failed (${res.status}): ${err}`);
  }

  const data = await res.json();
  cachedToken = data.access_token;
  tokenExpiresAt = now + (data.expires_in * 1000);
  console.log(`[Auth] Token acquired, expires in ${data.expires_in}s`);
  return cachedToken;
}

// --- GraphQL Proxy ---
async function queryGraphQL(query, variables = {}) {
  const token = await getToken();
  const res = await fetch(CONFIG.graphqlUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query, variables })
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`GraphQL request failed (${res.status}): ${err}`);
  }

  return res.json();
}

// --- API Routes ---

// Schema introspection — discover what's available
app.get('/api/schema', async (req, res) => {
  try {
    const result = await queryGraphQL(`{
      __schema {
        queryType {
          fields {
            name
            description
            args { name type { name kind ofType { name kind ofType { name kind } } } }
            type {
              name
              kind
              ofType { name kind ofType { name kind } }
            }
          }
        }
      }
    }`);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Introspect a specific type
app.get('/api/type/:typeName', async (req, res) => {
  try {
    const result = await queryGraphQL(`{
      __type(name: "${req.params.typeName}") {
        name
        kind
        description
        fields {
          name
          description
          type {
            name
            kind
            ofType { name kind ofType { name kind ofType { name kind } } }
          }
        }
        enumValues { name description }
      }
    }`);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Generic GraphQL proxy endpoint
app.post('/api/graphql', async (req, res) => {
  try {
    const { query, variables } = req.body;
    if (!query) return res.status(400).json({ error: 'Missing query' });
    const result = await queryGraphQL(query, variables);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Serve Frontend ---
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// --- Start Server ---
app.listen(CONFIG.port, () => {
  console.log(`\n  Firstbase Orders Dashboard`);
  console.log(`  Running at http://localhost:${CONFIG.port}\n`);
});
