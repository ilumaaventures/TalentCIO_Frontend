import React from 'react';
import { Upload, ArrowUpDown, ArrowUp, ArrowDown, Calendar, MessageSquare, Share2, Mail } from 'lucide-react';
import CandidateTableRow from './CandidateTableRow';
import Skeleton from '@/components/ui/Skeleton';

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
    roundSummary
}) => {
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
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                <div className="font-semibold text-slate-700">
                    Showing <span className="font-bold text-slate-900">{(usesBackendPagination ? serverResultCount : activeList.length) > 0 ? (page - 1) * itemsPerPage + 1 : 0}</span> to <span className="font-bold text-slate-900">{Math.min(page * itemsPerPage, usesBackendPagination ? serverResultCount : activeList.length)}</span> of <span className="font-bold text-slate-900">{usesBackendPagination ? serverResultCount : activeList.length}</span> entries
                </div>

                {selectedCandidateIds?.length > 0 && !isLegacyView ? (
                    <div className="flex flex-wrap items-center gap-1.5 self-center">
                        <span className="inline-flex items-center rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                            {selectedCandidateIds.length} selected
                        </span>
                        {canEditCandidates && openMassInterviewModal && (
                            <button
                                type="button"
                                onClick={openMassInterviewModal}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 transition cursor-pointer"
                            >
                                <Calendar size={12} />
                                <span>Schedule Interview</span>
                            </button>
                        )}
                        {(canViewCandidateDetails || canEditCandidates) && openFeedbackModal && (
                            <button
                                type="button"
                                onClick={openFeedbackModal}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 transition cursor-pointer"
                            >
                                <MessageSquare size={12} />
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
                                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-100 transition cursor-pointer"
                            >
                                <Share2 size={12} />
                                <span>Share Profile</span>
                            </button>
                        )}
                        {canMassMail && openMassMailModal && (
                            <button
                                type="button"
                                onClick={openMassMailModal}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                            >
                                <Mail size={12} />
                                <span>Send Mail to Candidate</span>
                            </button>
                        )}
                    </div>
                ) : activeRoundStats ? (
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700 self-center">
                        <div
                            onClick={() => setFilterInterviewStatus?.('All')}
                            className={`flex items-center gap-1.5 cursor-pointer hover:bg-slate-200/60 px-2 py-1 rounded-lg transition-all ${filterInterviewStatus === 'All' ? 'bg-slate-200/80 font-bold ring-1 ring-slate-300' : ''}`}
                            title="Click to show all candidates of this round"
                        >
                            <Calendar className="text-slate-500 size-4" />
                            <span>Total Interview Scheduled:</span>
                            <span className="font-extrabold text-slate-900">{activeRoundStats.total}</span>
                        </div>
                        <span className="text-slate-300 font-normal">|</span>
                        <div className="flex items-center gap-1.5 font-extrabold text-xs">
                            <span
                                onClick={() => setFilterInterviewStatus?.(filterInterviewStatus === 'Passed' ? 'All' : 'Passed')}
                                className={`text-emerald-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Passed' ? 'bg-emerald-100 ring-1 ring-emerald-400/80' : 'hover:bg-emerald-50'}`}
                                title="Click to filter Shortlisted / Passed candidates"
                            >
                                SH:{activeRoundStats.shortlisted}
                            </span>
                            <span
                                onClick={() => setFilterInterviewStatus?.(filterInterviewStatus === 'Failed' ? 'All' : 'Failed')}
                                className={`text-rose-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Failed' ? 'bg-rose-100 ring-1 ring-rose-400/80' : 'hover:bg-rose-50'}`}
                                title="Click to filter Rejected / Failed candidates"
                            >
                                RJ:{activeRoundStats.rejected}
                            </span>
                            <span
                                onClick={() => setFilterInterviewStatus?.(filterInterviewStatus === 'Did Not Turn Up' ? 'All' : 'Did Not Turn Up')}
                                className={`text-orange-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Did Not Turn Up' ? 'bg-orange-100 ring-1 ring-orange-400/80' : 'hover:bg-orange-50'}`}
                                title="Click to filter Did Not Turn Up candidates"
                            >
                                DNTU:{activeRoundStats.didNotTurnUp}
                            </span>
                            <span
                                onClick={() => setFilterInterviewStatus?.(filterInterviewStatus === 'Left in between' ? 'All' : 'Left in between')}
                                className={`text-purple-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Left in between' ? 'bg-purple-100 ring-1 ring-purple-400/80' : 'hover:bg-purple-50'}`}
                                title="Click to filter Left In Between candidates"
                            >
                                LIB:{activeRoundStats.leftInBetween}
                            </span>
                            <span
                                onClick={() => setFilterInterviewStatus?.(filterInterviewStatus === 'Pending' ? 'All' : 'Pending')}
                                className={`text-amber-600 cursor-pointer px-2 py-0.5 rounded-md transition-all ${filterInterviewStatus === 'Pending' ? 'bg-amber-100 ring-1 ring-amber-400/80' : 'hover:bg-amber-50'}`}
                                title="Click to filter Pending / Scheduled candidates"
                            >
                                P:{activeRoundStats.pending}
                            </span>
                        </div>
                    </div>
                ) : (filterStatus && filterStatus !== 'All' && filterStatus !== 'Total Sourced' && ['Interested', 'Not Interested', 'Not Relevant', 'Not Picking', 'High expectation', 'Long Notice period', 'Location Not suitable', 'Other', 'None', 'OTH'].includes(filterStatus)) ? (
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

            <div className="w-full overflow-x-auto">
                <div className={selectedCandidateId || isInterviewRoundView ? "w-full" : "min-w-275"}>
                    <table className="w-full">
                        <thead className="bg-slate-50 border-b border-slate-200">
                            <tr key="header-row">
                                {!selectedCandidateId && !isLegacyView && (
                                    <th className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                                        <input
                                            type="checkbox"
                                            checked={allVisibleSelected}
                                            onChange={toggleSelectAllVisible}
                                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                        />
                                    </th>
                                )}
                                <th onClick={() => handleHeaderSort('candidate')} className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none">
                                    Candidate {renderSortIcon('candidate')}
                                </th>
                                {!selectedCandidateId && (
                                    <th onClick={() => handleHeaderSort('contact')} className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none">
                                        Contact {renderSortIcon('contact')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th onClick={() => handleHeaderSort('experience')} className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none">
                                        Experience {renderSortIcon('experience')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th onClick={() => handleHeaderSort('ctc')} className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none">
                                        CTC Details {renderSortIcon('ctc')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th onClick={() => handleHeaderSort('interviews')} className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none">
                                        Interviews {renderSortIcon('interviews')}
                                    </th>
                                )}
                                {!selectedCandidateId && isInterviewRoundView && (
                                    activeInterviewRounds.map((roundName) => (
                                        <th key={roundName} className="px-3 py-3.5 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap min-w-[170px]">
                                            {roundName}
                                        </th>
                                    ))
                                )}
                                {!selectedCandidateId && (
                                    <th onClick={() => handleHeaderSort('decision')} className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none">
                                        Decision {renderSortIcon('decision')}
                                    </th>
                                )}
                                {!selectedCandidateId && !isInterviewRoundView && (
                                    <th onClick={() => handleHeaderSort('pulled')} className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap cursor-pointer hover:text-slate-800 transition-colors select-none">
                                        Pulled / Uploaded {renderSortIcon('pulled')}
                                    </th>
                                )}
                                <th className="px-4 py-3.5 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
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
