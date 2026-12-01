import {
  DEMO_PROFILES,
  INITIAL_COMPLAINTS,
  INITIAL_NOTIFICATIONS,
} from '../data/seedData';
import { offlineDb } from '../lib/offlineDb';
import { isDemoMode, restApiBaseUrl, supabase, useRestApi } from '../lib/supabase';
import type {
  AreaStats,
  CategoryStats,
  Complaint,
  ComplaintCategory,
  ComplaintDraft,
  ComplaintDraftPayload,
  ComplaintPriority,
  ComplaintStatus,
  ImageType,
  MonthlyStats,
  NotificationItem,
  Profile,
  RecurringProblem,
} from '../types';

export interface SubmitComplaintInput {
  title: string;
  description: string;
  category: ComplaintCategory;
  lat: number;
  lng: number;
  address: string;
  area: string;
  photoDataUrl?: string;
  local_uuid?: string;
}

export interface AssignComplaintInput {
  complaintId: string;
  fieldOfficerId: string;
  priority: ComplaintPriority;
  deadline: string;
}

export interface ResolveComplaintInput {
  complaintId: string;
  note: string;
  beforePhotoUrl?: string;
  afterPhotoUrl: string;
}

export interface IDataService {
  // Auth & Profiles
  getCurrentProfile(): Promise<Profile | null>;
  login(email: string, password: string): Promise<Profile>;
  loginDemoRole(role: Profile['role']): Promise<Profile>;
  registerCitizen(name: string, email: string, password: string, phone?: string): Promise<Profile>;
  logout(): Promise<void>;
  getFieldOfficers(): Promise<Profile[]>;

  // Complaints
  listComplaints(viewer: Profile | null): Promise<Complaint[]>;
  getComplaintByIdOrCode(idOrCode: string, viewer: Profile | null): Promise<Complaint | null>;
  submitComplaint(input: SubmitComplaintInput, citizen: Profile): Promise<Complaint>;

  // Municipal Officer Actions
  approveComplaint(complaintId: string, officer: Profile): Promise<Complaint>;
  rejectComplaint(complaintId: string, reason: string, officer: Profile): Promise<Complaint>;
  assignComplaint(input: AssignComplaintInput, officer: Profile): Promise<Complaint>;
  runOverdueEscalation(actor?: Profile): Promise<{ checked: number; escalated: number }>;

  // Field Officer Actions
  updateTaskStatus(
    complaintId: string,
    status: 'IN_PROGRESS' | 'AWAITING_VERIFICATION',
    note: string,
    fieldOfficer: Profile
  ): Promise<Complaint>;
  uploadComplaintPhoto(
    complaintId: string,
    url: string,
    type: ImageType,
    uploader: Profile
  ): Promise<Complaint>;
  submitForVerification(input: ResolveComplaintInput, fieldOfficer: Profile): Promise<Complaint>;

  // Citizen Actions
  voteComplaint(complaintId: string, user: Profile): Promise<Complaint>;
  verifyResolution(
    complaintId: string,
    result: 'fixed' | 'not_fixed',
    citizen: Profile
  ): Promise<Complaint>;

  // Notifications
  listNotifications(userId: string): Promise<NotificationItem[]>;
  markNotificationRead(notificationId: string, userId: string): Promise<void>;
  markAllNotificationsRead(userId: string): Promise<void>;

  // Analytics & Views
  getAreaStats(): Promise<AreaStats[]>;
  getCategoryStats(): Promise<CategoryStats[]>;
  getMonthlyStats(): Promise<MonthlyStats[]>;
  getStatusTallies(): Promise<Record<ComplaintStatus, number>>;
  getRecurringProblems(): Promise<RecurringProblem[]>;

  // Offline Drafts
  saveDraft(userId: string, payload: ComplaintDraftPayload): Promise<ComplaintDraft>;
  listDrafts(userId: string): Promise<ComplaintDraft[]>;
  deleteDraft(localUuid: string): Promise<void>;
  syncPendingDrafts(user: Profile): Promise<{ synced: number; failed: number }>;
}

const DEMO_STORAGE_KEY = 'swachtta_demo_state_v1';
const DEMO_SESSION_KEY = 'swachtta_demo_session_user_id';

interface DemoState {
  profiles: Profile[];
  complaints: Complaint[];
  notifications: NotificationItem[];
  votes: Record<string, string[]>; // complaintId -> userIds[]
  nextCodeNum: number;
}

const NEXT_PRIORITY: Record<ComplaintPriority, ComplaintPriority> = {
  low: 'medium',
  medium: 'high',
  high: 'critical',
  critical: 'critical',
};

function makeDefaultDemoState(): DemoState {
  const votes: Record<string, string[]> = {};
  for (const c of INITIAL_COMPLAINTS) {
    votes[c.id] = c.user_has_voted ? ['user-citizen-1'] : [];
  }
  return {
    profiles: [...DEMO_PROFILES],
    complaints: structuredClone(INITIAL_COMPLAINTS),
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    votes,
    nextCodeNum: 1012,
  };
}

class DemoDataService implements IDataService {
  private state: DemoState | null = null;

  private async loadState(): Promise<DemoState> {
    if (this.state) return this.state;
    try {
      const record = await offlineDb.demoStore.get(DEMO_STORAGE_KEY);
      if (record) {
        this.state = JSON.parse(record.value) as DemoState;
        return this.state;
      }
    } catch {
      // Fallback to in-memory if IndexedDB unavailable in tests
    }
    this.state = makeDefaultDemoState();
    await this.saveState();
    return this.state;
  }

  private async saveState(): Promise<void> {
    if (!this.state) return;
    try {
      await offlineDb.demoStore.put({
        key: DEMO_STORAGE_KEY,
        value: JSON.stringify(this.state),
      });
    } catch {
      // Ignore IndexedDB errors in headless test environments
    }
  }

  async resetDemoState(): Promise<void> {
    this.state = makeDefaultDemoState();
    await this.saveState();
  }

  private addNotification(
    state: DemoState,
    userId: string,
    complaintId: string | null,
    type: string,
    message: string
  ) {
    state.notifications.unshift({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      created_at: new Date().toISOString(),
      user_id: userId,
      complaint_id: complaintId,
      type,
      message,
      is_read: false,
    });
  }

