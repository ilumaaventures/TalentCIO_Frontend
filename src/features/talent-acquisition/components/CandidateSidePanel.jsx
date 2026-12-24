import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    X,
    Maximize2,
    Minimize2,
    Pencil,
    Trash2,
    Download,
    ChevronLeft,
    ChevronRight,
    FileText,
    Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/apiClient';
import { formatCandidateStatusLabel } from '@/features/talent-acquisition/utils/candidateHelpers';

const extractResumeFileName = (url, fallbackName = 'Candidate Resume') => {
    if (!url) return fallbackName;
    try {
        const cleanUrl = String(url).split('?')[0];
        const segment = cleanUrl.split('/').pop();
        return segment ? decodeURIComponent(segment) : fallbackName;
    } catch {
        return fallbackName;
    }
};

const CandidateSidePanel = ({
    selectedCandidateId,
    hiringRequestId,
    isSidePanelMaximized,
    handleCloseCandidate,
    handleToggleMaximize,
    fetchCandidates,
    candidates = [],
    onSelectCandidate,
    onEditCandidate,
    canEditCandidates = false,
    activePhase = 1
}) => {
    const navigate = useNavigate();
    const [fetchedCandidate, setFetchedCandidate] = useState(null);
    const [loadingCandidate, setLoadingCandidate] = useState(false);
    const [isDownloadingResume, setIsDownloadingResume] = useState(false);
    const [isDeletingResume, setIsDeletingResume] = useState(false);
    const [resumeTab, setResumeTab] = useState('original'); // 'original' | 'logo'

    // Resume Preview state
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewUrl, setPreviewUrl] = useState('');
    const [previewMode, setPreviewMode] = useState('none'); // pdf | docx | office | external | empty | error
    const docxContainerRef = useRef(null);

    // Smooth open/close transition state
    const [panelMounted, setPanelMounted] = useState(Boolean(selectedCandidateId));
    const [panelExpanded, setPanelExpanded] = useState(Boolean(selectedCandidateId));
    const [lastCandidateId, setLastCandidateId] = useState(selectedCandidateId || '');
    const transitionTimerRef = useRef(null);
    const rafRef = useRef(null);

    useEffect(() => {
        if (transitionTimerRef.current) {
            clearTimeout(transitionTimerRef.current);
            transitionTimerRef.current = null;
        }
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }

        if (selectedCandidateId) {
            setLastCandidateId(selectedCandidateId);
            setPanelMounted(true);
            rafRef.current = requestAnimationFrame(() => {
                rafRef.current = requestAnimationFrame(() => {
                    setPanelExpanded(true);
                    rafRef.current = null;
                });
            });
        } else {
            setPanelExpanded(false);
            transitionTimerRef.current = setTimeout(() => {
                setPanelMounted(false);
                setLastCandidateId('');
                transitionTimerRef.current = null;
            }, 280);
        }

        return () => {
            if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
        };
    }, [selectedCandidateId]);

    const activeCandidateId = selectedCandidateId || lastCandidateId;

    const listIndex = useMemo(
        () => (Array.isArray(candidates) ? candidates.findIndex((c) => c._id === activeCandidateId) : -1),
        [candidates, activeCandidateId]
    );
    const listCandidate = listIndex >= 0 ? candidates[listIndex] : null;

    useEffect(() => {
        setResumeTab('original');
        if (!selectedCandidateId) {
            setFetchedCandidate(null);
            return;
        }
        // Always fetch full candidate details if list item lacks resumeUrl or to stay fresh
        let active = true;
        const loadCandidate = async () => {
            if (!listCandidate) setLoadingCandidate(true);
            try {
                const res = await api.get(`/ta/candidates/candidate/${selectedCandidateId}`);
                if (active) {
                    setFetchedCandidate(res.data || null);
                }
            } catch {
                if (active && !listCandidate) {
                    setFetchedCandidate(null);
                }
            } finally {
                if (active) setLoadingCandidate(false);
            }
        };
        loadCandidate();
        return () => {
            active = false;
        };
    }, [selectedCandidateId]);

    const candidate = fetchedCandidate && fetchedCandidate._id === activeCandidateId
        ? fetchedCandidate
        : listCandidate;

    const originalResumeUrl = candidate?.resumeUrl
        || candidate?.publicApplication?.resumeUrl
        || candidate?.applicantId?.resumeUrl
        || '';
    const logoResumeUrl = candidate?.logoResumeUrl || '';
    const hasLogoResume = Boolean(logoResumeUrl && String(logoResumeUrl).startsWith('http'));
    const activeResumeTab = resumeTab === 'logo' && hasLogoResume ? 'logo' : 'original';
    const resolvedResumeUrl = activeResumeTab === 'logo' ? logoResumeUrl : originalResumeUrl;
    const hasResume = Boolean(resolvedResumeUrl && String(resolvedResumeUrl).startsWith('http'));
    const resumeFileName = useMemo(
        () => (activeResumeTab === 'original' ? candidate?.resumeFileName : '') || extractResumeFileName(resolvedResumeUrl, `${candidate?.candidateName || 'Candidate'}_${activeResumeTab === 'logo' ? 'Logo_' : ''}Resume`),
        [activeResumeTab, candidate?.resumeFileName, candidate?.candidateName, resolvedResumeUrl]
    );

    const statusBadgeText = useMemo(() => {
        if (!candidate) return '';
        if (candidate.currentPhaseStatus) return candidate.currentPhaseStatus;
        if (activePhase === 3 && candidate.phase3Decision && candidate.phase3Decision !== 'None') return candidate.phase3Decision;
        if (activePhase === 2 && candidate.phase2Decision && candidate.phase2Decision !== 'None') return candidate.phase2Decision;
        if (candidate.decision && candidate.decision !== 'None') return candidate.decision;
        return candidate.status || 'Total Sourced';
    }, [candidate, activePhase]);

    useEffect(() => {
        let active = true;
        let createdObjectUrl = '';

        const loadPreview = async () => {
            if (!selectedCandidateId || !hasResume) {
                setPreviewUrl('');
                setPreviewMode('empty');
                setPreviewLoading(false);
                return;
            }

            const cleanPath = String(resumeFileName || resolvedResumeUrl || '').toLowerCase().split('?')[0];
            const isPdf = cleanPath.endsWith('.pdf');
            const isDocx = cleanPath.endsWith('.docx');
            const isDoc = cleanPath.endsWith('.doc');

            setPreviewLoading(true);
            setPreviewUrl('');
            if (docxContainerRef.current) docxContainerRef.current.innerHTML = '';

            if (isDoc) {
                setPreviewMode('office');
                setPreviewUrl(resolvedResumeUrl);
                setPreviewLoading(false);
                return;
            }

            try {
                const resp = await fetch(resolvedResumeUrl);
                if (!resp.ok) throw new Error('Failed to fetch resume');
                const buffer = await resp.arrayBuffer();
                if (!active) return;

                const contentType = String(resp.headers.get('content-type') || '').toLowerCase();

                if (isDocx || contentType.includes('wordprocessingml')) {
                    if (docxContainerRef.current) {
                        setPreviewMode('docx');
                        const { renderAsync } = await import('docx-preview');
                        if (!active || !docxContainerRef.current) return;
                        await renderAsync(buffer, docxContainerRef.current, null, {
                            inWrapper: false,
                            ignoreWidth: true,
                            ignoreHeight: true
                        });
                    } else {
                        setPreviewMode('office');
                        setPreviewUrl(resolvedResumeUrl);
                    }
                } else if (isPdf || contentType.includes('pdf')) {
                    const blob = new Blob([buffer], { type: 'application/pdf' });
                    createdObjectUrl = URL.createObjectURL(blob);
                    setPreviewUrl(createdObjectUrl);
                    setPreviewMode('pdf');
                } else {
                    setPreviewMode('external');
                    setPreviewUrl(resolvedResumeUrl);
                }
            } catch {
                if (active) {
                    if (isPdf) {
                        setPreviewMode('pdf');
                        setPreviewUrl(resolvedResumeUrl);
                    } else if (isDocx || isDoc) {
                        setPreviewMode('office');
                        setPreviewUrl(resolvedResumeUrl);
                    } else {
                        setPreviewMode('external');
                        setPreviewUrl(resolvedResumeUrl);
                    }
                }
            } finally {
                if (active) setPreviewLoading(false);
            }
        };

        loadPreview();
        return () => {
            active = false;
            if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
        };
    }, [selectedCandidateId, hasResume, resolvedResumeUrl, resumeFileName]);

    if (!panelMounted) return null;

    const handleEditClick = () => {
        if (!candidate) return;
        if (typeof onEditCandidate === 'function') {
            onEditCandidate(candidate);
        } else if (hiringRequestId) {
            navigate(`/ta/hiring-request/${hiringRequestId}/candidate/${candidate._id}/edit`);
        }
    };

    const handleDownloadResume = async () => {
        if (!hasResume) return;
        setIsDownloadingResume(true);
        try {
            const response = await fetch(resolvedResumeUrl);
            if (!response.ok) throw new Error('Network response failed');
            const blob = await response.blob();

            const extMatch = resolvedResumeUrl.split('?')[0].match(/\.([0-9a-z]+)$/i);
            const ext = extMatch ? `.${extMatch[1]}` : '.pdf';
            const rawCandidateName = candidate?.candidateName?.trim() || 'Candidate';
            const sanitizedName = rawCandidateName.replace(/[^a-zA-Z0-9_\- ]/g, '_');
            const fileName = `${sanitizedName}_Resume${ext}`;

            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
            toast.success('Resume downloaded successfully');
        } catch {
            const link = document.createElement('a');
            link.href = resolvedResumeUrl;
            link.target = '_blank';
            link.download = `${candidate?.candidateName || 'Candidate'}_Resume`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } finally {
            setIsDownloadingResume(false);
        }
    };

    const handleDeleteResume = async () => {
        if (!candidate || !hasResume) return;
        const isLogo = activeResumeTab === 'logo';
        if (!window.confirm(`Are you sure you want to delete this ${isLogo ? 'logo ' : ''}resume?`)) return;
        try {
            setIsDeletingResume(true);
            if (isLogo) {
                await api.delete(`/ta/candidates/${candidate._id}/logo-resume`);
                setFetchedCandidate((prev) => (prev ? { ...prev, logoResumeUrl: '', logoResumePublicId: '' } : prev));
                setResumeTab('original');
            } else {
                await api.put(`/ta/candidates/${candidate._id}`, {
                    resumeUrl: '',
                    resumePublicId: ''
                });
                setFetchedCandidate((prev) => (prev ? { ...prev, resumeUrl: '', resumePublicId: '' } : prev));
                setPreviewUrl('');
                setPreviewMode('empty');
            }
            if (typeof fetchCandidates === 'function') {
                await fetchCandidates(true);
            }
            toast.success(`${isLogo ? 'Logo resume' : 'Resume'} deleted successfully`);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete resume');
        } finally {
            setIsDeletingResume(false);
        }
    };

    const stepCandidate = (delta) => {
        if (!Array.isArray(candidates) || candidates.length === 0 || typeof onSelectCandidate !== 'function') return;
        const currentIdx = listIndex >= 0 ? listIndex : 0;
        const nextIdx = Math.max(0, Math.min(candidates.length - 1, currentIdx + delta));
        if (candidates[nextIdx]?._id && candidates[nextIdx]._id !== selectedCandidateId) {
            onSelectCandidate(candidates[nextIdx]._id);
        }
    };

    return (
        <div
            aria-hidden={!panelExpanded}
            className={`${
                isSidePanelMaximized
                    ? `fixed top-0 right-0 bottom-0 left-0 md:left-64 z-100 ${panelExpanded ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-6 pointer-events-none'}`
                    : `${panelExpanded ? 'w-full lg:w-[70%] opacity-100 translate-x-0' : 'w-full lg:w-0 opacity-0 translate-x-6 pointer-events-none'} sticky top-20 h-[calc(100vh-100px)] shrink-0`
            } bg-slate-50/70 border border-slate-200 rounded-2xl shadow-xl overflow-hidden flex flex-col p-3 gap-2.5 transition-[width,opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        >
            {/* Top Action Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 px-3.5 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <h2 className="text-sm font-bold text-slate-900 truncate">
                        {candidate?.candidateName || (loadingCandidate ? 'Loading...' : 'Candidate')}
                    </h2>
                    {statusBadgeText && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border border-slate-200 bg-slate-100 text-slate-700 shrink-0">
                            {formatCandidateStatusLabel(statusBadgeText)}
                        </span>
                    )}

                    {/* Edit, Download Resume (icon), Delete Resume (icon) */}
                    {candidate && (
                        <div className="flex items-center gap-1.5 ml-1">
                            {canEditCandidates && (
                                <button
                                    type="button"
                                    onClick={handleEditClick}
                                    title="Edit Candidate"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition-colors cursor-pointer"
                                >
                                    <Pencil size={12} />
                                    Edit
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleDownloadResume}
                                disabled={!hasResume || isDownloadingResume}
                                title={hasResume ? 'Download Resume' : 'No resume available'}
                                aria-label="Download Resume"
                                className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                                {isDownloadingResume ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                            </button>
                            {canEditCandidates && (
                                <button
                                    type="button"
                                    onClick={handleDeleteResume}
                                    disabled={!hasResume || isDeletingResume}
                                    title={hasResume ? 'Delete Resume' : 'No resume available'}
                                    aria-label="Delete Resume"
                                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    {isDeletingResume ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {Array.isArray(candidates) && candidates.length > 0 && (
                        <>
                            <button
                                type="button"
                                disabled={listIndex <= 0}
                                onClick={() => stepCandidate(-1)}
                                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                            >
                                <ChevronLeft size={12} /> Prev
                            </button>
                            <span className="text-[11px] text-slate-500 px-1 font-medium">
                                {listIndex >= 0 ? listIndex + 1 : 0} / {candidates.length}
                            </span>
                            <button
                                type="button"
                                disabled={listIndex < 0 || listIndex >= candidates.length - 1}
                                onClick={() => stepCandidate(1)}
                                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                            >
                                Next <ChevronRight size={12} />
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={handleToggleMaximize}
                        title={isSidePanelMaximized ? 'Exit Fullscreen' : 'Fullscreen'}
                        className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors text-slate-500 hover:text-slate-800 bg-white border border-slate-200 cursor-pointer"
                    >
                        {isSidePanelMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                    </button>
                    <button
                        type="button"
                        onClick={handleCloseCandidate}
                        title="Close"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                        <X size={12} /> Close
                    </button>
                </div>
            </div>

            {/* Resume Document Viewer */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col flex-1 min-h-0">
                <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50 text-[11px] shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                        {hasLogoResume && (
                            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setResumeTab('original')}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                                        activeResumeTab === 'original' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Original
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setResumeTab('logo')}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                                        activeResumeTab === 'logo' ? 'bg-purple-600 text-white' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Logo Resume
                                </button>
                            </div>
                        )}
                        <span className="font-semibold text-slate-700 truncate">{resumeFileName}</span>
                    </div>
                    {hasResume && (
                        <a
                            href={resolvedResumeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-600 font-semibold hover:underline shrink-0 ml-2"
                        >
                            Open / Download
                        </a>
                    )}
                </div>
                <div className="flex-1 relative bg-slate-100 overflow-auto">
                    {(previewLoading || loadingCandidate) && (
                        <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 text-xs text-slate-600 gap-2">
                            <Loader2 size={16} className="animate-spin text-indigo-600" /> Loading resume preview...
                        </div>
                    )}
                    {!loadingCandidate && previewMode === 'empty' && (
                        <div className="flex flex-col items-center justify-center h-full text-slate-400 text-xs p-6">
                            <FileText size={32} className="mb-2 text-slate-300" />
                            No resume document attached for this candidate.
                        </div>
                    )}
                    {previewMode === 'error' && (
                        <div className="flex flex-col items-center justify-center h-full text-slate-500 text-xs p-6 text-center space-y-2">
                            <FileText size={32} className="text-slate-300" />
                            <div className="font-semibold text-slate-700">Preview unavailable for this file</div>
                            <p className="text-[11px] text-slate-400 max-w-sm">
                                The stored resume file could not be loaded directly in the browser.
                            </p>
                            {hasResume && (
                                <a
                                    href={resolvedResumeUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                                >
                                    Open / Download Resume
                                </a>
                            )}
                        </div>
                    )}
                    {previewMode === 'pdf' && previewUrl && (
                        <iframe
                            title="Resume PDF Preview"
                            src={`${previewUrl}#toolbar=0&view=FitH`}
                            className={`w-full h-full min-h-[600px] border-0 transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}
                    <div
                        ref={docxContainerRef}
                        className={previewMode === 'docx' ? `p-5 bg-white min-h-full text-sm transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}` : 'hidden'}
                    />
                    {previewMode === 'office' && previewUrl && (
                        <iframe
                            title="Word Document Viewer"
                            src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewUrl)}`}
                            className={`w-full h-full min-h-[600px] border-0 transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}
                    {previewMode === 'external' && previewUrl && (
                        <iframe
                            title="Document Viewer"
                            src={`https://docs.google.com/gview?url=${encodeURIComponent(previewUrl)}&embedded=true`}
                            className={`w-full h-full min-h-[600px] border-0 transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}`}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default CandidateSidePanel;
