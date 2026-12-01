export type UserRole = 'citizen' | 'municipal_officer' | 'field_officer';

export type ComplaintStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'AWAITING_VERIFICATION'
  | 'REOPENED'
  | 'CLOSED';

export type ComplaintPriority = 'low' | 'medium' | 'high' | 'critical';

export type ComplaintCategory =
  | 'Garbage Accumulation'
  | 'Broken Streetlight'
  | 'Damaged Road'
  | 'Drainage Issue'
  | 'Water Leakage'
  | 'Public Sanitation'
  | 'Other';

export type ImageType = 'report' | 'before' | 'after';

export interface Profile {
  id: string;
  created_at: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
}

export interface ComplaintImage {
  id: string;
  created_at: string;
  complaint_id: string;
  url: string;
  type: ImageType;
  uploaded_by: string;
}

export interface ComplaintUpdate {
  id: string;
  created_at: string;
  complaint_id: string;
  field_officer_id: string;
  status: ComplaintStatus;
  note: string;
}

export interface OfficerAssignment {
  id: string;
  created_at: string;
  complaint_id: string;
  field_officer_id: string;
  assigned_by: string;
  priority: ComplaintPriority;
  deadline: string;
}

export interface VerificationRecord {
  id: string;
  created_at: string;
  complaint_id: string;
  citizen_id: string;
  level: 1 | 2;
  result: 'fixed' | 'not_fixed';
}

export interface EscalationRecord {
  id: string;
  created_at: string;
  complaint_id: string;
  escalated_at: string;
  reason: string;
  escalated_to?: string | null;
}

export interface Complaint {
  id: string;
  created_at: string;
  code: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  lat: number;
  lng: number;
  address: string;
  area: string;
  citizen_id: string;
  officer_id?: string | null;
  deadline?: string | null;
  closed_at?: string | null;
  local_uuid?: string | null;
  rejection_reason?: string | null;
  // Hydrated convenience fields
  citizen_name?: string;
  officer_name?: string;
  vote_count: number;
  user_has_voted?: boolean;
  images: ComplaintImage[];
  updates: ComplaintUpdate[];
  verifications: VerificationRecord[];
  escalations: EscalationRecord[];
}

export interface NotificationItem {
  id: string;
  created_at: string;
  user_id: string;
  complaint_id?: string | null;
  type: string;
  message: string;
  is_read: boolean;
}

export interface ComplaintDraftPayload {
  title: string;
  description: string;
  category: ComplaintCategory;
  lat: number;
  lng: number;
  address: string;
  area: string;
  photoDataUrl?: string;
}

export interface ComplaintDraft {
  id?: number;
  local_uuid: string;
  user_id: string;
  payload: ComplaintDraftPayload;
  sync_status: 'pending_sync' | 'synced' | 'failed';
  created_at: string;
  synced_code?: string;
  error_message?: string;
}

export interface AreaStats {
  area: string;
  total_complaints: number;
  closed_complaints: number;
  active_complaints: number;
  overdue_complaints: number;
}

export interface CategoryStats {
  category: string;
  total_complaints: number;
  closed_complaints: number;
  avg_hours: number;
}

export interface MonthlyStats {
  month: string;
  submitted: number;
  resolved: number;
  reopened: number;
}

export interface RecurringProblem {
  grid_lat: number;
  grid_lng: number;
  area: string;
  category: string;
  occurrence_count: number;
  last_reported_at: string;
  complaint_codes: string[];
}