  private hydrateComplaint(c: Complaint, state: DemoState, viewerId?: string): Complaint {
    const voters = state.votes[c.id] ?? [];
    const officer = c.officer_id ? state.profiles.find((p) => p.id === c.officer_id) : undefined;
    const citizen = state.profiles.find((p) => p.id === c.citizen_id);
    return {
      ...c,
      citizen_name: citizen?.name ?? c.citizen_name ?? 'Citizen',
      officer_name: officer?.name ?? c.officer_name,
      user_has_voted: viewerId ? voters.includes(viewerId) : false,
    };
  }

  async getCurrentProfile(): Promise<Profile | null> {
    const state = await this.loadState();
    const userId = localStorage.getItem(DEMO_SESSION_KEY);
    if (!userId) return null;
    return state.profiles.find((p) => p.id === userId) ?? null;
  }

  async login(email: string, _password: string): Promise<Profile> {
    const state = await this.loadState();
    const profile = state.profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (!profile) {
      throw new Error('Invalid credentials. In Demo Mode, use a demo account or register as a Citizen.');
    }
    localStorage.setItem(DEMO_SESSION_KEY, profile.id);
    return profile;
  }

  async loginDemoRole(role: Profile['role']): Promise<Profile> {
    const state = await this.loadState();
    const profile = state.profiles.find((p) => p.role === role);
    if (!profile) throw new Error(`No demo profile found for role ${role}`);
    localStorage.setItem(DEMO_SESSION_KEY, profile.id);
    return profile;
  }

