import React from 'react';
import type { Complaint, ComplaintPriority, ComplaintStatus } from '../../types';

const STATUS_STYLES: Record<ComplaintStatus, { label: string; cls: string }> = {
  SUBMITTED: { label: 'Submitted', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  UNDER_REVIEW: { label: 'Under Review', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  APPROVED: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Rejected', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  ASSIGNED: { label: 'Assigned', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  IN_PROGRESS: { label: 'In Progress', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  AWAITING_VERIFICATION: {
    label: 'Awaiting Verification',
    cls: 'bg-purple-50 text-[#7961B5] border-purple-200',
  },
  REOPENED: { label: 'Reopened', cls: 'bg-orange-50 text-orange-800 border-orange-300' },
  CLOSED: { label: 'Closed', cls: 'bg-[#E6F5E8] text-[#075B43] border-[#13845B]/30' },
};

const PRIORITY_STYLES: Record<ComplaintPriority, { label: string; cls: string }> = {
  low: { label: 'Low', cls: 'bg-slate-100 text-slate-600' },
  medium: { label: 'Medium', cls: 'bg-blue-50 text-[#3187D5]' },
  high: { label: 'High', cls: 'bg-amber-50 text-[#C97A16]' },
  critical: { label: 'Critical', cls: 'bg-rose-100 text-rose-800 font-semibold' },
};

export function isComplaintOverdue(c: Complaint): boolean {
  if (!c.deadline) return false;
  if (['CLOSED', 'REJECTED', 'AWAITING_VERIFICATION'].includes(c.status)) return false;
  return new Date(c.deadline).getTime() < Date.now();
}

export const StatusBadge: React.FC<{ status: ComplaintStatus }> = ({ status }) => {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.SUBMITTED;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${s.cls}`}
    >
      {s.label}
    </span>
  );
};

export const PriorityBadge: React.FC<{ priority: ComplaintPriority }> = ({ priority }) => {
  const p = PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.medium;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${p.cls}`}
    >
      {p.label}
    </span>
  );
};

export const OverdueBadge: React.FC = () => (
  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-600 text-white whitespace-nowrap animate-pulse">
    OVERDUE
  </span>
);
