import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../../app.js';

test('unknown API route returns JSON 404', async () => {
  const app = createApp();
  const res = await request(app).get('/api/v1/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'NOT_FOUND');
});

test('unknown page route renders 404 page', async () => {
  const app = createApp();
  const res = await request(app).get('/does-not-exist-page');
  assert.equal(res.status, 404);
});
