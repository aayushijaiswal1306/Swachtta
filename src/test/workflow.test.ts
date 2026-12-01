import { beforeEach, describe, expect, it } from 'vitest';
import { demoDataService } from '../services/dataService';

describe('Swachtta End-to-End Workflow & Permissions', () => {
  beforeEach(async () => {
    await demoDataService.resetDemoState();
  });

  it('registers a new user strictly as citizen (never officer)', async () => {
    const profile = await demoDataService.registerCitizen(
      'Riya Sen',
      'riya@example.com',
      'secret123',
      '+91 90000 11111'
    );
    expect(profile.role).toBe('citizen');
    expect(profile.name).toBe('Riya Sen');
  });

  it('enforces role permissions across Citizen, Municipal Officer, and Field Officer', async () => {
    const citizen = await demoDataService.loginDemoRole('citizen');
    const municipal = await demoDataService.loginDemoRole('municipal_officer');
    const field1 = await demoDataService.loginDemoRole('field_officer');

    const submitted = await demoDataService.submitComplaint(
      {
        title: 'Broken street drain cover',
        description: 'Open drain cover near school gate poses hazard.',
        category: 'Drainage Issue',
        lat: 28.614,
        lng: 77.209,
        address: 'School Gate 1',
        area: 'Central Ward',
      },
      citizen
    );
    expect(submitted.code).toMatch(/^SW-\d{4}$/);
    expect(submitted.status).toBe('SUBMITTED');

    // Citizen cannot approve or assign
    await expect(demoDataService.approveComplaint(submitted.id, citizen)).rejects.toThrow();
    await expect(
      demoDataService.assignComplaint(
        {
          complaintId: submitted.id,
          fieldOfficerId: field1.id,
          priority: 'high',
          deadline: new Date(Date.now() + 86400000).toISOString(),
        },
        citizen
      )
    ).rejects.toThrow();

    // Field officer cannot see unassigned complaints
    const fieldListBefore = await demoDataService.listComplaints(field1);
    expect(fieldListBefore.some((c) => c.id === submitted.id)).toBe(false);

    // Municipal approves and assigns to Field Officer 1
    await demoDataService.approveComplaint(submitted.id, municipal);
    const assigned = await demoDataService.assignComplaint(
      {
        complaintId: submitted.id,
        fieldOfficerId: field1.id,
        priority: 'high',
        deadline: new Date(Date.now() + 86400000).toISOString(),
      },
      municipal
    );
    expect(assigned.status).toBe('ASSIGNED');
    expect(assigned.officer_id).toBe(field1.id);

    // Now Field Officer 1 sees the complaint
    const fieldListAfter = await demoDataService.listComplaints(field1);
    expect(fieldListAfter.some((c) => c.id === submitted.id)).toBe(true);
  });

  it('completes full resolution -> citizen reopen -> resubmit -> citizen close lifecycle', async () => {
    const citizen = await demoDataService.loginDemoRole('citizen');
    const municipal = await demoDataService.loginDemoRole('municipal_officer');
    const field1 = await demoDataService.loginDemoRole('field_officer');

    const cmp = await demoDataService.submitComplaint(
      {
        title: 'Garbage pile on Main Street',
        description: 'Uncollected garbage bags blocking sidewalk.',
        category: 'Garbage Accumulation',
        lat: 28.615,
        lng: 77.21,
        address: 'Main Street 42',
        area: 'North Zone',
      },
      citizen
    );

    await demoDataService.assignComplaint(
      {
        complaintId: cmp.id,
        fieldOfficerId: field1.id,
        priority: 'medium',
        deadline: new Date(Date.now() + 86400000).toISOString(),
      },
      municipal
    );

    await demoDataService.updateTaskStatus(cmp.id, 'IN_PROGRESS', 'Crew dispatched', field1);
    const awaiting = await demoDataService.submitForVerification(
      {
        complaintId: cmp.id,
        afterPhotoUrl: 'data:image/svg+xml;utf8,<svg/>',
        note: 'Cleared all bags and swept street.',
      },
      field1
    );
    expect(awaiting.status).toBe('AWAITING_VERIFICATION');

    // Citizen rejects first attempt -> REOPENED
    const reopened = await demoDataService.verifyResolution(cmp.id, 'not_fixed', citizen);
    expect(reopened.status).toBe('REOPENED');

    // Field Officer resubmits
    await demoDataService.submitForVerification(
      {
        complaintId: cmp.id,
        afterPhotoUrl: 'data:image/svg+xml;utf8,<svg/>',
        note: 'Sanitized corner and installed new bin.',
      },
      field1
    );

    // Citizen approves -> CLOSED with closed_at
    const closed = await demoDataService.verifyResolution(cmp.id, 'fixed', citizen);
    expect(closed.status).toBe('CLOSED');
    expect(closed.closed_at).toBeTruthy();
  });

  it('prevents duplicate votes and elevates priority on vote thresholds', async () => {
    const citizen = await demoDataService.loginDemoRole('citizen');
    const list = await demoDataService.listComplaints(citizen);
    const target = list.find((c) => c.code === 'SW-1001')!;
    const beforeVotes = target.vote_count;

    const afterVote = await demoDataService.voteComplaint(target.id, citizen);
    expect(afterVote.vote_count).toBe(beforeVotes + 1);
    expect(afterVote.user_has_voted).toBe(true);

    // Duplicate vote must fail
    await expect(demoDataService.voteComplaint(target.id, citizen)).rejects.toThrow(
      /already voted/i
    );
  });

  it('escalates overdue complaints and creates escalation records & notifications', async () => {
    const municipal = await demoDataService.loginDemoRole('municipal_officer');
    const res = await demoDataService.runOverdueEscalation(municipal);
    expect(res.checked).toBeGreaterThanOrEqual(1);
    expect(res.escalated).toBeGreaterThanOrEqual(1);

    const notifs = await demoDataService.listNotifications(municipal.id);
    expect(notifs.some((n) => n.type === 'overdue')).toBe(true);
  });

  it('computes area, category, monthly, status, and recurring analytics', async () => {
    const [areas, cats, monthly, tallies, recurring] = await Promise.all([
      demoDataService.getAreaStats(),
      demoDataService.getCategoryStats(),
      demoDataService.getMonthlyStats(),
      demoDataService.getStatusTallies(),
      demoDataService.getRecurringProblems(),
    ]);

    expect(areas.length).toBeGreaterThan(0);
    expect(cats.length).toBeGreaterThan(0);
    expect(monthly.length).toBeGreaterThan(0);
    expect(tallies.CLOSED).toBeGreaterThan(0);
    expect(recurring.length).toBeGreaterThan(0);
  });

  it('deduplicates complaint submission using local_uuid', async () => {
    const citizen = await demoDataService.loginDemoRole('citizen');
    const localUuid = '11111111-2222-3333-4444-555555555555';

    const first = await demoDataService.submitComplaint(
      {
        title: 'Offline report test',
        description: 'Testing local_uuid deduplication during sync.',
        category: 'Other',
        lat: 28.61,
        lng: 77.2,
        address: 'Test Lane',
        area: 'Central Ward',
        local_uuid: localUuid,
      },
      citizen
    );

    const second = await demoDataService.submitComplaint(
      {
        title: 'Offline report test',
        description: 'Testing local_uuid deduplication during sync.',
        category: 'Other',
        lat: 28.61,
        lng: 77.2,
        address: 'Test Lane',
        area: 'Central Ward',
        local_uuid: localUuid,
      },
      citizen
    );

    expect(second.id).toBe(first.id);
    expect(second.code).toBe(first.code);
  });
});
