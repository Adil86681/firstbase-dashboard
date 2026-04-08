#!/usr/bin/env node

/**
 * Schema Discovery Script
 * Run this first to see exactly what queries and types the Firstbase GraphQL API exposes.
 * Usage: node discover-schema.js
 */

const fetch = require('node-fetch');

const CONFIG = {
  tokenUrl: 'https://auth.firstbasehq.com/oauth2/default/v1/token',
  graphqlUrl: 'https://api.firstbasehq.com/graphql',
  clientId: '0oau04j3bsve6vpjw5d7',
  clientSecret: 'MiwE0mSx9MiCDT5sc9NRCfKM2svJ0dgGYQljA77dxd5CneM-JzfH_OKW6oP3fMGI',
  scope: 'firstbase:m2m:read-only'
};

async function getToken() {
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
    throw new Error(`Token failed (${res.status}): ${err}`);
  }

  const data = await res.json();
  console.log(`✓ Token acquired (expires in ${data.expires_in}s)\n`);
  return data.access_token;
}

async function queryGQL(token, query) {
  const res = await fetch(CONFIG.graphqlUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query })
  });
  return res.json();
}

async function main() {
  console.log('Firstbase GraphQL Schema Discovery\n' + '='.repeat(40) + '\n');

  // Step 1: Get token
  console.log('1. Authenticating...');
  const token = await getToken();

  // Step 2: Introspect top-level queries
  console.log('2. Discovering available queries...\n');
  const schemaResult = await queryGQL(token, `{
    __schema {
      queryType {
        fields {
          name
          description
          args {
            name
            type { name kind ofType { name kind ofType { name kind } } }
          }
          type {
            name
            kind
            ofType { name kind ofType { name kind } }
          }
        }
      }
    }
  }`);

  if (schemaResult.errors) {
    console.error('Schema introspection errors:', JSON.stringify(schemaResult.errors, null, 2));
    return;
  }

  const queries = schemaResult.data.__schema.queryType.fields;
  console.log(`Found ${queries.length} queries:\n`);

  queries.forEach(q => {
    const returnType = q.type.name || (q.type.ofType && q.type.ofType.name) || q.type.kind;
    const args = q.args.map(a => {
      const argType = a.type.name || (a.type.ofType && a.type.ofType.name) || a.type.kind;
      return `${a.name}: ${argType}`;
    }).join(', ');
    console.log(`  ${q.name}(${args}) → ${returnType}`);
    if (q.description) console.log(`    ${q.description}`);
  });

  // Step 3: Discover order-related types
  console.log('\n3. Discovering order-related types...\n');
  const typeNames = ['Order', 'OrderConnection', 'OrderEdge', 'OrderNode', 'OrderItem',
    'Organization', 'Person', 'Country', 'OrderPackage', 'Assignee',
    'OrderStatus', 'OrderItemStatus'];

  for (const typeName of typeNames) {
    const typeResult = await queryGQL(token, `{
      __type(name: "${typeName}") {
        name
        kind
        fields { name type { name kind ofType { name kind } } }
        enumValues { name }
      }
    }`);

    const t = typeResult.data && typeResult.data.__type;
    if (t) {
      console.log(`  Type: ${t.name} (${t.kind})`);
      if (t.fields) {
        t.fields.forEach(f => {
          const fType = f.type.name || (f.type.ofType && f.type.ofType.name) || f.type.kind;
          console.log(`    .${f.name}: ${fType}`);
        });
      }
      if (t.enumValues) {
        console.log(`    Values: ${t.enumValues.map(v => v.name).join(', ')}`);
      }
      console.log('');
    }
  }

  // Step 4: Try a sample orders query
  console.log('4. Testing sample orders query...\n');
  const sampleResult = await queryGQL(token, '{ __typename }');
  console.log('  API root type:', JSON.stringify(sampleResult.data));

  console.log('\n' + '='.repeat(40));
  console.log('Done! Use the discovered schema to refine the dashboard queries.');
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
