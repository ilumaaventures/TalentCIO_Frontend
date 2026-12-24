import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
    MoreVertical, Eye, FileText, Edit, ArrowRight, ArrowRightLeft, Briefcase, CheckCircle, Trash2, Share2
} from 'lucide-react';
import {
    hasReviewableApplicantProfile,
    getCandidateUploadType,
    getCandidateUploadedByName,
    hasCandidateCtcDetails,
    getDisplayInterviewRoundsForPhase,
    getInterviewStatusSummary,
    getDecisionColor,
    formatInterviewDate
} from '@/features/talent-acquisition/utils/candidateHelpers';

const InterviewRoundCellCard = ({ round, roundName, onClick }) => {
    if (!round) {
        return (
            <div
                onClick={onClick}
                className="text-center text-slate-300 font-bold h-[155px] min-w-[170px] flex items-center justify-center text-sm cursor-pointer hover:bg-slate-50/80 rounded-lg border border-transparent transition-colors"
            >
                —
            </div>
        );
    }

    const interviewer = (() => {
        if (Array.isArray(round.assignedTo) && round.assignedTo.length > 0) {
            const u = round.assignedTo[0];
            if (typeof u === 'object') {
                if (u.firstName || u.lastName) return `${u.firstName || ''} ${u.lastName || ''}`.trim();
                if (u.email) return u.email;
            }
        }
        if (round.evaluatedBy && typeof round.evaluatedBy === 'object') {
            if (round.evaluatedBy.firstName || round.evaluatedBy.lastName) {
                return `${round.evaluatedBy.firstName || ''} ${round.evaluatedBy.lastName || ''}`.trim();
            }
            if (round.evaluatedBy.email) return round.evaluatedBy.email;
        }
        return round.interviewer || round.interviewerName || null;
    })();

    const scheduledDate = (() => {
        const d = round.scheduledDate || round.evaluatedAt || round.createdAt;
        if (!d) return null;
        try {
            return formatInterviewDate(d);
        } catch (e) {
            return null;
        }
    })();

    const ratingText = (() => {
        if (round.rating !== undefined && round.rating !== null && round.rating !== '') {
            return `${round.rating}/10`;
        }
        return 'N/A';
    })();

    const ratingNum = Number(round.rating);

    const resultBadge = (() => {
        const status = String(round.status || 'Scheduled').trim();
        if (status === 'Passed' || status === 'Pass' || status === 'Shortlisted') {
            return <span className="inline-block bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold text-[10px]">Pass</span>;
        }
        if (status === 'Failed' || status === 'Fail' || status === 'Rejected') {
            return <span className="inline-block bg-pink-100 text-pink-800 px-2 py-0.5 rounded font-bold text-[10px]">Fail</span>;
        }
        if (status === 'Left in between' || status === 'Left In Between' || status === 'LIB') {
            return <span className="inline-block bg-rose-100 text-rose-800 px-2 py-0.5 rounded font-bold text-[10px]">Left in between</span>;
        }
        if (status === 'Skipped' || status === 'Did Not Turn Up' || status === 'Did not turn up' || status === 'Did Not Turnup' || status === 'DNTU') {
            return <span className="inline-block bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold text-[10px]">Did Not Turn Up</span>;
        }
        return <span className="inline-block bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-bold text-[10px]">Scheduled</span>;
    })();

    const hasAiScreeningScore = round.aiScreeningScore !== undefined
        && round.aiScreeningScore !== null
        && round.aiScreeningScore !== '';

    const feedbackText = round.feedback || round.comments || round.interviewerFeedback || null;
    const truncatedFeedback = (() => {
        if (!feedbackText) return null;
        const words = String(feedbackText).trim().split(/\s+/);
        if (words.length <= 4) return feedbackText;
        return `${words.slice(0, 4).join(' ')}...`;
    })();

    return (
        <div
            onClick={onClick}
            className="bg-white rounded-lg p-2.5 border border-slate-200/80 shadow-2xs text-left min-w-[160px] max-w-[200px] min-h-[145px] flex flex-col justify-between my-1 cursor-pointer hover:border-blue-400 hover:shadow-md hover:scale-[1.01] transition-all"
        >
            <div className="flex flex-col gap-0.5">
                <div className="font-bold text-[11px] text-slate-800 border-b border-slate-100 pb-1 truncate">
                    {round.levelName || roundName || 'Round'}
                </div>

                <div className="text-[10px] text-slate-600 truncate" title={interviewer || '—'}>
                    <span className="text-slate-500 font-medium">Interviewer:</span> {interviewer || '—'}
                </div>

                <div className="text-[10px] text-slate-600 truncate">
                    <span className="text-slate-500 font-medium">Scheduled:</span> {scheduledDate || '—'}
                </div>

                <div className="text-[10px] text-slate-600">
                    <span className="text-slate-500 font-medium">Rating:</span>{' '}
                    <span className={ratingText === 'N/A' ? 'text-slate-500 font-bold' : ratingNum >= 7 ? 'text-emerald-600 font-extrabold' : 'text-amber-600 font-extrabold'}>
                        {ratingText}
                    </span>
                </div>

                {hasAiScreeningScore && (
                    <div className="text-[10px] text-slate-600 truncate">
                        <span className="text-slate-500 font-medium">AI Screening:</span>{' '}
                        <span className="font-bold text-indigo-600">{round.aiScreeningScore}</span>
                    </div>
                )}

                <div className="text-[10px] text-slate-600 flex items-center gap-1">
                    <span className="text-slate-500 font-medium">Result:</span>
                    {resultBadge}
                </div>
            </div>

            {feedbackText && (
                <div className="text-[10px] text-slate-600 border-t border-slate-100 pt-1 truncate" title={feedbackText}>
                    <span className="text-slate-500 font-medium">Feedback:</span>{' '}
                    <span className="italic text-slate-700">{truncatedFeedback}</span>
                </div>
            )}
        </div>
    );
};

