import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader, MessageSquare, Send, X } from 'lucide-react';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';

const FEEDBACK_STATUS_OPTIONS = [
    { label: 'Shortlisted', value: 'Passed' },
    { label: 'Rejected', value: 'Failed' },
    { label: 'Left in between', value: 'Left in between' },
    { label: 'Did Not Turn Up', value: 'Did Not Turn Up' }
];

const mapExistingStatusToValue = (rawStatus) => {
    const s = String(rawStatus || '').trim();
    if (s === 'Passed' || s === 'Pass' || s === 'Shortlisted') return 'Passed';
    if (s === 'Failed' || s === 'Fail' || s === 'Rejected') return 'Failed';
    if (s === 'Left in between' || s === 'Left In Between' || s === 'LIB') return 'Left in between';
    if (s === 'Did Not Turn Up' || s === 'Did Not Turnup' || s === 'Did not turn up' || s === 'Skipped' || s === 'No Show' || s === 'DNTU') return 'Did Not Turn Up';
    return 'Passed';
};

const getCandidateRoundsForModal = (candidate, activePhase) => {
    const allRounds = Array.isArray(candidate?.interviewRounds) ? candidate.interviewRounds : [];
    const phaseNum = Number(activePhase || 1);
    const phaseRounds = allRounds.filter((r) => Number(r?.phase || 1) === phaseNum);
    return phaseRounds.length > 0 ? phaseRounds : allRounds;
};

