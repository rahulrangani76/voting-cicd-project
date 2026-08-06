const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { newDb } = require('pg-mem');
const { createApp } = require('../src/app');

async function testApp() {
  const memoryDb = newDb({ autoCreateForeignKeyIndices: true });
  const adapter = memoryDb.adapters.createPg();
  const pool = new adapter.Pool();
  const app = await createApp({ pool });
  return { app, pool };
}

test('health endpoint returns healthy status', async () => {
  const { app, pool } = await testApp();
  const response = await request(app).get('/api/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'healthy');
  assert.equal(response.body.database, 'postgresql');
  await pool.end();
});

test('candidate endpoint returns seeded candidates', async () => {
  const { app, pool } = await testApp();
  const response = await request(app).get('/api/candidates');
  assert.equal(response.status, 200);
  assert.equal(response.body.candidates.length, 4);
  assert.equal(response.body.totalVotes, 0);
  await pool.end();
});

test('vote endpoint records a vote and prevents duplicates', async () => {
  const { app, pool } = await testApp();
  const first = await request(app).post('/api/vote').send({ candidateId: 1, voterToken: 'browser-123' });
  assert.equal(first.status, 201);

  const duplicate = await request(app).post('/api/vote').send({ candidateId: 2, voterToken: 'browser-123' });
  assert.equal(duplicate.status, 409);

  const results = await request(app).get('/api/candidates');
  assert.equal(results.body.totalVotes, 1);
  await pool.end();
});

test('invalid candidate is rejected', async () => {
  const { app, pool } = await testApp();
  const response = await request(app).post('/api/vote').send({ candidateId: 999, voterToken: 'x' });
  assert.equal(response.status, 404);
  await pool.end();
});
