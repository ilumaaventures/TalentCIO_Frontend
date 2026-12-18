import React from 'react';
import {
    Users, ThumbsUp, ThumbsDown, CheckCircle, XCircle, Clock, UserCheck, Download, Briefcase, ArrowRight, FileText
} from 'lucide-react';
import { PIPELINE_FIXED_STAGE_SET, PHASE_2_FIXED_STAGES, PHASE_2_FIXED_STAGE_SET } from '@/features/talent-acquisition/utils/CandidateListConstants';
import { buildDynamicPipeline } from '@/features/talent-acquisition/utils/pipelineUtils';
import { matchesMultiValueFilter, getRoundsForPhase, matchesInterviewFilter } from '@/features/talent-acquisition/utils/candidateHelpers';
import EditableBadge from './EditableBadge';

const CandidateMetricsCards = ({
    activePhase,
    roundSummary,
    cardMetrics,
    structuralPhase1Candidates,
    structuralPhase2Candidates,
    structuralPhase3Candidates,
    metrics,
    phase2Metrics,
    phase3Metrics,
    filterStatus,
    setFilterStatus,
    filterDecision,
    setFilterDecision,
    filterInterviewStatus,
    setFilterInterviewStatus,
    filterTransferred,
    setFilterTransferred,
    filterProfileShared,
    setFilterProfileShared,
    filterInterviewRound,
    setFilterInterviewRound,
    filterDynamicStage,
    setFilterDynamicStage,
    filterPreference,
    filterRating,
    filterExperience,
    filterPulledBy,
    basePhase1Candidates,
    basePhase2Candidates,
    basePhase3Candidates,
    usesBackendPagination,
    selectedCandidateId,
    setPage
}) => {
    if (selectedCandidateId) return null;

    const clearRoundFilter = () => {
        setPage?.(1);
        setFilterStatus('All');
        setFilterDecision('All');
        setFilterInterviewStatus('All');
        setFilterTransferred('All');
        setFilterProfileShared(false);
        setFilterInterviewRound('');
        setFilterDynamicStage?.('All');
    };

    const colorMap = {
        purple: 'border-b-purple-500 text-purple-600',
        green: 'border-b-green-500 text-green-600',
        amber: 'border-b-amber-500 text-amber-600',
        sky: 'border-b-sky-500 text-sky-600',
        slate: 'border-b-slate-500 text-slate-600',
        rose: 'border-b-rose-500 text-rose-600',
        indigo: 'border-b-indigo-500 text-indigo-600',
        blue: 'border-b-blue-500 text-blue-600',
        emerald: 'border-b-emerald-500 text-emerald-600'
    };

    const computeRoundStats = (roundName, candidates = [], phase = 1, roundSummaryData = null) => {
        const target = String(roundName || '').trim().toLowerCase();

        if (Array.isArray(roundSummaryData)) {
            const item = roundSummaryData.find(r => String(r?.levelName || '').trim().toLowerCase() === target);
            if (item && (item.shortlisted !== undefined || item.rejected !== undefined || item.didNotTurnUp !== undefined || item.leftInBetween !== undefined || item.pending !== undefined)) {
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

        let total = 0;
        let shortlisted = 0;
        let rejected = 0;
        let didNotTurnUp = 0;
        let leftInBetween = 0;
        let pending = 0;

        for (const c of (candidates || [])) {
            const rounds = Array.isArray(c?.interviewRounds) ? c.interviewRounds : [];
            const round = rounds.find(r => Number(r?.phase || 1) === phase && String(r?.levelName || '').trim().toLowerCase() === target);
            if (round) {
                total++;
                const s = String(round.status || '').trim();
                if (s === 'Passed' || s === 'Pass' || s === 'Shortlisted') {
                    shortlisted++;
                } else if (s === 'Failed' || s === 'Fail' || s === 'Rejected') {
                    rejected++;
                } else if (s === 'Did Not Turn Up' || s === 'Did Not Turnup' || s === 'Did Not Turn up' || s === 'Skipped' || s === 'No Show' || s === 'DNTU') {
                    didNotTurnUp++;
                } else if (s === 'Left in between' || s === 'Left In Between' || s === 'LIB') {
                    leftInBetween++;
                } else {
                    pending++;
                }
            }
        }

        return { total, shortlisted, rejected, didNotTurnUp, leftInBetween, pending };
    };

    const buildInterviewFilterCard = ({
        phase,
        pipelineOrder,
        roundSummaryData,
        structuralCandidates,
        baseCandidates
    }) => {
        if (!filterInterviewRound) return null;

        const stage = String(filterDynamicStage || 'All');
        const isSpecificStage = stage !== 'All';

        const stats = computeRoundStats(filterInterviewRound, structuralCandidates, phase, roundSummaryData);

        if (!isSpecificStage) {
            return {
                label: filterInterviewRound,
                value: stats.total,
                icon: UserCheck,
                color: 'amber',
                onClick: () => clearRoundFilter()
            };
        }

        const [prefix, ...rest] = stage.split('_');
        const stageRoundName = rest.join('_') || filterInterviewRound;
        const stageStats = stageRoundName === filterInterviewRound
            ? stats
            : computeRoundStats(stageRoundName, structuralCandidates, phase, roundSummaryData);

        const stageMeta = {
            Cleared: { label: `Cleared ${stageRoundName}`, value: stageStats.shortlisted, icon: CheckCircle, color: 'green' },
            Failed: { label: `Failed ${stageRoundName}`, value: stageStats.rejected, icon: XCircle, color: 'rose' },
            DNTU: { label: `Did Not Turn Up ${stageRoundName}`, value: stageStats.didNotTurnUp, icon: XCircle, color: 'rose' },
            LIB: { label: `Left In Between ${stageRoundName}`, value: stageStats.leftInBetween, icon: Clock, color: 'slate' },
            Pending: { label: `Pending ${stageRoundName}`, value: stageStats.pending, icon: Clock, color: 'amber' },
            NotScheduled: {
                label: `Not Scheduled for ${stageRoundName}`,
                value: Math.max(0, (baseCandidates?.length || 0) - stageStats.total),
                icon: UserCheck,
                color: 'slate'
            }
        }[prefix];

        if (!stageMeta) return null;

        return {
            ...stageMeta,
            onClick: () => setFilterDynamicStage?.('All')
        };
    };

    if (activePhase === 1) {
        const phase1RoundData = roundSummary?.phase1
            || cardMetrics?.phase1Metrics?.interviewRoundsSummary
            || null;

        const summaryRounds = phase1RoundData
            ? phase1RoundData
            : structuralPhase1Candidates;

        const pipelineOrder = buildDynamicPipeline(summaryRounds);

        const roundCountMap = (() => {
            const map = new Map();
            if (phase1RoundData) {
                for (const item of phase1RoundData) {
                    if (item?.levelName) {
                        map.set(item.levelName, item.count || 0);
                    }
                }
            } else {
                for (const c of structuralPhase1Candidates) {
                    const seen = new Set();
                    for (const r of (c.interviewRounds || [])) {
                        if (Number(r.phase || 1) !== 1) continue;
                        const name = String(r.levelName || '').trim();
                        if (name && !seen.has(name)) {
                            seen.add(name);
                            map.set(name, (map.get(name) || 0) + 1);
                        }
                    }
                }
            }
            return map;
        })();

        const funnelCards = pipelineOrder
            .filter((node) => PIPELINE_FIXED_STAGE_SET.has(node))
            .map((node) => {
                if (node === 'Total Sourced') {
                    return {
                        id: 'total',
                        label: 'Total Sourced',
                        value: metrics.total,
                        icon: Users,
                        color: 'purple',
                        isActive: filterStatus === 'All' && filterDecision === 'All' && filterInterviewStatus === 'All' && filterTransferred === 'All' && !filterProfileShared && !filterInterviewRound,
                        onClick: () => clearRoundFilter()
                    };
                }
                if (node === 'Interested') {
                    return {
                        id: 'interested',
                        nodeKey: node,
                        label: 'Relevant',
                        badge: 'R0',
                        value: metrics.interested,
                        icon: CheckCircle,
                        color: 'green',
                        isActive: filterStatus === 'Interested' && !filterProfileShared && !filterInterviewRound,
                        onClick: () => { clearRoundFilter(); setFilterStatus('Interested'); }
                    };
                }
                if (node === 'Interview Scheduled') {
                    return {
                        id: 'interviewScheduled',
                        nodeKey: node,
                        label: 'Interview Scheduled',
                        value: metrics.interviewScheduled,
                        icon: UserCheck,
                        color: 'amber',
                        isActive: filterInterviewStatus === 'Scheduled' && !filterProfileShared && !filterInterviewRound,
                        onClick: () => { clearRoundFilter(); setFilterInterviewStatus('Scheduled'); }
                    };
                }
                if (node === 'Profile Shared') {
                    return {
                        id: 'profileShared',
                        nodeKey: node,
                        label: 'Profile Sent to Client',
                        value: metrics.profileShared,
                        icon: ArrowRight,
                        color: 'slate',
                        isActive: filterProfileShared && !filterInterviewRound,
                        onClick: () => { clearRoundFilter(); setFilterProfileShared(true); }
                    };
                }
                return null;
            })
            .filter(Boolean);

        const dynamicCards = [];

        if (filterStatus !== 'All' && filterStatus !== 'Interested') {
            let statusCount = 0;
            if (usesBackendPagination && metrics) {
                if (filterStatus === 'Not Relevant') {
                    statusCount = (metrics.notRelevant || 0) + (metrics.notInterested || 0);
                } else {
                    const statusMetricKey = {
                        'Not Picking': 'notPicking',
                        'Not Relevant': 'notRelevant',
                        'Not Interested': 'notInterested',
                        'High expectation': 'highExpectation',
                        'Long Notice period': 'longNoticePeriod',
                        'Location Not suitable': 'locationNotSuitable'
                    }[filterStatus];
                    statusCount = metrics[statusMetricKey] || 0;
                }
            } else {
                statusCount = filterStatus === 'Not Relevant'
                    ? basePhase1Candidates.filter(c => ['Not Relevant', 'Not Interested'].includes(c.status)).length
                    : basePhase1Candidates.filter(c => c.status === filterStatus).length;
            }
            dynamicCards.push({
                label: filterStatus,
                value: statusCount,
                icon: ThumbsDown,
                color: 'rose',
                onClick: () => { }
            });
        }

        if (!filterProfileShared) {
            const phase1DecisionCardMap = {
                Rejected: {
                    label: 'Rejected',
                    value: metrics.rejected,
                    icon: XCircle,
                    color: 'rose'
                },
                'Did Not Turn Up': {
                    label: 'Did Not Turn Up',
                    value: metrics.didNotTurnUp,
                    icon: XCircle,
                    color: 'rose'
                },
                'On Hold': {
                    label: 'On Hold',
                    value: metrics.onHold,
                    icon: Clock,
                    color: 'slate'
                }
            };

            const decisionCard = phase1DecisionCardMap[filterDecision];
            if (decisionCard) {
                dynamicCards.push({
                    ...decisionCard,
                    onClick: () => { }
                });
            }
        }

        if (filterPreference !== 'All') {
            const prefCount = basePhase1Candidates.filter(c => c.preference === filterPreference).length;
            dynamicCards.push({
                label: filterPreference,
                value: prefCount,
                icon: UserCheck,
                color: 'indigo',
                onClick: () => { }
            });
        }

        const phase1InterviewCard = buildInterviewFilterCard({
            phase: 1,
            pipelineOrder,
            roundSummaryData: phase1RoundData,
            structuralCandidates: structuralPhase1Candidates,
            baseCandidates: basePhase1Candidates
        });
        if (phase1InterviewCard) {
            dynamicCards.push(phase1InterviewCard);
        }




        if (filterExperience) {
            const expCount = basePhase1Candidates.filter(c => c.totalExperience && Number(c.totalExperience) >= Number(filterExperience)).length;
            dynamicCards.push({
                label: `${filterExperience}+ Yrs Exp`,
                value: expCount,
                icon: Briefcase,
                color: 'blue',
                onClick: () => { }
            });
        }

        if (filterPulledBy.length > 0) {
            const pulledCount = basePhase1Candidates.filter(c => matchesMultiValueFilter(filterPulledBy, c.profilePulledBy)).length;
            dynamicCards.push({
                label: filterPulledBy.length === 1
                    ? `By: ${filterPulledBy[0].split(' ')[0]}`
                    : `${filterPulledBy.length} Users`,
                value: pulledCount,
                icon: Users,
                color: 'indigo',
                onClick: () => { }
            });
        }

        if (filterTransferred === 'Transferred') {
            dynamicCards.push({
                label: 'Transferred',
                value: metrics.transferred,
                icon: Download,
                color: 'blue',
                onClick: () => { }
            });
        }

        const cardByNode = new Map(funnelCards.map((c) => [c.nodeKey || c.label, c]));

        return (
            <div className="w-full overflow-x-auto scrollbar-hide">
                <div className="w-full flex items-stretch gap-2 md:gap-3">
                    {pipelineOrder.map((node) => {
                        if (PIPELINE_FIXED_STAGE_SET.has(node)) {
                            const card = cardByNode.get(node);
                            if (!card) return null;
                            const Icon = card.icon;
                            const colorClasses = (colorMap[card.color] || colorMap.blue).split(' ');
                            return (
                                <div
                                    key={node}
                                    onClick={card.onClick}
                                    className={`bg-white border border-slate-200 border-b-[3px] rounded-lg ${colorClasses[0]} shadow-xs px-3 py-2 relative overflow-hidden group hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98] flex-1 min-w-[120px] ${card.isActive ? 'bg-slate-50' : ''}`}
                                >
                                    {(card.badge || card.id === 'interested' || card.label === 'Relevant') && (
                                        <EditableBadge defaultText={card.badge || 'R0'} />
                                    )}
                                    <span className="block text-2xl font-light text-slate-800 leading-none mb-1 relative z-10">{card.value}</span>
                                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">{card.label}</span>
                                    <Icon className={`absolute -right-1.5 top-1/2 -translate-y-1/2 ${colorClasses[1]} opacity-[0.08] size-11 transition-transform group-hover:scale-110 group-hover:opacity-10`} />
                                </div>
                            );
                        }
                        const isCurrentActive = String(filterInterviewRound || '').trim().toLowerCase() === String(node || '').trim().toLowerCase();
                        const stats = computeRoundStats(node, structuralPhase1Candidates, 1, phase1RoundData);

                        return (
                            <div
                                key={node}
                                onClick={() => {
                                    setPage?.(1);
                                    if (isCurrentActive) {
                                        setFilterInterviewRound('');
                                        setFilterDynamicStage?.('All');
                                    } else {
                                        clearRoundFilter();
                                        setFilterInterviewRound(node);
                                        setFilterDynamicStage?.(`Cleared_${node}`);
                                    }
                                }}
                                className={`bg-white border border-slate-200 border-b-[3px] rounded-lg border-b-amber-500 shadow-xs px-3 py-2 relative overflow-hidden group hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98] flex-1 min-w-[120px] ${isCurrentActive ? 'bg-amber-50/40 ring-2 ring-amber-500/30' : ''}`}
                            >
                                {node && (
                                    <span className="absolute top-1.5 right-1.5 text-[9px] font-extrabold text-amber-700 bg-amber-50 px-1 py-0.5 rounded border border-amber-200/80 z-10 shadow-2xs uppercase">
                                        {node}
                                    </span>
                                )}
                                <span className="block text-2xl font-light text-slate-800 leading-none mb-1 relative z-10">{stats.shortlisted}</span>
                                <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">{node}</span>
                                <Clock className="absolute -right-1.5 top-1/2 -translate-y-1/2 text-amber-600 opacity-[0.08] size-11 transition-transform group-hover:scale-110 group-hover:opacity-10" />
                            </div>
                        );
                    })}

                    {dynamicCards.map((card, idx) => {
                        const Icon = card.icon;
                        const colorClasses = (colorMap[card.color] || colorMap.blue).split(' ');
                        return (
                            <div
                                key={`dyn-${idx}`}
                                onClick={card.onClick}
                                className={`bg-white border border-slate-200 border-b-[3px] rounded-lg ${colorClasses[0]} shadow-xs px-3 py-2 relative overflow-hidden group hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98] flex-1 min-w-[120px]`}
                            >
                                {(card.badge || card.id === 'interested' || card.label === 'Relevant') && (
                                    <EditableBadge defaultText={card.badge || 'R0'} />
                                )}
                                <span className="block text-2xl font-light text-slate-800 leading-none mb-1 relative z-10">{card.value}</span>
                                <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">{card.label}</span>
                                <Icon className={`absolute -right-1.5 top-1/2 -translate-y-1/2 ${colorClasses[1]} opacity-[0.08] size-11 transition-transform group-hover:scale-110 group-hover:opacity-10`} />
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    if (activePhase === 2) {
        const phase2RoundData = roundSummary?.phase2
            || cardMetrics?.phase2Metrics?.interviewRoundsSummary
            || null;

        const summaryRounds = phase2RoundData
            ? phase2RoundData
            : structuralPhase2Candidates;

        const pipelineOrder = buildDynamicPipeline(summaryRounds, 2, PHASE_2_FIXED_STAGES);

        const roundCountMap = (() => {
            const map = new Map();
            if (phase2RoundData) {
                for (const item of phase2RoundData) {
                    if (item?.levelName) {
                        map.set(item.levelName, item.count || 0);
                    }
                }
            } else {
                for (const c of structuralPhase2Candidates) {
                    const seen = new Set();
                    for (const r of (c.interviewRounds || [])) {
                        if (Number(r.phase || 1) !== 2) continue;
                        const name = String(r.levelName || '').trim();
                        if (name && !seen.has(name)) {
                            seen.add(name);
                            map.set(name, (map.get(name) || 0) + 1);
                        }
                    }
                }
            }
            return map;
        })();

        const phase2FixedCardMap = {
            'Profile Shared': {
                id: 'profileShared',
                label: 'Profile Sent to Client',
                value: phase2Metrics.totalShortlisted,
                icon: Users,
                color: 'purple',
                isActive: filterDecision === 'All' && filterStatus === 'All' && !filterInterviewRound,
                onClick: () => { clearRoundFilter(); }
            },
            'Shortlisted': {
                id: 'screened',
                label: 'Shortlisted',
                value: phase2Metrics.shortlisted !== undefined ? phase2Metrics.shortlisted : phase2Metrics.totalScreened,
                icon: ThumbsUp,
                color: 'sky',
                isActive: filterDecision === 'Shortlisted' && !filterInterviewRound,
                onClick: () => { clearRoundFilter(); setFilterDecision('Shortlisted'); }
            },
            'Selected': {
                id: 'selected',
                label: 'Selected',
                value: phase2Metrics.selected,
                icon: CheckCircle,
                color: 'green',
                isActive: filterDecision === 'Selected' && !filterInterviewRound,
                onClick: () => { clearRoundFilter(); setFilterDecision('Selected'); }
            },
            'Rejected': {
                id: 'rejected',
                label: 'Rejected',
                value: phase2Metrics.rejected,
                icon: ThumbsDown,
                color: 'rose',
                isActive: filterDecision === 'Rejected' && !filterInterviewRound,
                onClick: () => { clearRoundFilter(); setFilterDecision('Rejected'); }
            }
        };

        const dynamicCards = [];
        if (filterPreference !== 'All') {
            const prefCount = basePhase2Candidates.filter(c => c.preference === filterPreference).length;
            dynamicCards.push({
                label: filterPreference,
                value: prefCount,
                icon: UserCheck,
                color: 'indigo',
                onClick: () => { }
            });
        }

        const phase2InterviewCard = buildInterviewFilterCard({
            phase: 2,
            pipelineOrder,
            roundSummaryData: phase2RoundData,
            structuralCandidates: structuralPhase2Candidates,
            baseCandidates: basePhase2Candidates
        });
        if (phase2InterviewCard) {
            dynamicCards.push(phase2InterviewCard);
        }



        if (filterExperience) {
            const expCount = basePhase2Candidates.filter(c => c.totalExperience && Number(c.totalExperience) >= Number(filterExperience)).length;
            dynamicCards.push({
                label: `${filterExperience}+ Yrs Exp`,
                value: expCount,
                icon: Briefcase,
                color: 'blue',
                onClick: () => { }
            });
        }

        return (
            <div className="w-full overflow-x-auto pb-2 scrollbar-none">
                <div className="flex flex-wrap items-center gap-2">
                    {pipelineOrder.map((node) => {
                        if (PHASE_2_FIXED_STAGE_SET.has(node)) {
                            const card = phase2FixedCardMap[node];
                            if (!card) return null;
                            const Icon = card.icon;
                            const colorClasses = (colorMap[card.color] || colorMap.blue).split(' ');
                            return (
                                <div
                                    key={node}
                                    onClick={card.onClick}
                                    className={`bg-white border border-slate-200 border-b-[3px] rounded-lg ${colorClasses[0]} shadow-xs px-3 py-2 relative overflow-hidden group hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98] flex-1 min-w-[120px] ${card.isActive ? 'bg-slate-50' : ''}`}
                                >
                                    <span className="block text-2xl font-light text-slate-800 leading-none mb-1 relative z-10">{card.value}</span>
                                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">{card.label}</span>
                                    <Icon className={`absolute -right-1.5 top-1/2 -translate-y-1/2 ${colorClasses[1]} opacity-[0.08] size-11 transition-transform group-hover:scale-110 group-hover:opacity-10`} />
                                </div>
                            );
                        }
                        const isCurrentActive = String(filterInterviewRound || '').trim().toLowerCase() === String(node || '').trim().toLowerCase();
                        const stats = computeRoundStats(node, structuralPhase2Candidates, 2, phase2RoundData);

                        return (
                            <div
                                key={node}
                                onClick={() => {
                                    setPage?.(1);
                                    if (isCurrentActive) {
                                        setFilterInterviewRound('');
                                        setFilterDynamicStage?.('All');
                                    } else {
                                        clearRoundFilter();
                                        setFilterInterviewRound(node);
                                        setFilterDynamicStage?.(`Cleared_${node}`);
                                    }
                                }}
                                className={`bg-white border border-slate-200 border-b-[3px] rounded-lg border-b-amber-500 shadow-xs px-3 py-2 relative overflow-hidden group hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98] flex-1 min-w-[120px] ${isCurrentActive ? 'bg-amber-50/40 ring-2 ring-amber-500/30' : ''}`}
                            >
                                {node && (
                                    <span className="absolute top-1.5 right-1.5 text-[9px] font-extrabold text-amber-700 bg-amber-50 px-1 py-0.5 rounded border border-amber-200/80 z-10 shadow-2xs uppercase">
                                        {node}
                                    </span>
                                )}
                                <span className="block text-2xl font-light text-slate-800 leading-none mb-1 relative z-10">{stats.shortlisted}</span>
                                <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">{node}</span>
                                <Clock className="absolute -right-1.5 top-1/2 -translate-y-1/2 text-amber-600 opacity-[0.08] size-11 transition-transform group-hover:scale-110 group-hover:opacity-10" />
                            </div>
                        );
                    })}

                    {dynamicCards.map((card, idx) => {
                        const Icon = card.icon;
                        const colorClasses = (colorMap[card.color] || colorMap.blue).split(' ');
                        return (
                            <div
                                key={`dyn-${idx}`}
                                onClick={card.onClick}
                                className={`bg-white border border-slate-200 border-b-[3px] rounded-lg ${colorClasses[0]} shadow-xs px-3 py-2 relative overflow-hidden group hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98] flex-1 min-w-[120px]`}
                            >
                                <span className="block text-2xl font-light text-slate-800 leading-none mb-1 relative z-10">{card.value}</span>
                                <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">{card.label}</span>
                                <Icon className={`absolute -right-1.5 top-1/2 -translate-y-1/2 ${colorClasses[1]} opacity-[0.08] size-11 transition-transform group-hover:scale-110 group-hover:opacity-10`} />
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    }

    if (activePhase === 3) {
        const funnelCards = [
            {
                id: 'total',
                label: 'Total Candidates',
                value: phase3Metrics.total,
                icon: Users,
                color: 'purple',
                isActive: filterDecision === 'All' && filterStatus === 'All',
                onClick: () => { setPage?.(1); setFilterDecision('All'); setFilterStatus('All'); }
            },
            {
                id: 'offerSent',
                label: 'Offer Sent',
                value: phase3Metrics.offerSent,
                icon: FileText,
                color: 'sky',
                isActive: filterDecision === 'Offer Sent',
                onClick: () => { setPage?.(1); setFilterDecision('Offer Sent'); setFilterStatus('All'); }
            },
            {
                id: 'offerAccepted',
                label: 'Offer Accepted',
                value: phase3Metrics.offerAccepted,
                icon: ThumbsUp,
                color: 'amber',
                isActive: filterDecision === 'Offer Accepted',
                onClick: () => { setPage?.(1); setFilterDecision('Offer Accepted'); setFilterInterviewStatus('All'); }
            },
            {
                id: 'joined',
                label: 'Joined',
                value: phase3Metrics.joined,
                icon: CheckCircle,
                color: 'emerald',
                isActive: filterDecision === 'Joined',
                onClick: () => { setPage?.(1); setFilterDecision('Joined'); setFilterInterviewStatus('All'); }
            },
            {
                id: 'noShow',
                label: 'No Show / Declined',
                value: phase3Metrics.noShow,
                icon: XCircle,
                color: 'rose',
                isActive: filterDecision === 'No Show_Offer Declined',
                onClick: () => { setPage?.(1); setFilterDecision('No Show_Offer Declined'); setFilterInterviewStatus('All'); }
            }
        ];

        const dynamicCards = [];

        if (filterPreference !== 'All') {
            const prefCount = basePhase3Candidates.filter(c => c.preference === filterPreference).length;
            dynamicCards.push({
                label: filterPreference,
                value: prefCount,
                icon: UserCheck,
                color: 'indigo',
                onClick: () => { }
            });
        }



        if (filterExperience) {
            const expCount = basePhase3Candidates.filter(c => c.totalExperience && Number(c.totalExperience) >= Number(filterExperience)).length;
            dynamicCards.push({
                label: `${filterExperience}+ Yrs Exp`,
                value: expCount,
                icon: Briefcase,
                color: 'blue',
                onClick: () => { }
            });
        }

        const allCards = [...funnelCards, ...dynamicCards];
        const gridCols = selectedCandidateId ? 'grid-cols-1 md:grid-cols-2' : `grid-cols-2 lg:grid-cols-${Math.min(allCards.length, 6)}`;

        return (
            <div className={`grid ${gridCols} gap-2.5`}>
                {allCards.map((card, idx) => {
                    const Icon = card.icon;
                    const colorClasses = (colorMap[card.color] || colorMap.blue).split(' ');

                    return (
                        <div
                            key={idx}
                            onClick={card.onClick}
                            className={`bg-white border border-slate-200 border-b-[3px] rounded-lg ${colorClasses[0]} shadow-xs px-3 py-2 relative overflow-hidden group hover:bg-slate-50 transition-colors cursor-pointer active:scale-[0.98] ${card.isActive ? 'bg-slate-50' : ''}`}
                        >
                            <span className="block text-2xl font-light text-slate-800 leading-none mb-1 relative z-10">{card.value}</span>
                            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">{card.label}</span>
                            <Icon className={`absolute -right-1.5 top-1/2 -translate-y-1/2 ${colorClasses[1]} opacity-[0.08] size-11 transition-transform group-hover:scale-110 group-hover:opacity-10`} />
                        </div>
                    );
                })}
            </div>
        );
    }

    return null;
};

export default CandidateMetricsCards;
