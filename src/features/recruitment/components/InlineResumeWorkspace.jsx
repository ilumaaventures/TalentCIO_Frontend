import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2, XCircle, PauseCircle, MessageSquarePlus, ChevronLeft, ChevronRight,
  Search, UploadCloud, Users, FolderCheck, Send, FileText, Loader2, X, Eye, Undo2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';
import { getInitials, getMatchBadgeClasses, STATUS_BADGE_MAP } from '../constants/recruitmentConstants';
import AiMatchCard from './AiMatchCard';
import ResumeUploadModal from './ResumeUploadModal';
import PositionAssignmentDrawer from './PositionAssignmentDrawer';

const formatNoticePeriod = (candidate) => {
  const raw = candidate?.noticePeriod !== undefined && candidate?.noticePeriod !== null && String(candidate.noticePeriod).trim() !== ''
    ? String(candidate.noticePeriod).trim()
    : (candidate?.availabilityLabel && candidate.availabilityLabel !== 'TBD' ? String(candidate.availabilityLabel).trim() : '');
  if (!raw) return 'N/A';
  if (/^\d+$/.test(raw)) return raw === '0' ? 'Immediate' : `${raw} Days`;
  return raw;
};

const formatCtcRange = (candidate) => {
  const curr = candidate?.currentCTC !== undefined && candidate?.currentCTC !== null && String(candidate.currentCTC).trim() !== ''
    ? String(candidate.currentCTC).trim()
    : '';
  const exp = candidate?.expectedCTC !== undefined && candidate?.expectedCTC !== null && String(candidate.expectedCTC).trim() !== ''
    ? String(candidate.expectedCTC).trim()
    : '';
  if (!curr && !exp) return 'N/A';
  if (curr && exp) return `${curr} / ${exp}`;
  return curr ? `Curr: ${curr}` : `Exp: ${exp}`;
};

