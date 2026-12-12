import React, { useState } from 'react';
import { X, Clock, CheckCircle2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';
import { ATS_PIPELINE_STATUSES, STATUS_BADGE_MAP } from '../constants/recruitmentConstants';

export default function CandidatePipelineDrawer({ isOpen, onClose, candidate, onUpdated }) {
  const [nextStatus, setNextStatus] = useState(candidate?.atsStatus || 'Resume Received');
  const [comment, setComment] = useState('');
  const [interviewDate, setInterviewDate] = useState('');
  const [saving, setSaving] = useState(false);

  if (!isOpen || !candidate) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await recruitmentApi.updatePipelineStatus(candidate._id, {
        atsStatus: nextStatus,
        comment,
        interviewDate: interviewDate || null
      });
      toast.success(`Pipeline status updated to ${nextStatus}`);
      setComment('');
      if (onUpdated) onUpdated(res.candidate);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">{candidate.candidateName} — Pipeline Tracking</h2>
            <p className="text-xs text-slate-500">{candidate.candidateCode} • {candidate.email}</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-xs font-semibold text-slate-600">Current Stage</span>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${STATUS_BADGE_MAP[candidate.atsStatus] || 'bg-slate-100'}`}>
              {candidate.atsStatus}
            </span>
          </div>

          <form onSubmit={handleSave} className="space-y-3 bg-indigo-50/40 p-4 rounded-2xl border border-indigo-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Update Recruitment Pipeline Stage</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {ATS_PIPELINE_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            {nextStatus === 'Interview Scheduled' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Interview Date & Time</label>
                <input
                  type="datetime-local"
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Note / Remarks</label>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add stage transition notes..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              Update Status
            </button>
          </form>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Status Change History</h3>
            <div className="space-y-3">
              {[...(candidate.statusHistory || [])].reverse().map((h, i) => (
                <div key={i} className="relative pl-5 pb-3 border-l-2 border-indigo-200 last:border-l-transparent">
                  <div className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-indigo-600" />
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{h.status}</span>
                    <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                      <Clock size={11} /> {new Date(h.changedAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    By {h.changedByName || 'System'} {h.changedByRole ? `(${h.changedByRole})` : ''}
                  </div>
                  {h.comment && <p className="text-xs text-slate-700 mt-1">{h.comment}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
