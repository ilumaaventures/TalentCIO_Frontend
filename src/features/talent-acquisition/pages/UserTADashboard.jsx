import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Users, ThumbsUp, ThumbsDown, CheckCircle, Clock, UserCheck, Eye, FileText, Upload, Briefcase, Calendar, Filter, Search, X } from 'lucide-react';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import Skeleton from '@/components/ui/Skeleton';
import { createdDatePresetOptions } from '@/features/talent-acquisition/utils/CandidateListConstants';
import { getPresetDateRange, getCreatedDatePresetLabel } from '@/features/talent-acquisition/utils/candidateHelpers';

const UserTADashboard = ({ providedUserName }) => {
    const { userName: routeUserName } = useParams();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const itemsPerPage = 10;

    // Use the provided name (if used as embedded component) or the route param
    const userName = providedUserName || routeUserName;

    const initialStartDate = searchParams.get('startDate') || searchParams.get('dateFrom') || '';
    const initialEndDate = searchParams.get('endDate') || searchParams.get('dateTo') || '';

    const [candidates, setCandidates] = useState([]);
    const [requisitions, setRequisitions] = useState([]);
    const [activeCard, setActiveCard] = useState('requisitions'); // 'requisitions' | 'sourced' | 'interviews'
    const [reqSearchTerm, setReqSearchTerm] = useState('');
    const [summaryMetrics, setSummaryMetrics] = useState({
        total: 0,
        requisitionsWorkedOn: 0,
        interested: 0,
        inInterviews: 0,
        rejected: 0,
        onHold: 0
    });
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCandidates, setTotalCandidates] = useState(0);
    const [initialLoading, setInitialLoading] = useState(true);
    const [tableLoading, setTableLoading] = useState(false);
    const hasLoadedRef = React.useRef(false);
    const [teamMembers, setTeamMembers] = useState([]);
    const [showRecruiterMenu, setShowRecruiterMenu] = useState(false);
    const [recruiterSearch, setRecruiterSearch] = useState('');

    // Filter States
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDateFrom, setFilterDateFrom] = useState(initialStartDate);
    const [filterDateTo, setFilterDateTo] = useState(initialEndDate);
    const [datePreset, setDatePreset] = useState((initialStartDate || initialEndDate) ? 'custom' : '');
    const [showDatePresetMenu, setShowDatePresetMenu] = useState(false);
    const [filterProfile, setFilterProfile] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    // Sync date filters if URL search params change
    useEffect(() => {
        const urlFrom = searchParams.get('startDate') || searchParams.get('dateFrom') || '';
        const urlTo = searchParams.get('endDate') || searchParams.get('dateTo') || '';
        setFilterDateFrom(urlFrom);
        setFilterDateTo(urlTo);
    }, [searchParams]);

    useEffect(() => {
        api.get('/ta/analytics/global')
            .then(res => {
                const options = res.data?.data?.filterOptions;
                const members = Array.from(new Set([
                    ...(options?.pulledBys || []),
                    ...(options?.uploadedBys || [])
                ])).filter(Boolean).sort((a, b) => a.localeCompare(b));
                setTeamMembers(members);
            })
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (!showDatePresetMenu) return;
        const handleOutsideClick = (event) => {
            if (!event.target.closest('[data-user-ta-date-sort="true"]')) {
                setShowDatePresetMenu(false);
            }
        };
        document.addEventListener('click', handleOutsideClick);
        return () => document.removeEventListener('click', handleOutsideClick);
    }, [showDatePresetMenu]);

    useEffect(() => {
        if (!showRecruiterMenu) return;
        const handleOutsideClick = (event) => {
            if (!event.target.closest('[data-recruiter-dropdown="true"]')) {
                setShowRecruiterMenu(false);
            }
        };
        document.addEventListener('click', handleOutsideClick);
        return () => document.removeEventListener('click', handleOutsideClick);
    }, [showRecruiterMenu]);

    const filteredTeamMembers = useMemo(() => {
        const q = recruiterSearch.trim().toLowerCase();
        if (!q) return teamMembers;
        return teamMembers.filter((m) => String(m).toLowerCase().includes(q));
    }, [teamMembers, recruiterSearch]);

    const handleDateFilterChange = (from, to) => {
        setFilterDateFrom(from);
        setFilterDateTo(to);
        const newParams = new URLSearchParams(searchParams);
        if (from) newParams.set('startDate', from);
        else newParams.delete('startDate');
        if (to) newParams.set('endDate', to);
        else newParams.delete('endDate');
        setSearchParams(newParams, { replace: true });
    };

    const fetchUserCandidates = useCallback(async () => {
        if (hasLoadedRef.current && activeCard === 'requisitions') {
            return;
        }
        try {
            if (!hasLoadedRef.current) {
                setInitialLoading(true);
            } else {
                setTableLoading(true);
            }
            let url = `/ta/candidates/user/${encodeURIComponent(userName)}?page=${page}&limit=${itemsPerPage}`;
            if (activeCard === 'interviews') url += `&interviewOnly=true`;
            if (filterDateFrom) url += `&startDate=${encodeURIComponent(filterDateFrom)}`;
            if (filterDateTo) url += `&endDate=${encodeURIComponent(filterDateTo)}`;

            const response = await api.get(url);
            setCandidates(response.data.candidates || []);
            setRequisitions(response.data.requisitions || []);
            setSummaryMetrics(response.data.summary || {
                total: response.data.count || 0,
                requisitionsWorkedOn: 0,
                interested: 0,
                inInterviews: 0,
                rejected: 0,
                onHold: 0
            });
            setTotalPages(response.data.totalPages || 1);
            setTotalCandidates(response.data.count || 0);
            hasLoadedRef.current = true;
        } catch (error) {
            console.error('Error fetching user candidates:', error);
            toast.error('Failed to load candidate metrics for this user');
        } finally {
            setInitialLoading(false);
            setTableLoading(false);
        }
    }, [activeCard, filterDateFrom, filterDateTo, itemsPerPage, page, userName]);

    useEffect(() => {
        hasLoadedRef.current = false;
    }, [userName, filterDateFrom, filterDateTo]);

    useEffect(() => {
        setPage(1);
    }, [activeCard, userName, filterDateFrom, filterDateTo]);

    useEffect(() => {
        if (userName) {
            fetchUserCandidates();
        }
    }, [fetchUserCandidates, userName]);

    const uniqueProfiles = useMemo(() => {
        const profiles = candidates.map(c => c.hiringRequestId?.roleDetails?.title).filter(Boolean);
        return [...new Set(profiles)];
    }, [candidates]);

    // Apply Filters
    const filteredCandidates = useMemo(() => {
        return candidates.filter(candidate => {
            // Search
            const searchLower = searchTerm.toLowerCase();
            const matchesSearch = !searchTerm ||
                candidate.candidateName?.toLowerCase().includes(searchLower) ||
                candidate.email?.toLowerCase().includes(searchLower) ||
                candidate.mobile?.includes(searchTerm);

            // Profile
            const matchesProfile = !filterProfile || candidate.hiringRequestId?.roleDetails?.title === filterProfile;

            // Status (which maps to candidate.status OR candidate.decision depending on context, but user specifically asked for 'Interested' filters)
            const matchesStatus = !filterStatus
                || (filterStatus === 'Not Relevant'
                    ? ['Not Relevant', 'Not Interested'].includes(candidate.status)
                    : candidate.status === filterStatus);

            // Date Range
            let matchesDate = true;
            if (filterDateFrom || filterDateTo) {
                const dateVal = candidate.uploadedAt || candidate.createdAt;
                const dateAdded = dateVal ? new Date(dateVal).getTime() : 0;
                if (filterDateFrom) {
                    const fromTime = new Date(filterDateFrom).getTime();
                    if (dateAdded < fromTime) matchesDate = false;
                }
                if (filterDateTo) {
                    const toTime = new Date(filterDateTo).getTime();
                    // Add 24 hours to "to" date to include the whole day
                    if (dateAdded > toTime + 86400000) matchesDate = false;
                }
            }

            return matchesSearch && matchesProfile && matchesStatus && matchesDate;
        });
    }, [candidates, searchTerm, filterProfile, filterStatus, filterDateFrom, filterDateTo]);

    const filteredRequisitions = useMemo(() => {
        const q = reqSearchTerm.trim().toLowerCase();
        if (!q) return requisitions;
        return requisitions.filter((req) =>
            req.title?.toLowerCase().includes(q) ||
            req.requestId?.toLowerCase().includes(q) ||
            req.client?.toLowerCase().includes(q) ||
            req.department?.toLowerCase().includes(q)
        );
    }, [requisitions, reqSearchTerm]);

    // Calculate metrics based on FILTERED candidates
    const metrics = summaryMetrics;

    const getDecisionColor = useCallback((decision) => {
        switch (decision) {
            case 'Rejected': return 'text-red-600 font-bold';
            case 'Did Not Turn Up': return 'text-rose-600 font-bold';
            case 'On Hold': return 'text-amber-600 font-bold';
            default: return 'text-slate-600';
        }
    }, []);

    const getInterviewStatusSummary = useCallback((rounds = []) => {
        if (!rounds || rounds.length === 0) return { label: 'None', color: 'text-slate-400 bg-slate-50 border-slate-200' };

        const pending = rounds.filter(r => r.status === 'Pending' || r.status === 'Scheduled').length;
        const passed = rounds.filter(r => r.status === 'Passed').length;
        const failedRounds = rounds.filter(r => r.status === 'Failed');
        const failedCount = failedRounds.length;
        const total = rounds.length;

        if (failedCount > 0) {
            const failedNames = failedRounds.map(r => r.levelName).join(', ');
            return { label: `Failed: ${failedNames}`, color: 'text-red-700 bg-red-50 border-red-200' };
        }
        if (pending > 0) return { label: `${passed}/${total} Completed`, color: 'text-amber-700 bg-amber-50 border-amber-200' };
        if (passed === total) return { label: 'All Passed', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };

        return { label: 'In Progress', color: 'text-blue-700 bg-blue-50 border-blue-200' };
    }, []);

    if (initialLoading) {
        return (
            <div className="p-6 max-w-7xl mx-auto space-y-6 animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4 mb-6"></div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="h-24 bg-slate-200 rounded"></div>
                    ))}
                </div>
                <div className="h-64 bg-slate-200 rounded mt-6"></div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-none px-3 py-3 md:px-4 md:py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                    >
                        <ArrowLeft size={16} />
                    </button>
                    <div>
                        <h1 className="text-lg font-bold text-slate-800 leading-tight">
                            {String(userName || '').trim().split(/\s+/)[0] || userName}'s Performance Tracer
                        </h1>
                        <p className="text-xs text-slate-500">Recruiter performance metrics, requisitions worked on, and candidate dossier for {userName}</p>
                    </div>
                </div>

                {teamMembers.length > 0 && (
                    <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Switch Recruiter:</span>
                        <div className="relative" data-recruiter-dropdown="true">
                            <button
                                type="button"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    setShowRecruiterMenu((prev) => !prev);
                                }}
                                className="flex items-center justify-between gap-2 min-w-[190px] max-w-[240px] bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                            >
                                <span className="truncate">{userName}</span>
                                <svg className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${showRecruiterMenu ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.51a.75.75 0 01-1.08 0l-4.25-4.51a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                                </svg>
                            </button>

                            {showRecruiterMenu && (
                                <div
                                    className="absolute right-0 top-9 z-40 w-64 rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-200/70 overflow-hidden"
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    <div className="p-2 border-b border-slate-100 bg-slate-50/70">
                                        <div className="relative">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 size-3.5" />
                                            <input
                                                type="text"
                                                autoFocus
                                                placeholder="Search recruiter..."
                                                value={recruiterSearch}
                                                onChange={(e) => setRecruiterSearch(e.target.value)}
                                                className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            {recruiterSearch && (
                                                <button
                                                    type="button"
                                                    onClick={() => setRecruiterSearch('')}
                                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                                >
                                                    <X size={12} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="max-h-64 overflow-y-auto p-1">
                                        {filteredTeamMembers.length === 0 ? (
                                            <div className="px-3 py-4 text-center text-xs text-slate-400">
                                                No recruiters found
                                            </div>
                                        ) : (
                                            filteredTeamMembers.map((m) => {
                                                const isActive = m === userName;
                                                return (
                                                    <button
                                                        key={m}
                                                        type="button"
                                                        onClick={() => {
                                                            const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
                                                            setShowRecruiterMenu(false);
                                                            setRecruiterSearch('');
                                                            navigate(`/ta/user-dashboard/${encodeURIComponent(m)}${qs}`);
                                                        }}
                                                        className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs transition ${isActive
                                                            ? 'bg-indigo-50 text-indigo-700 font-semibold'
                                                            : 'text-slate-700 hover:bg-slate-50'
                                                            }`}
                                                    >
                                                        <span className="truncate">{m}</span>
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Date Filter & Scope Bar */}
            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex flex-col md:flex-row items-start md:items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2">
                    <div className="p-1 bg-indigo-50 text-indigo-600 rounded-md">
                        <Calendar size={14} />
                    </div>
                    <div>
                        <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-800">Sourcing Date Period</span>
                            {(filterDateFrom || filterDateTo) && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    Date Filter Active
                                </span>
                            )}
                        </div>
                        <p className="text-[10px] text-slate-500">Filter metrics, requisitions, and candidate dossier for this date range</p>
                    </div>
                </div>

                <div className="relative w-full md:w-auto" data-user-ta-date-sort="true">
                    <button
                        type="button"
                        onClick={(event) => {
                            event.stopPropagation();
                            setShowDatePresetMenu((prev) => !prev);
                        }}
                        className={`flex items-center justify-between gap-2 min-w-[140px] rounded-lg border bg-white px-3 py-1.5 text-xs font-medium shadow-2xs outline-none transition focus:ring-2 focus:ring-indigo-500 ${datePreset
                            ? 'border-indigo-200 text-indigo-700'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                    >
                        <span className="truncate">{getCreatedDatePresetLabel(datePreset)}</span>
                        <svg className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${showDatePresetMenu ? 'rotate-180' : ''}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                            <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.51a.75.75 0 01-1.08 0l-4.25-4.51a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                        </svg>
                    </button>

                    {showDatePresetMenu && (
                        <div
                            className={`absolute right-0 top-10 z-30 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-200/70 ${datePreset === 'custom'
                                ? 'w-[min(17.5rem,calc(100vw-2rem))]'
                                : 'w-44'
                                }`}
                            onClick={(event) => event.stopPropagation()}
                        >
                            <div className="mb-1.5 px-2.5 pt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                Sort
                            </div>
                            {createdDatePresetOptions.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => {
                                        if (option.value === 'custom') {
                                            setDatePreset('custom');
                                            return;
                                        }
                                        const range = getPresetDateRange(option.value);
                                        setDatePreset(option.value);
                                        handleDateFilterChange(range.startDate, range.endDate);
                                        setShowDatePresetMenu(false);
                                    }}
                                    className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${datePreset === option.value
                                        ? 'bg-indigo-50 text-indigo-700'
                                        : 'text-slate-600 hover:bg-slate-50'
                                        }`}
                                >
                                    {option.label}
                                </button>
                            ))}
                            {datePreset === 'custom' && (
                                <div className="mt-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                                    <div className="grid grid-cols-1 gap-2.5">
                                        <div className="min-w-0">
                                            <label className="mb-1 block text-[10px] font-semibold text-slate-500">From</label>
                                            <input
                                                type="date"
                                                value={filterDateFrom}
                                                onChange={(e) => {
                                                    setDatePreset('custom');
                                                    handleDateFilterChange(e.target.value, filterDateTo);
                                                }}
                                                max={filterDateTo || undefined}
                                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none transition focus:ring-2 focus:ring-indigo-500"
                                            />
                                        </div>
                                        <div className="min-w-0">
                                            <label className="mb-1 block text-[10px] font-semibold text-slate-500">To</label>
                                            <input
                                                type="date"
                                                value={filterDateTo}
                                                onChange={(e) => {
                                                    setDatePreset('custom');
                                                    handleDateFilterChange(filterDateFrom, e.target.value);
                                                }}
                                                min={filterDateFrom || undefined}
                                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none transition focus:ring-2 focus:ring-indigo-500"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                            {(datePreset || filterDateFrom || filterDateTo) && (
                                <>
                                    <div className="my-1.5 border-t border-slate-100" />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDatePreset('');
                                            handleDateFilterChange('', '');
                                            setShowDatePresetMenu(false);
                                        }}
                                        className="flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                                    >
                                        Clear
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                    type="button"
                    onClick={() => setActiveCard('requisitions')}
                    className={`text-left bg-white border-t border-x border-slate-200 border-b-[3px] border-b-indigo-500 shadow-2xs px-3.5 py-2.5 rounded-lg relative overflow-hidden group cursor-pointer transition-all hover:bg-slate-50/80 active:scale-[0.99] ${activeCard === 'requisitions' ? 'ring-2 ring-indigo-500/40 bg-indigo-50/20' : ''}`}
                >
                    <span className="block text-xl font-semibold text-slate-800 leading-tight mb-0.5 relative z-10">{summaryMetrics.requisitionsWorkedOn || requisitions.length || uniqueProfiles.length}</span>
                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">Requisitions Worked On</span>
                    <Briefcase className="absolute -right-1 top-1/2 -translate-y-1/2 text-indigo-600 opacity-5 size-11 group-hover:opacity-10 transition-opacity" />
                </button>
                <button
                    type="button"
                    onClick={() => { setActiveCard('sourced'); setPage(1); }}
                    className={`text-left bg-white border-t border-x border-slate-200 border-b-[3px] border-b-purple-500 shadow-2xs px-3.5 py-2.5 rounded-lg relative overflow-hidden group cursor-pointer transition-all hover:bg-slate-50/80 active:scale-[0.99] ${activeCard === 'sourced' ? 'ring-2 ring-purple-500/40 bg-purple-50/20' : ''}`}
                >
                    <span className="block text-xl font-semibold text-slate-800 leading-tight mb-0.5 relative z-10">{metrics.total}</span>
                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">Total Sourced</span>
                    <Users className="absolute -right-1 top-1/2 -translate-y-1/2 text-purple-600 opacity-5 size-11 group-hover:opacity-10 transition-opacity" />
                </button>
                <button
                    type="button"
                    onClick={() => { setActiveCard('interviews'); setPage(1); }}
                    className={`text-left bg-white border-t border-x border-slate-200 border-b-[3px] border-b-amber-500 shadow-2xs px-3.5 py-2.5 rounded-lg relative overflow-hidden group cursor-pointer transition-all hover:bg-slate-50/80 active:scale-[0.99] ${activeCard === 'interviews' ? 'ring-2 ring-amber-500/40 bg-amber-50/20' : ''}`}
                >
                    <span className="block text-xl font-semibold text-slate-800 leading-tight mb-0.5 relative z-10">{metrics.inInterviews}</span>
                    <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wide relative z-10">Interview Scheduled</span>
                    <UserCheck className="absolute -right-1 top-1/2 -translate-y-1/2 text-amber-600 opacity-5 size-11 group-hover:opacity-10 transition-opacity" />
                </button>
            </div>

            {activeCard === 'requisitions' ? (
                <div className="bg-white rounded-xl border border-slate-200 shadow-2xs">
                    <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 rounded-t-xl flex justify-between items-center sm:flex-row flex-col gap-2">
                        <h2 className="text-sm font-semibold text-slate-800">Requisitions Worked On</h2>
                        <div className="relative w-full sm:w-60">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 size-3.5" />
                            <input
                                type="text"
                                placeholder="Search requisitions..."
                                value={reqSearchTerm}
                                onChange={(e) => setReqSearchTerm(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all bg-white"
                            />
                        </div>
                    </div>

                    {filteredRequisitions.length === 0 ? (
                        <div className="p-8 text-center flex flex-col items-center">
                            <Briefcase className="text-slate-300 mb-3" size={36} />
                            <h3 className="text-sm font-semibold text-slate-700 mb-1">No Requisitions Found</h3>
                            <p className="text-xs text-slate-500">No requisitions match the current search or date range.</p>
                        </div>
                    ) : (
                        <div className="w-full overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-white border-b border-slate-200">
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Requisition</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Total Sourced</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Relevant Candidates</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Interview Scheduled</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Profile Shared</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRequisitions.map((req) => (
                                        <tr key={req._id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-2.5">
                                                <div className="flex flex-col">
                                                    <span className="font-semibold text-slate-800 text-xs">{req.title}</span>
                                                    <span className="text-[10px] text-slate-500 font-medium">{req.requestId}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5 text-center">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                                    {req.candidatesCount}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 text-center">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    {req.relevantCount ?? 0}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 text-center">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                                    {req.inInterviewsCount}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 text-center">
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                                    {req.profileSharedCount ?? 0}
                                                </span>
                                            </td>
                                            <td className="px-4 py-2.5 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const returnTo = `/ta/user-dashboard/${encodeURIComponent(userName)}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`;
                                                        navigate(`/ta/view/${req._id}?tab=applications&uploadedBy=${encodeURIComponent(userName)}&returnTo=${encodeURIComponent(returnTo)}`);
                                                    }}
                                                    className="p-1 text-indigo-600 hover:bg-indigo-50 focus:ring-2 focus:ring-indigo-100 rounded-md transition-colors"
                                                    title="View Requisition"
                                                >
                                                    <Eye size={15} />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs">
                <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 rounded-t-xl flex justify-between items-center sm:flex-row flex-col gap-2">
                    <h2 className="text-sm font-semibold text-slate-800">
                        {activeCard === 'interviews' ? 'Interview Scheduled Candidates' : 'Sourced Candidates'}
                    </h2>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <div className="relative flex-grow sm:w-60">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 size-3.5" />
                            <input
                                type="text"
                                placeholder="Search candidates..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
                            />
                        </div>
                        <button
                            onClick={() => setShowFilters(!showFilters)}
                            className={`p-1.5 rounded-lg border transition-all ${showFilters || filterProfile || filterStatus || filterDateFrom || filterDateTo
                                ? 'bg-blue-50 border-blue-200 text-blue-700'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                            title="Toggle Filters"
                        >
                            <Filter size={15} />
                        </button>
                    </div>
                </div>

                {/* Filters Section */}
                {showFilters && (
                    <div className="p-4 border-b border-slate-100 bg-slate-50/50 animate-fade-in-down">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Filter Candidates</h3>
                            {(filterProfile || filterStatus || filterDateFrom || filterDateTo) && (
                                <button
                                    onClick={() => {
                                        setFilterProfile('');
                                        setFilterStatus('');
                                        handleDateFilterChange('', '');
                                    }}
                                    className="text-[11px] font-semibold text-red-600 hover:text-red-700 flex items-center gap-1"
                                >
                                    <X size={12} /> Clear All
                                </button>
                            )}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">Job Profile</label>
                                <select
                                    value={filterProfile}
                                    onChange={(e) => setFilterProfile(e.target.value)}
                                    className="w-full p-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 bg-white"
                                >
                                    <option value="">All Profiles</option>
                                    {uniqueProfiles.map(p => (
                                        <option key={p} value={p}>{p}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">Status</label>
                                <select
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                    className="w-full p-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 bg-white"
                                >
                                    <option value="">All Statuses</option>
                                    <option value="Interested">Relevant</option>
                                    <option value="Not Relevant">Not Relevant</option>
                                    <option value="Not Picking">Not Picking</option>
                                    <option value="High expectation">High expectation</option>
                                    <option value="Long Notice period">Long Notice period</option>
                                    <option value="Location Not suitable">Location Not suitable</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">Date From</label>
                                <input
                                    type="date"
                                    value={filterDateFrom}
                                    onChange={(e) => handleDateFilterChange(e.target.value, filterDateTo)}
                                    className="w-full p-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">Date To</label>
                                <input
                                    type="date"
                                    value={filterDateTo}
                                    onChange={(e) => handleDateFilterChange(filterDateFrom, e.target.value)}
                                    className="w-full p-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500 bg-white"
                                />
                            </div>
                        </div>
                    </div>
                )}

                {filteredCandidates.length === 0 ? (
                    <div className="p-12 text-center flex flex-col items-center">
                        <Upload className="text-slate-300 mb-4" size={48} />
                        <h3 className="text-lg font-semibold text-slate-700 mb-2">No Candidates Found</h3>
                        <p className="text-slate-500">No candidates match the current filters or none have been sourced yet.</p>
                    </div>
                ) : (
                    <div className="w-full overflow-x-auto">
                        <div className={`min-w-[1000px] transition-opacity duration-150 ${tableLoading ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-white border-b border-slate-200">
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Candidate</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Experience</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Interviews</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Decision</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Hiring Request</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Date</th>
                                        <th className="px-4 py-2.5 text-[10px] font-semibold text-slate-500 uppercase tracking-wider text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredCandidates.map(candidate => (
                                        <tr key={candidate._id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-2.5 align-top">
                                                <div className="flex flex-col">
                                                    <span className="font-semibold text-slate-800 text-xs">
                                                        {candidate.candidateName}
                                                    </span>
                                                    <span className="text-slate-500 text-[11px]">{candidate.email}</span>
                                                    <span className="text-slate-500 text-[11px] mt-0.5">{candidate.mobile}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5 align-top">
                                                <span className="text-xs font-semibold text-slate-700">{candidate.totalExperience} yrs</span>
                                            </td>
                                            <td className="px-4 py-2.5 align-top">
                                                {(() => {
                                                    const summary = getInterviewStatusSummary(candidate.interviewRounds);
                                                    const rounds = candidate.interviewRounds || [];
                                                    const hasFailed = rounds.some(r => r.status === 'Failed');
                                                    const ratedRounds = rounds.filter(r => r.rating && r.rating > 0);
                                                    let avgRating = null;

                                                    if (!hasFailed && ratedRounds.length > 0) {
                                                        const total = ratedRounds.reduce((acc, curr) => acc + curr.rating, 0);
                                                        let calculatedAvg = total / ratedRounds.length;
                                                        avgRating = Number.isInteger(calculatedAvg) ? calculatedAvg.toString() : calculatedAvg.toFixed(1);
                                                    }

                                                    return (
                                                        <div className="flex flex-col gap-1.5 items-start">
                                                            <span className={`px-2 py-0.5 border rounded-md text-[10px] font-bold tracking-wide ${summary.color}`}>
                                                                {summary.label}
                                                            </span>
                                                            <div className="flex flex-col gap-1">
                                                                <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap leading-tight">
                                                                    {candidate.interviewRounds?.length || 0} rounds total
                                                                </span>
                                                                {(() => {
                                                                    const activeRounds = (candidate.interviewRounds || []).filter(r => r.scheduledDate || r.evaluatedAt);
                                                                    if (activeRounds.length > 0) {
                                                                        const scheduledRound = activeRounds.find(r => ['Pending', 'Scheduled'].includes(r.status));
                                                                        const displayRound = scheduledRound || activeRounds[activeRounds.length - 1];
                                                                        const dateVal = displayRound.scheduledDate || displayRound.evaluatedAt;
                                                                        const formatted = dateVal ? format(new Date(dateVal), 'dd-MMM-yyyy') : '';
                                                                        if (formatted) {
                                                                            return (
                                                                                <span className="text-[10px] text-slate-600 font-semibold mt-0.5 whitespace-nowrap bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200" title={`${displayRound.levelName || 'Interview'} Date`}>
                                                                                    {formatted}
                                                                                </span>
                                                                            );
                                                                        }
                                                                    }
                                                                    return null;
                                                                })()}
                                                                {avgRating && (
                                                                    <span className="text-[11px] font-bold text-amber-600 flex items-center gap-1 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 self-start">
                                                                        ⭐ {avgRating}/10
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )
                                                })()}
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <span className={`text-[12px] ${getDecisionColor(candidate.decision || 'None')}`}>
                                                    {candidate.decision || 'None'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <div className="flex flex-col max-w-[150px]">
                                                    <span className="text-[12px] font-bold text-slate-700 truncate" title={candidate.hiringRequestId?.roleDetails?.title}>
                                                        {candidate.hiringRequestId?.roleDetails?.title || 'Unknown Role'}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500 font-medium tracking-wide">
                                                        {candidate.hiringRequestId?.requestId || '-'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 align-top">
                                                <div className="flex flex-col text-[12px] text-slate-500 font-medium">
                                                    <span>{format(new Date(candidate.uploadedAt), 'MMM dd, yyyy')}</span>
                                                    <span className="text-[11px]">{format(new Date(candidate.uploadedAt), 'hh:mm a')}</span>
                                                </div>
                                            </td>
                                            <td className="px-5 py-4 align-top text-center">
                                                <div className="flex items-center justify-center gap-2">
                                                    <button
                                                        onClick={() => navigate(`/ta/hiring-request/${candidate.hiringRequestId?._id || candidate.hiringRequestId}/candidate/${candidate._id}/view`)}
                                                        className="p-1.5 text-blue-600 hover:bg-blue-50 focus:ring-2 focus:ring-blue-100 rounded-lg transition-colors"
                                                        title="View Candidate"
                                                    >
                                                        <Eye size={18} />
                                                    </button>
                                                    {candidate.resumeUrl && (
                                                        <a
                                                            href={candidate.resumeUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="p-1.5 text-slate-500 hover:bg-slate-100 focus:ring-2 focus:ring-slate-200 rounded-lg transition-colors"
                                                            title="View Resume"
                                                        >
                                                            <FileText size={18} />
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {totalCandidates > 0 && (
                    <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-sm text-slate-500">
                            Showing page <span className="font-semibold text-slate-700">{page}</span> of <span className="font-semibold text-slate-700">{totalPages}</span>
                            {' '}for <span className="font-semibold text-slate-700">{totalCandidates}</span> sourced candidates
                        </div>
                        {totalPages > 1 && (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                                    disabled={page === 1 || tableLoading}
                                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    Previous
                                </button>
                                <span className="rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-700">
                                    {page}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                                    disabled={page === totalPages || tableLoading}
                                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    Next
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
            )}
        </div>
    );
};

export default UserTADashboard;