  async registerCitizen(
    name: string,
    email: string,
    _password: string,
    phone?: string
  ): Promise<Profile> {
    const state = await this.loadState();
    const exists = state.profiles.some((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (exists) {
      throw new Error('An account with this email already exists.');
    }
    // Security: self-registration ALWAYS creates a 'citizen' role
    const newProfile: Profile = {
      id: `user-citizen-${Date.now()}`,
      created_at: new Date().toISOString(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || null,
      role: 'citizen',
    };
    state.profiles.push(newProfile);
    await this.saveState();
    localStorage.setItem(DEMO_SESSION_KEY, newProfile.id);
    return newProfile;
  }

  async logout(): Promise<void> {
    localStorage.removeItem(DEMO_SESSION_KEY);
  }

  async getFieldOfficers(): Promise<Profile[]> {
    const state = await this.loadState();
    return state.profiles.filter((p) => p.role === 'field_officer');
  }

  async listComplaints(viewer: Profile | null): Promise<Complaint[]> {
    const state = await this.loadState();
    let list = state.complaints;

    if (!viewer || viewer.role === 'citizen') {
      const publicStatuses: ComplaintStatus[] = [
        'APPROVED',
        'ASSIGNED',
        'IN_PROGRESS',
        'AWAITING_VERIFICATION',
        'REOPENED',
        'CLOSED',
      ];
      list = list.filter(
        (c) => (viewer && c.citizen_id === viewer.id) || publicStatuses.includes(c.status)
      );
    } else if (viewer.role === 'field_officer') {
      // Field Officer sees ONLY complaints assigned to them
      list = list.filter((c) => c.officer_id === viewer.id);
    }
    // Municipal Officer sees all complaints

    return list
      .map((c) => this.hydrateComplaint(c, state, viewer?.id))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async getComplaintByIdOrCode(idOrCode: string, viewer: Profile | null): Promise<Complaint | null> {
    const state = await this.loadState();
    const norm = idOrCode.trim().toUpperCase();
    const found = state.complaints.find(
      (c) => c.id === idOrCode || c.code.toUpperCase() === norm
    );
    if (!found) return null;

    if (viewer?.role === 'field_officer' && found.officer_id !== viewer.id) {
      throw new Error('Access denied: Field Officers can only view complaints assigned to them.');
    }

    return this.hydrateComplaint(found, state, viewer?.id);
  }

  async submitComplaint(input: SubmitComplaintInput, citizen: Profile): Promise<Complaint> {
    if (citizen.role !== 'citizen') {
      throw new Error('Only citizens can submit new complaints.');
    }
    const state = await this.loadState();

    // Prevent duplicate creation when syncing offline drafts
    if (input.local_uuid) {
      const existing = state.complaints.find((c) => c.local_uuid === input.local_uuid);
      if (existing) {
        return this.hydrateComplaint(existing, state, citizen.id);
      }
    }

    const code = `SW-${state.nextCodeNum++}`;
    const id = `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();

    const newComplaint: Complaint = {
      id,
      created_at: nowIso,
      code,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      status: 'SUBMITTED',
      priority: 'medium',
      lat: input.lat,
      lng: input.lng,
      address: input.address.trim(),
      area: input.area.trim() || 'Central Ward',
      citizen_id: citizen.id,
      citizen_name: citizen.name,
      local_uuid: input.local_uuid ?? null,
      vote_count: 0,
      images: input.photoDataUrl
        ? [
            {
              id: `img-${Date.now()}`,
              created_at: nowIso,
              complaint_id: id,
              url: input.photoDataUrl,
              type: 'report',
              uploaded_by: citizen.id,
            },
          ]
        : [],
      updates: [],
      verifications: [],
      escalations: [],
    };

    state.complaints.unshift(newComplaint);
    state.votes[id] = [];

    this.addNotification(
      state,
      citizen.id,
      id,
      'submitted',
      `Complaint ${code} ("${newComplaint.title}") has been submitted and is awaiting Municipal Officer review.`
    );

    for (const mo of state.profiles.filter((p) => p.role === 'municipal_officer')) {
      this.addNotification(
        state,
        mo.id,
        id,
        'submitted',
        `New complaint ${code} submitted in ${newComplaint.area}: "${newComplaint.title}".`
      );
    }

    await this.saveState();
    return this.hydrateComplaint(newComplaint, state, citizen.id);
  }

  async approveComplaint(complaintId: string, officer: Profile): Promise<Complaint> {
    if (officer.role !== 'municipal_officer') {
      throw new Error('Unauthorized: Only Municipal Officers can approve complaints.');
    }
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === complaintId);
    if (!cmp) throw new Error('Complaint not found.');

    cmp.status = 'APPROVED';
    this.addNotification(
      state,
      cmp.citizen_id,
      cmp.id,
      'approved',
      `Your complaint ${cmp.code} was approved by the Municipal Officer.`
    );
    await this.saveState();
    return this.hydrateComplaint(cmp, state, officer.id);
  }

  async rejectComplaint(complaintId: string, reason: string, officer: Profile): Promise<Complaint> {
    if (officer.role !== 'municipal_officer') {
      throw new Error('Unauthorized: Only Municipal Officers can reject complaints.');
    }
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === complaintId);
    if (!cmp) throw new Error('Complaint not found.');

    cmp.status = 'REJECTED';
    cmp.rejection_reason = reason.trim() || 'Does not meet municipal criteria.';
    this.addNotification(
      state,
      cmp.citizen_id,
      cmp.id,
      'rejected',
      `Your complaint ${cmp.code} was rejected: ${cmp.rejection_reason}`
    );
    await this.saveState();
    return this.hydrateComplaint(cmp, state, officer.id);
  }

  async assignComplaint(input: AssignComplaintInput, officer: Profile): Promise<Complaint> {
    if (officer.role !== 'municipal_officer') {
      throw new Error('Unauthorized: Only Municipal Officers can assign Field Officers.');
    }
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === input.complaintId);
    if (!cmp) throw new Error('Complaint not found.');

    const fieldOfficer = state.profiles.find(
      (p) => p.id === input.fieldOfficerId && p.role === 'field_officer'
    );
    if (!fieldOfficer) throw new Error('Selected Field Officer not found.');

    cmp.status = 'ASSIGNED';
    cmp.officer_id = fieldOfficer.id;
    cmp.officer_name = fieldOfficer.name;
    cmp.priority = input.priority;
    cmp.deadline = input.deadline;

    cmp.updates.push({
      id: `upd-${Date.now()}`,
      created_at: new Date().toISOString(),
      complaint_id: cmp.id,
      field_officer_id: fieldOfficer.id,
      status: 'ASSIGNED',
      note: `Assigned to ${fieldOfficer.name} by ${officer.name} with ${input.priority} priority.`,
    });

    this.addNotification(
      state,
      cmp.citizen_id,
      cmp.id,
      'assigned',
      `Complaint ${cmp.code} has been assigned to Field Officer ${fieldOfficer.name}.`
    );
    this.addNotification(
      state,
      fieldOfficer.id,
      cmp.id,
      'assigned',
      `You have been assigned complaint ${cmp.code} ("${cmp.title}") with ${input.priority} priority.`
    );

    await this.saveState();
    return this.hydrateComplaint(cmp, state, officer.id);
  }

  async runOverdueEscalation(actor?: Profile): Promise<{ checked: number; escalated: number }> {
    const state = await this.loadState();
    const nowMs = Date.now();
    const activeStatuses: ComplaintStatus[] = ['ASSIGNED', 'IN_PROGRESS', 'REOPENED'];

    const overdue = state.complaints.filter(
      (c) =>
        activeStatuses.includes(c.status) &&
        c.deadline &&
        new Date(c.deadline).getTime() < nowMs &&
        !c.closed_at
    );

    const municipalOfficers = state.profiles.filter((p) => p.role === 'municipal_officer');
    let escalated = 0;

    for (const c of overdue) {
      const twelveHoursAgo = nowMs - 12 * 3600 * 1000;
      const recentlyEscalated = c.escalations.some(
        (e) => new Date(e.escalated_at).getTime() >= twelveHoursAgo
      );
      if (recentlyEscalated) continue;

      const newPriority = NEXT_PRIORITY[c.priority];
      c.priority = newPriority;
      const escRecord = {
        id: `esc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date().toISOString(),
        complaint_id: c.id,
        escalated_at: new Date().toISOString(),
        reason: `Deadline (${new Date(c.deadline!).toLocaleString()}) exceeded without resolution. Priority escalated to ${newPriority.toUpperCase()}.`,
        escalated_to: municipalOfficers[0]?.id ?? null,
      };
      c.escalations.push(escRecord);

      for (const mo of municipalOfficers) {
        this.addNotification(
          state,
          mo.id,
          c.id,
          'overdue',
          `OVERDUE ESCALATION: Complaint ${c.code} passed its deadline. Priority raised to ${newPriority.toUpperCase()}.`
        );
      }
      if (c.officer_id) {
        this.addNotification(
          state,
          c.officer_id,
          c.id,
          'overdue',
          `OVERDUE ALERT: Task ${c.code} exceeded its deadline and was escalated to ${newPriority.toUpperCase()} priority.`
        );
      }
      escalated++;
    }

    if (escalated > 0 || actor) {
      await this.saveState();
    }
    return { checked: overdue.length, escalated };
  }

  async updateTaskStatus(
    complaintId: string,
    status: 'IN_PROGRESS' | 'AWAITING_VERIFICATION',
    note: string,
    fieldOfficer: Profile
  ): Promise<Complaint> {
    if (fieldOfficer.role !== 'field_officer') {
      throw new Error('Unauthorized: Only Field Officers can update task status.');
    }
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === complaintId);
    if (!cmp) throw new Error('Complaint not found.');
    if (cmp.officer_id !== fieldOfficer.id) {
      throw new Error('Access denied: You are not assigned to this complaint.');
    }

    cmp.status = status;
    cmp.updates.push({
      id: `upd-${Date.now()}`,
      created_at: new Date().toISOString(),
      complaint_id: cmp.id,
      field_officer_id: fieldOfficer.id,
      status,
      note: note.trim() || `Status updated to ${status}.`,
    });

    if (status === 'AWAITING_VERIFICATION') {
      this.addNotification(
        state,
        cmp.citizen_id,
        cmp.id,
        'resolved',
        `Complaint ${cmp.code} has been resolved by ${fieldOfficer.name}. Please verify the fix.`
      );
    }

    await this.saveState();
    return this.hydrateComplaint(cmp, state, fieldOfficer.id);
  }

  async uploadComplaintPhoto(
    complaintId: string,
    url: string,
    type: ImageType,
    uploader: Profile
  ): Promise<Complaint> {
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === complaintId);
    if (!cmp) throw new Error('Complaint not found.');

    if (type !== 'report' && (uploader.role !== 'field_officer' || cmp.officer_id !== uploader.id)) {
      throw new Error('Unauthorized: Only the assigned Field Officer can upload before/after photos.');
    }

    cmp.images.push({
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      created_at: new Date().toISOString(),
      complaint_id: cmp.id,
      url,
      type,
      uploaded_by: uploader.id,
    });
    await this.saveState();
    return this.hydrateComplaint(cmp, state, uploader.id);
  }

