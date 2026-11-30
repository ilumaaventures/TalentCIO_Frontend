import React from 'react';
import { Copy, ExternalLink, RotateCw, UserPlus } from 'lucide-react';

const PortalHeaderBanner = ({
  clientName,
  usersCount,
  summary,
  portalLoginUrl,
  refreshing,
  loading,
  onCopyLink,
  onRefresh,
  onOpenInvite,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-lg font-bold text-slate-900">Client Portal & Shared Engagements</h2>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
            {usersCount} Authorized Users
          </span>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
            {summary.totalSharedCandidates} Shared Profiles
          </span>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
            {summary.totalRequisitions} Requisitions
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Monitor all requisitions and candidates accessible to <strong>{clientName}</strong>, configure privacy guardrails, and manage portal stakeholders.
        </p>
        <div className="flex items-center gap-2 mt-3 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 w-fit">
          <span>Portal URL:</span>
          <code className="font-mono text-indigo-600 font-semibold">{portalLoginUrl}</code>
          <button
            onClick={() => onCopyLink(portalLoginUrl)}
            className="text-slate-400 hover:text-indigo-600 transition-colors cursor-pointer"
            title="Copy Portal URL"
          >
            <Copy size={13} />
          </button>
          <a
            href="/client-portal/login"
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-400 hover:text-indigo-600 ml-1 transition-colors"
            title="Open Portal in New Tab"
          >
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          title="Refresh All Portal Data"
        >
          <RotateCw size={14} className={refreshing || loading ? 'animate-spin' : ''} />
          Refresh
        </button>
        <button
          onClick={onOpenInvite}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
        >
          <UserPlus size={15} />
          Invite Client User
        </button>
      </div>
    </div>
  );
};

export default PortalHeaderBanner;