const InterviewFeedbackModal = ({
    isOpen,
    onClose,
    candidates = [],
    initialSelectedIds = [],
    activePhase = 1,
    onSubmitted
}) => {
    const selectedCandidates = useMemo(
        () => candidates.filter((c) => initialSelectedIds.includes(c._id)),
        [candidates, initialSelectedIds]
    );

    const [rows, setRows] = useState({});
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const initialRows = {};
        for (const cand of selectedCandidates) {
            const availRounds = getCandidateRoundsForModal(cand, activePhase);
            const defaultRound = availRounds.find((r) => !['Passed', 'Pass', 'Shortlisted', 'Failed', 'Fail', 'Rejected'].includes(r?.status))
                || availRounds[0]
                || null;
            initialRows[cand._id] = {
                roundId: defaultRound?._id || '__new__',
                status: defaultRound ? mapExistingStatusToValue(defaultRound.status) : 'Passed',
                aiScreeningScore: defaultRound?.aiScreeningScore ?? '',
                feedback: defaultRound?.feedback || ''
            };
        }
        setRows(initialRows);
    }, [isOpen, selectedCandidates, activePhase]);

    const updateRow = useCallback((candId, patch) => {
        setRows((prev) => ({
            ...prev,
            [candId]: { ...(prev[candId] || { roundId: '__new__', status: 'Passed', aiScreeningScore: '', feedback: '' }), ...patch }
        }));
    }, []);

    const handleRoundChange = (cand, nextRoundId) => {
        const availRounds = getCandidateRoundsForModal(cand, activePhase);
        const found = availRounds.find((r) => String(r._id) === String(nextRoundId));
        updateRow(cand._id, {
            roundId: nextRoundId,
            status: found ? mapExistingStatusToValue(found.status) : 'Passed',
            aiScreeningScore: found?.aiScreeningScore ?? '',
            feedback: found?.feedback || ''
        });
    };

    const handleSubmit = async () => {
        if (selectedCandidates.length === 0) {
            toast.error('No candidates selected.');
            return;
        }

        for (const cand of selectedCandidates) {
            const row = rows[cand._id];
            const availRounds = getCandidateRoundsForModal(cand, activePhase);
            const selectedRound = availRounds.find((r) => String(r._id) === String(row?.roundId));
            const rawAiScore = String(row?.aiScreeningScore ?? '').trim();
            const hasAiScreeningScore = (rawAiScore !== '' && !isNaN(Number(rawAiScore)))
                || (selectedRound?.aiScreeningScore !== undefined
                    && selectedRound?.aiScreeningScore !== null
                    && selectedRound?.aiScreeningScore !== '');

            if (!row || (!hasAiScreeningScore && !String(row.feedback || '').trim())) {
                toast.error(`Please enter interview feedback or AI screening score for ${cand.candidateName}`);
                return;
            }
        }

        try {
            setSubmitting(true);
            const results = await Promise.allSettled(
                selectedCandidates.map(async (cand) => {
                    const row = rows[cand._id];
                    let targetRoundId = row.roundId;

                    if (!targetRoundId || targetRoundId === '__new__') {
                        const createRes = await api.post(`/ta/candidates/${cand._id}/rounds`, {
                            levelName: 'Round 1',
                            phase: Number(activePhase || 1),
                            assignAfterStage: Number(activePhase) === 2 ? 'Shortlisted' : 'Interested'
                        });
                        const createdRounds = createRes.data?.candidate?.interviewRounds || [];
                        const lastRound = createdRounds[createdRounds.length - 1];
                        if (!lastRound?._id) {
                            throw new Error(`Could not create round for ${cand.candidateName}`);
                        }
                        targetRoundId = lastRound._id;
                    }

                    const rawAiScore = String(row.aiScreeningScore ?? '').trim();
                    return api.patch(`/ta/candidates/${cand._id}/rounds/${targetRoundId}/evaluate`, {
                        status: row.status,
                        feedback: String(row.feedback || '').trim(),
                        ...(rawAiScore !== '' && !isNaN(Number(rawAiScore)) ? { aiScreeningScore: Number(rawAiScore) } : {})
                    });
                })
            );

            const succeeded = results.filter((r) => r.status === 'fulfilled').length;
            const failed = results.length - succeeded;

            if (succeeded > 0) {
                toast.success(`Interview feedback saved for ${succeeded} candidate(s)`);
            }
            if (failed > 0) {
                const firstErr = results.find((r) => r.status === 'rejected')?.reason;
                toast.error(firstErr?.response?.data?.message || `Failed to save feedback for ${failed} candidate(s)`);
            }

            if (succeeded > 0) {
                onSubmitted?.();
                onClose();
            }
        } catch (error) {
            console.error('Error submitting interview feedback:', error);
            toast.error(error.response?.data?.message || 'Failed to submit interview feedback');
        } finally {
            setSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/55 px-3 sm:px-4 py-4 backdrop-blur-xs">
            <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                {/* Header */}
                <div className="flex items-start justify-between border-b border-slate-200 px-5 py-3.5">
                    <div>
                        <div className="flex items-center gap-2">
                            <MessageSquare size={16} className="text-amber-600" />
                            <h3 className="text-base font-bold text-slate-900">Give Interview Feedback</h3>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Update round evaluation and feedback for {selectedCandidates.length} selected candidate{selectedCandidates.length === 1 ? '' : 's'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                        aria-label="Close modal"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-5 py-4">
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-700">
                                <tr>
                                    <th className="px-3.5 py-2.5">Candidate</th>
                                    <th className="px-3.5 py-2.5">Round</th>
                                    <th className="px-3.5 py-2.5">Decision</th>
                                    <th className="px-3.5 py-2.5 whitespace-nowrap">AI Screening Score</th>
                                    <th className="px-3.5 py-2.5">
                                        Feedback
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {selectedCandidates.map((cand) => {
                                    const availRounds = getCandidateRoundsForModal(cand, activePhase);
                                    const row = rows[cand._id] || { roundId: '__new__', status: 'Passed', aiScreeningScore: '', feedback: '' };
                                    const selectedRound = availRounds.find((r) => String(r._id) === String(row.roundId));
                                    const rawAiScore = String(row.aiScreeningScore ?? '').trim();
                                    const hasAiScreeningScore = (rawAiScore !== '' && !isNaN(Number(rawAiScore)))
                                        || (selectedRound?.aiScreeningScore !== undefined
                                            && selectedRound?.aiScreeningScore !== null
                                            && selectedRound?.aiScreeningScore !== '');
                                    return (
                                        <tr key={cand._id} className="align-top hover:bg-slate-50/50">
                                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                                                <div className="font-semibold text-slate-900">{cand.candidateName}</div>
                                                <div className="text-[10px] text-slate-400">{cand.email || ''}</div>
                                            </td>
                                            <td className="px-3.5 py-2.5">
                                                <select
                                                    value={row.roundId}
                                                    onChange={(e) => handleRoundChange(cand, e.target.value)}
                                                    className="min-w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
                                                >
                                                    {availRounds.length > 0 ? (
                                                        availRounds.map((r) => (
                                                            <option key={r._id} value={r._id}>
                                                                {r.levelName || 'Round'}
                                                            </option>
                                                        ))
                                                    ) : (
                                                        <option value="__new__">Round 1 (New)</option>
                                                    )}
                                                </select>
                                            </td>
                                            <td className="px-3.5 py-2.5">
                                                <select
                                                    value={row.status}
                                                    onChange={(e) => updateRow(cand._id, { status: e.target.value })}
                                                    className="min-w-36 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-500"
                                                >
                                                    {FEEDBACK_STATUS_OPTIONS.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="px-3.5 py-2.5">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    value={row.aiScreeningScore ?? ''}
                                                    onChange={(e) => updateRow(cand._id, { aiScreeningScore: e.target.value })}
                                                    placeholder="Score"
                                                    className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500"
                                                />
                                            </td>
                                            <td className="px-3.5 py-2.5 w-full min-w-56">
                                                <textarea
                                                    rows={2}
                                                    value={row.feedback}
                                                    onChange={(e) => updateRow(cand._id, { feedback: e.target.value })}
                                                    placeholder={hasAiScreeningScore
                                                        ? 'Optional (AI Screening Score provided)'
                                                        : 'Enter interview feedback...'}
                                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-indigo-500 resize-y"
                                                />
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                        {submitting ? <Loader size={13} className="animate-spin" /> : <Send size={13} />}
                        {submitting ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default InterviewFeedbackModal;
