import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('GET /api/v1/members returns JSON success structure', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/members');
  assert.ok([200, 500].includes(res.status));
  assert.equal(typeof res.body.success, 'boolean');
});
