export const ATS_PIPELINE_STATUSES = [
  'Resume Received',
  'Under Review',
  'Approved',
  'Rejected',
  'On Hold',
  'Submitted to Client',
  'Client Shortlisted',
  'Interview Scheduled',
  'Interview Completed',
  'Selected',
  'Offered',
  'Joined',
  'Client Rejected',
  'Dropped'
];

export const STATUS_BADGE_MAP = {
  'Resume Received': 'bg-slate-100 text-slate-700 border-slate-200',
  'Under Review': 'bg-blue-50 text-blue-700 border-blue-200',
  'Approved': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Rejected': 'bg-rose-50 text-rose-700 border-rose-200',
  'On Hold': 'bg-amber-50 text-amber-700 border-amber-200',
  'Submitted to Client': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Client Shortlisted': 'bg-violet-50 text-violet-700 border-violet-200',
  'Interview Scheduled': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  'Interview Completed': 'bg-sky-50 text-sky-700 border-sky-200',
  'Selected': 'bg-teal-50 text-teal-700 border-teal-200',
  'Offered': 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  'Joined': 'bg-green-100 text-green-800 border-green-300',
  'Client Rejected': 'bg-red-50 text-red-700 border-red-200',
  'Dropped': 'bg-zinc-100 text-zinc-600 border-zinc-200'
};

export const POSITION_STATUS_BADGE = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Paused: 'bg-amber-50 text-amber-700 border-amber-200',
  Closed: 'bg-rose-50 text-rose-700 border-rose-200'
};

export const RATE_CARD_TYPES = ['Monthly', 'Hourly', 'Daily', 'Fixed Fee', 'Percentage', 'Custom'];
export const WORK_MODES = ['Onsite', 'Hybrid', 'Remote', 'Flexible'];
export const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Freelance', 'Internship'];

export const getMatchBadgeClasses = (score = 0) => {
  const num = Number(score || 0);
  if (num >= 85) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (num >= 70) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-rose-50 text-rose-700 border-rose-200';
};

export const getAvailabilityBadgeClasses = (text = '') => {
  const lower = String(text || '').toLowerCase();
  if (lower.includes('immediate')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (lower.includes('15')) return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-orange-50 text-orange-700 border-orange-200';
};

export const getInitials = (name = '') => String(name || 'C')
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map((part) => part[0].toUpperCase())
  .join('');
