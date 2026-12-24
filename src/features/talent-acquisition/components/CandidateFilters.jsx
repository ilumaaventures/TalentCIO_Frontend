import React from 'react';
import { Search } from 'lucide-react';
import MultiSelectFilter from './MultiSelectFilter';
import {
    dateFilterFieldOptions,
    DEFAULT_DATE_FILTER_FIELD
} from '@/features/talent-acquisition/utils/CandidateListConstants';

const CandidateFilters = ({
    selectedCandidateId,
    candidateNameSearch,
    setCandidateNameSearch,
    activePhase,
    filterStatus,
    setFilterStatus,
    filterDecision,
    setFilterDecision,
    filterInterviewStatus,
    setFilterInterviewStatus,
    filterAiScore,
    setFilterAiScore,
    filterInterviewRound,
    setFilterInterviewRound,
    filterDynamicStage,
    setFilterDynamicStage,
    availableRoundOptions,
    filterRating,
    setFilterRating,
    pulledByOptions,
    filterPulledBy,
    setFilterPulledBy,
    uploadedByOptions,
    filterUploadedBy,
    setFilterUploadedBy,
    filterUploadType,
    setFilterUploadType,
    isLegacyView,
    candidates,
    filterTransferred,
    setFilterTransferred,
    filterExperience,
    setFilterExperience,
    dateFilterField,
    setDateFilterField,
    setCreatedDatePreset,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    filterProfileShared,
    setFilterProfileShared,
    isDefaultDateFilterState,
    resetDateFiltersToDefault,
    setShowCreatedDateSortMenu,
    openMultiFilter,
    setOpenMultiFilter
}) => {
    if (selectedCandidateId) return null;

    const hasActiveFilters = Boolean(
        (candidateNameSearch && candidateNameSearch.trim() !== '') ||
        (filterStatus && filterStatus !== 'All') ||
        filterProfileShared ||
        (filterDecision && filterDecision !== 'All') ||
        (filterExperience && filterExperience !== '') ||
        (filterInterviewStatus && filterInterviewStatus !== 'All') ||
        (filterAiScore && filterAiScore !== 'All') ||
        (filterRating && filterRating !== 'All') ||
        (filterPulledBy && filterPulledBy.length > 0) ||
        (filterUploadedBy && filterUploadedBy.length > 0) ||
        (filterUploadType && filterUploadType !== 'All') ||
        Boolean(dateFilterField) ||
        Boolean(dateFrom) ||
        Boolean(dateTo) ||
        !isDefaultDateFilterState ||
        (filterTransferred && filterTransferred !== 'All') ||
        (filterInterviewRound && filterInterviewRound !== '') ||
        (filterDynamicStage && filterDynamicStage !== 'All')
    );

    const handleClearAllFilters = () => {
        setCandidateNameSearch?.('');
        setFilterStatus?.('All');
        setFilterProfileShared?.(false);
        setFilterDecision?.('All');
        setFilterExperience?.('');
        setFilterInterviewStatus?.('All');
        setFilterAiScore?.('All');
        setFilterRating?.('All');
        setFilterPulledBy?.([]);
        setFilterUploadedBy?.([]);
        setFilterUploadType?.('All');
        setFilterTransferred?.('All');
        setFilterInterviewRound?.('');
        setFilterDynamicStage?.('All');
        setDateFilterField?.('');
        setCreatedDatePreset?.('');
        setDateFrom?.('');
        setDateTo?.('');
        if (typeof resetDateFiltersToDefault === 'function') {
            resetDateFiltersToDefault();
        }
        setShowCreatedDateSortMenu?.(false);
        setOpenMultiFilter?.(null);
    };

    return (
        <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 w-full overflow-x-auto">
            <div className="flex flex-nowrap gap-2.5 items-end min-w-max">
                <div className="shrink-0">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Candidate Name</label>
                    <div className="relative">
                        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={candidateNameSearch}
                            onChange={(e) => setCandidateNameSearch(e.target.value)}
                            placeholder="Search candidate name"
                            className="pl-7 pr-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-52"
                        />
                    </div>
                </div>

                {activePhase === 1 && (
                    <div className="shrink-0">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Status</label>
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="All">All</option>
                            <option value="Interested">Relevant</option>
                            <option value="Not Relevant">Not Relevant</option>
                            <option value="Not Picking">Not Picking</option>
                            <option value="High expectation">High expectation</option>
                            <option value="Long Notice period">Long Notice period</option>
                            <option value="Location Not suitable">Location Not suitable</option>
                        </select>
                    </div>
                )}
                <div className="shrink-0">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Decision</label>
                    <select
                        value={filterDecision}
                        onChange={(e) => setFilterDecision(e.target.value)}
                        className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="All">All</option>
                        {activePhase === 1 && (
                            <>
                                <option value="Shortlisted">Shortlisted</option>
                                <option value="Rejected">Rejected</option>
                                <option value="Did Not Turn Up">Did Not Turn Up</option>
                                <option value="On Hold">On Hold</option>
                                <option value="None">None</option>
                            </>
                        )}
                        {activePhase === 2 && (
                            <>
                                <option value="Selected">Selected</option>
                                <option value="Shortlisted">Shortlisted</option>
                                <option value="Rejected">Rejected</option>
                                <option value="On Hold">On Hold</option>
                            </>
                        )}
                        {activePhase === 3 && (
                            <>
                                <option value="Offer Sent">Offer Sent</option>
                                <option value="Offer Accepted">Offer Accepted</option>
                                <option value="Joined">Joined</option>
                                <option value="No Show">No Show</option>
                                <option value="Offer Declined">Offer Declined</option>
                            </>
                        )}
                    </select>
                </div>
                <div className="shrink-0">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">AI Screening Score</label>
                    <select
                        value={filterAiScore}
                        onChange={(e) => setFilterAiScore(e.target.value)}
                        className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-34"
                    >
                        <option value="All">All</option>
                        <option value="90">90+</option>
                        <option value="80">80+</option>
                        <option value="70">70+</option>
                        <option value="60">60+</option>
                        <option value="50">50+</option>
                        <option value="40">40+</option>
                    </select>
                </div>
                {([1, 2].includes(activePhase)) && (
                    <div className="shrink-0">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Interview Round</label>
                        <select
                            value={filterInterviewRound}
                            onChange={(e) => {
                                setFilterInterviewRound(e.target.value);
                                setFilterDynamicStage?.('All');
                            }}
                            className={`px-2.5 py-1 border rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-36 transition-colors ${filterInterviewRound
                                ? 'border-red-500 bg-red-50 text-red-700 font-bold'
                                : 'border-slate-300'
                                }`}
                        >
                            <option value="">All Rounds</option>
                            {availableRoundOptions.map((roundName) => (
                                <option key={roundName} value={roundName}>
                                    {roundName}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
                {Boolean(filterInterviewRound && filterInterviewRound.trim() !== '') && (
                    <div className="shrink-0">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Dynamic Stages</label>
                        <select
                            value={filterDynamicStage}
                            onChange={(e) => setFilterDynamicStage(e.target.value)}
                            className="px-2.5 py-1 border border-indigo-300 bg-indigo-50/50 rounded-lg text-xs font-semibold text-indigo-900 outline-none focus:ring-2 focus:ring-indigo-500 min-w-44 transition-colors"
                        >
                            <option value="All">All Dynamic Stages</option>
                            {availableRoundOptions.map((roundName) => (
                                <React.Fragment key={roundName}>
                                    <option value={`Cleared_${roundName}`}>Cleared {roundName}</option>
                                    <option value={`Failed_${roundName}`}>Failed {roundName}</option>
                                    <option value={`DNTU_${roundName}`}>Did Not Turn Up {roundName}</option>
                                    <option value={`LIB_${roundName}`}>Left In Between {roundName}</option>
                                    <option value={`Pending_${roundName}`}>Pending {roundName}</option>
                                    <option value={`NotScheduled_${roundName}`}>Not Scheduled for {roundName}</option>
                                </React.Fragment>
                            ))}
                        </select>
                    </div>
                )}
                <div className="shrink-0">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Min Avg Rating</label>
                    <select
                        value={filterRating}
                        onChange={(e) => setFilterRating(e.target.value)}
                        className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-30"
                    >
                        <option value="All">All</option>
                        <option value="9">9+ (Excellent)</option>
                        <option value="7">7+ (Good)</option>
                        <option value="5">5+ (Average)</option>
                        <option value="3">3+ (Below Avg)</option>
                    </select>
                </div>
                <MultiSelectFilter
                    label="Pulled By"
                    options={pulledByOptions}
                    selectedValues={filterPulledBy}
                    onToggleValue={(value) => {
                        const alreadySelected = filterPulledBy.includes(value);
                        const nextValues = alreadySelected
                            ? filterPulledBy.filter((item) => item !== value)
                            : [...filterPulledBy, value];
                        setFilterPulledBy(nextValues);
                        if (!alreadySelected) {
                            setFilterStatus('All');
                            setFilterDecision('All');
                            setFilterInterviewStatus('All');
                        }
                    }}
                    onClear={() => setFilterPulledBy([])}
                    isOpen={openMultiFilter === 'Pulled By'}
                    onToggleOpen={setOpenMultiFilter}
                    emptyLabel="All"
                    widthClass="w-40"
                />
                <MultiSelectFilter
                    label="Uploaded By"
                    options={uploadedByOptions}
                    selectedValues={filterUploadedBy}
                    onToggleValue={(value) => {
                        const alreadySelected = filterUploadedBy.includes(value);
                        setFilterUploadedBy(
                            alreadySelected
                                ? filterUploadedBy.filter((item) => item !== value)
                                : [...filterUploadedBy, value]
                        );
                    }}
                    onClear={() => setFilterUploadedBy([])}
                    isOpen={openMultiFilter === 'Uploaded By'}
                    onToggleOpen={setOpenMultiFilter}
                    emptyLabel="All"
                    widthClass="w-44"
                />
                <div className="shrink-0">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Upload Type</label>
                    <select
                        value={filterUploadType}
                        onChange={(e) => setFilterUploadType(e.target.value)}
                        className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-32"
                    >
                        <option value="All">All</option>
                        <option value="CV">CV</option>
                        <option value="Excel">Excel</option>
                    </select>
                </div>
                {!isLegacyView && candidates.some(c => c.isTransferred) && (
                    <div className="shrink-0">
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Origin</label>
                        <select
                            value={filterTransferred}
                            onChange={(e) => setFilterTransferred(e.target.value)}
                            className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-32"
                        >
                            <option value="All">All Origins</option>
                            <option value="New">New Applications</option>
                            <option value="Transferred">Transferred</option>
                        </select>
                    </div>
                )}
                <div className="shrink-0">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Min Experience (Yrs)</label>
                    <input
                        type="number"
                        min="0"
                        placeholder="e.g. 2"
                        value={filterExperience}
                        onChange={(e) => setFilterExperience(e.target.value)}
                        className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-28"
                    />
                </div>
                <div className="shrink-0">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Date Filter</label>
                    <select
                        value={dateFilterField || ''}
                        onChange={(e) => {
                            const value = e.target.value;
                            setDateFilterField?.(value);

                            if (!value) {
                                setCreatedDatePreset?.('');
                                setDateFrom?.('');
                                setDateTo?.('');
                            }
                        }}
                        className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none transition focus:ring-2 focus:ring-blue-500"
                    >
                        {dateFilterFieldOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                </div>
                {Boolean(dateFilterField) && (
                    <>
                        <div className="shrink-0">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">From</label>
                            <input
                                type="date"
                                value={dateFrom || ''}
                                onChange={(e) => {
                                    setDateFrom?.(e.target.value);
                                    setCreatedDatePreset?.('custom');
                                }}
                                max={dateTo || undefined}
                                className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-32 bg-white"
                            />
                        </div>
                        <div className="shrink-0">
                            <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">To</label>
                            <input
                                type="date"
                                value={dateTo || ''}
                                onChange={(e) => {
                                    setDateTo?.(e.target.value);
                                    setCreatedDatePreset?.('custom');
                                }}
                                min={dateFrom || undefined}
                                className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 w-32 bg-white"
                            />
                        </div>
                    </>
                )}
                {hasActiveFilters && (
                    <button
                        type="button"
                        onClick={handleClearAllFilters}
                        className="px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-colors mb-0.5 font-medium"
                    >
                        Clear Filters
                    </button>
                )}
            </div>
        </div>
    );
};

export default CandidateFilters;
