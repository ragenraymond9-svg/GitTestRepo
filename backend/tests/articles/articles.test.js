import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('GET /api/v1/articles returns JSON structure', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/articles');
  assert.ok([200, 500].includes(res.status));
  assert.equal(typeof res.body.success, 'boolean');
});

test('POST /api/v1/articles requires authentication', async () => {
  const app = createApp();
  const res = await request(app)
    .post('/api/v1/articles')
    .send({ title: 'Test', content: 'Content' });
  assert.equal(res.status, 401);
  assert.equal(res.body.success, false);
});
