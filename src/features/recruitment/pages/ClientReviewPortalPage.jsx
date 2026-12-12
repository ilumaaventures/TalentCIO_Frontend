import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, FileText, Loader2, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';
import { STATUS_BADGE_MAP } from '../constants/recruitmentConstants';

const CLIENT_DECISION_OPTIONS = [
  'Client Shortlisted',
  'Interview Scheduled',
  'Interview Completed',
  'Selected',
  'Offered',
  'Joined',
  'Client Rejected',
  'Dropped'
];

export default function ClientReviewPortalPage() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [submission, setSubmission] = useState(null);
  const [selectedCand, setSelectedCand] = useState(null);
  const [reviewerName, setReviewerName] = useState('');
  const [feedbackStatus, setFeedbackStatus] = useState('Client Shortlisted');
  const [feedbackNote, setFeedbackNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pdfUrl, setPdfUrl] = useState('');

  const loadSubmission = async () => {
    setLoading(true);
    try {
      const res = await recruitmentApi.getClientSubmissionByToken(token);
      setSubmission(res.submission);
      if (res.submission?.candidates?.length && !selectedCand) {
        setSelectedCand(res.submission.candidates[0]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to open client review portal');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadSubmission();
  }, [token]);

  useEffect(() => {
    let url = '';
    const loadResume = async () => {
      if (!selectedCand?.candidateId) return;
      try {
        const resp = await recruitmentApi.fetchPublicClientResumeBlob(token, selectedCand.candidateId);
        url = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }));
        setPdfUrl(url);
      } catch {
        setPdfUrl(selectedCand.resumeUrl || '');
      }
    };
    loadResume();
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [selectedCand?.candidateId, token]);

  const handleSubmitFeedback = async (e) => {
    e.preventDefault();
    if (!selectedCand) return;
    setSubmitting(true);
    try {
      await recruitmentApi.submitClientFeedback(token, selectedCand.candidateId, {
        clientStatus: feedbackStatus,
        feedback: feedbackNote,
        reviewerName: reviewerName || submission?.clientName || 'Client'
      });
      toast.success(`Feedback submitted for ${selectedCand.candidateName}`);
      setFeedbackNote('');
      await loadSubmission();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 gap-2">
        <Loader2 size={18} className="animate-spin text-indigo-600" /> Loading submitted candidates...
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-600">
          This client review link is invalid or has expired.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-gradient-to-r from-indigo-950 to-indigo-700 text-white px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-lg font-bold">TalentCIO® | Client Candidate Review</div>
            <div className="text-xs text-indigo-100">
              {submission.positionId?.title} ({submission.positionId?.positionCode}) • Client: {submission.clientName} • Submission {submission.submissionCode}
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-semibold">{submission.candidates?.length || 0} Candidate(s)</span>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 font-bold text-sm text-slate-900">Submitted Candidates</div>
          <div className="divide-y divide-slate-100">
            {(submission.candidates || []).map((c) => (
              <button
                key={c.candidateId}
                type="button"
                onClick={() => setSelectedCand(c)}
                className={`w-full text-left p-4 hover:bg-slate-50 transition ${selectedCand?.candidateId === c.candidateId ? 'bg-indigo-50 border-l-4 border-l-indigo-600' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{c.candidateName}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE_MAP[c.clientStatus] || 'bg-slate-100'}`}>
                    {c.clientStatus}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {c.totalExperience} yrs exp • {c.candidateAvailability} • {c.currentLocation || '-'}
                </div>
                {c.billingRate && (
                  <div className="text-xs text-indigo-700 font-medium mt-1">Rate: {c.billingRate} ({c.rateCardType})</div>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {selectedCand ? (
            <>
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selectedCand.candidateName}</h2>
                    <p className="text-xs text-slate-500">{selectedCand.email} • {selectedCand.phone}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${STATUS_BADGE_MAP[selectedCand.clientStatus] || 'bg-slate-100'}`}>
                    {selectedCand.clientStatus}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                  <div><span className="text-slate-400 block">Experience</span><strong>{selectedCand.totalExperience} Yrs (Rel: {selectedCand.relevantExperience})</strong></div>
                  <div><span className="text-slate-400 block">Availability</span><strong>{selectedCand.candidateAvailability}</strong></div>
                  <div><span className="text-slate-400 block">Location</span><strong>{selectedCand.currentLocation || '-'} → {selectedCand.preferredLocation || '-'}</strong></div>
                  <div><span className="text-slate-400 block">Rate / Proposed CTC</span><strong>{selectedCand.billingRate || selectedCand.proposedCTC || '-'}</strong></div>
                </div>

                <form onSubmit={handleSubmitFeedback} className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3 text-xs">
                  <div className="font-bold text-indigo-950">Submit Client Feedback & Status</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      placeholder="Your Name"
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      className="rounded-xl border border-slate-300 px-3 py-2 bg-white"
                    />
                    <select value={feedbackStatus} onChange={(e) => setFeedbackStatus(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 bg-white">
                      {CLIENT_DECISION_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Interview feedback, comments, or next steps..."
                    value={feedbackNote}
                    onChange={(e) => setFeedbackNote(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 bg-white"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                  >
                    {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    <CheckCircle2 size={14} className="hidden" /> Submit Feedback
                  </button>
                </form>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden h-[540px] flex flex-col">
                <div className="px-4 py-2.5 border-b border-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <FileText size={14} className="text-indigo-600" /> Candidate Resume
                </div>
                {pdfUrl ? (
                  <iframe title="Client Candidate Resume" src={pdfUrl} className="w-full flex-1 border-0" />
                ) : (
                  <div className="p-8 text-center text-xs text-slate-400">Preview unavailable</div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
