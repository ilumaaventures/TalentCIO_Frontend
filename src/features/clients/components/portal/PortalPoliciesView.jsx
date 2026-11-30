import React from 'react';
import {
  Lock,
  Unlock,
  FileText,
  CheckCircle2,
  SlidersHorizontal,
  ShieldCheck,
  Shield,
} from 'lucide-react';

const PortalPoliciesView = ({ clientName, policy, requisitions }) => {
  return (
    <div className="space-y-6">
      {/* Policy Overview Grid */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">What Can This Client Access?</h3>
          <p className="text-xs text-slate-500 mt-1">
            Overview of security rules, privacy safeguards, and interactive permissions configured for {clientName}.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          {/* Policy 1: Candidate Contact Privacy */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg ${policy.maskCandidateContact ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {policy.maskCandidateContact ? <Lock size={15} /> : <Unlock size={15} />}
                </div>
                <span className="text-xs font-bold text-slate-900">Candidate Contact Info</span>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                policy.maskCandidateContact ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}>
                {policy.maskCandidateContact ? 'Masked / Protected' : 'Shared Full'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {policy.maskCandidateContact
                ? 'Candidate email and phone numbers are masked (e.g. j***@email.com) in the client portal to prevent agency disintermediation.'
                : 'Client users can view full candidate emails and phone numbers directly.'}
            </p>
          </div>

          {/* Policy 2: Compensation Masking */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg ${policy.maskCompensation ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  {policy.maskCompensation ? <Lock size={15} /> : <Unlock size={15} />}
                </div>
                <span className="text-xs font-bold text-slate-900">Candidate Compensation (CTC)</span>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                policy.maskCompensation ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}>
                {policy.maskCompensation ? 'Concealed' : 'Visible'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {policy.maskCompensation
                ? 'Current and expected CTC are concealed from client portal viewers.'
                : 'Candidate CTC details are visible to client reviewers.'}
            </p>
          </div>

          {/* Policy 3: Resume Download Gating */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg ${policy.allowResumeDownload ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                  <FileText size={15} />
                </div>
                <span className="text-xs font-bold text-slate-900">Resume Downloads</span>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                policy.allowResumeDownload ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
              }`}>
                {policy.allowResumeDownload ? 'Download Allowed' : 'View Restricted'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {policy.allowResumeDownload
                ? 'Client users can download the original resume PDF/Doc.'
                : 'Direct raw resume file downloads are gated; resumes are only viewable securely.'}
            </p>
          </div>

          {/* Policy 4: Client Decisions */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                  <CheckCircle2 size={15} />
                </div>
                <span className="text-xs font-bold text-slate-900">Client Hiring Decisions</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                {policy.allowClientDecision ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Client Admins can submit Shortlist, Reject, or Hold decisions on submitted candidate profiles.
            </p>
          </div>

          {/* Policy 5: Client Interview Feedback */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-purple-100 text-purple-700">
                  <SlidersHorizontal size={15} />
                </div>
                <span className="text-xs font-bold text-slate-900">Client Interview Feedback</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                Active
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Client Interviewers can score skills (1-10) and record written interview feedback for their assigned rounds.
            </p>
          </div>

          {/* Policy 6: Phase Gating Rule */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-teal-100 text-teal-700">
                  <ShieldCheck size={15} />
                </div>
                <span className="text-xs font-bold text-slate-900">Phase Gated Access</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                Automatic
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Candidates become accessible in the client portal when advanced past the client visibility threshold or explicitly marked as shared.
            </p>
          </div>
        </div>
      </div>

      {/* Shared Requisitions Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <div>
            <h4 className="text-sm font-bold text-slate-800">Requisitions Shared with {clientName}</h4>
            <p className="text-xs text-slate-500">Each requisition controls its own visibility, contact masking, and resume download rules.</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
            {requisitions.length} Requisitions
          </span>
        </div>

        {requisitions.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm">
            No requisitions linked to this client yet. Create or assign a requisition to {clientName} in Talent Acquisition.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3">Requisition</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Contact Masking</th>
                  <th className="px-6 py-3">Resume Download</th>
                  <th className="px-6 py-3">Client Decisions</th>
                  <th className="px-6 py-3 text-right">Shared Candidates</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {requisitions.map((r) => {
                  const vis = r.clientVisibility || {};
                  const isContactMasked = vis.maskCandidateContact !== false;
                  const isDownloadAllowed = Boolean(vis.allowResumeDownload);
                  const isDecisionAllowed = vis.allowClientDecision !== false;

                  return (
                    <tr key={r._id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 text-xs">{r.title}</div>
                        <div className="text-[10px] font-mono text-indigo-600 mt-0.5">{r.requestId}</div>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                          {r.status || 'Active'}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        {isContactMasked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <Lock size={12} /> Masked (Protected)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <Unlock size={12} /> Full Contact Shared
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        {isDownloadAllowed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 size={12} /> Download Allowed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                            <Shield size={12} /> Gated (View Only)
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${isDecisionAllowed ? 'text-emerald-700' : 'text-slate-500'}`}>
                          {isDecisionAllowed ? 'Shortlist / Reject / Hold' : 'Disabled'}
                        </span>
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {r.sharedCandidateCount || 0} Candidates
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PortalPoliciesView;
