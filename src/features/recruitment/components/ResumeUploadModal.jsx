import React, { useState } from 'react';
import { X, UploadCloud, FileText, AlertTriangle, CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';

export default function ResumeUploadModal({ isOpen, onClose, position, useVendorClient = false, canOverrideDuplicate = false, onUploaded }) {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [allowOverride, setAllowOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [manualMeta, setManualMeta] = useState({ candidateName: '', email: '', phone: '', currentLocation: '', noticePeriod: '' });

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...selected]);
    setResult(null);
  };

  const removeFile = (idx) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!files.length) {
      toast.error('Please select at least one resume (PDF, DOC, or DOCX)');
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('resumes', f));
      if (files.length === 1 && (manualMeta.candidateName || manualMeta.email || manualMeta.phone)) {
        fd.append('metadata', JSON.stringify(manualMeta));
      }
      if (allowOverride) {
        fd.append('allowDuplicateOverride', 'true');
        fd.append('overrideReason', overrideReason);
      }

      const res = await recruitmentApi.uploadResumes(position._id, fd, useVendorClient);
      setResult(res);
      if (res.submittedCount > 0) {
        toast.success(`Submitted ${res.submittedCount} resume(s). Position Owner notified.`);
        if (onUploaded) onUploaded(res);
      }
      if (res.duplicateCount > 0) {
        toast.error(`${res.duplicateCount} duplicate submission(s) detected & flagged.`);
      }
      if (res.errorCount > 0) {
        toast.error(`${res.errorCount} file(s) could not be processed.`);
      }
      if (res.submittedCount > 0 && res.duplicateCount === 0 && res.errorCount === 0) {
        setFiles([]);
      }
    } catch (err) {
      const data = err.response?.data;
      if (data?.duplicates?.length || data?.errors?.length) {
        setResult(data);
        toast.error('Resume submission blocked by duplicate check or validation.');
      } else {
        toast.error(data?.message || 'Failed to upload resumes');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Upload Candidate Resumes</h2>
            <p className="text-xs text-slate-500">
              {position?.title} ({position?.positionCode}) • Auto-parses resume, checks duplicates & notifies Position Owner
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-indigo-300 rounded-2xl bg-indigo-50/40 hover:bg-indigo-50 cursor-pointer transition">
            <UploadCloud size={28} className="text-indigo-600 mb-2" />
            <span className="text-sm font-semibold text-slate-800">Click to select resumes (PDF, DOC, DOCX)</span>
            <span className="text-xs text-slate-500 mt-1">Supports single or bulk upload up to 20 files (10 MB max each)</span>
            <input type="file" multiple accept=".pdf,.doc,.docx,.txt" onChange={handleFileChange} className="hidden" />
          </label>

          {files.length > 0 && (
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {files.map((f, idx) => (
                <div key={`${f.name}-${idx}`} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText size={14} className="text-indigo-600 shrink-0" />
                    <span className="font-medium text-slate-800 truncate">{f.name}</span>
                    <span className="text-slate-400">({Math.round(f.size / 1024)} KB)</span>
                  </div>
                  <button type="button" onClick={() => removeFile(idx)} className="text-rose-500 hover:text-rose-700">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {files.length === 1 && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="text-xs font-semibold text-slate-700">Optional Metadata Override (Auto-extracted if left blank)</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="Candidate Name"
                  value={manualMeta.candidateName}
                  onChange={(e) => setManualMeta((p) => ({ ...p, candidateName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
                <input
                  type="email"
                  placeholder="Email (required if missing in CV)"
                  value={manualMeta.email}
                  onChange={(e) => setManualMeta((p) => ({ ...p, email: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
                <input
                  type="text"
                  placeholder="Phone Number"
                  value={manualMeta.phone}
                  onChange={(e) => setManualMeta((p) => ({ ...p, phone: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
                />
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              {result.submittedCount > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>Successfully submitted {result.submittedCount} candidate(s) and notified the Position Owner.</span>
                </div>
              )}

              {(result.duplicates || []).map((dup, i) => (
                <div key={i} className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-amber-900">
                    <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                    Duplicate Alert: {dup.candidateName} ({dup.email})
                  </div>
                  <p>{dup.reason}</p>
                  <div className="space-y-1 pl-5">
                    {(dup.matches || []).map((m, mi) => (
                      <div key={mi} className="text-[11px] text-amber-800">
                        • Matched by <strong>{m.matchedBy?.join(', ')}</strong> on <strong>{m.positionTitle} ({m.positionCode})</strong> — submitted by {m.submittedByName} on {new Date(m.submittedAt).toLocaleDateString()} ({m.atsStatus})
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {(result.errors || []).map((er, i) => (
                <div key={i} className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <strong>{er.fileName}:</strong> {er.reason}
                </div>
              ))}
            </div>
          )}

          {canOverrideDuplicate && result?.duplicates?.some((d) => !d.matches?.some((m) => m.isSamePosition)) && (
            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <input type="checkbox" checked={allowOverride} onChange={(e) => setAllowOverride(e.target.checked)} />
                Allow cross-position duplicate submission (audited)
              </label>
              {allowOverride && (
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Enter reason for override..."
                  className="w-full rounded-lg border border-amber-300 px-3 py-1.5 text-xs bg-white"
                />
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Close
            </button>
            <button
              type="submit"
              disabled={uploading || files.length === 0}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
              Upload & Screen ({files.length})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
