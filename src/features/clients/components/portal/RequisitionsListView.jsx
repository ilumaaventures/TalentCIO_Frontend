import React from 'react';
import {
  Briefcase,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Lock,
  Plus,
  Search,
  Settings,
  Shield,
  Unlock,
  UserCheck,
  XCircle,
} from 'lucide-react';

const RequisitionsListView = ({
  clientName,
  loading,
  reqSearchQuery,
  onReqSearchChange,
  showSharingGuide,
  onToggleSharingGuide,
  onCreateRequisition,
  filteredRequisitions,
  onOpenRequisition,
  onOpenConfigModal,
  onToggleRequisitionAccess,
  onOpenInPipeline,
}) => {
  return (
    <div className="space-y-4">
      {/* Header & Requisition Search */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Shared Requisitions for {clientName}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select a requisition below to view the candidates shared with this client, their resume access, and contact privacy.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
          <div className="w-full sm:w-60 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={reqSearchQuery}
              onChange={(e) => onReqSearchChange(e.target.value)}
              placeholder="Search job title, ID..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-hidden focus:border-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={onToggleSharingGuide}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors cursor-pointer"
          >
            <HelpCircle size={13} className="text-indigo-600" />
            {showSharingGuide ? 'Hide Guide' : 'How Sharing Works'}
          </button>

          <button
            type="button"
            onClick={onCreateRequisition}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-2xs"
          >
            <Plus size={13} />
            New Requisition
          </button>
        </div>
      </div>

      {/* Guide Card (Collapsible) */}
      {showSharingGuide && (
        <div className="bg-linear-to-r from-indigo-50/70 via-sky-50/50 to-white rounded-xl border border-indigo-100 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-md bg-indigo-100 text-indigo-700">
                <Info size={16} />
              </div>
              <h4 className="text-xs font-bold text-slate-900">
                How Requisition & Candidate Sharing Works in TalentCIO
              </h4>
            </div>
            <button
              onClick={onToggleSharingGuide}
              className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            >
              <XCircle size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
            <div className="bg-white/80 rounded-lg p-3 border border-indigo-50 space-y-1">
              <p className="font-bold text-indigo-900 flex items-center gap-1.5">
                <span className="h-5 w-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">1</span>
                Share a Requisition
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                When creating or editing a requisition in Talent Acquisition, assign it to <strong>{clientName}</strong>. Click <strong>Configure</strong> on the card below to toggle client portal visibility on/off.
              </p>
            </div>

            <div className="bg-white/80 rounded-lg p-3 border border-indigo-50 space-y-1">
              <p className="font-bold text-indigo-900 flex items-center gap-1.5">
                <span className="h-5 w-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">2</span>
                Phase-Gating Control
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Set <strong>Visible From Phase</strong> to choose when candidates appear (e.g. <em>Phase 1</em> for immediate sourced access, or <em>Phase 2</em> for screened/interview candidates).
              </p>
            </div>

            <div className="bg-white/80 rounded-lg p-3 border border-indigo-50 space-y-1">
              <p className="font-bold text-indigo-900 flex items-center gap-1.5">
                <span className="h-5 w-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]">3</span>
                Share Candidates
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                In the TA pipeline, click <strong>Moved to Next Phase</strong> on any candidate (or bulk select) to explicitly share them, or assign a client interviewer to a round.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Requisitions List */}
      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400 text-sm">
          Loading shared requisitions...
        </div>
      ) : filteredRequisitions.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <Briefcase size={36} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No requisitions found</p>
          <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
            {reqSearchQuery
              ? 'No requisitions match your search keywords.'
              : `There are no active requisitions linked to ${clientName} yet.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRequisitions.map((req) => {
            const reqId = String(req._id);
            const candidateCount = req.candidates?.length || 0;
            const vis = req.clientVisibility || {};
            const isContactMasked = vis.maskCandidateContact !== false;
            const isDownloadAllowed = Boolean(vis.allowResumeDownload);

            return (
              <div
                key={reqId}
                onClick={() => onOpenRequisition(reqId)}
                className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-3 cursor-pointer hover:border-indigo-300 hover:shadow-xs transition-all duration-150 group"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-slate-50 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors shrink-0">
                    <Briefcase size={18} />
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">
                        {req.title}
                      </span>
                      <span className="text-xs font-mono font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                        {req.requestId}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                        {req.status || 'Active'}
                      </span>
                    </div>
                    {req.department && (
                      <p className="text-xs text-slate-400 mt-0.5">
                        Department: {req.department}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right side badges & View button */}
                <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap self-stretch md:self-auto justify-between md:justify-end border-t md:border-t-0 pt-2 md:pt-0 border-slate-100">
                  {/* Phase indicator badge */}
                  {vis.enabled === false ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                      Access Disabled
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Phase {(Number(vis.visibleFromPhaseIndex) || 0) + 1}
                      {vis.candidateFilter === 'shortlistedOnly' || vis.onlyShortlisted
                        ? ' • Shortlisted Only'
                        : vis.candidateFilter === 'interviewScheduled'
                        ? ' • Interviews Only'
                        : vis.candidateFilter === 'explicitOnly'
                        ? ' • Explicit Only'
                        : ' Visible'}
                    </span>
                  )}

                  {/* Policy indicators for this requisition */}
                  <div className="flex items-center gap-1.5">
                    {isContactMasked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        <Lock size={11} /> Contact Masked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <Unlock size={11} /> Contact Shared
                      </span>
                    )}

                    {isDownloadAllowed ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                        <Download size={11} /> Resume Allowed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        <Shield size={11} /> Resume Gated
                      </span>
                    )}
                  </div>

                  {/* Candidate count */}
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                    candidateCount > 0
                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                      : 'bg-slate-100 text-slate-500'
                  }`}>
                    <UserCheck size={13} />
                    {candidateCount}
                  </span>

                  {/* Action Buttons */}
                  {reqId !== 'other' && (
                    <div className="flex items-center gap-1 ml-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => onOpenConfigModal(e, req)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 transition-colors cursor-pointer shadow-2xs"
                        title="Configure Phase & Privacy for this requisition"
                      >
                        <Settings size={12} />
                        Configure
                      </button>

                      {vis.enabled === false ? (
                        <button
                          type="button"
                          onClick={(e) => onToggleRequisitionAccess(e, req, true)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-indigo-200 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer shadow-2xs"
                          title="Enable client portal access for this requisition"
                        >
                          <Eye size={12} />
                          Enable
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => onToggleRequisitionAccess(e, req, false)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 transition-colors cursor-pointer shadow-2xs"
                          title="Unshare this requisition from client portal"
                        >
                          <EyeOff size={12} />
                          Unshare
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => onOpenInPipeline(e, reqId)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer shadow-2xs"
                        title="Open Requisition in TA Pipeline to add candidates or advance phases"
                      >
                        <ExternalLink size={12} />
                      </button>
                    </div>
                  )}

                  <span className="text-xs font-bold text-indigo-600 group-hover:text-indigo-700 inline-flex items-center gap-0.5 ml-1">
                    View <ChevronRight size={13} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RequisitionsListView;
