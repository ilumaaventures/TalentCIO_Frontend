import React from 'react';
import { Upload, ArrowUpDown, ArrowUp, ArrowDown, Calendar, MessageSquare, Share2, Mail, CheckCircle, ArrowRight, ChevronDown } from 'lucide-react';
import CandidateTableRow from './CandidateTableRow';
import Skeleton from '@/components/ui/Skeleton';

const COL_WIDTHS_STORAGE_KEY = 'ta_candidate_table_col_widths_v1';
const DEFAULT_COL_WIDTHS = {
    checkbox: 40,
    candidate: 170,
    contact: 195,
    experience: 95,
    ctc: 145,
    interviews: 135,
    decision: 120,
    pulled: 155,
    actions: 68
};
const MIN_COL_WIDTH = 55;

const CandidateTable = ({
    hiringRequestId,
    navigate,
    openMassInterviewModal,
    openFeedbackModal,
    openMassMailModal,
    canMassMail,
    candidates,
    structuralPhase1Candidates,
    cardMetrics,
    metrics,
    loading = false,
    canCreateCandidates,
    handleAddNew,
    selectedCandidateId,
    isLegacyView,
    allVisibleSelected,
    toggleSelectAllVisible,
    sortColumn,
    sortDirection,
    handleHeaderSort,
    paginatedCandidates,
    selectedCandidateIds,
    toggleCandidateSelection,
    handleSelectCandidate,
    canViewCandidateDetails,
    activePhase,
    canMakeDecisions,
    canManagePhase3Decisions,
    handleDecisionChange,
    handlePhase2DecisionChange,
    handlePhase3DecisionChange,
    handleBulkDecisionChange,
    handleBulkMoveToNextPhase,
    setFilterPulledBy,
    setFilterUploadedBy,
    filterStatus,
    setFilterStatus,
    filterDecision,
    setFilterDecision,
    filterInterviewStatus,
    setFilterInterviewStatus,
    setOpenMultiFilter,
    toggleMenu,
    activeMenu,
    setActiveMenu,
    menuPosition,
    handleView,
    setProfileTarget,
    canEditCandidates,
    handleEdit,
    isProfileSharedCandidate,
    canMovePhase = false,
    handleMoveToNextPhase,
    canBulkTransfer,
    openTransferModal,
    handleMoveBackToPreviousPhase,
    canTransferCandidates,
    handleTransferToOnboarding,
    canDeleteCandidates,
    handleDelete,
    activeList,
    usesBackendPagination,
    serverResultCount,
    itemsPerPage,
    setItemsPerPage,
    page,
    setPage,
    totalPages,
    filterInterviewRound,
    filterDynamicStage,
    setFilterDynamicStage,
    roundSummary
}) => {
    const [showBulkDecisionMenu, setShowBulkDecisionMenu] = React.useState(false);
    const bulkDecisionMenuRef = React.useRef(null);

    React.useEffect(() => {
        if (!showBulkDecisionMenu) return undefined;
        const handleOutside = (e) => {
            if (bulkDecisionMenuRef.current && !bulkDecisionMenuRef.current.contains(e.target)) {
                setShowBulkDecisionMenu(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [showBulkDecisionMenu]);

    const bulkDecisionOptions = React.useMemo(() => {
        if (Number(activePhase) === 3) {
            return ['Offer Sent', 'Offer Accepted', 'Offer Declined', 'Joined', 'No Show', 'None'];
        }
        if (Number(activePhase) === 2) {
            return ['Selected', 'Shortlisted', 'Rejected', 'On Hold', 'Did Not Turn Up', 'None'];
        }
        return ['Shortlisted', 'Rejected', 'Did Not Turn Up', 'On Hold', 'None'];
    }, [activePhase]);

    const [colWidths, setColWidths] = React.useState(() => {
        try {
            const raw = localStorage.getItem(COL_WIDTHS_STORAGE_KEY);
            if (raw) {
                return { ...DEFAULT_COL_WIDTHS, ...JSON.parse(raw) };
            }
        } catch {
            // ignore storage errors
        }
        return { ...DEFAULT_COL_WIDTHS };
    });

    const colWidthsRef = React.useRef(colWidths);
    React.useEffect(() => {
        colWidthsRef.current = colWidths;
    }, [colWidths]);

    const startResize = React.useCallback((e, colKey) => {
        e.preventDefault();
        e.stopPropagation();

        const startX = e.clientX;
        const headerEl = e.currentTarget.parentElement;
        const measuredWidth = headerEl ? headerEl.getBoundingClientRect().width : 0;
        const startWidth = colWidthsRef.current[colKey] || measuredWidth || DEFAULT_COL_WIDTHS[colKey] || 150;

        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        const handleMouseMove = (moveEvent) => {
            const delta = moveEvent.clientX - startX;
            const nextWidth = Math.max(MIN_COL_WIDTH, Math.round(startWidth + delta));
            setColWidths((prev) => {
                const updated = { ...prev, [colKey]: nextWidth };
                colWidthsRef.current = updated;
                return updated;
            });
        };

        const handleMouseUp = () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
            try {
                localStorage.setItem(COL_WIDTHS_STORAGE_KEY, JSON.stringify(colWidthsRef.current));
            } catch {
                // ignore storage errors
            }
        };

        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
    }, []);

    const resetColumnWidth = React.useCallback((colKey) => {
        const defaultVal = DEFAULT_COL_WIDTHS[colKey] || 180;
        setColWidths((prev) => {
            const updated = { ...prev, [colKey]: defaultVal };
            try {
                localStorage.setItem(COL_WIDTHS_STORAGE_KEY, JSON.stringify(updated));
            } catch {
                // ignore storage errors
            }
            return updated;
        });
    }, []);

    const renderResizer = (colKey) => (
        <span
            onMouseDown={(e) => startResize(e, colKey)}
            onDoubleClick={(e) => {
                e.stopPropagation();
                resetColumnWidth(colKey);
            }}
            onClick={(e) => e.stopPropagation()}
            className="absolute right-0 top-1 bottom-1 w-1.5 cursor-col-resize rounded-full hover:bg-blue-400/80 active:bg-blue-600 transition-colors select-none z-10"
            title="Drag to resize column (double-click to reset)"
        />
    );

    const isInterviewRoundView = Boolean(filterInterviewRound && filterInterviewRound.trim() !== '');

    const activeInterviewRounds = React.useMemo(() => {
        const summaryRounds = activePhase === 2 ? roundSummary?.phase2 : roundSummary?.phase1;
        if (Array.isArray(summaryRounds) && summaryRounds.length > 0) {
            return summaryRounds.map(r => r.levelName).filter(Boolean);
        }
        const set = new Set();
        for (const c of (candidates || [])) {
            const rounds = c?.interviewRounds || [];
            for (const r of rounds) {
                if (Number(r.phase || 1) === Number(activePhase || 1) && r.levelName) {
                    set.add(String(r.levelName).trim());
                }
            }
        }
        const list = Array.from(set);
        if (list.length > 0) return list;
        return filterInterviewRound ? [filterInterviewRound] : ['Round 1'];
    }, [roundSummary, activePhase, candidates, filterInterviewRound]);

    const activeRoundStats = React.useMemo(() => {
        if (!filterInterviewRound || filterInterviewRound.trim() === '') return null;
        const target = filterInterviewRound.trim().toLowerCase();
        const summaryData = activePhase === 2 ? roundSummary?.phase2 : roundSummary?.phase1;

        if (Array.isArray(summaryData)) {
            const item = summaryData.find(r => String(r?.levelName || '').trim().toLowerCase() === target);
            if (item) {
                return {
                    total: item.count || 0,
                    shortlisted: item.shortlisted || 0,
                    rejected: item.rejected || 0,
                    didNotTurnUp: item.didNotTurnUp || 0,
                    leftInBetween: item.leftInBetween || 0,
                    pending: item.pending || 0
                };
            }
        }

        let total = 0, shortlisted = 0, rejected = 0, didNotTurnUp = 0, leftInBetween = 0, pending = 0;
        for (const c of (candidates || [])) {
            const rounds = Array.isArray(c?.interviewRounds) ? c.interviewRounds : [];
            const round = rounds.find(r => Number(r?.phase || 1) === (activePhase || 1) && String(r?.levelName || '').trim().toLowerCase() === target);
            if (round) {
                total++;
                const s = String(round.status || '').trim();
                if (s === 'Passed' || s === 'Pass' || s === 'Shortlisted') shortlisted++;
                else if (s === 'Failed' || s === 'Fail' || s === 'Rejected') rejected++;
                else if (s === 'Did Not Turn Up' || s === 'Did Not Turnup' || s === 'Did Not Turn up' || s === 'Skipped' || s === 'No Show' || s === 'DNTU') didNotTurnUp++;
                else if (s === 'Left in between' || s === 'Left In Between' || s === 'LIB') leftInBetween++;
                else pending++;
            }
        }
        return { total, shortlisted, rejected, didNotTurnUp, leftInBetween, pending };
    }, [filterInterviewRound, activePhase, roundSummary, candidates]);

    const renderSortIcon = (columnKey) => {
        if (sortColumn !== columnKey) {
            return <ArrowUpDown size={12} className="opacity-40 hover:opacity-100 transition-opacity ml-1 inline text-slate-400" />;
        }
        return sortDirection === 'asc' ? (
            <ArrowUp size={12} className="text-blue-600 ml-1 inline font-bold" />
        ) : (
            <ArrowDown size={12} className="text-blue-600 ml-1 inline font-bold" />
        );
    };

    const candidateStatusStats = React.useMemo(() => {
        const pMetrics = cardMetrics?.phase1Metrics || metrics;
        if (pMetrics && (pMetrics.interested !== undefined || pMetrics.notInterested !== undefined)) {
            return {
                interested: pMetrics.interested || 0,
                notInterested: pMetrics.notInterested || 0,
                notRelevant: pMetrics.notRelevant || 0,
                notPicking: pMetrics.notPicking || 0,
                highExpectation: pMetrics.highExpectation || 0,
                longNoticePeriod: pMetrics.longNoticePeriod || 0,
                locationNotSuitable: pMetrics.locationNotSuitable || 0,
                otherStatus: pMetrics.otherStatus || 0
            };
        }

        const pool = Array.isArray(structuralPhase1Candidates) && structuralPhase1Candidates.length > 0
            ? structuralPhase1Candidates
            : (Array.isArray(candidates) ? candidates : []);

        let interested = 0;
        let notInterested = 0;
        let notRelevant = 0;
        let notPicking = 0;
        let highExpectation = 0;
        let longNoticePeriod = 0;
        let locationNotSuitable = 0;
        let otherStatus = 0;

        for (const c of pool) {
            const s = String(c?.status || '').trim().toLowerCase();
            if (s === 'interested') interested++;
            else if (s === 'not interested') notInterested++;
            else if (s === 'not relevant') notRelevant++;
            else if (s === 'not picking') notPicking++;
            else if (s === 'high expectation') highExpectation++;
            else if (s === 'long notice period') longNoticePeriod++;
            else if (s === 'location not suitable') locationNotSuitable++;
            else otherStatus++;
        }

        return {
            interested,
            notInterested,
            notRelevant,
            notPicking,
            highExpectation,
            longNoticePeriod,
            locationNotSuitable,
            otherStatus
        };
    }, [cardMetrics, metrics, structuralPhase1Candidates, candidates]);

    const isFilterActive = (filterStatus && filterStatus !== 'All') || Boolean(filterInterviewRound) || (filterDecision && filterDecision !== 'All');
    const isTotalZeroPool = candidates?.length === 0 && !isFilterActive;

    if (isTotalZeroPool) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                <Upload className="mx-auto text-slate-300 mb-4" size={48} />
                <h3 className="text-lg font-semibold text-slate-700 mb-2">No Candidates Yet</h3>
                <p className="text-slate-500 mb-4">Start by uploading candidate resumes and filling their details</p>
                {canCreateCandidates && (
                    <button
                        onClick={handleAddNew}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
                    >
                        Upload First Resume
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-slate-200 mb-24 overflow-hidden">
            {/* Top Table Header Toolbar: Entries Summary & Round / Status Metrics Breakdown */}
            <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 bg-slate-50/70 text-[11px] text-slate-500">
                <div className="font-semibold text-slate-700 whitespace-nowrap shrink-0">
                    <span className="font-bold text-slate-900">{(usesBackendPagination ? serverResultCount : activeList.length) > 0 ? (page - 1) * itemsPerPage + 1 : 0}</span> to <span className="font-bold text-slate-900">{Math.min(page * itemsPerPage, usesBackendPagination ? serverResultCount : activeList.length)}</span> of <span className="font-bold text-slate-900">{usesBackendPagination ? serverResultCount : activeList.length}</span> entries
                </div>

                {selectedCandidateIds?.length > 0 && !isLegacyView ? (
                    <div className="flex flex-wrap xl:flex-nowrap items-center gap-1 self-center">
                        <span className="inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10.5px] font-bold text-indigo-700 whitespace-nowrap shrink-0">
                            {selectedCandidateIds.length} selected
                        </span>
                        {canEditCandidates && openMassInterviewModal && (
                            <button
                                type="button"
                                onClick={openMassInterviewModal}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10.5px] font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                                <Calendar size={11} />
                                <span>Schedule Interview</span>
                            </button>
                        )}
                        {(canViewCandidateDetails || canEditCandidates) && openFeedbackModal && (
                            <button
                                type="button"
                                onClick={openFeedbackModal}
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10.5px] font-semibold text-amber-800 hover:bg-amber-100 transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                                <MessageSquare size={11} />
                                <span>Give Interview Feedback</span>
                            </button>
                        )}
                        {(Number(activePhase) === 1 || Number(activePhase) === 2) && navigate && (
                            <button
                                type="button"
                                onClick={() => {
                                    const targetCandidateId = selectedCandidateIds[0];
                                    const targetReqId = hiringRequestId || 'all';
                                    navigate(`/ta/hiring-request/${targetReqId}/candidate/${targetCandidateId}/share-client?candidateIds=${selectedCandidateIds.join(',')}`, {
                                        state: { selectedCandidateIds }
                                    });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-1 text-[10.5px] font-semibold text-teal-700 hover:bg-teal-100 transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                                <Share2 size={11} />
                                <span>Share Profile</span>
                            </button>
                        )}
                        {canMassMail && openMassMailModal && (
                            <button
                                type="button"
                                onClick={openMassMailModal}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10.5px] font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                                <Mail size={11} />
                                <span>Send Mail to Candidate</span>
                            </button>
                        )}
                        {canMakeDecisions && handleBulkDecisionChange && (
                            <div className="relative shrink-0" ref={bulkDecisionMenuRef}>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowBulkDecisionMenu((prev) => !prev);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[10.5px] font-semibold text-emerald-700 hover:bg-emerald-100 transition cursor-pointer whitespace-nowrap"
                                >
                                    <CheckCircle size={11} />
                                    <span>Change Decision</span>
                                    <ChevronDown size={11} className={`transition-transform ${showBulkDecisionMenu ? 'rotate-180' : ''}`} />
                                </button>
                                {showBulkDecisionMenu && (
                                    <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute left-0 top-full mt-1 z-30 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
                                    >
                                        {bulkDecisionOptions.map((decision) => (
                                            <button
                                                key={decision}
                                                type="button"
                                                onClick={() => {
                                                    setShowBulkDecisionMenu(false);
                                                    handleBulkDecisionChange(decision);
                                                }}
                                                className="w-full text-left rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition cursor-pointer"
                                            >
                                                {decision}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        {canMovePhase && handleBulkMoveToNextPhase && Number(activePhase) !== 2 && Number(activePhase) < 3 && (
                            <button
                                type="button"
                                onClick={handleBulkMoveToNextPhase}
                                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10.5px] font-semibold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer whitespace-nowrap shrink-0"
                            >
                                <ArrowRight size={11} />
                                <span>Move to Next Phase</span>
                            </button>
                        )}
                    </div>
                ) : activeRoundStats ? (() => {
                    const isClearedDynamicStage = Boolean(
                        filterInterviewRound &&
                        filterDynamicStage &&
                        filterDynamicStage.toLowerCase() === `cleared_${filterInterviewRound}`.toLowerCase()
                    );
                    const hasDynamicStage = Boolean(filterDynamicStage && filterDynamicStage !== 'All');
                    const isShortlistedActive = filterInterviewStatus === 'Passed' || isClearedDynamicStage;
                    const handleRoundStatusPillClick = (nextStatus) => {
                        setPage?.(1);
                        setFilterDynamicStage?.('All');
                        if (nextStatus === 'Passed' && isClearedDynamicStage) {
                            setFilterInterviewStatus?.('All');
                            return;
                        }
                        setFilterInterviewStatus?.(filterInterviewStatus === nextStatus ? 'All' : nextStatus);
                    };
                    return (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700 self-center">
                        <div
                            onClick={() => {
                                setPage?.(1);
                                setFilterDynamicStage?.('All');
                                setFilterInterviewStatus?.('All');
                            }}
                            className={`flex items-center gap-1.5 cursor-pointer hover:bg-slate-200/60 px-2 py-1 rounded-lg transition-all ${filterInterviewStatus === 'All' && !hasDynamicStage ? 'bg-slate-200/80 font-bold ring-1 ring-slate-300' : ''}`}
                            title="Click to show all candidates of this round"
                        >
                            <Calendar className="text-slate-500 size-4" />
                            <span>Total Interview Scheduled:</span>
                            <span className="font-extrabold text-slate-900">{activeRoundStats.total}</span>
                        </div>
                        <span className="text-slate-300 font-normal">|</span>
                        <div className="flex items-center gap-1.5 font-extrabold text-xs">
                            <span
                                onClick={() => handleRoundStatusPillClick('Passed')}
                                className={`text-emerald-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${isShortlistedActive ? 'bg-emerald-100 ring-1 ring-emerald-400/80' : 'hover:bg-emerald-50'}`}
                                title="Click to filter Shortlisted / Passed candidates"
                            >
                                SH:{activeRoundStats.shortlisted}
                            </span>
                            <span
                                onClick={() => handleRoundStatusPillClick('Failed')}
                                className={`text-rose-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Failed' ? 'bg-rose-100 ring-1 ring-rose-400/80' : 'hover:bg-rose-50'}`}
                                title="Click to filter Rejected / Failed candidates"
                            >
                                RJ:{activeRoundStats.rejected}
                            </span>
                            <span
                                onClick={() => handleRoundStatusPillClick('Did Not Turn Up')}
                                className={`text-orange-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Did Not Turn Up' ? 'bg-orange-100 ring-1 ring-orange-400/80' : 'hover:bg-orange-50'}`}
                                title="Click to filter Did Not Turn Up candidates"
                            >
                                DNTU:{activeRoundStats.didNotTurnUp}
                            </span>
                            <span
                                onClick={() => handleRoundStatusPillClick('Left in between')}
                                className={`text-purple-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Left in between' ? 'bg-purple-100 ring-1 ring-purple-400/80' : 'hover:bg-purple-50'}`}
                                title="Click to filter Left In Between candidates"
                            >
                                LIB:{activeRoundStats.leftInBetween}
                            </span>
                            <span
                                onClick={() => handleRoundStatusPillClick('Pending')}
                                className={`text-amber-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Pending' ? 'bg-amber-100 ring-1 ring-amber-400/80' : 'hover:bg-amber-50'}`}
                                title="Click to filter Pending / Scheduled candidates"
                            >
                                P:{activeRoundStats.pending}
                            </span>
                        </div>
                    </div>
                    );
                })() : (filterStatus && filterStatus !== 'All' && filterStatus !== 'Total Sourced' && ['Interested', 'Not Interested', 'Not Relevant', 'Not Picking', 'High expectation', 'Long Notice period', 'Location Not suitable', 'Other', 'None', 'OTH'].includes(filterStatus)) ? (
                    <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-slate-700 self-center">
                        <span className="text-slate-400 font-bold">Status:</span>
                        <div className="flex items-center gap-2 font-extrabold text-xs">
                            <span onClick={() => setFilterStatus?.('Interested')} className="text-emerald-600 cursor-pointer hover:underline" title="Relevant">REL:{candidateStatusStats.interested}</span>
                            <span onClick={() => setFilterStatus?.('Not Relevant')} className="text-slate-600 cursor-pointer hover:underline" title="Not Relevant">NR:{(candidateStatusStats.notRelevant || 0) + (candidateStatusStats.notInterested || 0)}</span>
                            <span onClick={() => setFilterStatus?.('Not Picking')} className="text-orange-600 cursor-pointer hover:underline" title="Not Picking">NP:{candidateStatusStats.notPicking}</span>
                            <span onClick={() => setFilterStatus?.('High expectation')} className="text-purple-600 cursor-pointer hover:underline" title="High expectation">HE:{candidateStatusStats.highExpectation}</span>
                            <span onClick={() => setFilterStatus?.('Long Notice period')} className="text-sky-600 cursor-pointer hover:underline" title="Long Notice period">LNP:{candidateStatusStats.longNoticePeriod}</span>
                            <span onClick={() => setFilterStatus?.('Location Not suitable')} className="text-amber-600 cursor-pointer hover:underline" title="Location Not suitable">LNS:{candidateStatusStats.locationNotSuitable}</span>
                            <span onClick={() => setFilterStatus?.('Other')} className="text-gray-500 cursor-pointer hover:underline" title="Other / Unassigned">OTH:{candidateStatusStats.otherStatus}</span>
                        </div>
                    </div>
                ) : null}

                <div className="flex items-center gap-2">
                    <span>Show</span>
                    <select
                        value={itemsPerPage}
                        onChange={(e) => {
                            const newLimit = parseInt(e.target.value, 10);
                            setItemsPerPage(newLimit);
                            setPage(1);
                        }}
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                        <option value={150}>150</option>
                    </select>
                    <span>entries</span>
                </div>
            </div>

            {selectedCandidateId ? (
                <div className="p-2.5 space-y-2.5 max-h-[calc(100vh-220px)] overflow-y-auto scrollbar-hide">
                    {loading ? (
                        [...Array(5)].map((_, i) => (
                            <div key={`skel-card-${i}`} className="p-3 rounded-xl border border-slate-200 bg-white">
                                <Skeleton className="h-24 w-full rounded" />
                            </div>
                        ))
                    ) : paginatedCandidates.length === 0 ? (
                        <div className="px-4 py-12 text-center text-slate-500 bg-slate-50/30 rounded-xl border border-slate-200">
                            <div className="flex flex-col items-center justify-center gap-1.5 py-4">
                                <span className="font-semibold text-slate-700 text-sm">No candidates found for this status</span>
                                <span className="text-xs text-slate-400">Click on another status in the bar above to view candidates.</span>
                            </div>
                        </div>
                    ) : (
                        paginatedCandidates.map((candidate) => (
                            <CandidateTableRow
                                key={candidate._id}
                                candidate={candidate}
                                selectedCandidateId={selectedCandidateId}
                                isLegacyView={isLegacyView}
                                selectedCandidateIds={selectedCandidateIds}
                                toggleCandidateSelection={toggleCandidateSelection}
                                handleSelectCandidate={handleSelectCandidate}
                                canViewCandidateDetails={canViewCandidateDetails}
                                activePhase={activePhase}
                                canMakeDecisions={canMakeDecisions}
                                canManagePhase3Decisions={canManagePhase3Decisions}
                                handleDecisionChange={handleDecisionChange}
                                handlePhase2DecisionChange={handlePhase2DecisionChange}
                                handlePhase3DecisionChange={handlePhase3DecisionChange}
                                setFilterPulledBy={setFilterPulledBy}
                                setFilterUploadedBy={setFilterUploadedBy}
                                setFilterStatus={setFilterStatus}
                                setFilterDecision={setFilterDecision}
                                setFilterInterviewStatus={setFilterInterviewStatus}
                                setOpenMultiFilter={setOpenMultiFilter}
                                toggleMenu={toggleMenu}
                                activeMenu={activeMenu}
                                setActiveMenu={setActiveMenu}
                                menuPosition={menuPosition}
                                handleView={handleView}
                                setProfileTarget={setProfileTarget}
                                canEditCandidates={canEditCandidates}
                                handleEdit={handleEdit}
                                isProfileSharedCandidate={isProfileSharedCandidate}
                                canMovePhase={canMovePhase}
                                handleMoveToNextPhase={handleMoveToNextPhase}
                                canBulkTransfer={canBulkTransfer}
                                openTransferModal={openTransferModal}
                                handleMoveBackToPreviousPhase={handleMoveBackToPreviousPhase}
                                canTransferCandidates={canTransferCandidates}
                                handleTransferToOnboarding={handleTransferToOnboarding}
                                canDeleteCandidates={canDeleteCandidates}
                                handleDelete={handleDelete}
                                isInterviewRoundView={isInterviewRoundView}
                                activeInterviewRounds={activeInterviewRounds}
                            />
                        ))
                    )}
                </div>
            ) : (
            <div className="w-full overflow-x-auto">
                <div className={isInterviewRoundView ? "w-full" : "min-w-[900px]"}>
                    <table
                        className="w-full table-fixed"
                        style={{
                            minWidth: '100%',
                            width: (() => {
                                const keys = [
                                    ...(!isLegacyView ? ['checkbox'] : []),
                                    'candidate',
                                    'contact',
                                    ...(!isInterviewRoundView ? ['experience', 'ctc', 'interviews'] : activeInterviewRounds.map((r) => `round:${r}`)),
                                    'decision',
                                    ...(!isInterviewRoundView ? ['pulled'] : []),
                                    'actions'
                                ];
                                return keys.reduce((sum, k) => sum + (colWidths[k] || (k.startsWith('round:') ? 185 : DEFAULT_COL_WIDTHS[k] || 140)), 0);
                            })()
                        }}
                    >
                        <thead className="bg-slate-50 border-b border-slate-200">
                            <tr key="header-row">
                                {!selectedCandidateId && !isLegacyView && (
                                    <th style={{ width: colWidths.checkbox }} className="relative px-1.5 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap border-r border-slate-200">
                                        <input
                                            type="checkbox"
                                            checked={allVisibleSelected}
                                            onChange={toggleSelectAllVisible}
                                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        {renderResizer('checkbox')}
                                    </th>
                                )}
                                <th style={{ width: colWidths.candidate }} onClick={() => handleHeaderSort('candidate')} className="relative px-2 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none border-r border-slate-200">
                                    Candidate {renderSortIcon('candidate')}
                                    {renderResizer('candidate')}
                                </th>
                                {!selectedCandidateId && (
                                    <th style={{ width: colWidths.contact }} onClick={() => handleHeaderSort('contact')} className="relative px-2 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none border-r border-slate-200">
                                        Contact {renderSortIcon('contact')}
                                        {renderResizer('contact')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th style={{ width: colWidths.experience }} onClick={() => handleHeaderSort('experience')} className="relative px-2 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none border-r border-slate-200">
                                        Experience {renderSortIcon('experience')}
                                        {renderResizer('experience')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th style={{ width: colWidths.ctc }} onClick={() => handleHeaderSort('ctc')} className="relative px-2 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none border-r border-slate-200">
                                        CTC Details {renderSortIcon('ctc')}
                                        {renderResizer('ctc')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th style={{ width: colWidths.interviews }} onClick={() => handleHeaderSort('interviews')} className="relative px-2 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none border-r border-slate-200">
                                        Interviews {renderSortIcon('interviews')}
                                        {renderResizer('interviews')}
                                    </th>
                                )}
                                {!selectedCandidateId && isInterviewRoundView && (
                                    activeInterviewRounds.map((roundName) => {
                                        const roundKey = `round:${roundName}`;
                                        return (
                                            <th key={roundName} style={{ width: colWidths[roundKey] || 185 }} className="relative px-2 py-2.5 text-left text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap border-r border-slate-200">
                                                {roundName}
                                                {renderResizer(roundKey)}
                                            </th>
                                        );
                                    })
                                )}
                                {!selectedCandidateId && (
                                    <th style={{ width: colWidths.decision }} onClick={() => handleHeaderSort('decision')} className="relative px-2 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none border-r border-slate-200">
                                        Decision {renderSortIcon('decision')}
                                        {renderResizer('decision')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th style={{ width: colWidths.pulled }} onClick={() => handleHeaderSort('pulled')} className="relative px-2 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none border-r border-slate-200">
                                        Pulled / Uploaded {renderSortIcon('pulled')}
                                        {renderResizer('pulled')}
                                    </th>
                                )}
                                <th style={{ width: colWidths.actions }} className="relative px-1.5 py-2.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {loading ? (
                                [...Array(5)].map((_, i) => (
                                    <tr key={`skel-row-${i}`}>
                                        <td colSpan={selectedCandidateId ? 3 : (isInterviewRoundView ? (4 + activeInterviewRounds.length + 1) : 9)} className="px-4 py-3.5 align-middle">
                                            <Skeleton className="h-5 w-full rounded" />
                                        </td>
                                    </tr>
                                ))
                            ) : paginatedCandidates.length === 0 ? (
                                <tr>
                                    <td colSpan={selectedCandidateId ? 3 : (isInterviewRoundView ? (4 + activeInterviewRounds.length + 1) : 9)} className="px-4 py-12 text-center text-slate-500 bg-slate-50/30">
                                        <div className="flex flex-col items-center justify-center gap-1.5 py-4">
                                            <span className="font-semibold text-slate-700 text-sm">No candidates found for this status</span>
                                            <span className="text-xs text-slate-400">Click on another status in the bar above to view candidates.</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginatedCandidates.map((candidate) => (
                                    <CandidateTableRow
                                        key={candidate._id}
                                        candidate={candidate}
                                        selectedCandidateId={selectedCandidateId}
                                        isLegacyView={isLegacyView}
                                        selectedCandidateIds={selectedCandidateIds}
                                        toggleCandidateSelection={toggleCandidateSelection}
                                        handleSelectCandidate={handleSelectCandidate}
                                        canViewCandidateDetails={canViewCandidateDetails}
                                        activePhase={activePhase}
                                        canMakeDecisions={canMakeDecisions}
                                        canManagePhase3Decisions={canManagePhase3Decisions}
                                        handleDecisionChange={handleDecisionChange}
                                        handlePhase2DecisionChange={handlePhase2DecisionChange}
                                        handlePhase3DecisionChange={handlePhase3DecisionChange}
                                        setFilterPulledBy={setFilterPulledBy}
                                        setFilterUploadedBy={setFilterUploadedBy}
                                        setFilterStatus={setFilterStatus}
                                        setFilterDecision={setFilterDecision}
                                        setFilterInterviewStatus={setFilterInterviewStatus}
                                        setOpenMultiFilter={setOpenMultiFilter}
                                        toggleMenu={toggleMenu}
                                        activeMenu={activeMenu}
                                        setActiveMenu={setActiveMenu}
                                        menuPosition={menuPosition}
                                        handleView={handleView}
                                        setProfileTarget={setProfileTarget}
                                        canEditCandidates={canEditCandidates}
                                        handleEdit={handleEdit}
                                        isProfileSharedCandidate={isProfileSharedCandidate}
                                        canMovePhase={canMovePhase}
                                        handleMoveToNextPhase={handleMoveToNextPhase}
                                        canBulkTransfer={canBulkTransfer}
                                        openTransferModal={openTransferModal}
                                        handleMoveBackToPreviousPhase={handleMoveBackToPreviousPhase}
                                        canTransferCandidates={canTransferCandidates}
                                        handleTransferToOnboarding={handleTransferToOnboarding}
                                        canDeleteCandidates={canDeleteCandidates}
                                        handleDelete={handleDelete}
                                        isInterviewRoundView={isInterviewRoundView}
                                        activeInterviewRounds={activeInterviewRounds}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            )}

            {/* Pagination Controls */}
            {!loading && (activeList.length > 0 || (usesBackendPagination && serverResultCount > 0)) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-6 pt-4 border-t border-slate-200/80 text-xs text-slate-500 px-4 pb-4">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span>Show</span>
                        <select
                            value={itemsPerPage}
                            onChange={(e) => {
                                const newLimit = parseInt(e.target.value, 10);
                                setItemsPerPage(newLimit);
                                setPage(1);
                            }}
                            className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                            <option value={150}>150</option>
                        </select>
                        <span>entries per page (Showing <span className="font-bold text-slate-700">{(usesBackendPagination ? serverResultCount : activeList.length) > 0 ? (page - 1) * itemsPerPage + 1 : 0}</span> to <span className="font-bold text-slate-700">{Math.min(page * itemsPerPage, usesBackendPagination ? serverResultCount : activeList.length)}</span> of <span className="font-bold text-slate-700">{usesBackendPagination ? serverResultCount : activeList.length}</span> entries)</span>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="px-3.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                        >
                            Previous
                        </button>
                        <span className="text-xs font-semibold text-slate-600 px-2">
                            Page {page} of {totalPages}
                        </span>
                        <button
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            disabled={page >= totalPages}
                            className="px-3.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CandidateTable;
