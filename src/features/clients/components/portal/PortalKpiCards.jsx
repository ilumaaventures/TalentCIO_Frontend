import React from 'react';
import { Users, Lock, Unlock, FileText, ShieldCheck } from 'lucide-react';

const PortalKpiCards = ({ summary, users }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Shared Profiles */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Shared Profiles</span>
          <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users size={16} />
          </div>
        </div>
        <div className="mt-3">
          <span className="text-2xl font-black text-slate-900">{summary.totalSharedCandidates}</span>
          <span className="text-xs text-slate-500 ml-2">Candidates</span>
        </div>
        <div className="text-xs text-slate-500 mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
          <span>Linked Requisitions</span>
          <span className="font-semibold text-slate-800">{summary.totalRequisitions}</span>
        </div>
      </div>

      {/* Card 2: Contact Privacy Status */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Candidate Contact Info</span>
          <div
            className={`h-8 w-8 rounded-lg flex items-center justify-center ${
              summary.contactsMaskedCount > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {summary.contactsMaskedCount > 0 ? <Lock size={16} /> : <Unlock size={16} />}
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">
            {summary.contactsMaskedCount > 0 ? 'Protected' : 'Full Access'}
          </span>
          <span
            className={`text-[11px] font-bold px-1.5 py-0.5 rounded-sm ${
              summary.contactsMaskedCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {summary.contactsMaskedCount} Masked
          </span>
        </div>
        <div className="text-xs text-slate-500 mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
          <span>Full Contacts Visible:</span>
          <span className="font-semibold text-slate-800">{summary.contactsVisibleCount}</span>
        </div>
      </div>

      {/* Card 3: Resume Download Status */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Resume Access</span>
          <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <FileText size={16} />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">{summary.totalResumesAvailable}</span>
          <span className="text-xs text-slate-500">Resumes Online</span>
        </div>
        <div className="text-xs text-slate-500 mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
          <span>Client Downloads:</span>
          <span className={`font-semibold ${summary.resumesDownloadableCount > 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
            {summary.resumesDownloadableCount > 0 ? `${summary.resumesDownloadableCount} Allowed` : 'Restricted (Gated)'}
          </span>
        </div>
      </div>

      {/* Card 4: Portal Stakeholders */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase text-slate-400 tracking-wider">Portal Users</span>
          <div className="h-8 w-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
            <ShieldCheck size={16} />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-2xl font-black text-slate-900">{users.length}</span>
          <span className="text-xs text-slate-500">Authorized Users</span>
        </div>
        <div className="text-xs text-slate-500 mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
          <span>Active Logins:</span>
          <span className="font-semibold text-emerald-600">
            {users.filter((u) => u.status === 'Active').length} Active
          </span>
        </div>
      </div>
    </div>
  );
};

export default PortalKpiCards;