  async submitForVerification(
    input: ResolveComplaintInput,
    fieldOfficer: Profile
  ): Promise<Complaint> {
    if (fieldOfficer.role !== 'field_officer') {
      throw new Error('Unauthorized: Only Field Officers can submit resolutions.');
    }
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === input.complaintId);
    if (!cmp) throw new Error('Complaint not found.');
    if (cmp.officer_id !== fieldOfficer.id) {
      throw new Error('Access denied: You are not assigned to this complaint.');
    }

    const nowIso = new Date().toISOString();
    if (input.beforePhotoUrl) {
      cmp.images.push({
        id: `img-bef-${Date.now()}`,
        created_at: nowIso,
        complaint_id: cmp.id,
        url: input.beforePhotoUrl,
        type: 'before',
        uploaded_by: fieldOfficer.id,
      });
    }
    cmp.images.push({
      id: `img-aft-${Date.now() + 1}`,
      created_at: nowIso,
      complaint_id: cmp.id,
      url: input.afterPhotoUrl,
      type: 'after',
      uploaded_by: fieldOfficer.id,
    });

    cmp.status = 'AWAITING_VERIFICATION';
    cmp.updates.push({
      id: `upd-${Date.now()}`,
      created_at: nowIso,
      complaint_id: cmp.id,
      field_officer_id: fieldOfficer.id,
      status: 'AWAITING_VERIFICATION',
      note: input.note.trim(),
    });
    cmp.verifications.push({
      id: `ver-l1-${Date.now()}`,
      created_at: nowIso,
      complaint_id: cmp.id,
      citizen_id: cmp.citizen_id,
      level: 1,
      result: 'fixed',
    });

    this.addNotification(
      state,
      cmp.citizen_id,
      cmp.id,
      'resolved',
      `Complaint ${cmp.code} has been resolved by ${fieldOfficer.name}. Please verify the before/after photos.`
    );