const renderNameStatusBadge = (candidate) => {
  const status = candidate?.atsStatus;
  const decision = candidate?.reviewDecision;
  const label = (decision && decision !== 'Pending')
    ? decision
    : (['Approved', 'Rejected', 'On Hold', 'Submitted to Client'].includes(status) ? status : '');
  if (!label) return null;
  const styleClass = STATUS_BADGE_MAP[label] || STATUS_BADGE_MAP[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold border shrink-0 ${styleClass}`}>
      {label}
    </span>
  );
};

/**
 * Reusable Split-Screen Resume Review Partition:
 * - LEFT SIDE: Candidate Name & Details (Current Location, Preferred Location, CTC, Notice Period)
 * - RIGHT SIDE: Collapsible Candidate Resume Preview (PDF/DOC/DOCX) + Approve / Reject / Hold / Request Info + Comments
 */
export default function InlineResumeWorkspace({ positionId, initialCandidateId = '', fullHeight = false, approvedOnly = false, onClose = null, onCountsChanged }) {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [position, setPosition] = useState(null);
  const [counts, setCounts] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, onHold: 0 });
  const [candidates, setCandidates] = useState([]);
  const [interviewRoundNames, setInterviewRoundNames] = useState([]);
  const [selectedId, setSelectedId] = useState(initialCandidateId || '');
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [panelMounted, setPanelMounted] = useState(true);
  const [panelExpanded, setPanelExpanded] = useState(true);
  const panelTransitionTimerRef = useRef(null);
  const panelRafRef = useRef(null);
  const [selectedBulkIds, setSelectedBulkIds] = useState([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [massRejectOpen, setMassRejectOpen] = useState(false);
  const [rejectReasons, setRejectReasons] = useState({});
  const [sharedRejectReason, setSharedRejectReason] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [currentPage, setCurrentPage] = useState(1);
  const listScrollRef = useRef(null);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [interestFilter, setInterestFilter] = useState('Interested');
  const [sortBy, setSortBy] = useState('newest');
  const shouldAutoSetStageRef = useRef(true);

  // Review actions
  const [actionLoading, setActionLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [infoPromptOpen, setInfoPromptOpen] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');

  // Resume Preview
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMode, setPreviewMode] = useState('none'); // pdf | docx | external | empty
  const docxContainerRef = useRef(null);

  // Modals
  const [uploadOpen, setUploadOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);

  const loadQueue = async (keepSelection = true) => {
    if (!positionId) return;
    setLoading(true);
    try {
      const res = await recruitmentApi.getReviewQueue(positionId, { sort: sortBy });
      const rounds = res.interviewRounds || [];
      setPosition(res.position);
      setCounts(res.counts || {});
      setInterviewRoundNames(rounds);
      if (shouldAutoSetStageRef.current) {
        shouldAutoSetStageRef.current = false;
        setInterestFilter(rounds.length > 0 ? `round:${rounds[rounds.length - 1]}` : 'Interested');
      }
      const rawList = res.candidates || [];
      const list = approvedOnly
        ? rawList.filter((c) => c.isInApprovedBucket || c.atsStatus === 'Approved' || c.atsStatus === 'Submitted to Client')
        : rawList;
      setCandidates(list);

      if (list.length > 0) {
        if (!keepSelection || !selectedId || !list.some((c) => c._id === selectedId)) {
          const initial = (initialCandidateId && list.some((c) => c._id === initialCandidateId)) ? initialCandidateId : list[0]._id;
          setSelectedId(initial);
        }
      } else {
        setSelectedId('');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load candidates for this requisition');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setShowRightPanel(true);
    setMassRejectOpen(false);
    setRejectReasons({});
    setSharedRejectReason('');
    setSelectedBulkIds([]);
    shouldAutoSetStageRef.current = true;
  }, [positionId]);

  useEffect(() => {
    if (panelTransitionTimerRef.current) {
      clearTimeout(panelTransitionTimerRef.current);
      panelTransitionTimerRef.current = null;
    }
    if (panelRafRef.current) {
      cancelAnimationFrame(panelRafRef.current);
      panelRafRef.current = null;
    }

    if (showRightPanel) {
      setPanelMounted(true);
      panelRafRef.current = requestAnimationFrame(() => {
        panelRafRef.current = requestAnimationFrame(() => {
          setPanelExpanded(true);
          panelRafRef.current = null;
        });
      });
    } else {
      setPanelExpanded(false);
      panelTransitionTimerRef.current = setTimeout(() => {
        setPanelMounted(false);
        panelTransitionTimerRef.current = null;
      }, 280);
    }

    return () => {
      if (panelTransitionTimerRef.current) clearTimeout(panelTransitionTimerRef.current);
      if (panelRafRef.current) cancelAnimationFrame(panelRafRef.current);
    };
  }, [showRightPanel]);

  useEffect(() => {
    setCurrentPage(1);
  }, [positionId, search, statusFilter, interestFilter, sortBy, pageSize]);

  useEffect(() => {
    if (positionId) loadQueue(false);
  }, [positionId, sortBy]);

  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (interestFilter === 'Interested') {
        if (String(c.taStatus || '').toLowerCase() !== 'interested') return false;
      } else if (interestFilter.startsWith('round:')) {
        const targetRound = interestFilter.slice(6);
        const passed = (c.taInterviewRounds || []).some(
          (r) => r.levelName === targetRound && ['Passed', 'Shortlisted', 'Cleared'].includes(r.status)
        );
        if (!passed) return false;
      }
      if (statusFilter !== 'All') {
        if (['Pending', 'Approved', 'Rejected', 'On Hold', 'Info Requested'].includes(statusFilter)) {
          if (c.reviewDecision !== statusFilter) return false;
        } else if (c.atsStatus !== statusFilter) {
          return false;
        }
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${c.candidateName} ${c.email} ${(c.primarySkills || []).join(' ')} ${c.submittedByName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [candidates, statusFilter, interestFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredCandidates.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safePage - 1) * pageSize;
  const paginatedCandidates = useMemo(() => {
    return filteredCandidates.slice(pageStartIndex, pageStartIndex + pageSize);
  }, [filteredCandidates, pageStartIndex, pageSize]);

  useEffect(() => {
    if (listScrollRef.current) {
      listScrollRef.current.scrollTo({ top: 0 });
    }
  }, [safePage, pageSize, positionId]);

  const selectedIndex = filteredCandidates.findIndex((c) => c._id === selectedId);
  const selectedCandidate = selectedIndex >= 0 ? filteredCandidates[selectedIndex] : (filteredCandidates[0] || null);

  useEffect(() => {
    let active = true;
    let createdObjectUrl = '';

    const loadPreview = async () => {
      if (!panelMounted || massRejectOpen) return;
      if (!selectedCandidate?._id || !selectedCandidate.resumeUrl) {
        setPreviewUrl('');
        setPreviewMode('empty');
        setPreviewLoading(false);
        return;
      }

      const fileName = String(selectedCandidate.resumeFileName || selectedCandidate.resumeUrl || '').toLowerCase().split('?')[0];
      const isPdf = fileName.endsWith('.pdf');
      const isDocx = fileName.endsWith('.docx');
      const isDoc = fileName.endsWith('.doc');

      setPreviewLoading(true);
      setPreviewUrl('');
      if (docxContainerRef.current) docxContainerRef.current.innerHTML = '';

      if (isDoc) {
        setPreviewMode('office');
        setPreviewUrl(selectedCandidate.resumeUrl);
        setPreviewLoading(false);
        return;
      }

      try {
        const resp = await recruitmentApi.fetchResumePreviewBlob(selectedCandidate._id);
        if (!active) return;
        const buffer = resp.data;
        const contentType = String(resp.headers?.['content-type'] || '').toLowerCase();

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
            setPreviewUrl(selectedCandidate.resumeUrl);
          }
        } else if (isPdf || contentType.includes('pdf')) {
          const blob = new Blob([buffer], { type: 'application/pdf' });
          createdObjectUrl = URL.createObjectURL(blob);
          setPreviewUrl(createdObjectUrl);
          setPreviewMode('pdf');
        } else {
          setPreviewMode('office');
          setPreviewUrl(selectedCandidate.resumeUrl);
        }
      } catch {
        if (active) {
          if (isDocx || isDoc) {
            setPreviewMode('office');
            setPreviewUrl(selectedCandidate.resumeUrl || '');
          } else {
            setPreviewMode('error');
            setPreviewUrl(selectedCandidate.resumeUrl || '');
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
  }, [selectedCandidate?._id, panelMounted, massRejectOpen]);

  const handleReviewAction = async (action) => {
    if (!selectedCandidate) return;
    if (action === 'request_info' && !infoPromptOpen) {
      setInfoPromptOpen(true);
      return;
    }

    setActionLoading(true);
    try {
      const res = await recruitmentApi.applyReviewAction(selectedCandidate._id, {
        action,
        comment: commentText,
        message: action === 'request_info' ? infoMessage : ''
      });
      toast.success(`Candidate marked as ${res.candidate.atsStatus}`);
      setCommentText('');
      setInfoMessage('');
      setInfoPromptOpen(false);
      await loadQueue(true);
      if (onCountsChanged) onCountsChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!selectedCandidate || !commentText.trim()) return;
    try {
      const res = await recruitmentApi.addComment(selectedCandidate._id, { text: commentText.trim() });
      setCandidates((prev) => prev.map((c) => (c._id === selectedCandidate._id ? { ...c, reviewComments: res.reviewComments } : c)));
      setCommentText('');
      toast.success('Comment added');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add comment');
    }
  };

  const stepCandidate = (delta) => {
    if (!filteredCandidates.length) return;
    const nextIdx = Math.max(0, Math.min(filteredCandidates.length - 1, selectedIndex + delta));
    setSelectedId(filteredCandidates[nextIdx]._id);
    setCurrentPage(Math.floor(nextIdx / pageSize) + 1);
  };

  const allPageSelected = paginatedCandidates.length > 0 && paginatedCandidates.every((c) => selectedBulkIds.includes(c._id));

  const toggleSelectCandidate = (candidateId) => {
    setSelectedBulkIds((prev) => (prev.includes(candidateId) ? prev.filter((id) => id !== candidateId) : [...prev, candidateId]));
  };

  const toggleSelectAllPage = () => {
    const pageIds = paginatedCandidates.map((c) => c._id);
    setSelectedBulkIds((prev) => (allPageSelected ? prev.filter((id) => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])]));
  };

  const handleBulkApprove = async () => {
    if (!selectedBulkIds.length || !positionId) return;
    setBulkLoading(true);
    try {
      const res = await recruitmentApi.bulkReviewAction(positionId, {
        candidateIds: selectedBulkIds,
        action: 'approve'
      });
      toast.success(`Approved ${res.updatedCount || selectedBulkIds.length} candidate(s)`);
      await loadQueue(true);
      if (onCountsChanged) onCountsChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk approval failed');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleMoveToBucket = async (ids) => {
    if (!ids?.length || !positionId) return;
    setBulkLoading(true);
    try {
      const res = await recruitmentApi.bulkBucketAction(positionId, {
        candidateIds: ids,
        action: 'move_to_bucket'
      });
      toast.success(`Moved ${res.updatedCount || ids.length} candidate(s) to Approved Bucket`);
      setSelectedBulkIds([]);
      await loadQueue(true);
      if (onCountsChanged) onCountsChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to move to bucket');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleMassReject = async (e) => {
    e.preventDefault();
    if (!selectedBulkIds.length || !positionId) return;
    setBulkLoading(true);
    try {
      const res = await recruitmentApi.bulkReviewAction(positionId, {
        candidateIds: selectedBulkIds,
        action: 'reject',
        reasons: rejectReasons
      });
      toast.success(`Rejected ${res.updatedCount || selectedBulkIds.length} candidate(s)`);
      setMassRejectOpen(false);
      setRejectReasons({});
      setSharedRejectReason('');
      setSelectedBulkIds([]);
      await loadQueue(true);
      if (onCountsChanged) onCountsChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Mass reject failed');
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className={`${fullHeight ? 'h-[calc(100vh-4rem)]' : (panelExpanded ? 'lg:min-h-[1180px] lg:max-h-[1180px] min-h-[980px]' : 'lg:max-h-[860px] min-h-[360px]')} flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition-[min-height,max-height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}>
      {/* Top Position Header Bar */}
      <div className="bg-slate-50 border-b border-slate-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">{position?.title || 'Selected Requisition'}</h2>
            <select
              value={interestFilter}
              onChange={(e) => setInterestFilter(e.target.value)}
              aria-label="Filter candidates by interest"
              className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700"
            >
              <option value="All">All Candidates</option>
              <option value="Interested">Relevant Only</option>
              {interviewRoundNames.map((rn) => (
                <option key={rn} value={`round:${rn}`}>{rn} Shortlisted</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 mt-0.5">
            <span>Total Resumes: <strong className="text-slate-900">{counts.total || 0}</strong></span>
            <span>Pending: <strong className="text-blue-700">{counts.pending || 0}</strong></span>
            <span>Approved: <strong className="text-emerald-700">{counts.approved || 0}</strong></span>
            <span>Rejected: <strong className="text-rose-700">{counts.rejected || 0}</strong></span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setUploadOpen(true)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700">
            <UploadCloud size={12} /> Upload Resumes
          </button>
          <button type="button" onClick={() => setAssignOpen(true)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-700">
            <Users size={12} /> Assign Team
          </button>
          <button type="button" onClick={() => navigate(`/recruitment/positions/${positionId}/bucket`)} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold">
            <FolderCheck size={12} /> Approved Bucket ({counts.inBucket ?? 0})
          </button>
        </div>
      </div>

      {/* SPLIT-SCREEN PARTITION: LEFT = Candidate Details List, RIGHT = Collapsible Resume + Approve/Reject */}
      <div
        style={{ containerType: 'inline-size' }}
        className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden"
      >
        {/* LEFT PANEL — Candidates & Key Details on this Requisition */}
        <div
          className={`${
            panelExpanded
              ? 'lg:w-1/3 border-b lg:border-b-0 lg:border-r border-slate-200'
              : 'lg:w-full border-r-0 border-transparent'
          } w-full bg-white flex flex-col min-h-0 lg:self-stretch overflow-hidden transition-[width,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        >
          <div className="p-2.5 border-b border-slate-100 space-y-2 bg-slate-50/70 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {!approvedOnly && paginatedCandidates.length > 0 && (
                  <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer select-none" title="Select all candidates on current page">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAllPage}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Select All</span>
                  </label>
                )}
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Candidates ({filteredCandidates.length})
                </h3>
              </div>
              {!panelMounted && filteredCandidates.length > 0 && (
                <span className="text-[10px] font-medium text-indigo-600">
                  Click any candidate to view resume
                </span>
              )}
            </div>

            {selectedBulkIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5">
                <span className="text-[11px] font-semibold text-emerald-900">
                  {selectedBulkIds.length} selected
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={bulkLoading}
                    onClick={handleBulkApprove}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shadow-xs disabled:opacity-50"
                  >
                    {bulkLoading ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                    Approve Selected ({selectedBulkIds.length})
                  </button>
                  <button
                    type="button"
                    disabled={bulkLoading}
                    onClick={() => {
                      setRejectReasons({});
                      setSharedRejectReason('');
                      setMassRejectOpen(true);
                      setShowRightPanel(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold shadow-xs disabled:opacity-50"
                  >
                    <XCircle size={11} />
                    Mass Reject ({selectedBulkIds.length})
                  </button>
                  <button
                    type="button"
                    disabled={bulkLoading}
                    onClick={() => handleMoveToBucket(selectedBulkIds)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold shadow-xs disabled:opacity-50"
                  >
                    <FolderCheck size={11} />
                    Move to Bucket
                  </button>
                  <button
                    type="button"
                    disabled={bulkLoading}
                    onClick={() => setSelectedBulkIds([])}
                    className="px-2 py-1 rounded-md border border-emerald-200 bg-white hover:bg-slate-50 text-[10px] font-medium text-slate-600"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
            <div className={panelMounted ? 'space-y-1.5' : 'flex flex-wrap items-center gap-1.5'}>
              <div className={`relative ${panelMounted ? '' : 'flex-1 min-w-[200px]'}`}>
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search candidate name, skill..."
                  className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-200 text-[11px] bg-white"
                />
              </div>
              <div className={panelMounted ? (approvedOnly ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-2 gap-1.5') : 'flex items-center gap-1.5'}>
                {!approvedOnly && (
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] bg-white">
                    <option value="All">All Statuses</option>
                    <option value="Pending">Pending Review</option>
                    <option value="Approved">Approved</option>
                    <option value="Rejected">Rejected</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Submitted to Client">Submitted to Client</option>
                  </select>
                )}
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] bg-white">
                  <option value="newest">Most Recent</option>
                  <option value="match_desc">Best AI Match</option>
                  <option value="exp_desc">Highest Experience</option>
                  <option value="name_asc">Name A-Z</option>
                </select>
              </div>
            </div>
          </div>

          <div ref={listScrollRef} className={`flex-1 min-h-0 overflow-y-auto ${!panelMounted && filteredCandidates.length > 0 ? 'bg-white' : 'divide-y divide-slate-100'}`}>
            {loading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading candidates...</div>
            ) : filteredCandidates.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <p>No candidates found on this requisition.</p>
                <button type="button" onClick={() => setUploadOpen(true)} className="text-indigo-600 font-semibold hover:underline">
                  + Upload Candidate Resume
                </button>
              </div>
            ) : !panelMounted ? (
              <div className="overflow-x-auto animate-fade-in-soft">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50/95 sticky top-0 z-10 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="pl-3 pr-2 py-2 w-8">
                        <input
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleSelectAllPage}
                          title="Select all candidates on current page"
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </th>
                      <th className="px-3 py-2 font-semibold">Candidate Name</th>
                      <th className="px-3 py-2 font-semibold">Current Location</th>
                      <th className="px-3 py-2 font-semibold">Preferred Location</th>
                      <th className="px-3 py-2 font-semibold">CTC (Curr / Exp)</th>
                      <th className="px-3 py-2 font-semibold">Notice Period</th>
                      <th className="px-3 py-2 font-semibold">Submitted By</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedCandidates.map((c) => {
                      const isChecked = selectedBulkIds.includes(c._id);
                      return (
                      <tr
                        key={c._id}
                        onClick={() => {
                          setSelectedId(c._id);
                          setMassRejectOpen(false);
                          setShowRightPanel(true);
                        }}
                        className={`cursor-pointer transition hover:bg-indigo-50/40 ${isChecked ? 'bg-emerald-50/40' : ''}`}
                      >
                        <td className="pl-3 pr-2 py-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectCandidate(c._id)}
                            aria-label={`Select ${c.candidateName}`}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                              {getInitials(c.candidateName)}
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span className="truncate">{c.candidateName}</span>
                                {renderNameStatusBadge(c)}
                                {c.aiScreening?.status === 'screened' && (
                                  <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${getMatchBadgeClasses(c.aiScreening.matchScore)}`}>
                                    {c.aiScreening.matchScore}%
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {c.totalExperience || 0} yrs exp
                                {(c.primarySkills || []).length > 0 && ` • ${(c.primarySkills || []).slice(0, 3).join(', ')}`}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                          {c.currentLocation || 'N/A'}
                        </td>
                        <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                          {c.preferredLocation || 'N/A'}
                        </td>
                        <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                          {formatCtcRange(c)}
                        </td>
                        <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                          {formatNoticePeriod(c)}
                        </td>
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                          <div>{c.submittedByName || 'Recruiter'}</div>
                          <div className="text-[9px] text-slate-400">{new Date(c.submittedAt).toLocaleDateString()}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE_MAP[c.atsStatus] || 'bg-slate-100'}`}>
                            {c.atsStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-semibold hover:bg-indigo-100">
                            <Eye size={11} /> View Resume
                          </span>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              paginatedCandidates.map((c) => {
                const isSelected = selectedCandidate?._id === c._id && showRightPanel;
                const isChecked = selectedBulkIds.includes(c._id);
                return (
                  <div
                    key={c._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedId(c._id);
                      setMassRejectOpen(false);
                      setShowRightPanel(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(c._id);
                        setMassRejectOpen(false);
                        setShowRightPanel(true);
                      }
                    }}
                    className={`w-full text-left p-2.5 transition hover:bg-slate-50 cursor-pointer ${
                      isSelected ? 'bg-indigo-50/80 border-l-4 border-l-indigo-600' : (isChecked ? 'bg-emerald-50/40' : '')
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {!approvedOnly && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleSelectCandidate(c._id)}
                            aria-label={`Select ${c.candidateName}`}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 shrink-0"
                          />
                        )}
                        <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(c.candidateName)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                            <span className="truncate">{c.candidateName}</span>
                            {renderNameStatusBadge(c)}
                            {c.isInApprovedBucket && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold border bg-indigo-50 text-indigo-700 border-indigo-200 shrink-0">
                                In Bucket
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">{c.totalExperience || 0} yrs exp</div>
                        </div>
                      </div>
                      {c.aiScreening?.status === 'screened' && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${getMatchBadgeClasses(c.aiScreening.matchScore)}`}>
                          {c.aiScreening.matchScore}%
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 grid grid-cols-2 gap-x-2 gap-y-1 rounded-lg bg-slate-50/90 border border-slate-100 px-2 py-1.5 text-[10px]">
                      <div className="min-w-0">
                        <span className="text-slate-400 block text-[9px]">Current Location</span>
                        <span className="font-semibold text-slate-700 truncate block">{c.currentLocation || 'N/A'}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-slate-400 block text-[9px]">Preferred Location</span>
                        <span className="font-semibold text-slate-700 truncate block">{c.preferredLocation || 'N/A'}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-slate-400 block text-[9px]">CTC (Curr / Exp)</span>
                        <span className="font-semibold text-slate-700 truncate block">{formatCtcRange(c)}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-slate-400 block text-[9px]">Notice Period</span>
                        <span className="font-semibold text-slate-700 truncate block">{formatNoticePeriod(c)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px]">
                      <span className="text-slate-400 truncate">
                        By {c.submittedByName || 'Recruiter'} • {new Date(c.submittedAt).toLocaleDateString()}
                      </span>
                      {c.source && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold shrink-0">
                          Source: {c.source}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination & Entries Per Page Footer */}
          {filteredCandidates.length > 0 && (
            <div className="shrink-0 border-t border-slate-200 bg-slate-50/90 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <div className="flex items-center gap-2">
                <span>
                  {pageStartIndex + 1}–{Math.min(pageStartIndex + pageSize, filteredCandidates.length)} of {filteredCandidates.length}
                </span>
                <label className="inline-flex items-center gap-1">
                  <span className="text-slate-400">Show</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </label>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft size={12} /> Prev
                </button>
                <span className="px-1.5 font-medium text-slate-700">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 font-semibold text-slate-700 disabled:opacity-40"
                >
                  Next <ChevronRight size={12} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT PANEL — Candidate Resume Preview + Approve / Reject Actions */}
        {panelMounted && (
        <div
          aria-hidden={!panelExpanded}
          className={`${
            panelExpanded
              ? 'max-h-[2400px] lg:max-h-none lg:w-2/3 opacity-100'
              : 'max-h-0 lg:max-h-none lg:w-0 opacity-0 pointer-events-none'
          } w-full shrink-0 min-h-0 lg:self-stretch lg:relative bg-slate-50/50 overflow-hidden transition-[width,max-height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}
        >
          <div
            className={`${
              panelExpanded ? 'translate-x-0' : 'translate-x-5'
            } w-full lg:w-[66.666667cqw] lg:absolute lg:inset-y-0 lg:left-0 flex flex-col min-h-0 overflow-y-auto p-3 space-y-2.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`}
          >
          {massRejectOpen ? (
            <form onSubmit={handleMassReject} className="flex-1 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden min-h-0 animate-fade-in-soft">
              <div className="px-4 py-3 border-b border-slate-200 bg-rose-50/50 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                    <XCircle size={15} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Mass Reject Candidates ({selectedBulkIds.length})</h3>
                    <p className="text-[11px] text-slate-500">Provide a rejection reason for each selected candidate.</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {selectedCandidate && (
                    <button
                      type="button"
                      onClick={() => setMassRejectOpen(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700"
                    >
                      <ChevronLeft size={12} /> Back to Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMassRejectOpen(false);
                      if (onClose) onClose();
                      else setShowRightPanel(false);
                    }}
                    title="Close panel"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-600"
                  >
                    <X size={12} /> Close
                  </button>
                </div>
              </div>

              {selectedBulkIds.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
                  <XCircle size={28} className="text-slate-300" />
                  <p className="text-xs font-medium text-slate-700">No candidates selected for mass reject.</p>
                  <p className="text-[11px] text-slate-400">Select candidates from the left panel or return to the resume preview.</p>
                  <button
                    type="button"
                    onClick={() => setMassRejectOpen(false)}
                    className="mt-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700"
                  >
                    Back to Resume
                  </button>
                </div>
              ) : (
                <>
                  <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={sharedRejectReason}
                      onChange={(e) => setSharedRejectReason(e.target.value)}
                      placeholder="Apply same reason to all selected candidates..."
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-rose-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!sharedRejectReason.trim()}
                      onClick={() => {
                        const reason = sharedRejectReason.trim();
                        if (!reason) return;
                        setRejectReasons((prev) => {
                          const next = { ...prev };
                          selectedBulkIds.forEach((cid) => {
                            next[cid] = reason;
                          });
                          return next;
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold disabled:opacity-40"
                    >
                      Apply to All
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                    {selectedBulkIds.map((cid) => {
                      const cand = candidates.find((c) => c._id === cid);
                      return (
                        <div key={cid} className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50/40">
                          <div className="flex items-center gap-2 sm:w-52 shrink-0 min-w-0">
                            <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                              {getInitials(cand?.candidateName || 'C')}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-800 truncate" title={cand?.candidateName || cid}>
                                {cand?.candidateName || 'Candidate'}
                              </div>
                              <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                                <span>{cand?.totalExperience || 0} yrs exp</span>
                                {cand?.aiScreening?.status === 'screened' && (
                                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold border ${getMatchBadgeClasses(cand.aiScreening.matchScore)}`}>
                                    {cand.aiScreening.matchScore}%
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <input
                            type="text"
                            required
                            value={rejectReasons[cid] || ''}
                            onChange={(e) => setRejectReasons((prev) => ({ ...prev, [cid]: e.target.value }))}
                            placeholder="Enter rejection reason..."
                            className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-rose-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => toggleSelectCandidate(cid)}
                            title="Remove from mass reject"
                            aria-label={`Remove ${cand?.candidateName || 'candidate'}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 self-end sm:self-center shrink-0"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 shrink-0">
                    <span className="text-[11px] text-slate-500">
                      {selectedBulkIds.filter((cid) => (rejectReasons[cid] || '').trim()).length} / {selectedBulkIds.length} reason(s) filled
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMassRejectOpen(false)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={bulkLoading}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        {bulkLoading ? <Loader2 size={12} className="animate-spin" /> : <XCircle size={12} />}
                        Reject {selectedBulkIds.length} Candidate(s)
                      </button>
                    </div>
                  </div>
                </>
              )}
            </form>
          ) : !selectedCandidate ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-white rounded-2xl border border-slate-200 p-8 relative">
              <button
                type="button"
                onClick={() => (onClose ? onClose() : setShowRightPanel(false))}
                title="Close resume panel"
                className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-slate-600"
              >
                <X size={12} /> Close
              </button>
              <FileText size={32} className="mb-2 text-slate-300" />
              <p className="text-xs font-medium text-slate-600">Select a candidate from the left panel to preview their resume.</p>
              <button type="button" onClick={() => setUploadOpen(true)} className="mt-2.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-semibold">
                + Upload Candidate Resume
              </button>
            </div>
          ) : (
            <>
              {/* Candidate Action Bar (Approve / Reject / Hold / Request Info) */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{selectedCandidate.candidateName}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE_MAP[selectedCandidate.atsStatus] || 'bg-slate-100'}`}>
                      {selectedCandidate.atsStatus}
                    </span>

                    {/* Icon-only Approve / Reject / On Hold / Request Info Buttons in the same row as name */}
                    {!approvedOnly && (
                      <div className="flex items-center gap-1 ml-1">
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleReviewAction('approve')}
                          title="Approve"
                          aria-label="Approve"
                          className="inline-flex items-center justify-center p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-50"
                        >
                          <CheckCircle2 size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleReviewAction('reject')}
                          title="Reject"
                          aria-label="Reject"
                          className="inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-xs disabled:opacity-50"
                        >
                          <XCircle size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleReviewAction('hold')}
                          title="On Hold"
                          aria-label="On Hold"
                          className="inline-flex items-center justify-center p-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white disabled:opacity-50"
                        >
                          <PauseCircle size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => handleReviewAction('request_info')}
                          title="Request Info"
                          aria-label="Request Info"
                          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
                        >
                          <MessageSquarePlus size={14} />
                        </button>
                        {selectedCandidate.reviewDecision === 'Approved' && !selectedCandidate.isInApprovedBucket && (
                          <button
                            type="button"
                            disabled={bulkLoading}
                            onClick={() => handleMoveToBucket([selectedCandidate._id])}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold shadow-xs disabled:opacity-50"
                          >
                            <FolderCheck size={12} /> Move to Bucket
                          </button>
                        )}
                        {selectedCandidate.isInApprovedBucket && (
                          <button
                            type="button"
                            onClick={() => navigate(`/recruitment/positions/${positionId}/bucket`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold"
                          >
                            <FolderCheck size={12} /> Open Bucket
                          </button>
                        )}
                        {(selectedCandidate.reviewDecision === 'Approved' || ['Approved', 'Submitted to Client'].includes(selectedCandidate.atsStatus)) && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleReviewAction('unapprove')}
                            title="Unapprove candidate"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-[11px] font-semibold disabled:opacity-50"
                          >
                            <Undo2 size={12} /> Unapprove
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={selectedIndex <= 0}
                      onClick={() => stepCandidate(-1)}
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft size={12} /> Prev
                    </button>
                    <span className="text-[11px] text-slate-500 px-1">
                      {selectedIndex + 1} / {filteredCandidates.length}
                    </span>
                    <button
                      type="button"
                      disabled={selectedIndex >= filteredCandidates.length - 1}
                      onClick={() => stepCandidate(1)}
                      className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Next <ChevronRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => (onClose ? onClose() : setShowRightPanel(false))}
                      title="Close resume panel"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 ml-1"
                    >
                      <X size={12} /> Close
                    </button>
                  </div>
                </div>

                {!approvedOnly && (
                  <>
                    {infoPromptOpen && (
                      <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex gap-2 items-center">
                        <input
                          type="text"
                          value={infoMessage}
                          onChange={(e) => setInfoMessage(e.target.value)}
                          placeholder="Specify what additional details are needed..."
                          className="flex-1 rounded-lg border border-blue-300 px-3 py-1.5 text-xs bg-white"
                        />
                        <button type="button" onClick={() => handleReviewAction('request_info')} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">
                          Send
                        </button>
                        <button type="button" onClick={() => setInfoPromptOpen(false)} className="text-xs text-slate-500 px-2">Cancel</button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Resume Document Viewer */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col min-h-[980px] shrink-0">
                <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 text-[11px]">
                  <span className="font-semibold text-slate-700 truncate">{selectedCandidate.resumeFileName || 'Candidate Resume'}</span>
                  {selectedCandidate.resumeUrl && (
                    <a href={selectedCandidate.resumeUrl} target="_blank" rel="noreferrer" className="text-indigo-600 font-semibold hover:underline">
                      Open / Download
                    </a>
                  )}
                </div>
                <div className="flex-1 relative bg-slate-100 overflow-auto">
                  {previewLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 text-xs text-slate-600 gap-2">
                      <Loader2 size={16} className="animate-spin text-indigo-600" /> Loading resume preview...
                    </div>
                  )}
                  {previewMode === 'empty' && (
                    <div className="flex flex-col items-center justify-center h-full min-h-[940px] text-slate-400 text-xs p-6">
                      <FileText size={32} className="mb-2 text-slate-300" />
                      No resume document attached for this candidate.
                    </div>
                  )}
                  {previewMode === 'error' && (
                    <div className="flex flex-col items-center justify-center h-full min-h-[940px] text-slate-500 text-xs p-6 text-center space-y-2">
                      <FileText size={32} className="text-slate-300" />
                      <div className="font-semibold text-slate-700">Preview unavailable for this file</div>
                      <p className="text-[11px] text-slate-400 max-w-sm">The stored resume file could not be loaded directly in the browser.</p>
                      {selectedCandidate.resumeUrl && (
                        <a
                          href={selectedCandidate.resumeUrl}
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
                    <iframe title="Resume PDF Preview" src={`${previewUrl}#toolbar=0&view=FitH`} className={`w-full h-[945px] border-0 transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}`} />
                  )}
                  <div ref={docxContainerRef} className={previewMode === 'docx' ? `p-5 bg-white min-h-[945px] text-sm transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}` : 'hidden'} />
                  {previewMode === 'office' && previewUrl && (
                    <iframe
                      title="Word Document Viewer"
                      src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewUrl)}`}
                      className={`w-full h-[945px] border-0 transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}`}
                    />
                  )}
                  {previewMode === 'external' && previewUrl && (
                    <iframe
                      title="Document Viewer"
                      src={`https://docs.google.com/gview?url=${encodeURIComponent(previewUrl)}&embedded=true`}
                      className={`w-full h-[945px] border-0 transition-opacity duration-200 ${previewLoading ? 'opacity-0' : 'opacity-100'}`}
                    />
                  )}
                </div>
              </div>

              {/* AI Match + Extracted Candidate Details + Comments */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                <AiMatchCard aiScreening={selectedCandidate.aiScreening} />

                <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2 text-[11px]">
                  <div className="font-bold text-slate-900">Candidate Summary & Notes</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div><span className="text-slate-400 block text-[10px]">Experience</span><strong>{selectedCandidate.totalExperience || 0} Years</strong></div>
                    <div><span className="text-slate-400 block text-[10px]">Notice Period</span><strong>{formatNoticePeriod(selectedCandidate)}</strong></div>
                    <div><span className="text-slate-400 block text-[10px]">Current Location</span><strong>{selectedCandidate.currentLocation || 'N/A'}</strong></div>
                    <div><span className="text-slate-400 block text-[10px]">Preferred Location</span><strong>{selectedCandidate.preferredLocation || 'N/A'}</strong></div>
                    <div className="col-span-2"><span className="text-slate-400 block text-[10px]">CTC (Curr / Exp)</span><strong>{formatCtcRange(selectedCandidate)}</strong></div>
                  </div>
                  <form onSubmit={handleAddComment} className="flex gap-1.5 pt-1.5 border-t border-slate-100">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add screening note or comment..."
                      className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px]"
                    />
                    <button type="submit" className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                      <Send size={11} /> Post
                    </button>
                  </form>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {[...(selectedCandidate.reviewComments || [])].reverse().map((cm, idx) => (
                      <div key={idx} className="p-1.5 rounded-lg bg-slate-50 border border-slate-100 text-[10px]">
                        <strong className="text-slate-700">{cm.authorName}:</strong> <span className="text-slate-600">{cm.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
          </div>
        </div>
        )}
      </div>

      <ResumeUploadModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} position={position} canOverrideDuplicate onUploaded={() => loadQueue(true)} />
      <PositionAssignmentDrawer isOpen={assignOpen} onClose={() => setAssignOpen(false)} position={position} />
    </div>
  );
}