const CandidateTableRow = ({
    candidate,
    selectedCandidateId,
    isLegacyView,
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
    setFilterStatus,
    setFilterDecision,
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
    isInterviewRoundView,
    activeInterviewRounds = []
}) => {
    const navigate = useNavigate();
    const isSelected = selectedCandidateIds.includes(candidate._id);
    const displayRounds = getDisplayInterviewRoundsForPhase(candidate, activePhase);
    const statusSummary = getInterviewStatusSummary(displayRounds);

    const firstScheduledOrEvaluatedDate = displayRounds.find(r => r.scheduledDate || r.evaluatedAt);
    const formattedDate = firstScheduledOrEvaluatedDate
        ? format(new Date(firstScheduledOrEvaluatedDate.scheduledDate || firstScheduledOrEvaluatedDate.evaluatedAt), 'dd-MMM-yyyy')
        : null;

    const selectPillClass = "text-[10px] font-semibold rounded-full border border-slate-200 px-2 py-0.5 outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer w-24 text-center transition-colors shadow-2xs";

    const handleOpenCandidateView = (e) => {
        e?.stopPropagation?.();
        if (typeof handleView === 'function') {
            handleView(candidate);
        } else if (typeof handleSelectCandidate === 'function') {
            handleSelectCandidate(candidate._id);
        }
    };

    if (selectedCandidateId) {
        const isCurrentCandidate = selectedCandidateId === candidate._id;
        const nameParts = String(candidate.candidateName || '').trim().split(/\s+/).filter(Boolean);
        const initials = nameParts.length >= 2
            ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
            : String(candidate.candidateName || '?').slice(0, 2).toUpperCase();
        const score = candidate.matchScore ?? candidate.atsScore ?? candidate.matchPercentage ?? null;
        const noticeText = Number(candidate.noticePeriod) === 0
            ? 'Immediate'
            : (candidate.noticePeriod !== undefined && candidate.noticePeriod !== null && candidate.noticePeriod !== ''
                ? `${candidate.noticePeriod} days`
                : '—');
        const ctcText = (candidate.currentCTC !== undefined && candidate.currentCTC !== null && candidate.currentCTC !== '') ||
            (candidate.expectedCTC !== undefined && candidate.expectedCTC !== null && candidate.expectedCTC !== '')
            ? `${candidate.currentCTC ?? '—'} / ${candidate.expectedCTC ?? '—'}`
            : '—';
        const addedBy = candidate.profilePulledBy || getCandidateUploadedByName(candidate) || '—';
        const cardDate = (candidate.uploadedAt || candidate.createdAt)
            ? format(new Date(candidate.uploadedAt || candidate.createdAt), 'MM/dd/yyyy')
            : null;
        const decisionValue = activePhase === 3
            ? candidate.phase3Decision
            : activePhase === 2
                ? candidate.phase2Decision
                : candidate.decision;

        return (
            <div
                onClick={() => handleSelectCandidate(candidate._id)}
                className={`rounded-xl border bg-white p-3 transition-all cursor-pointer shadow-2xs hover:border-indigo-300 ${
                    isCurrentCandidate
                        ? 'border-slate-200 border-l-4 border-l-indigo-600 bg-indigo-50/15 shadow-sm'
                        : 'border-slate-200'
                }`}
            >
                <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {!isLegacyView && (
                            <input
                                type="checkbox"
                                checked={isSelected}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleCandidateSelection(candidate._id)}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                            />
                        )}
                        <div className="w-8 h-8 rounded-full bg-indigo-100/80 text-indigo-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                            {initials}
                        </div>
                        <div className="min-w-0">
                            <div className="font-bold text-slate-900 text-xs truncate">
                                {candidate.candidateName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                                {candidate.totalExperience || 0} yrs exp
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        {score !== null && score !== undefined && score !== '' ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                {score}%
                            </span>
                        ) : decisionValue && decisionValue !== 'None' ? (
                            <span className={`inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold ${getDecisionColor(decisionValue)}`}>
                                {decisionValue}
                            </span>
                        ) : null}
                    </div>
                </div>

                <div className="mt-2.5 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2 grid grid-cols-2 gap-x-3 gap-y-2">
                    <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-medium">Current Location</div>
                        <div className="text-[11px] font-semibold text-slate-800 truncate">{candidate.currentLocation || '—'}</div>
                    </div>
                    <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-medium">Preferred Location</div>
                        <div className="text-[11px] font-semibold text-slate-800 truncate">{candidate.preferredLocation || '—'}</div>
                    </div>
                    <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-medium">CTC (Curr / Exp)</div>
                        <div className="text-[11px] font-semibold text-slate-800 truncate">{ctcText}</div>
                    </div>
                    <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 font-medium">Notice Period</div>
                        <div className="text-[11px] font-semibold text-slate-800 truncate">{noticeText}</div>
                    </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-500 truncate">
                        By {addedBy}{cardDate ? ` • ${cardDate}` : ''}
                    </span>
                    <span className="inline-flex items-center rounded-md bg-blue-50 border border-blue-200/80 px-2 py-0.5 text-[10px] font-semibold text-blue-700 shrink-0">
                        Source: {candidate.source || '—'}
                    </span>
                </div>
            </div>
        );
    }

    return (
        <tr
            key={candidate._id}
            onClick={() => handleSelectCandidate(candidate._id)}
            className={`border-b border-slate-200 hover:bg-blue-50/30 transition-colors cursor-pointer ${selectedCandidateId === candidate._id ? 'bg-blue-50/60 ring-2 ring-blue-500/20' : ''}`}
        >
            {!selectedCandidateId && !isLegacyView && (
                <td className="px-1.5 py-2 text-center align-middle" onClick={(e) => e.stopPropagation()}>
                    <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleCandidateSelection(candidate._id)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                </td>
            )}

            {/* Candidate Name */}
            <td className="px-2 py-2 align-middle">
                <div className="flex flex-col">
                    <span className="font-bold text-slate-800 text-[11px] hover:text-blue-600 transition-colors">
                        {candidate.candidateName}
                    </span>
                    {candidate.currentLocation && (
                        <span className="text-[9px] text-slate-400">
                            Current: {candidate.currentLocation}
                        </span>
                    )}
                    {candidate.preferredLocation && (
                        <span className="text-[9px] text-slate-400">
                            Preferred: {Array.isArray(candidate.preferredLocation) ? candidate.preferredLocation.join(', ') : candidate.preferredLocation}
                        </span>
                    )}
                    {isInterviewRoundView && (candidate.uploadedAt || candidate.createdAt) && (
                        <span className="text-[9px] text-slate-400">
                            Uploaded: {format(new Date(candidate.uploadedAt || candidate.createdAt), 'dd MMM yyyy')}
                        </span>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                        {candidate.isTransferred && (
                            <span className="inline-flex w-fit items-center rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700 border border-blue-200">
                                Transferred
                            </span>
                        )}
                        {(() => {
                            const atsLabel = candidate.atsReviewDecision && candidate.atsReviewDecision !== 'Pending'
                                ? candidate.atsReviewDecision
                                : (candidate.decision === 'Shortlisted' ? 'Approved' : (candidate.decision === 'Rejected' ? 'Rejected' : ''));
                            if (!['Approved', 'Rejected', 'On Hold'].includes(atsLabel)) return null;
                            const cls = atsLabel === 'Approved'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : (atsLabel === 'Rejected'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200');
                            const rejectionReason = atsLabel === 'Rejected'
                                ? (candidate.atsRejectionReason || (candidate.remark && !String(candidate.remark).startsWith('Transferred') ? candidate.remark : ''))
                                : '';
                            return (
                                <span className="relative group inline-flex w-fit">
                                    <span
                                        className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[9px] font-bold border ${cls}`}
                                    >
                                        {atsLabel}
                                    </span>
                                    {rejectionReason && (
                                        <span className="pointer-events-none hidden group-hover:block absolute left-0 top-full mt-1 z-30 w-56 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10px] font-medium text-white shadow-lg whitespace-normal">
                                            <span className="block text-[9px] font-bold text-rose-300 uppercase">Rejection Reason</span>
                                            {rejectionReason}
                                        </span>
                                    )}
                                </span>
                            );
                        })()}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                        {candidate.submittedByTenant && (!candidate.submittedByTenant.isOwner || candidate.isDuplicateEntry) && (
                            <span
                                className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[9px] font-bold border ${
                                    candidate.submittedByTenant.isOwner
                                        ? 'bg-slate-100 text-slate-700 border-slate-200'
                                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                }`}
                                title={`Sourced by ${candidate.submittedByTenant.name}`}
                            >
                                {candidate.submittedByTenant.isOwner ? `Owner: ${candidate.submittedByTenant.name}` : `Tenant: ${candidate.submittedByTenant.name}`}
                            </span>
                        )}
                        {candidate.isDuplicateEntry && (
                            <span
                                className="inline-flex w-fit items-center rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-800 border border-amber-300"
                                title={`Duplicate entry (${candidate.duplicateGroupSize || 2} matching profiles in this requisition)`}
                            >
                                Duplicate ({candidate.duplicateGroupSize || 2})
                            </span>
                        )}
                    </div>
                </div>
            </td>

            {/* Contact */}
            {!selectedCandidateId && (
                <td className="px-2 py-2 align-middle">
                    <div className="flex flex-col text-[11px] text-slate-600">
                        <span>{candidate.email}</span>
                        <span className="text-slate-500 text-[10px] mt-0.5">{candidate.mobile}</span>
                        {isInterviewRoundView && (
                            <>
                                <span className="text-[10px] font-bold text-slate-800 mt-0.5">
                                    Exp: {candidate.totalExperience || 0} yrs
                                </span>
                                {candidate.currentCTC !== undefined && candidate.currentCTC !== null && candidate.currentCTC !== '' && (
                                    <span className="text-[10px] text-slate-600">Current: {candidate.currentCTC} LPA</span>
                                )}
                                {candidate.expectedCTC !== undefined && candidate.expectedCTC !== null && candidate.expectedCTC !== '' && (
                                    <span className="text-[10px] text-slate-600">Expected: {candidate.expectedCTC} LPA</span>
                                )}
                                {candidate.noticePeriod !== undefined && candidate.noticePeriod !== null && candidate.noticePeriod !== '' && (
                                    <span className="text-[10px] text-slate-500">Notice: {candidate.noticePeriod}d</span>
                                )}
                            </>
                        )}
                    </div>
                </td>
            )}

            {/* Experience */}
            {!selectedCandidateId && !isInterviewRoundView && (
                <td className="px-2 py-2 align-middle">
                    <div className="flex flex-col text-[11px] font-bold text-slate-700">
                        <span>{candidate.totalExperience || 0} yrs</span>
                    </div>
                </td>
            )}

            {/* CTC Details */}
            {!selectedCandidateId && !isInterviewRoundView && (
                <td className="px-2 py-2 align-middle">
                    <div className="flex flex-col text-[10px] text-slate-600">
                        {hasCandidateCtcDetails(candidate) ? (
                            <>
                                {candidate.currentCTC !== undefined && candidate.currentCTC !== null && candidate.currentCTC !== '' && (
                                    <span>Current: {candidate.currentCTC} LPA</span>
                                )}
                                {candidate.expectedCTC !== undefined && candidate.expectedCTC !== null && candidate.expectedCTC !== '' && (
                                    <span>Expected: {candidate.expectedCTC} LPA</span>
                                )}
                                {candidate.noticePeriod !== undefined && candidate.noticePeriod !== null && candidate.noticePeriod !== '' && (
                                    <span className="text-slate-500">Notice: {candidate.noticePeriod}d</span>
                                )}
                            </>
                        ) : (
                            <span className="text-slate-400 font-bold">-</span>
                        )}
                    </div>
                </td>
            )}

            {/* Standard Interviews Pill */}
            {!selectedCandidateId && !isInterviewRoundView && (
                <td className="px-2 py-2 align-middle">
                    <div
                        onClick={handleOpenCandidateView}
                        className="flex flex-col items-center justify-center gap-0.5 min-w-24 cursor-pointer hover:bg-blue-50/60 p-1 rounded-lg transition-colors"
                    >
                        {statusSummary.label ? (
                            <span className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${statusSummary.color}`}>
                                {statusSummary.label}
                            </span>
                        ) : (
                            <span className="text-slate-400 font-bold text-[11px]">-</span>
                        )}
                        <span className="text-[9px] text-slate-500">{displayRounds.length} rounds total</span>
                        {formattedDate && (
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[9px] font-medium text-slate-600">
                                {formattedDate}
                            </span>
                        )}
                    </div>
                </td>
            )}

            {/* Detailed Round Cards Columns */}
            {!selectedCandidateId && isInterviewRoundView && (
                activeInterviewRounds.map((roundName) => {
                    const rounds = Array.isArray(candidate.interviewRounds) ? candidate.interviewRounds : [];
                    const round = rounds.find(r =>
                        Number(r.phase || 1) === Number(activePhase || 1) &&
                        String(r.levelName || '').trim().toLowerCase() === String(roundName).trim().toLowerCase()
                    );
                    return (
                        <td key={roundName} className="px-2 py-2 align-top">
                            <InterviewRoundCellCard
                                round={round}
                                roundName={roundName}
                                onClick={handleOpenCandidateView}
                            />
                        </td>
                    );
                })
            )}

            {/* Decision Selector */}
            {!selectedCandidateId && (
                <td className="px-2 py-2 align-middle text-center" onClick={(e) => e.stopPropagation()}>
                    {activePhase === 1 && (
                        canMakeDecisions ? (
                            <select
                                value={candidate.decision || 'None'}
                                onChange={(e) => handleDecisionChange(candidate._id, e.target.value)}
                                className={`${selectPillClass} ${getDecisionColor(candidate.decision)}`}
                            >
                                <option value="None" className="text-slate-600 font-normal">None</option>
                                <option value="Shortlisted" className="text-emerald-600 font-bold">Shortlisted</option>
                                <option value="Rejected" className="text-red-600 font-bold">Rejected</option>
                                <option value="Did Not Turn Up" className="text-rose-600 font-bold">Did Not Turn Up</option>
                                <option value="On Hold" className="text-amber-600 font-bold">On Hold</option>
                            </select>
                        ) : (
                            <span className={`text-[11px] font-bold ${getDecisionColor(candidate.decision)}`}>
                                {candidate.decision || 'None'}
                            </span>
                        )
                    )}
                    {activePhase === 2 && (
                        canMakeDecisions ? (
                            <select
                                value={candidate.phase2Decision || 'None'}
                                onChange={(e) => handlePhase2DecisionChange(candidate._id, e.target.value)}
                                className={`${selectPillClass} ${getDecisionColor(candidate.phase2Decision)}`}
                            >
                                <option value="None" className="text-slate-600 font-normal">None</option>
                                <option value="Shortlisted" className="text-emerald-600 font-bold">Shortlisted</option>
                                <option value="Selected" className="text-purple-600 font-bold">Selected</option>
                                <option value="Rejected" className="text-red-600 font-bold">Rejected</option>
                                <option value="On Hold" className="text-amber-600 font-bold">On Hold</option>
                                <option value="Did Not Turn Up" className="text-rose-600 font-bold">Did Not Turn Up</option>
                                <option value="Left in between" className="text-rose-600 font-bold">Left in between</option>
                            </select>
                        ) : (
                            <span className={`text-[11px] font-bold ${getDecisionColor(candidate.phase2Decision)}`}>
                                {candidate.phase2Decision || 'None'}
                            </span>
                        )
                    )}
                    {activePhase === 3 && (
                        canManagePhase3Decisions ? (
                            <select
                                value={candidate.phase3Decision || 'None'}
                                onChange={(e) => handlePhase3DecisionChange(candidate._id, e.target.value)}
                                className={`${selectPillClass} ${getDecisionColor(candidate.phase3Decision)}`}
                            >
                                <option value="None" className="text-slate-600 font-normal">None</option>
                                <option value="Offer Sent" className="text-blue-600 font-bold">Offer Sent</option>
                                <option value="Offer Accepted" className="text-amber-600 font-bold">Offer Accepted</option>
                                <option value="Joined" className="text-emerald-600 font-bold">Joined</option>
                                <option value="Offer Declined" className="text-rose-600 font-bold">Offer Declined</option>
                                <option value="No Show" className="text-rose-600 font-bold">No Show</option>
                                <option value="Rejected" className="text-red-600 font-bold">Rejected</option>
                                <option value="Left in between" className="text-rose-600 font-bold">Left in between</option>
                            </select>
                        ) : (
                            <span className={`text-[11px] font-bold ${getDecisionColor(candidate.phase3Decision)}`}>
                                {candidate.phase3Decision || 'None'}
                            </span>
                        )
                    )}
                </td>
            )}

            {/* Pulled / Uploaded */}
            {!selectedCandidateId && !isInterviewRoundView && (
                <td className="px-2 py-2 align-middle">
                    <div className="flex flex-col text-[10px] text-slate-500">
                        <span
                            className="font-bold text-blue-600 mb-0.5 max-w-28 truncate cursor-pointer hover:underline"
                            title={candidate.profilePulledBy || '-'}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (candidate.profilePulledBy) {
                                    setFilterPulledBy([candidate.profilePulledBy]);
                                    setFilterStatus('All');
                                    setFilterDecision('All');
                                    setFilterInterviewStatus('All');
                                    setOpenMultiFilter(null);
                                }
                            }}
                        >
                            {candidate.profilePulledBy || '-'}
                        </span>
                        {getCandidateUploadedByName(candidate) ? (
                            <button
                                type="button"
                                className="w-fit text-left text-[10px] font-semibold text-blue-700 hover:underline"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setFilterUploadedBy([getCandidateUploadedByName(candidate)]);
                                    setOpenMultiFilter(null);
                                }}
                                title={`Filter by uploader ${getCandidateUploadedByName(candidate)}`}
                            >
                                {getCandidateUploadedByName(candidate)}
                            </button>
                        ) : (
                            <span className="text-[10px] text-slate-400">Unknown uploader</span>
                        )}
                        <span className={`mt-0.5 w-fit rounded-full border px-1.5 py-0.2 text-[8.5px] font-bold uppercase tracking-wide ${getCandidateUploadType(candidate) === 'CV' ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-300 bg-amber-50 text-amber-700'}`}>
                            {getCandidateUploadType(candidate)}
                        </span>
                        {candidate.uploadedAt && (
                            <span className="text-[9px] text-slate-400 mt-0.5 whitespace-nowrap">
                                {format(new Date(candidate.uploadedAt), 'MMM dd, yyyy hh:mm a')}
                            </span>
                        )}
                    </div>
                </td>
            )}

            {/* Actions */}
            <td className="px-1.5 py-2 align-middle text-center" onClick={(e) => e.stopPropagation()}>
                <button
                    onClick={(e) => toggleMenu(e, candidate._id)}
                    data-legacy-action-menu-trigger="true"
                    className="p-1.5 text-blue-600 hover:bg-slate-100 rounded-full transition-colors relative"
                >
                    <MoreVertical size={16} />
                </button>

                {activeMenu === candidate._id && typeof document !== 'undefined' && createPortal(
                    <div
                        data-legacy-action-menu-content="true"
                        className="fixed z-9999 w-48 bg-white rounded-lg shadow-xl border border-slate-200 py-1"
                        style={menuPosition}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={() => {
                                handleView(candidate);
                                setActiveMenu(null);
                            }}
                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors text-left"
                        >
                            <Eye size={16} className="text-slate-500" />
                            View Details
                        </button>

                        {hasReviewableApplicantProfile(candidate) && (
                            <button
                                onClick={() => {
                                    setProfileTarget(candidate);
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-700 hover:bg-blue-50 transition-colors text-left font-semibold"
                            >
                                <Eye size={16} className="text-blue-500" />
                                Review Complete Profile
                            </button>
                        )}

                        {candidate.resumeUrl && String(candidate.resumeUrl).startsWith('http') && (
                            <a
                                href={candidate.resumeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors text-left"
                                onClick={() => setActiveMenu(null)}
                            >
                                <FileText size={16} className="text-slate-500" />
                                View Resume
                            </a>
                        )}

                        {canEditCandidates && (
                            <button
                                onClick={() => {
                                    handleEdit(candidate);
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors text-left"
                            >
                                <Edit size={16} className="text-slate-500" />
                                Edit Candidate
                            </button>
                        )}

                        {activePhase === 1 && !isProfileSharedCandidate(candidate) && canMovePhase && (
                            <button
                                onClick={() => {
                                    handleMoveToNextPhase(candidate._id);
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-sky-700 hover:bg-sky-50 transition-colors text-left font-semibold"
                            >
                                <ArrowRight size={16} className="text-sky-500" />
                                Moved to Next Phase
                            </button>
                        )}

                        {canBulkTransfer && !isLegacyView && (
                            <button
                                onClick={() => {
                                    openTransferModal([candidate._id]);
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-700 hover:bg-blue-50 transition-colors text-left font-semibold"
                            >
                                <Briefcase size={16} className="text-blue-500" />
                                Transfer Candidate
                            </button>
                        )}

                        {(Number(activePhase) === 1 || Number(activePhase) === 2) && (
                            <button
                                onClick={() => {
                                    const reqId = candidate.hiringRequestId?._id || candidate.hiringRequestId || 'all';
                                    navigate(`/ta/hiring-request/${reqId}/candidate/${candidate._id}/share-client?candidateIds=${candidate._id}`, {
                                        state: { selectedCandidateIds: [candidate._id] }
                                    });
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-indigo-700 hover:bg-indigo-50 transition-colors text-left font-semibold"
                            >
                                <Share2 size={16} className="text-indigo-600" />
                                Share Profiles
                            </button>
                        )}

                        {activePhase === 2 && canEditCandidates && !candidate.isTransferredToOnboarding && (!candidate.phase3Decision || candidate.phase3Decision === 'None') && (
                            <button
                                onClick={() => {
                                    handleMoveBackToPreviousPhase(candidate._id);
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 transition-colors text-left font-semibold"
                            >
                                <ArrowRightLeft size={16} className="text-amber-500" />
                                Move Back to Previous Phase
                            </button>
                        )}

                        {((activePhase === 3 && candidate.phase3Decision && candidate.phase3Decision !== 'None') || (activePhase === 2 && candidate.phase2Decision === 'Selected')) && !candidate.isTransferredToOnboarding && canTransferCandidates && (
                            <button
                                onClick={() => {
                                    handleTransferToOnboarding(candidate._id);
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-emerald-700 hover:bg-emerald-50 transition-colors text-left font-bold"
                            >
                                <CheckCircle size={16} className="text-emerald-500" />
                                Transfer to Onboarding
                            </button>
                        )}

                        <div className="border-t border-slate-100 my-1"></div>

                        {canDeleteCandidates && (
                            <button
                                onClick={() => {
                                    handleDelete(candidate._id);
                                    setActiveMenu(null);
                                }}
                                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors text-left"
                            >
                                <Trash2 size={16} />
                                Delete Candidate
                            </button>
                        )}
                    </div>,
                    document.body
                )}
            </td>
        </tr>
    );
};

export default CandidateTableRow;