    await this.saveState();
    return this.hydrateComplaint(cmp, state, fieldOfficer.id);
  }

  async voteComplaint(complaintId: string, user: Profile): Promise<Complaint> {
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === complaintId);
    if (!cmp) throw new Error('Complaint not found.');

    const voters = state.votes[complaintId] ?? [];
    if (voters.includes(user.id)) {
      throw new Error('You have already voted on this complaint.');
    }

    voters.push(user.id);
    state.votes[complaintId] = voters;
    cmp.vote_count += 1;

    // Feed community votes into complaint priority
    if (cmp.vote_count >= 25 && cmp.priority !== 'critical') {
      cmp.priority = 'critical';
    } else if (cmp.vote_count >= 10 && (cmp.priority === 'low' || cmp.priority === 'medium')) {
      cmp.priority = 'high';
    }

    await this.saveState();
    return this.hydrateComplaint(cmp, state, user.id);
  }

  async verifyResolution(
    complaintId: string,
    result: 'fixed' | 'not_fixed',
    citizen: Profile
  ): Promise<Complaint> {
    const state = await this.loadState();
    const cmp = state.complaints.find((c) => c.id === complaintId);
    if (!cmp) throw new Error('Complaint not found.');
    if (cmp.citizen_id !== citizen.id) {
      throw new Error('Unauthorized: Only the reporting citizen can verify this complaint.');
    }
    if (cmp.status !== 'AWAITING_VERIFICATION') {
      throw new Error('This complaint is not currently awaiting verification.');
    }

    const nowIso = new Date().toISOString();
    cmp.verifications.push({
      id: `ver-l2-${Date.now()}`,
      created_at: nowIso,
      complaint_id: cmp.id,
      citizen_id: citizen.id,
      level: 2,
      result,
    });

    if (result === 'fixed') {
      cmp.status = 'CLOSED';
      cmp.closed_at = nowIso;
      cmp.updates.push({
        id: `upd-${Date.now()}`,
        created_at: nowIso,
        complaint_id: cmp.id,
        field_officer_id: cmp.officer_id ?? citizen.id,
        status: 'CLOSED',
        note: 'Citizen verified resolution as "Yes, fixed". Complaint closed.',
      });
      this.addNotification(
        state,
        cmp.citizen_id,
        cmp.id,
        'closed',
        `Complaint ${cmp.code} is now CLOSED. Thank you for verifying!`
      );
      if (cmp.officer_id) {
        this.addNotification(
          state,
          cmp.officer_id,
          cmp.id,
          'closed',
          `Citizen verified and closed complaint ${cmp.code}.`
        );
      }
    } else {
      cmp.status = 'REOPENED';
      cmp.updates.push({
        id: `upd-${Date.now()}`,
        created_at: nowIso,
        complaint_id: cmp.id,
        field_officer_id: cmp.officer_id ?? citizen.id,
        status: 'REOPENED',
        note: 'Citizen reported "No, still exists". Complaint reopened and returned to Field Officer.',
      });
      this.addNotification(
        state,
        cmp.citizen_id,
        cmp.id,
        'reopened',
        `Complaint ${cmp.code} was reopened and returned to the Field Officer.`
      );
      if (cmp.officer_id) {
        this.addNotification(
          state,
          cmp.officer_id,
          cmp.id,
          'reopened',
          `Complaint ${cmp.code} was marked "Not Fixed" by the citizen and reopened.`
        );
      }
    }

    await this.saveState();
    return this.hydrateComplaint(cmp, state, citizen.id);
  }

  async listNotifications(userId: string): Promise<NotificationItem[]> {
    const state = await this.loadState();
    return state.notifications
      .filter((n) => n.user_id === userId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  async markNotificationRead(notificationId: string, userId: string): Promise<void> {
    const state = await this.loadState();
    const n = state.notifications.find((item) => item.id === notificationId && item.user_id === userId);
    if (n) {
      n.is_read = true;
      await this.saveState();
    }
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    const state = await this.loadState();
    for (const n of state.notifications) {
      if (n.user_id === userId) n.is_read = true;
    }
    await this.saveState();
  }

  async getAreaStats(): Promise<AreaStats[]> {
    const state = await this.loadState();
    const map = new Map<string, AreaStats>();
    const nowMs = Date.now();
    for (const c of state.complaints) {
      const cur = map.get(c.area) ?? {
        area: c.area,
        total_complaints: 0,
        closed_complaints: 0,
        active_complaints: 0,
        overdue_complaints: 0,
      };
      cur.total_complaints += 1;
      if (c.status === 'CLOSED') cur.closed_complaints += 1;
      if (c.status !== 'CLOSED' && c.status !== 'REJECTED') cur.active_complaints += 1;
      if (
        c.deadline &&
        new Date(c.deadline).getTime() < nowMs &&
        !['CLOSED', 'REJECTED', 'AWAITING_VERIFICATION'].includes(c.status)
      ) {
        cur.overdue_complaints += 1;
      }
      map.set(c.area, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total_complaints - a.total_complaints);
  }

  async getCategoryStats(): Promise<CategoryStats[]> {
    const state = await this.loadState();
    const map = new Map<string, { total: number; closed: number; hoursSum: number }>();
    const nowMs = Date.now();
    for (const c of state.complaints) {
      const cur = map.get(c.category) ?? { total: 0, closed: 0, hoursSum: 0 };
      cur.total += 1;
      if (c.status === 'CLOSED') cur.closed += 1;
      const endMs = c.closed_at ? new Date(c.closed_at).getTime() : nowMs;
      cur.hoursSum += Math.max(1, (endMs - new Date(c.created_at).getTime()) / 3600000);
      map.set(c.category, cur);
    }
    return Array.from(map.entries())
      .map(([category, v]) => ({
        category,
        total_complaints: v.total,
        closed_complaints: v.closed,
        avg_hours: Math.round((v.hoursSum / v.total) * 10) / 10,
      }))
      .sort((a, b) => b.total_complaints - a.total_complaints);
  }

  async getMonthlyStats(): Promise<MonthlyStats[]> {
    const state = await this.loadState();
    const map = new Map<string, MonthlyStats>();
    for (const c of state.complaints) {
      const month = c.created_at.slice(0, 7);
      const cur = map.get(month) ?? { month, submitted: 0, resolved: 0, reopened: 0 };
      cur.submitted += 1;
      if (c.status === 'CLOSED') cur.resolved += 1;
      if (c.status === 'REOPENED') cur.reopened += 1;
      map.set(month, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }

  async getStatusTallies(): Promise<Record<ComplaintStatus, number>> {
    const state = await this.loadState();
    const tallies: Record<ComplaintStatus, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      APPROVED: 0,
      REJECTED: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      AWAITING_VERIFICATION: 0,
      REOPENED: 0,
      CLOSED: 0,
    };
    for (const c of state.complaints) {
      tallies[c.status] = (tallies[c.status] ?? 0) + 1;
    }
    return tallies;
  }

  async getRecurringProblems(): Promise<RecurringProblem[]> {
    const state = await this.loadState();
    const groups = new Map<
      string,
      {
        grid_lat: number;
        grid_lng: number;
        area: string;
        category: string;
        codes: string[];
        last: string;
      }
    >();

    for (const c of state.complaints) {
      const glat = Math.round(c.lat * 1000) / 1000;
      const glng = Math.round(c.lng * 1000) / 1000;
      const key = `${glat}|${glng}|${c.category}`;
      const cur = groups.get(key) ?? {
        grid_lat: glat,
        grid_lng: glng,
        area: c.area,
        category: c.category,
        codes: [],
        last: c.created_at,
      };
      cur.codes.push(c.code);
      if (c.created_at > cur.last) cur.last = c.created_at;
      groups.set(key, cur);
    }

    return Array.from(groups.values())
      .filter((g) => g.codes.length >= 2)
      .map((g) => ({
        grid_lat: g.grid_lat,
        grid_lng: g.grid_lng,
        area: g.area,
        category: g.category,
        occurrence_count: g.codes.length,
        last_reported_at: g.last,
        complaint_codes: g.codes,
      }))
      .sort((a, b) => b.occurrence_count - a.occurrence_count);
  }

  async saveDraft(userId: string, payload: ComplaintDraftPayload): Promise<ComplaintDraft> {
    const draft: ComplaintDraft = {
      local_uuid: crypto.randomUUID ? crypto.randomUUID() : `draft-${Date.now()}-${Math.random()}`,
      user_id: userId,
      payload,
      sync_status: 'pending_sync',
      created_at: new Date().toISOString(),
    };
    await offlineDb.drafts.add(draft);
    return draft;
  }

  async listDrafts(userId: string): Promise<ComplaintDraft[]> {
    return offlineDb.drafts
      .where('user_id')
      .equals(userId)
      .reverse()
      .sortBy('created_at');
  }

  async deleteDraft(localUuid: string): Promise<void> {
    await offlineDb.drafts.where('local_uuid').equals(localUuid).delete();
  }

  async syncPendingDrafts(user: Profile): Promise<{ synced: number; failed: number }> {
    const pending = await offlineDb.drafts
      .where('user_id')
      .equals(user.id)
      .filter((d) => d.sync_status === 'pending_sync')
      .toArray();

    let synced = 0;
    let failed = 0;
    for (const draft of pending) {
      try {
        const created = await this.submitComplaint(
          {
            ...draft.payload,
            local_uuid: draft.local_uuid,
          },
          user
        );
        if (draft.id !== undefined) {
          await offlineDb.drafts.update(draft.id, {
            sync_status: 'synced',
            synced_code: created.code,
          });
        }
        synced++;
      } catch (err) {
        if (draft.id !== undefined) {
          await offlineDb.drafts.update(draft.id, {
            sync_status: 'failed',
            error_message: (err as Error).message,
          });
        }
        failed++;
      }
    }
    return { synced, failed };
  }
}

class SupabaseDataService implements IDataService {
  private get client() {
    if (!supabase) throw new Error('Supabase client is not configured.');
    return supabase;
  }

  async getCurrentProfile(): Promise<Profile | null> {
    const { data: sessionData } = await this.client.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (!uid) return null;
    const { data, error } = await this.client.from('profiles').select('*').eq('id', uid).single();
    if (error) return null;
    return data as Profile;
  }

  async login(email: string, password: string): Promise<Profile> {
    const { data, error } = await this.client.auth.signInWithPassword({ email, password });
    if (error || !data.user) throw new Error(error?.message || 'Login failed');
    const profile = await this.getCurrentProfile();
    if (!profile) throw new Error('Profile not found for authenticated user.');
    return profile;
  }

  async loginDemoRole(_role: Profile['role']): Promise<Profile> {
    throw new Error('Quick demo login is only available when VITE_DEMO_MODE=true.');
  }

  async registerCitizen(
    name: string,
    email: string,
    password: string,
    phone?: string
  ): Promise<Profile> {
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      options: { data: { name, phone } },
    });
    if (error || !data.user) throw new Error(error?.message || 'Registration failed');
    const profile = await this.getCurrentProfile();
    if (!profile) {
      return {
        id: data.user.id,
        created_at: new Date().toISOString(),
        name,
        email,
        phone: phone ?? null,
        role: 'citizen',
      };
    }
    return profile;
  }

  async logout(): Promise<void> {
    await this.client.auth.signOut();
  }

  async getFieldOfficers(): Promise<Profile[]> {
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('role', 'field_officer');
    if (error) throw error;
    return (data ?? []) as Profile[];
  }

  private async hydrateRows(rows: any[], viewerId?: string): Promise<Complaint[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [{ data: images }, { data: updates }, { data: verifications }, { data: escalations }, { data: votes }] =
      await Promise.all([
        this.client.from('complaint_images').select('*').in('complaint_id', ids),
        this.client.from('complaint_updates').select('*').in('complaint_id', ids),
        this.client.from('verification_records').select('*').in('complaint_id', ids),
        this.client.from('escalation_records').select('*').in('complaint_id', ids),
        this.client.from('community_votes').select('complaint_id, user_id').in('complaint_id', ids),
      ]);

    return rows.map((r) => {
      const cmpVotes = (votes ?? []).filter((v) => v.complaint_id === r.id);
      return {
        ...r,
        vote_count: cmpVotes.length,
        user_has_voted: viewerId ? cmpVotes.some((v) => v.user_id === viewerId) : false,
        images: (images ?? []).filter((i) => i.complaint_id === r.id),
        updates: (updates ?? []).filter((u) => u.complaint_id === r.id),
        verifications: (verifications ?? []).filter((v) => v.complaint_id === r.id),
        escalations: (escalations ?? []).filter((e) => e.complaint_id === r.id),
      } as Complaint;
    });
  }

  async listComplaints(viewer: Profile | null): Promise<Complaint[]> {
    const { data, error } = await this.client
      .from('complaints')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return this.hydrateRows(data ?? [], viewer?.id);
  }

  async getComplaintByIdOrCode(idOrCode: string, viewer: Profile | null): Promise<Complaint | null> {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrCode);
    const query = this.client.from('complaints').select('*');
    const { data, error } = await (isUuid
      ? query.eq('id', idOrCode)
      : query.eq('code', idOrCode.toUpperCase())
    ).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const hydrated = await this.hydrateRows([data], viewer?.id);
    return hydrated[0] ?? null;
  }

  async submitComplaint(input: SubmitComplaintInput, citizen: Profile): Promise<Complaint> {
    if (input.local_uuid) {
      const { data: existing } = await this.client
        .from('complaints')
        .select('*')
        .eq('local_uuid', input.local_uuid)
        .maybeSingle();
      if (existing) {
        const res = await this.hydrateRows([existing], citizen.id);
        return res[0];
      }
    }

    const { data, error } = await this.client
      .from('complaints')
      .insert({
        code: '', // Generated by DB trigger SW-####
        title: input.title,
        description: input.description,
        category: input.category,
        lat: input.lat,
        lng: input.lng,
        address: input.address,
        area: input.area || 'Central Ward',
        citizen_id: citizen.id,
        local_uuid: input.local_uuid ?? null,
      })
      .select()
      .single();

    if (error) throw error;

    if (input.photoDataUrl) {
      await this.client.from('complaint_images').insert({
        complaint_id: data.id,
        url: input.photoDataUrl,
        type: 'report',
        uploaded_by: citizen.id,
      });
    }

    const res = await this.hydrateRows([data], citizen.id);
    return res[0];
  }

  async approveComplaint(complaintId: string, officer: Profile): Promise<Complaint> {
    const { data, error } = await this.client
      .from('complaints')
      .update({ status: 'APPROVED' })
      .eq('id', complaintId)
      .select()
      .single();
    if (error) throw error;
    const res = await this.hydrateRows([data], officer.id);
    return res[0];
  }

  async rejectComplaint(complaintId: string, reason: string, officer: Profile): Promise<Complaint> {
    const { data, error } = await this.client
      .from('complaints')
      .update({ status: 'REJECTED', rejection_reason: reason })
      .eq('id', complaintId)
      .select()
      .single();
    if (error) throw error;
    const res = await this.hydrateRows([data], officer.id);
    return res[0];
  }

  async assignComplaint(input: AssignComplaintInput, officer: Profile): Promise<Complaint> {
    const { data, error } = await this.client
      .from('complaints')
      .update({
        status: 'ASSIGNED',
        officer_id: input.fieldOfficerId,
        priority: input.priority,
        deadline: input.deadline,
      })
      .eq('id', input.complaintId)
      .select()
      .single();
    if (error) throw error;

    await this.client.from('officer_assignments').insert({
      complaint_id: input.complaintId,
      field_officer_id: input.fieldOfficerId,
      assigned_by: officer.id,
      priority: input.priority,
      deadline: input.deadline,
    });

    const res = await this.hydrateRows([data], officer.id);
    return res[0];
  }

  async runOverdueEscalation(): Promise<{ checked: number; escalated: number }> {
    const { data, error } = await this.client.functions.invoke('escalate-overdue');
    if (error) throw error;
    return { checked: data?.checked ?? 0, escalated: data?.escalated ?? 0 };
  }

  async updateTaskStatus(
    complaintId: string,
    status: 'IN_PROGRESS' | 'AWAITING_VERIFICATION',
    note: string,
    fieldOfficer: Profile
  ): Promise<Complaint> {
    const { data, error } = await this.client
      .from('complaints')
      .update({ status })
      .eq('id', complaintId)
      .select()
      .single();
    if (error) throw error;

    await this.client.from('complaint_updates').insert({
      complaint_id: complaintId,
      field_officer_id: fieldOfficer.id,
      status,
      note,
    });

    const res = await this.hydrateRows([data], fieldOfficer.id);
    return res[0];
  }

  async uploadComplaintPhoto(
    complaintId: string,
    url: string,
    type: ImageType,
    uploader: Profile
  ): Promise<Complaint> {
    const { error } = await this.client.from('complaint_images').insert({
      complaint_id: complaintId,
      url,
      type,
      uploaded_by: uploader.id,
    });
    if (error) throw error;
    const cmp = await this.getComplaintByIdOrCode(complaintId, uploader);
    if (!cmp) throw new Error('Complaint not found.');
    return cmp;
  }

  async submitForVerification(
    input: ResolveComplaintInput,
    fieldOfficer: Profile
  ): Promise<Complaint> {
    if (input.beforePhotoUrl) {
      await this.uploadComplaintPhoto(input.complaintId, input.beforePhotoUrl, 'before', fieldOfficer);
    }
    await this.uploadComplaintPhoto(input.complaintId, input.afterPhotoUrl, 'after', fieldOfficer);
    return this.updateTaskStatus(input.complaintId, 'AWAITING_VERIFICATION', input.note, fieldOfficer);
  }

  async voteComplaint(complaintId: string, user: Profile): Promise<Complaint> {
    const { error } = await this.client.from('community_votes').insert({
      complaint_id: complaintId,
      user_id: user.id,
    });
    if (error) throw new Error('You have already voted on this complaint.');
    const cmp = await this.getComplaintByIdOrCode(complaintId, user);
    if (!cmp) throw new Error('Complaint not found.');
    return cmp;
  }

  async verifyResolution(
    complaintId: string,
    result: 'fixed' | 'not_fixed',
    citizen: Profile
  ): Promise<Complaint> {
    const { error: verError } = await this.client.from('verification_records').insert({
      complaint_id: complaintId,
      citizen_id: citizen.id,
      level: 2,
      result,
    });
    if (verError) throw verError;

    const newStatus = result === 'fixed' ? 'CLOSED' : 'REOPENED';
    const { data, error } = await this.client
      .from('complaints')
      .update({
        status: newStatus,
        ...(result === 'fixed' ? { closed_at: new Date().toISOString() } : {}),
      })
      .eq('id', complaintId)
      .select()
      .single();
    if (error) throw error;
    const res = await this.hydrateRows([data], citizen.id);
    return res[0];
  }

  async listNotifications(userId: string): Promise<NotificationItem[]> {
    const { data, error } = await this.client
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as NotificationItem[];
  }

  async markNotificationRead(notificationId: string, userId: string): Promise<void> {
    await this.client
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('user_id', userId);
  }

  async markAllNotificationsRead(userId: string): Promise<void> {
    await this.client
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId);
  }

  async getAreaStats(): Promise<AreaStats[]> {
    const { data, error } = await this.client.from('v_area_complaint_totals').select('*');
    if (error) throw error;
    return (data ?? []) as AreaStats[];
  }

  async getCategoryStats(): Promise<CategoryStats[]> {
    const { data, error } = await this.client.from('v_category_complaint_totals').select('*');
    if (error) throw error;
    return (data ?? []) as CategoryStats[];
  }

  async getMonthlyStats(): Promise<MonthlyStats[]> {
    const { data, error } = await this.client.from('v_monthly_complaint_totals').select('*');
    if (error) throw error;
    return (data ?? []) as MonthlyStats[];
  }

  async getStatusTallies(): Promise<Record<ComplaintStatus, number>> {
    const { data, error } = await this.client.from('v_status_tallies').select('*');
    if (error) throw error;
    const tallies: Record<ComplaintStatus, number> = {
      SUBMITTED: 0,
      UNDER_REVIEW: 0,
      APPROVED: 0,
      REJECTED: 0,
      ASSIGNED: 0,
      IN_PROGRESS: 0,
      AWAITING_VERIFICATION: 0,
      REOPENED: 0,
      CLOSED: 0,
    };
    for (const row of data ?? []) {
      tallies[row.status as ComplaintStatus] = row.count;
    }
    return tallies;
  }

  async getRecurringProblems(): Promise<RecurringProblem[]> {
    const { data, error } = await this.client.from('v_recurring_problems').select('*');
    if (error) throw error;
    return (data ?? []) as RecurringProblem[];
  }

  async saveDraft(userId: string, payload: ComplaintDraftPayload): Promise<ComplaintDraft> {
    const draft: ComplaintDraft = {
      local_uuid: crypto.randomUUID(),
      user_id: userId,
      payload,
      sync_status: 'pending_sync',
      created_at: new Date().toISOString(),
    };
    await offlineDb.drafts.add(draft);
    return draft;
  }

  async listDrafts(userId: string): Promise<ComplaintDraft[]> {
    return offlineDb.drafts.where('user_id').equals(userId).reverse().sortBy('created_at');
  }

  async deleteDraft(localUuid: string): Promise<void> {
    await offlineDb.drafts.where('local_uuid').equals(localUuid).delete();
  }

  async syncPendingDrafts(user: Profile): Promise<{ synced: number; failed: number }> {
    const pending = await offlineDb.drafts
      .where('user_id')
      .equals(user.id)
      .filter((d) => d.sync_status === 'pending_sync')
      .toArray();
    let synced = 0;
    let failed = 0;
    for (const draft of pending) {
      try {
        const created = await this.submitComplaint(
          { ...draft.payload, local_uuid: draft.local_uuid },
          user
        );
        if (draft.id !== undefined) {
          await offlineDb.drafts.update(draft.id, {
            sync_status: 'synced',
            synced_code: created.code,
          });
        }
        synced++;
      } catch (err) {
        if (draft.id !== undefined) {
          await offlineDb.drafts.update(draft.id, {
            sync_status: 'failed',
            error_message: (err as Error).message,
          });
        }
        failed++;
      }
    }
    return { synced, failed };
  }
}

