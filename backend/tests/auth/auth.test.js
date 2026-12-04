import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('POST /api/v1/auth/register validates required fields', async () => {
  const app = createApp();
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({});
  assert.equal(res.status, 422);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});

test('POST /api/v1/auth/login rejects missing fields', async () => {
  const app = createApp();
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'missing-password@example.com' });
  assert.equal(res.status, 422);
  assert.equal(res.body.success, false);
});
