import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  EyeOff,
  FileText,
  Lock,
  Mail,
  Phone,
  Search,
  Settings,
  Shield,
  Unlock,
  UserCheck,
} from 'lucide-react';

const RequisitionCandidatesView = ({
  clientName,
  activeRequisition,
  activeReqCandidates,
  paginatedCandidates,
  candidateSearchQuery,
  onCandidateSearchChange,
  candidateStageFilter,
  onCandidateStageFilterChange,
  candidateResumeFilter,
  onCandidateResumeFilterChange,
  candidatePage,
  candidateTotalPages,
  candidatePageSize,
  onCandidatePageChange,
  onCandidatePageSizeChange,
  onBackToRequisitions,
  onOpenConfigModal,
  onOpenInPipeline,
  onToggleRequisitionAccess,
  onHideCandidateFromClient,
}) => {
  return (
    <div className="space-y-4">
      {/* Back Button & Requisition Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onBackToRequisitions}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors cursor-pointer shadow-2xs"
            >
              <ArrowLeft size={13} />
              Back to Requisitions
            </button>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-slate-900">
                  {activeRequisition.title}
                </h3>
                <span className="text-[11px] font-mono font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                  {activeRequisition.requestId}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                  {activeRequisition.status || 'Active'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Client: <strong className="text-slate-600">{clientName}</strong>
                {activeRequisition.department && ` • Department: ${activeRequisition.department}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {String(activeRequisition._id) !== 'other' && (
              <>
                <button
                  type="button"
                  onClick={(e) => onOpenConfigModal(e, activeRequisition)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 transition-colors cursor-pointer shadow-2xs"
                >
                  <Settings size={12} />
                  Configure Phase & Rules
                </button>
                <button
                  type="button"
                  onClick={(e) => onOpenInPipeline(e, activeRequisition._id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-2xs"
                  title="Open Requisition in TA to add candidates or advance phases"
                >
                  <ExternalLink size={12} />
                  Manage in TA Pipeline
                </button>
                <button
                  type="button"
                  onClick={(e) => onToggleRequisitionAccess(e, activeRequisition, false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-300 transition-colors cursor-pointer shadow-2xs"
                  title="Unshare this requisition from client portal"
                >
                  <EyeOff size={12} />
                  Unshare Requisition
                </button>
              </>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              <UserCheck size={13} />
              {activeRequisition.candidates?.length || 0} Candidates Shared
            </span>
          </div>
        </div>

        {/* Requisition Policy Guardrails Strip */}
        <div className="flex items-center gap-2 flex-wrap pt-2.5 border-t border-slate-100 text-xs text-slate-600">
          <span className="text-slate-400 uppercase text-[10px] font-bold">Rules:</span>

          {activeRequisition.clientVisibility?.candidateFilter === 'shortlistedOnly' || activeRequisition.clientVisibility?.onlyShortlisted ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
              <CheckCircle2 size={11} /> Phase {(Number(activeRequisition.clientVisibility?.visibleFromPhaseIndex) || 0) + 1} Shortlisted Only
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Phase {(Number(activeRequisition.clientVisibility?.visibleFromPhaseIndex) || 0) + 1} Visible
            </span>
          )}

          {activeRequisition.clientVisibility?.maskCandidateContact !== false ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
              <Lock size={11} /> Contact Details Masked
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Unlock size={11} /> Contact Details Visible
            </span>
          )}

          {activeRequisition.clientVisibility?.allowResumeDownload ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
              <Download size={11} /> Resume Download Allowed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
              <Shield size={11} /> Resume Download Gated
            </span>
          )}

          {activeRequisition.clientVisibility?.maskCompensation !== false ? (
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
              <Lock size={10} /> CTC Concealed
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              <Unlock size={10} /> CTC Shared
            </span>
          )}
        </div>
      </div>

      {/* Candidates Table Container */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden space-y-3">
        {/* Search & Filters */}
        <div className="p-3 sm:p-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full sm:w-auto flex-1 max-w-2xl">
            {/* Search */}
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={candidateSearchQuery}
                onChange={(e) => {
                  onCandidateSearchChange(e.target.value);
                  onCandidatePageChange(1);
                }}
                placeholder="Search candidate, email, phone..."
                className="w-full pl-7 pr-2.5 py-1 text-xs border border-slate-200 rounded-md bg-white focus:outline-hidden focus:border-indigo-500"
              />
            </div>

            {/* Stage */}
            <div>
              <select
                value={candidateStageFilter}
                onChange={(e) => {
                  onCandidateStageFilterChange(e.target.value);
                  onCandidatePageChange(1);
                }}
                className="w-full py-1 px-2 text-xs border border-slate-200 rounded-md bg-white focus:outline-hidden focus:border-indigo-500 font-medium text-slate-700"
              >
                <option value="all">All Stages</option>
                <option value="Shortlisted">Shortlisted</option>
                <option value="Profile Shared">Profile Shared</option>
                <option value="In Interview">In Interview</option>
                <option value="Interview Scheduled">Interview Scheduled</option>
                <option value="Selected">Selected</option>
                <option value="Offer Released">Offer Released</option>
              </select>
            </div>

            {/* Resume Filter */}
            <div>
              <select
                value={candidateResumeFilter}
                onChange={(e) => {
                  onCandidateResumeFilterChange(e.target.value);
                  onCandidatePageChange(1);
                }}
                className="w-full py-1 px-2 text-xs border border-slate-200 rounded-md bg-white focus:outline-hidden focus:border-indigo-500 font-medium text-slate-700"
              >
                <option value="all">All Resumes</option>
                <option value="hasResume">Resume Uploaded</option>
                <option value="downloadAllowed">Download Allowed</option>
                <option value="gated">Download Gated</option>
              </select>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 bg-white px-2.5 py-1 rounded-md border border-slate-200 shrink-0">
            Showing <strong className="text-slate-800">{activeReqCandidates.length}</strong> of {activeRequisition.candidates?.length || 0}
          </div>
        </div>

        {/* Candidate Table */}
        {activeReqCandidates.length === 0 ? (
          <div className="p-12 text-center">
            <UserCheck size={36} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-700">No candidates match your filters</p>
            <p className="text-xs text-slate-400 mt-1">
              {candidateSearchQuery || candidateStageFilter !== 'all' || candidateResumeFilter !== 'all'
                ? 'Try adjusting your search query or stage filters above.'
                : 'No candidates have been shared under this requisition yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-3 py-2">Candidate</th>
                  <th className="px-3 py-2">Pipeline Stage</th>
                  <th className="px-3 py-2">Contact Details & Client Privacy</th>
                  <th className="px-3 py-2">Resume Status</th>
                  <th className="px-3 py-2">Sharing Trigger</th>
                  <th className="px-3 py-2">Client Decision</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {paginatedCandidates.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Candidate */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="h-6 w-6 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                          {c.candidateName?.[0] || 'C'}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 text-xs leading-tight">
                            {c.candidateName}
                          </div>
                          <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                            {c.currentCompany ? `${c.currentCompany} • ` : ''}
                            {c.totalExperience ? `${c.totalExperience} yrs exp` : 'Fresher / N/A'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Pipeline Stage */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                        {c.status || 'Shared'}
                      </span>
                    </td>

                    {/* Contact Details & Privacy */}
                    <td className="px-3 py-2">
                      <div className="space-y-0.5">
                        <div className="text-xs text-slate-700 flex items-center gap-2 flex-wrap">
                          <span className="flex items-center gap-1 font-mono text-[11px]">
                            <Mail size={11} className="text-slate-400 shrink-0" /> {c.email}
                          </span>
                          {c.mobile && (
                            <span className="flex items-center gap-1 text-[11px] text-slate-500">
                              <Phone size={11} className="text-slate-400 shrink-0" /> {c.mobile}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 pt-0.5 flex-wrap">
                          {c.isContactMasked ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                              <Lock size={9} /> Masked: {c.maskedEmail} {c.maskedPhone ? `• ${c.maskedPhone}` : ''}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Unlock size={9} /> Full Contact Visible
                            </span>
                          )}

                          {c.isCompensationMasked ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200">
                              <Lock size={8} /> CTC Masked
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <Unlock size={8} /> CTC Shared
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Resume Status */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {c.hasResume ? (
                          <>
                            <a
                              href={c.resumeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors border border-indigo-200"
                              title="Open Candidate Resume"
                            >
                              <FileText size={11} /> View Resume
                            </a>

                            {c.isResumeDownloadAllowed ? (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100" title="Client portal users can download this raw resume">
                                <Download size={9} /> Allowed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-100" title="Client portal users cannot download raw resume">
                                <Shield size={9} /> Gated
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No resume</span>
                        )}
                      </div>
                    </td>

                    {/* Sharing Trigger */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium ${
                        c.sharedMechanism === 'Explicitly Shared'
                          ? 'bg-purple-50 text-purple-700 border border-purple-100'
                          : c.sharedMechanism === 'Client Interview'
                          ? 'bg-blue-50 text-blue-700 border border-blue-100'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {c.sharedMechanism}
                      </span>
                    </td>

                    {/* Client Decision */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.phase2Decision === 'Selected' || c.phase2Decision === 'Shortlisted'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : c.phase2Decision === 'Rejected'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : c.phase2Decision === 'On Hold'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {c.phase2Decision || 'Pending Review'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-3 py-2 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onHideCandidateFromClient(c._id, c.candidateName)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer shadow-2xs"
                          title="Unshare/Hide this candidate from client portal"
                        >
                          <EyeOff size={10} />
                          Unshare
                        </button>
                        {activeRequisition._id !== 'other' && (
                          <button
                            type="button"
                            onClick={() => window.open(`/ta/hiring-request/${activeRequisition._id}/candidate/${c._id}/view`, '_blank')}
                            className="inline-flex items-center gap-1 p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 border border-transparent hover:border-indigo-100 transition-colors cursor-pointer"
                            title="Open candidate in TA"
                          >
                            <ExternalLink size={11} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Rows per page:</span>
                <select
                  value={candidatePageSize}
                  onChange={(e) => {
                    onCandidatePageSizeChange(Number(e.target.value));
                    onCandidatePageChange(1);
                  }}
                  className="border border-slate-200 rounded px-2 py-1 text-xs bg-white text-slate-700"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>Page {candidatePage} of {candidateTotalPages}</span>
                <div className="flex items-center gap-1">
                  <button
                    disabled={candidatePage <= 1}
                    onClick={() => onCandidatePageChange((p) => p - 1)}
                    className="px-2.5 py-1 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    disabled={candidatePage >= candidateTotalPages}
                    onClick={() => onCandidatePageChange((p) => p + 1)}
                    className="px-2.5 py-1 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RequisitionCandidatesView;