const API_TOKEN_KEY = 'swachtta_api_jwt_token';

class ApiDataService implements IDataService {
  private getToken(): string | null {
    return localStorage.getItem(API_TOKEN_KEY);
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${restApiBaseUrl}${path}`, {
      ...options,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  }

  async getCurrentProfile(): Promise<Profile | null> {
    if (!this.getToken()) return null;
    try {
      const data = await this.request<{ profile: Profile }>('/auth/me');
      return data.profile;
    } catch {
      localStorage.removeItem(API_TOKEN_KEY);
      return null;
    }
  }

  async login(email: string, password: string): Promise<Profile> {
    const data = await this.request<{ token: string; profile: Profile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem(API_TOKEN_KEY, data.token);
    return data.profile;
  }

  async loginDemoRole(role: Profile['role']): Promise<Profile> {
    const data = await this.request<{ token: string; profile: Profile }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    localStorage.setItem(API_TOKEN_KEY, data.token);
    return data.profile;
  }

  async registerCitizen(
    name: string,
    email: string,
    password: string,
    phone?: string
  ): Promise<Profile> {
    const data = await this.request<{ token: string; profile: Profile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, phone }),
    });
    localStorage.setItem(API_TOKEN_KEY, data.token);
    return data.profile;
  }

  async logout(): Promise<void> {
    localStorage.removeItem(API_TOKEN_KEY);
  }

  async getFieldOfficers(): Promise<Profile[]> {
    const data = await this.request<{ officers: Profile[] }>('/auth/field-officers');
    return data.officers;
  }

  async listComplaints(_viewer: Profile | null): Promise<Complaint[]> {
    const data = await this.request<{ complaints: Complaint[] }>('/complaints');
    return data.complaints;
  }

  async getComplaintByIdOrCode(idOrCode: string, _viewer: Profile | null): Promise<Complaint | null> {
    try {
      const data = await this.request<{ complaint: Complaint }>(
        `/complaints/${encodeURIComponent(idOrCode)}`
      );
      return data.complaint;
    } catch {
      return null;
    }
  }

  async submitComplaint(input: SubmitComplaintInput, _citizen: Profile): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>('/complaints', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data.complaint;
  }

  async approveComplaint(complaintId: string, _officer: Profile): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${complaintId}/approve`,
      { method: 'POST' }
    );
    return data.complaint;
  }

  async rejectComplaint(
    complaintId: string,
    reason: string,
    _officer: Profile
  ): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${complaintId}/reject`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    );
    return data.complaint;
  }

  async assignComplaint(input: AssignComplaintInput, _officer: Profile): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${input.complaintId}/assign`,
      { method: 'POST', body: JSON.stringify(input) }
    );
    return data.complaint;
  }

  async runOverdueEscalation(): Promise<{ checked: number; escalated: number }> {
    return this.request<{ checked: number; escalated: number }>('/escalations/run', {
      method: 'POST',
    });
  }

  async updateTaskStatus(
    complaintId: string,
    status: 'IN_PROGRESS' | 'AWAITING_VERIFICATION',
    note: string,
    _fieldOfficer: Profile
  ): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${complaintId}/status`,
      { method: 'POST', body: JSON.stringify({ status, note }) }
    );
    return data.complaint;
  }

  async uploadComplaintPhoto(
    complaintId: string,
    url: string,
    type: ImageType,
    _uploader: Profile
  ): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${complaintId}/photos`,
      { method: 'POST', body: JSON.stringify({ url, type }) }
    );
    return data.complaint;
  }

  async submitForVerification(
    input: ResolveComplaintInput,
    _fieldOfficer: Profile
  ): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${input.complaintId}/resolve`,
      { method: 'POST', body: JSON.stringify(input) }
    );
    return data.complaint;
  }

  async voteComplaint(complaintId: string, _user: Profile): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${complaintId}/vote`,
      { method: 'POST' }
    );
    return data.complaint;
  }

  async verifyResolution(
    complaintId: string,
    result: 'fixed' | 'not_fixed',
    _citizen: Profile
  ): Promise<Complaint> {
    const data = await this.request<{ complaint: Complaint }>(
      `/complaints/${complaintId}/verify`,
      { method: 'POST', body: JSON.stringify({ result }) }
    );
    return data.complaint;
  }

  async listNotifications(_userId: string): Promise<NotificationItem[]> {
    const data = await this.request<{ notifications: NotificationItem[] }>('/notifications');
    return data.notifications;
  }

  async markNotificationRead(notificationId: string, _userId: string): Promise<void> {
    await this.request(`/notifications/${notificationId}/read`, { method: 'POST' });
  }

  async markAllNotificationsRead(_userId: string): Promise<void> {
    await this.request('/notifications/read-all', { method: 'POST' });
  }

  async getAreaStats(): Promise<AreaStats[]> {
    const data = await this.request<{ areas: AreaStats[] }>('/analytics/areas');
    return data.areas;
  }

  async getCategoryStats(): Promise<CategoryStats[]> {
    const data = await this.request<{ categories: CategoryStats[] }>('/analytics/categories');
    return data.categories;
  }

  async getMonthlyStats(): Promise<MonthlyStats[]> {
    const data = await this.request<{ monthly: MonthlyStats[] }>('/analytics/monthly');
    return data.monthly;
  }

  async getStatusTallies(): Promise<Record<ComplaintStatus, number>> {
    const data = await this.request<{ tallies: Record<ComplaintStatus, number> }>(
      '/analytics/status-tallies'
    );
    return data.tallies;
  }

  async getRecurringProblems(): Promise<RecurringProblem[]> {
    const data = await this.request<{ recurring: RecurringProblem[] }>('/analytics/recurring');
    return data.recurring;
  }

  async saveDraft(userId: string, payload: ComplaintDraftPayload): Promise<ComplaintDraft> {
    const draft: ComplaintDraft = {
      local_uuid: crypto.randomUUID(),
      user_id: userId,
      payload,
      sync_status: 'pending_sync',
      created_at: new Date().toISOString(),
    };
    await offlineDb.drafts.add(draft);
    return draft;
  }

  async listDrafts(userId: string): Promise<ComplaintDraft[]> {
    return offlineDb.drafts.where('user_id').equals(userId).reverse().sortBy('created_at');
  }

  async deleteDraft(localUuid: string): Promise<void> {
    await offlineDb.drafts.where('local_uuid').equals(localUuid).delete();
  }

  async syncPendingDrafts(user: Profile): Promise<{ synced: number; failed: number }> {
    const pending = await offlineDb.drafts
      .where('user_id')
      .equals(user.id)
      .filter((d) => d.sync_status === 'pending_sync')
      .toArray();
    let synced = 0;
    let failed = 0;
    for (const draft of pending) {
      try {
        const created = await this.submitComplaint(
          { ...draft.payload, local_uuid: draft.local_uuid },
          user
        );
        if (draft.id !== undefined) {
          await offlineDb.drafts.update(draft.id, {
            sync_status: 'synced',
            synced_code: created.code,
          });
        }
        synced++;
      } catch (err) {
        if (draft.id !== undefined) {
          await offlineDb.drafts.update(draft.id, {
            sync_status: 'failed',
            error_message: (err as Error).message,
          });
        }
        failed++;
      }
    }
    return { synced, failed };
  }
}

export const demoDataService = new DemoDataService();
export const dataService: IDataService = useRestApi
  ? new ApiDataService()
  : isDemoMode
  ? demoDataService
  : new SupabaseDataService();
