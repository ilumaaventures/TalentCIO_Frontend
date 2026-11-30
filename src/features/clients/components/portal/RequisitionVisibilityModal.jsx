import React from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  Loader,
  Lock,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';

const RequisitionVisibilityModal = ({
  clientName,
  configModalReq,
  configVisibility,
  setConfigVisibility,
  savingVisibility,
  onClose,
  onSave,
}) => {
  if (!configModalReq) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[92vh]">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-700 shadow-2xs">
              <Shield size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900">
                  Client Visibility & Phase Access Configuration
                </h3>
                <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                  {configModalReq.requestId}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {configModalReq.title} • {configModalReq.department || 'General'} • Publishing to <strong className="text-slate-700">{clientName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <XCircle size={20} />
          </button>
        </div>

        <form onSubmit={onSave} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto space-y-5 flex-1">
            {/* 1. Master Requisition Portal Visibility Switch */}
            <div
              className={`p-4 rounded-xl border transition-all ${
                configVisibility.enabled
                  ? 'bg-indigo-50/60 border-indigo-200 shadow-2xs'
                  : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2 rounded-lg ${
                      configVisibility.enabled ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    <Eye size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900">
                        Enable Client Visibility for this Requisition
                      </h4>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          configVisibility.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {configVisibility.enabled ? 'Portal Active' : 'Hidden'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      When enabled, {clientName} stakeholders can view and evaluate candidates under this job in their portal according to the rules below.
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={configVisibility.enabled}
                    onChange={(e) => setConfigVisibility((prev) => ({ ...prev, enabled: e.target.checked }))}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>
            </div>

            {/* Warning when disabled */}
            {!configVisibility.enabled && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2.5">
                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Requisition is currently hidden from client</p>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Client users cannot see this job or any of its candidates until visibility is toggled on.
                  </p>
                </div>
              </div>
            )}

            {/* Detailed Settings Grid (2 Columns) */}
            <div className={`grid grid-cols-1 lg:grid-cols-12 gap-5 ${!configVisibility.enabled ? 'opacity-50 pointer-events-none' : ''}`}>
              {/* Left Column (7 cols): Pipeline & Qualification Filter */}
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4 space-y-4 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal size={15} className="text-indigo-600" />
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Candidate Pipeline & Phase Gating
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                      Phase Control
                    </span>
                  </div>

                  {/* Phase Gating Selector */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Phase-Gated Access (Visible From)
                    </label>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Candidates before this phase remain completely hidden from client stakeholders.
                    </p>
                    <select
                      value={configVisibility.visibleFromPhaseIndex}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, visibleFromPhaseIndex: Number(e.target.value) }))}
                      className="w-full text-xs font-semibold border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                    >
                      {(configModalReq.recruitmentPhases && configModalReq.recruitmentPhases.length > 0) ? (
                        configModalReq.recruitmentPhases.map((phase, idx) => (
                          <option key={phase.phaseId || idx} value={idx}>
                            Phase {idx + 1}: {phase.phaseName || `Phase ${idx + 1}`}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value={0}>Phase 1 (Sourced & Screened) - Immediate Visibility</option>
                          <option value={1}>Phase 2 (Interview Rounds) - Screened Candidates Only</option>
                          <option value={2}>Phase 3 (Offer & Hired) - Final Stage Only</option>
                        </>
                      )}
                    </select>
                  </div>

                  {/* Candidate Qualification Filter */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-700">
                        Candidate Qualification Filter
                      </label>
                      <span className="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded">
                        Targeted Sharing
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mb-2.5">
                      Specify which candidates in the selected phase get shared with the client.
                    </p>

                    <div className="space-y-2">
                      {/* Option A: All Candidates in Phase */}
                      <label
                        onClick={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'all', onlyShortlisted: false }))}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          configVisibility.candidateFilter === 'all' && !configVisibility.onlyShortlisted
                            ? 'bg-indigo-50/60 border-indigo-300 ring-1 ring-indigo-200'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="candidateFilter"
                          checked={configVisibility.candidateFilter === 'all' && !configVisibility.onlyShortlisted}
                          onChange={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'all', onlyShortlisted: false }))}
                          className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="flex-1">
                          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Users size={13} className="text-slate-500" />
                            All Candidates in Phase {configVisibility.visibleFromPhaseIndex + 1}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            All candidates currently in Phase {configVisibility.visibleFromPhaseIndex + 1} or beyond will be visible in the client portal.
                          </p>
                        </div>
                      </label>

                      {/* Option B: Phase Shortlisted Only */}
                      <label
                        onClick={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'shortlistedOnly', onlyShortlisted: true }))}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          configVisibility.candidateFilter === 'shortlistedOnly' || configVisibility.onlyShortlisted
                            ? 'bg-purple-50/70 border-purple-300 ring-1 ring-purple-200'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="candidateFilter"
                          checked={configVisibility.candidateFilter === 'shortlistedOnly' || configVisibility.onlyShortlisted}
                          onChange={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'shortlistedOnly', onlyShortlisted: true }))}
                          className="mt-0.5 text-purple-600 focus:ring-purple-500"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                              <CheckCircle2 size={13} className="text-purple-600" />
                              Phase {configVisibility.visibleFromPhaseIndex + 1} Shortlisted Only
                            </p>
                            <span className="text-[9px] font-bold text-purple-700 bg-purple-100 border border-purple-200 px-1.5 py-0.2 rounded uppercase">
                              Recommended
                            </span>
                          </div>
                          <p className="text-[11px] text-purple-700 mt-0.5">
                            Strictly share candidates marked as <strong>Shortlisted</strong> or <strong>Selected</strong> in Phase {configVisibility.visibleFromPhaseIndex + 1}. Unscreened or pending candidates stay hidden.
                          </p>
                        </div>
                      </label>

                      {/* Option C: Interview Scheduled Only */}
                      <label
                        onClick={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'interviewScheduled', onlyShortlisted: false }))}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          configVisibility.candidateFilter === 'interviewScheduled'
                            ? 'bg-indigo-50/60 border-indigo-300 ring-1 ring-indigo-200'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="candidateFilter"
                          checked={configVisibility.candidateFilter === 'interviewScheduled'}
                          onChange={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'interviewScheduled', onlyShortlisted: false }))}
                          className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="flex-1">
                          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Calendar size={13} className="text-slate-500" />
                            Interview Scheduled / Assigned Only
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Only candidates who have an active client interview round or assigned client interviewers.
                          </p>
                        </div>
                      </label>

                      {/* Option D: Explicit Share Only */}
                      <label
                        onClick={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'explicitOnly', onlyShortlisted: false }))}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          configVisibility.candidateFilter === 'explicitOnly'
                            ? 'bg-indigo-50/60 border-indigo-300 ring-1 ring-indigo-200'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="candidateFilter"
                          checked={configVisibility.candidateFilter === 'explicitOnly'}
                          onChange={() => setConfigVisibility((prev) => ({ ...prev, candidateFilter: 'explicitOnly', onlyShortlisted: false }))}
                          className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="flex-1">
                          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Lock size={13} className="text-slate-500" />
                            Manual Explicit Share Only
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            No candidate is visible automatically. Recruiter must manually click &quot;Share Profile&quot; on individual candidates.
                          </p>
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Drop-off & Cleanliness Guardrails */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-200">
                    <label className="text-xs font-bold text-slate-700 block">
                      Pipeline Cleanliness & Drop-Off Guardrails
                    </label>

                    <label className="flex items-start gap-2.5 p-2.5 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={configVisibility.hideRejected}
                        onChange={(e) => setConfigVisibility((prev) => ({ ...prev, hideRejected: e.target.checked }))}
                        className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">Auto-Hide Rejected Candidates</p>
                        <p className="text-[11px] text-slate-500">
                          Automatically removes rejected candidates from the client portal to keep their view clean and focused.
                        </p>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-2.5 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={configVisibility.hideOnHold}
                        onChange={(e) => setConfigVisibility((prev) => ({ ...prev, hideOnHold: e.target.checked }))}
                        className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-800">Auto-Hide Candidates On Hold</p>
                        <p className="text-[11px] text-slate-500">
                          Temporarily hide candidates placed on hold internally until recruiter reactivates them.
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Right Column (5 cols): Privacy & Permissions */}
              <div className="lg:col-span-5 space-y-4">
                {/* Privacy & Anti-Disintermediation */}
                <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={15} className="text-indigo-600" />
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Privacy & Anti-Bypass
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                      Protection
                    </span>
                  </div>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configVisibility.maskCandidateContact}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, maskCandidateContact: e.target.checked }))}
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">Mask Candidate Contact Details</p>
                      <p className="text-[11px] text-slate-500">
                        Conceals email & phone (e.g. h***@gmail.com, 91******34) from client users.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configVisibility.maskCompensation}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, maskCompensation: e.target.checked }))}
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">Mask Compensation (CTC)</p>
                      <p className="text-[11px] text-slate-500">
                        Hides current and expected CTC from client stakeholders.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configVisibility.allowResumeDownload}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, allowResumeDownload: e.target.checked }))}
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">Allow Resume Download</p>
                      <p className="text-[11px] text-slate-500">
                        When unchecked, client can only view redacted resume online and cannot download raw files.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configVisibility.showInternalNotes}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, showInternalNotes: e.target.checked }))}
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">Share Internal Recruiter Notes</p>
                      <p className="text-[11px] text-slate-500">
                        Share internal screening remarks and evaluation feedback with client reviewers.
                      </p>
                    </div>
                  </label>
                </div>

                {/* Client Stakeholder Permissions */}
                <div className="bg-slate-50/70 rounded-xl border border-slate-200 p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <UserCheck size={15} className="text-indigo-600" />
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                        Client Stakeholder Permissions
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                      Permissions
                    </span>
                  </div>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configVisibility.allowClientDecision}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, allowClientDecision: e.target.checked }))}
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">Allow Client Decisions</p>
                      <p className="text-[11px] text-slate-500">
                        Permit client interviewers to submit decisions (Shortlist, Reject, Hold) from portal.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configVisibility.allowClientFeedback}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, allowClientFeedback: e.target.checked }))}
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">Allow Scorecards & Feedback</p>
                      <p className="text-[11px] text-slate-500">
                        Permit client interviewers to submit skill scorecards and written evaluations.
                      </p>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={configVisibility.allowClientScheduling}
                      onChange={(e) => setConfigVisibility((prev) => ({ ...prev, allowClientScheduling: e.target.checked }))}
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-semibold text-slate-800">Self-Service Interview Scheduling</p>
                      <p className="text-[11px] text-slate-500">
                        Permit client stakeholders to propose interview slots directly with candidates.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Dynamic Live Policy Preview Callout */}
            {configVisibility.enabled && (
              <div className="p-3.5 rounded-xl bg-linear-to-r from-indigo-50 via-purple-50/50 to-white border border-indigo-200 flex items-center justify-between flex-wrap gap-2 text-xs shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-indigo-600 text-white shrink-0">
                    <Sparkles size={14} />
                  </div>
                  <div className="text-slate-800">
                    <span className="font-bold text-indigo-900">Active Policy Summary: </span>
                    <span>
                      Visible starting from <strong>Phase {configVisibility.visibleFromPhaseIndex + 1}</strong>
                      {' • '}
                      <strong className={configVisibility.candidateFilter === 'shortlistedOnly' || configVisibility.onlyShortlisted ? 'text-purple-700 underline font-black' : 'text-slate-900'}>
                        {configVisibility.candidateFilter === 'shortlistedOnly' || configVisibility.onlyShortlisted
                          ? 'Phase ' + (configVisibility.visibleFromPhaseIndex + 1) + ' Shortlisted Candidates Only'
                          : configVisibility.candidateFilter === 'interviewScheduled'
                          ? 'Interview Scheduled Only'
                          : configVisibility.candidateFilter === 'explicitOnly'
                          ? 'Explicit Share Only'
                          : 'All Candidates in Phase'}
                      </strong>
                      {' • '}
                      {configVisibility.maskCandidateContact ? 'Contacts Masked' : 'Contacts Visible'}
                      {' • '}
                      {configVisibility.allowResumeDownload ? 'Resume Download Allowed' : 'Downloads Gated'}
                      {configVisibility.hideRejected ? ' • Auto-Hide Rejected' : ''}
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-indigo-700 bg-white px-2 py-0.5 rounded-md border border-indigo-100 shrink-0">
                  Live Preview
                </span>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between shrink-0">
            <p className="text-[11px] text-slate-500 hidden sm:block">
              Changes take effect immediately across all client portal sessions.
            </p>
            <div className="flex items-center space-x-3 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVisibility}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm disabled:opacity-50 cursor-pointer transition-colors"
              >
                {savingVisibility ? <Loader size={13} className="animate-spin" /> : <Check size={13} />}
                Save Visibility Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RequisitionVisibilityModal;
