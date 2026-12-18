import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    X,
    Upload,
    FileText,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Clock,
    ExternalLink,
    RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/apiClient';

const MAX_CONCURRENT_UPLOADS = 3;
const ACCEPTED_EXTS = ['.pdf', '.doc', '.docx'];

const formatEta = (seconds) => {
    if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return 'Calculating...';
    const rounded = Math.max(1, Math.ceil(seconds));
    if (rounded < 60) return `~${rounded}s left`;
    const mins = Math.floor(rounded / 60);
    const secs = rounded % 60;
    return `~${mins}m ${secs}s left`;
};

const normalizeNameForMatch = (value) =>
    String(value || '')
        .toLowerCase()
        .replace(/\.[^/.]+$/, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

const UploadLogoResumeModal = ({ isOpen, onClose, candidates = [], onSuccess }) => {
    // Map of candidateId -> { file, status: 'idle'|'ready'|'uploading'|'done'|'error', error: '', progress: 0 }
    const [rowStates, setRowStates] = useState({});
    const [isUploading, setIsUploading] = useState(false);
    const [etaSeconds, setEtaSeconds] = useState(null);
    const [uploadStats, setUploadStats] = useState({ completed: 0, total: 0, failed: 0 });
    const bulkMatchInputRef = useRef(null);

    useEffect(() => {
        if (!isOpen) return;
        setRowStates((prev) => {
            const next = {};
            candidates.forEach((c) => {
                next[c._id] = prev[c._id] || {
                    file: null,
                    status: 'idle',
                    error: '',
                    progress: 0
                };
            });
            return next;
        });
        setIsUploading(false);
        setEtaSeconds(null);
        setUploadStats({ completed: 0, total: 0, failed: 0 });
    }, [isOpen, candidates]);

    const stagedCount = useMemo(
        () =>
            candidates.filter((c) => {
                const st = rowStates[c._id];
                return st?.file && st.status !== 'done';
            }).length,
        [candidates, rowStates]
    );

    const failedCount = useMemo(
        () =>
            candidates.filter((c) => rowStates[c._id]?.status === 'error').length,
        [candidates, rowStates]
    );

    if (!isOpen) return null;

    const handleFileSelectForCandidate = (candidateId, file) => {
        if (!file) return;
        const lower = file.name.toLowerCase();
        if (!ACCEPTED_EXTS.some((ext) => lower.endsWith(ext))) {
            toast.error(`"${file.name}" is not a valid PDF, DOC, or DOCX file.`);
            return;
        }
        setRowStates((prev) => ({
            ...prev,
            [candidateId]: {
                file,
                status: 'ready',
                error: '',
                progress: 0
            }
        }));
    };

    const handleClearCandidateFile = (candidateId) => {
        setRowStates((prev) => ({
            ...prev,
            [candidateId]: {
                file: null,
                status: 'idle',
                error: '',
                progress: 0
            }
        }));
    };

    const handleBulkAutoMatch = (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!files.length) return;

        let matchedCount = 0;
        const updates = {};

        candidates.forEach((cand) => {
            const normCand = normalizeNameForMatch(cand.candidateName);
            if (!normCand) return;
            const tokens = normCand.split(' ').filter((t) => t.length >= 2);
            const matchedFile = files.find((file) => {
                const normFile = normalizeNameForMatch(file.name);
                if (normFile.includes(normCand)) return true;
                return tokens.length >= 2 && tokens.every((tok) => normFile.includes(tok));
            });
            if (matchedFile) {
                matchedCount += 1;
                updates[cand._id] = {
                    file: matchedFile,
                    status: 'ready',
                    error: '',
                    progress: 0
                };
            }
        });

        if (matchedCount > 0) {
            setRowStates((prev) => ({ ...prev, ...updates }));
            toast.success(`Auto-matched ${matchedCount} file(s) to candidates.`);
        } else {
            toast.error('No filenames matched the selected candidate names. Please pick files per row.');
        }
    };

    const handleUploadAll = async () => {
        const queue = candidates.filter((c) => {
            const st = rowStates[c._id];
            return st?.file && st.status !== 'done';
        });

        if (queue.length === 0) {
            toast.error('Please select at least one logo resume file to upload.');
            return;
        }

        setIsUploading(true);
        setEtaSeconds(null);
        setUploadStats({ completed: 0, total: queue.length, failed: 0 });

        const totalBytes = queue.reduce((sum, c) => sum + (rowStates[c._id]?.file?.size || 1), 0);
        const loadedByCandidate = new Map();
        const startedAt = Date.now();
        let completedCount = 0;
        let localFailedCount = 0;
        let nextIndex = 0;

        const recomputeEta = () => {
            const elapsedSec = Math.max(0.25, (Date.now() - startedAt) / 1000);
            let loadedBytes = 0;
            for (const bytes of loadedByCandidate.values()) {
                loadedBytes += bytes;
            }
            if (loadedBytes > 0 && totalBytes > loadedBytes) {
                const bytesPerSec = loadedBytes / elapsedSec;
                if (bytesPerSec > 0) {
                    setEtaSeconds((totalBytes - loadedBytes) / bytesPerSec);
                    return;
                }
            }
            if (completedCount > 0) {
                const avgPerFile = elapsedSec / completedCount;
                const remaining = Math.max(0, queue.length - completedCount);
                setEtaSeconds(avgPerFile * remaining);
            }
        };

        const runWorker = async () => {
            while (nextIndex < queue.length) {
                const currentIdx = nextIndex;
                nextIndex += 1;
                const cand = queue[currentIdx];
                const file = rowStates[cand._id]?.file;
                if (!file) continue;

                setRowStates((prev) => ({
                    ...prev,
                    [cand._id]: { ...prev[cand._id], status: 'uploading', error: '', progress: 0 }
                }));

                const formData = new FormData();
                formData.append('resume', file);

                try {
                    await api.post(`/ta/candidates/${cand._id}/logo-resume`, formData, {
                        headers: { 'Content-Type': 'multipart/form-data' },
                        timeout: 120000,
                        onUploadProgress: (progressEvent) => {
                            const loaded = progressEvent.loaded || 0;
                            const fileTotal = progressEvent.total || file.size || 1;
                            loadedByCandidate.set(cand._id, Math.min(loaded, file.size || loaded));
                            const pct = Math.min(99, Math.round((loaded / fileTotal) * 100));
                            setRowStates((prev) => ({
                                ...prev,
                                [cand._id]: { ...prev[cand._id], progress: pct }
                            }));
                            recomputeEta();
                        }
                    });

                    loadedByCandidate.set(cand._id, file.size || 1);
                    completedCount += 1;
                    setUploadStats({ completed: completedCount, total: queue.length, failed: localFailedCount });
                    setRowStates((prev) => ({
                        ...prev,
                        [cand._id]: { ...prev[cand._id], status: 'done', progress: 100, error: '' }
                    }));
                    recomputeEta();
                } catch (err) {
                    localFailedCount += 1;
                    completedCount += 1;
                    const errMsg = err.response?.data?.message || 'Upload failed';
                    setUploadStats({ completed: completedCount, total: queue.length, failed: localFailedCount });
                    setRowStates((prev) => ({
                        ...prev,
                        [cand._id]: { ...prev[cand._id], status: 'error', error: errMsg }
                    }));
                    recomputeEta();
                }
            }
        };

        const workerCount = Math.min(MAX_CONCURRENT_UPLOADS, queue.length);
        await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

        setIsUploading(false);
        setEtaSeconds(null);

        if (localFailedCount === 0) {
            toast.success(`Uploaded logo resume for ${queue.length} candidate(s).`);
            if (onSuccess) await onSuccess();
            if (onClose) onClose();
        } else {
            toast.error(`${localFailedCount} upload(s) failed. Click "Retry Failed" to upload them again.`);
            if (onSuccess) await onSuccess();
        }
    };

    const progressPct = uploadStats.total > 0
        ? Math.round((uploadStats.completed / uploadStats.total) * 100)
        : 0;

    return (
        <>
            {/* Top-Right Floating Time Left Pop-up while uploading */}
            {isUploading && (
                <div className="fixed top-4 right-4 z-[80] w-72 rounded-2xl border border-indigo-200 bg-white p-3.5 shadow-2xl">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <Loader2 size={15} className="animate-spin text-indigo-600 shrink-0" />
                            <span className="text-xs font-bold text-slate-900">
                                Uploading {uploadStats.completed}/{uploadStats.total}
                            </span>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                            <Clock size={11} />
                            {formatEta(etaSeconds)}
                        </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                        />
                    </div>
                </div>
            )}

            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden border border-slate-200">
                    {/* Header */}
                    <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">
                                Upload Logo Resume ({candidates.length} Relevant Candidate{candidates.length === 1 ? '' : 's'})
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Select a secondary branded/logo resume (PDF, DOC, DOCX) for each candidate, then upload all at once.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <input
                                ref={bulkMatchInputRef}
                                type="file"
                                multiple
                                accept=".pdf,.doc,.docx"
                                onChange={handleBulkAutoMatch}
                                className="hidden"
                            />
                            <button
                                type="button"
                                disabled={isUploading}
                                onClick={() => bulkMatchInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                                title="Select multiple files and auto-match them by candidate name"
                            >
                                <Upload size={13} />
                                Auto-Match Files
                            </button>
                            <button
                                type="button"
                                disabled={isUploading}
                                onClick={onClose}
                                className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 transition disabled:opacity-40 cursor-pointer"
                                title="Close"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    {/* Candidate Rows */}
                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5 py-2">
                        {candidates.map((cand, idx) => {
                            const state = rowStates[cand._id] || { file: null, status: 'idle', error: '', progress: 0 };
                            const hasExisting = Boolean(cand.logoResumeUrl);

                            return (
                                <div key={cand._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-xs font-bold text-slate-400 w-5">{idx + 1}.</span>
                                            <span className="text-sm font-bold text-slate-900 truncate">{cand.candidateName}</span>
                                            {hasExisting ? (
                                                <a
                                                    href={cand.logoResumeUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                                >
                                                    Logo Resume Exists <ExternalLink size={10} />
                                                </a>
                                            ) : (
                                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                                    Not Uploaded
                                                </span>
                                            )}
                                        </div>
                                        {cand.email && (
                                            <div className="text-[11px] text-slate-500 pl-7 truncate">{cand.email}</div>
                                        )}
                                        {state.status === 'error' && state.error && (
                                            <div className="text-[11px] text-rose-600 pl-7 mt-0.5 flex items-center gap-1">
                                                <AlertCircle size={11} /> {state.error}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                                        {state.status === 'done' ? (
                                            <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700">
                                                <CheckCircle2 size={14} /> Saved
                                            </span>
                                        ) : state.status === 'uploading' ? (
                                            <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700">
                                                <Loader2 size={13} className="animate-spin" />
                                                Uploading {state.progress > 0 ? `${state.progress}%` : '...'}
                                            </span>
                                        ) : (
                                            <>
                                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition">
                                                    <FileText size={13} className="text-indigo-600" />
                                                    <span className="max-w-[160px] truncate">
                                                        {state.file ? state.file.name : (hasExisting ? 'Replace File' : 'Choose File')}
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept=".pdf,.doc,.docx"
                                                        disabled={isUploading}
                                                        onChange={(e) => {
                                                            handleFileSelectForCandidate(cand._id, e.target.files?.[0]);
                                                            e.target.value = '';
                                                        }}
                                                        className="hidden"
                                                    />
                                                </label>
                                                {state.file && (
                                                    <button
                                                        type="button"
                                                        disabled={isUploading}
                                                        onClick={() => handleClearCandidateFile(cand._id)}
                                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                                        title="Clear selected file"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Footer */}
                    <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                        <div className="text-xs text-slate-500">
                            {stagedCount} file{stagedCount === 1 ? '' : 's'} ready to upload
                            {isUploading && etaSeconds !== null && (
                                <span className="ml-2 font-semibold text-indigo-700">({formatEta(etaSeconds)})</span>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={isUploading}
                                onClick={onClose}
                                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 transition disabled:opacity-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isUploading || stagedCount === 0}
                                onClick={handleUploadAll}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50 cursor-pointer"
                            >
                                {isUploading ? (
                                    <>
                                        <Loader2 size={14} className="animate-spin" />
                                        Uploading ({uploadStats.completed}/{uploadStats.total})
                                    </>
                                ) : failedCount > 0 ? (
                                    <>
                                        <RefreshCw size={14} />
                                        Retry Failed ({failedCount})
                                    </>
                                ) : (
                                    <>
                                        <Upload size={14} />
                                        Upload All ({stagedCount})
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default UploadLogoResumeModal;
