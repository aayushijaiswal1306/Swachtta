// @vitest-environment node
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resetTestDb } from '../../server/db';
import { createApp } from '../../server/index';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

async function api(path: string, options: RequestInit = {}, token?: string) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

describe('Swachtta Node.js + Express + SQLite Backend API', () => {
  beforeAll(async () => {
    process.env.SWACHTTA_DB_PATH = ':memory:';
    resetTestDb();
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}/api`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    resetTestDb();
  });

  it('responds healthy on /api/health', async () => {
    const res = await api('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.backend).toBe('express-sqlite');
  });

  it('enforces citizen-only registration and RBAC across all 3 portals', async () => {
    const reg = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Citizen',
        email: 'test.citizen@swachtta.in',
        password: 'password123',
      }),
    });
    expect(reg.status).toBe(201);
    expect(reg.body.profile.role).toBe('citizen');
    const citizenToken = reg.body.token as string;

    const moLogin = await api('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role: 'municipal_officer' }),
    });
    const moToken = moLogin.body.token as string;

    const foLogin = await api('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role: 'field_officer' }),
    });
    const foToken = foLogin.body.token as string;
    const foId = foLogin.body.profile.id as string;

    // Citizen submits complaint
    const created = await api(
      '/complaints',
      {
        method: 'POST',
        body: JSON.stringify({
          title: 'Overflowing bin near Metro Gate',
          description: 'Garbage bin overflowing since morning.',
          category: 'Garbage Accumulation',
          lat: 28.614,
          lng: 77.209,
          address: 'Metro Gate 3',
          area: 'Central Ward',
        }),
      },
      citizenToken
    );
    expect(created.status).toBe(201);
    const cmpId = created.body.complaint.id as string;
    expect(created.body.complaint.code).toMatch(/^SW-\d{4}$/);

    // Citizen cannot approve -> 403
    const forbiddenApprove = await api(
      `/complaints/${cmpId}/approve`,
      { method: 'POST' },
      citizenToken
    );
    expect(forbiddenApprove.status).toBe(403);

    // Municipal approves and assigns to Field Officer
    const approved = await api(`/complaints/${cmpId}/approve`, { method: 'POST' }, moToken);
    expect(approved.status).toBe(200);
    expect(approved.body.complaint.status).toBe('APPROVED');

    const assigned = await api(
      `/complaints/${cmpId}/assign`,
      {
        method: 'POST',
        body: JSON.stringify({
          fieldOfficerId: foId,
          priority: 'high',
          deadline: new Date(Date.now() + 86400000).toISOString(),
        }),
      },
      moToken
    );
    expect(assigned.status).toBe(200);
    expect(assigned.body.complaint.status).toBe('ASSIGNED');

    // Field officer resolves with after photo
    const resolved = await api(
      `/complaints/${cmpId}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({
          afterPhotoUrl: 'data:image/svg+xml;utf8,<svg/>',
          note: 'Cleared and sanitized.',
        }),
      },
      foToken
    );
    expect(resolved.status).toBe(200);
    expect(resolved.body.complaint.status).toBe('AWAITING_VERIFICATION');

    // Citizen verifies as fixed -> CLOSED
    const verified = await api(
      `/complaints/${cmpId}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ result: 'fixed' }),
      },
      citizenToken
    );
    expect(verified.status).toBe(200);
    expect(verified.body.complaint.status).toBe('CLOSED');
    expect(verified.body.complaint.closed_at).toBeTruthy();
  });

  it('runs escalation sweep and analytics SQL views', async () => {
    const moLogin = await api('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role: 'municipal_officer' }),
    });
    const moToken = moLogin.body.token as string;

    const esc = await api('/escalations/run', { method: 'POST' }, moToken);
    expect(esc.status).toBe(200);
    expect(esc.body.escalated).toBeGreaterThanOrEqual(1);

    const [areas, cats, monthly, tallies, recurring] = await Promise.all([
      api('/analytics/areas'),
      api('/analytics/categories'),
      api('/analytics/monthly'),
      api('/analytics/status-tallies'),
      api('/analytics/recurring'),
    ]);

    expect(areas.body.areas.length).toBeGreaterThan(0);
    expect(cats.body.categories.length).toBeGreaterThan(0);
    expect(monthly.body.monthly.length).toBeGreaterThan(0);
    expect(tallies.body.tallies.CLOSED).toBeGreaterThan(0);
    expect(recurring.body.recurring.length).toBeGreaterThan(0);
  });
});
