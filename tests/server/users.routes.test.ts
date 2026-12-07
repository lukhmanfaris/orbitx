import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import userRoutes from '../../src/server/routes/users.routes';

const ONBOARD = 'onboard-secret-123';

/** Minimal chainable stand-in for the supabase query builder. Records calls; `single()` resolves queued results in order. */
function fakeSupabase() {
  const calls: string[] = [];
  const results: { data: unknown; error: unknown }[] = [];
  const builder: any = {};
  for (const m of ['select', 'eq', 'neq', 'update', 'insert', 'delete']) {
    builder[m] = (...args: unknown[]) => { calls.push(`${m}(${JSON.stringify(args)})`); return builder; };
  }
  builder.single = async () => results.shift() ?? { data: null, error: null };
  const client: any = { from: (table: string) => { calls.push(`from(${table})`); return builder; } };
  return { client, calls, results };
}

let server: Server;
let base: string;
let db: ReturnType<typeof fakeSupabase>;

beforeAll(async () => {
  process.env.ONBOARD_PASSWORD = ONBOARD;
  const app = express();
  app.use(express.json());
  // Route factory captures deps once; delegate to the current fake so each test gets a fresh one.
  app.use('/api', (req, res, next) => userRoutes({ supabase: db.client })(req, res, next));
  server = app.listen(0);
  await new Promise<void>(r => server.once('listening', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

afterAll(() => new Promise<void>(r => server.close(() => r())));

beforeEach(() => { db = fakeSupabase(); });

const put = (id: string, body: unknown) =>
  fetch(`${base}/users/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

describe('PUT /users/:id', () => {
  it('rejects an edit with no onboarding password and never touches the database', async () => {
    const res = await put('u-2', { accessCode: 'HIJACK-1' });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'Invalid onboarding password' });
    expect(db.calls).toEqual([]);
  });

  it('rejects an edit with the wrong onboarding password and never touches the database', async () => {
    const res = await put('u-2', { accessCode: 'HIJACK-1', password: 'guess' });
    expect(res.status).toBe(403);
    expect(db.calls).toEqual([]);
  });

  it('applies the edit when the onboarding password is correct', async () => {
    db.results.push(
      { data: { id: 'u-2', username: 'Ann', role: 'Designer', access_code: 'OLD-1' }, error: null }, // fetch user
      { data: null, error: null },                                                               // access code free
      { data: { id: 'u-2', username: 'Ann', role: 'Designer', access_code: 'NEW-1' }, error: null }, // update
    );
    const res = await put('u-2', { accessCode: 'new-1', password: ONBOARD });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ id: 'u-2', username: 'Ann', role: 'Designer' });
    expect(db.calls).toContain('update([{"access_code":"NEW-1"}])');
  });
});
