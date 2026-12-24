import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeft, TrendingUp, Users, UserCheck, PieChart as PieIcon,
    BarChart3, RefreshCw, Briefcase, Filter, Calendar,
    Search, CheckSquare, Clock, AlertCircle, Inbox,
    ChevronDown, ExternalLink, Award, PlayCircle, Globe,
    Check, X
} from 'lucide-react';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import {
    PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
    LineChart, Line, ComposedChart, Area, Funnel, FunnelChart, LabelList
} from 'recharts';
import Skeleton from '@/components/ui/Skeleton';
import { useAuth } from '@/features/auth/context/AuthContext';

const COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#f43f5e', '#10b981', '#f59e0b', '#64748b'];

const SearchableFilterSelect = ({
    label,
    icon,
    value,
    onChange,
    allLabel = 'All',
    options = [],
    placeholder = 'Search...',
    align = 'left'
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const dropdownRef = useRef(null);
    const searchInputRef = useRef(null);

    // Normalize options into { label, value, shortLabel }
    const normalizedOptions = useMemo(() => {
        return (options || []).map(opt => {
            if (typeof opt === 'string') {
                return { label: opt, value: opt, shortLabel: opt };
            }
            if (opt && typeof opt === 'object') {
                if (opt.title !== undefined) {
                    const clientStr = opt.client ? `(${opt.client})` : '';
                    const statusStr = opt.status === 'Closed' ? 'Legacy' : 'Active';
                    const dateStr = opt.createdAt ? new Date(opt.createdAt).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }) : '';
                    const fullLabel = `${opt.title} ${clientStr} - ${statusStr} (${dateStr})`.trim();
                    return {
                        label: fullLabel,
                        value: opt._id || opt.id,
                        shortLabel: opt.title
                    };
                }
                return {
                    label: opt.label || opt.name || String(opt.value),
                    value: opt.value !== undefined ? opt.value : opt._id,
                    shortLabel: opt.label || opt.name
                };
            }
            return { label: String(opt), value: String(opt), shortLabel: String(opt) };
        });
    }, [options]);

    // Normalize selected values into string array
    const selectedValues = useMemo(() => {
        if (Array.isArray(value)) return value.map(v => String(v));
        if (value !== undefined && value !== null && String(value) !== '') return [String(value)];
        return [];
    }, [value]);

    // Currently selected items & display label
    const selectedItems = useMemo(() => {
        const selectedSet = new Set(selectedValues);
        return normalizedOptions.filter(o => selectedSet.has(String(o.value)));
    }, [normalizedOptions, selectedValues]);

    const hasSelection = selectedValues.length > 0;
    const displayLabel = selectedValues.length === 0
        ? allLabel
        : selectedValues.length === 1
            ? (selectedItems[0]?.shortLabel || selectedItems[0]?.label || selectedValues[0])
            : `${selectedValues.length} Selected`;
    const tooltipText = selectedValues.length > 0
        ? selectedItems.map(i => i.label).join(', ')
        : allLabel;

    const toggleOption = (optValue) => {
        const strVal = String(optValue);
        const exists = selectedValues.includes(strVal);
        const next = exists
            ? selectedValues.filter(v => v !== strVal)
            : [...selectedValues, strVal];
        onChange(next);
    };

    // Filter options by search term
    const filteredOptions = useMemo(() => {
        if (!searchTerm.trim()) return normalizedOptions;
        const term = searchTerm.toLowerCase().trim();
        return normalizedOptions.filter(o => o.label.toLowerCase().includes(term));
    }, [normalizedOptions, searchTerm]);

    // Close when clicking outside or pressing Escape
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setIsOpen(false);
        };
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('keydown', handleKeyDown);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    // Auto-focus search input when opened
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                setSearchTerm('');
                searchInputRef.current?.focus();
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    return (
        <div className={`relative ${isOpen ? 'z-50' : 'z-10'}`} ref={dropdownRef}>
            <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block px-1 truncate">
                {label}
            </label>
            <div className="relative">
                <button
                    type="button"
                    onClick={() => setIsOpen(prev => !prev)}
                    className={`w-full flex items-center justify-between pl-8 pr-7 py-2 rounded-xl text-[11px] font-bold transition-all text-left truncate border ${
                        isOpen || hasSelection
                            ? 'bg-white border-indigo-500 shadow-sm text-slate-800 ring-2 ring-indigo-50'
                            : 'bg-slate-50 border-transparent hover:bg-white hover:border-slate-200 text-slate-700'
                    }`}
                    title={tooltipText}
                >
                    <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                        {React.cloneElement(icon, { size: 13 })}
                    </div>
                    <span className="truncate">{displayLabel}</span>
                </button>
                {hasSelection ? (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onChange([]);
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded hover:bg-slate-100 transition-colors z-10"
                        title={`Clear ${label}`}
                    >
                        <X size={12} />
                    </button>
                ) : (
                    <ChevronDown
                        className={`absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 transition-transform duration-200 pointer-events-none ${
                            isOpen ? 'rotate-180 text-indigo-600' : ''
                        }`}
                        size={13}
                    />
                )}
            </div>

            {isOpen && (
                <div
                    className={`absolute top-full mt-1.5 w-72 max-w-[90vw] bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 p-2 animate-in fade-in zoom-in-95 duration-150 ${
                        align === 'right' ? 'right-0' : 'left-0'
                    }`}
                >
                    {/* Search Input Box */}
                    <div className="relative mb-2">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={placeholder}
                            className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-indigo-500 focus:outline-none rounded-xl text-xs font-medium text-slate-700 transition-all placeholder:text-slate-400"
                            onClick={(e) => e.stopPropagation()}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded"
                            >
                                <X size={12} />
                            </button>
                        )}
                    </div>

                    {/* Options List */}
                    <div className="max-h-56 overflow-y-auto space-y-0.5 scrollbar-thin">
                        <button
                            type="button"
                            onClick={() => onChange([])}
                            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors text-left ${
                                !hasSelection
                                    ? 'bg-indigo-50 text-indigo-600 font-bold'
                                    : 'text-slate-600 hover:bg-slate-50'
                            }`}
                        >
                            <span>{allLabel}</span>
                            {!hasSelection && <Check size={13} className="text-indigo-600 shrink-0" />}
                        </button>

                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((opt) => {
                                const isSelected = selectedValues.includes(String(opt.value));
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => toggleOption(opt.value)}
                                        className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors text-left group ${
                                            isSelected
                                                ? 'bg-indigo-50/80 text-indigo-700 font-bold'
                                                : 'text-slate-600 hover:bg-slate-50'
                                        }`}
                                        title={opt.label}
                                    >
                                        <span
                                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                                isSelected
                                                    ? 'bg-indigo-600 border-indigo-600 text-white'
                                                    : 'bg-white border-slate-300 group-hover:border-indigo-400'
                                            }`}
                                        >
                                            {isSelected && <Check size={11} strokeWidth={3} />}
                                        </span>
                                        <span className="truncate flex-1">{opt.label}</span>
                                    </button>
                                );
                            })
                        ) : (
                            <div className="py-4 text-center text-xs text-slate-400 font-medium">
                                No matching options
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-white p-4 border border-slate-200 shadow-xl rounded-2xl">
                <p className="text-xs font-bold text-slate-800 mb-2">{label}</p>
                {payload.map((entry, index) => (
                    <div key={index} className="flex items-center gap-2 text-xs py-1">
                        <div className="size-2 rounded-full" style={{ backgroundColor: entry.color }}></div>
                        <span className="text-slate-500">{entry.name}:</span>
                        <span className="font-bold text-slate-800">{entry.value}</span>
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

const GlobalTADashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState(null);
    const [showFilters, setShowFilters] = useState(true);

    // Filters
    const [filters, setFilters] = useState({
        client: [],
        department: [],
        position: [],
        pulledBy: [],
        uploadedBy: [],
        calledBy: [],
        startDate: '',
        endDate: '',
        phase: 'all',
        requisitionId: []
    });

    const hasGlobalAnalyticsAccess = user?.roles?.includes('Admin')
        || user?.permissions?.includes('ta.analytics.global')
        || user?.permissions?.includes('*');
    const dashboardTitle = hasGlobalAnalyticsAccess ? 'Global Talent Acquisition Analytics' : 'Assigned Requisition Analytics';
    const dashboardSubtitle = hasGlobalAnalyticsAccess ? 'Enterprise Recruitment Intelligence' : 'Performance across requisitions assigned to you';

    const fetchAnalytics = useCallback(async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            Object.keys(filters).forEach(key => {
                const val = filters[key];
                if (Array.isArray(val)) {
                    val.forEach(item => {
                        if (item !== undefined && item !== null && String(item).trim() !== '') {
                            params.append(key, item);
                        }
                    });
                } else if (val) {
                    params.append(key, val);
                }
            });

            const response = await api.get(`/ta/analytics/global?${params.toString()}`);
            setData(response.data.data);
        } catch (error) {
            console.error('Error fetching global analytics:', error);
            toast.error('Failed to load global analysis data');
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        const timeout = setTimeout(() => {
            fetchAnalytics();
        }, 500);
        return () => clearTimeout(timeout);
    }, [fetchAnalytics]);

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setFilters(prev => ({ ...prev, [name]: value }));
    };

    const resetFilters = () => {
        setFilters({
            client: [],
            department: [],
            position: [],
            pulledBy: [],
            uploadedBy: [],
            calledBy: [],
            startDate: '',
            endDate: '',
            phase: 'all',
            requisitionId: []
        });
    };

    const getUserDashboardUrl = (targetUserName) => {
        const params = new URLSearchParams();
        if (filters.startDate) params.set('startDate', filters.startDate);
        if (filters.endDate) params.set('endDate', filters.endDate);
        const queryString = params.toString() ? `?${params.toString()}` : '';
        return `/ta/user-dashboard/${encodeURIComponent(targetUserName)}${queryString}`;
    };

    if (loading && !data) {
        return (
            <div className="min-h-screen bg-slate-50 p-6 space-y-6">
                <div className="flex justify-between items-center">
                    <div className="h-8 bg-slate-200 rounded w-1/4 animate-pulse"></div>
                    <div className="h-10 bg-slate-200 rounded w-32 animate-pulse"></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                    {[...Array(10)].map((_, i) => (
                        <div key={i} className="h-32 bg-white rounded-2xl border border-slate-200 animate-pulse"></div>
                    ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="h-100 bg-white rounded-2xl border border-slate-200 animate-pulse"></div>
                    <div className="h-100 bg-white rounded-2xl border border-slate-200 animate-pulse"></div>
                </div>
            </div>
        );
    }

    const {
        topMetrics, pipelineDistribution, recruitmentFunnel,
        departmentAnalysis, sourcingPerformance,
        positionPerformance, timeMetrics, sourceAnalysis, monthlyTrend,
        filterOptions, // New: dynamic options for dropdowns
        publicAppBreakdown, publicSourceAnalysis
    } = data || {};

    return (
        <div className="min-h-screen bg-[#f8fafc] pb-24">
            {/* Header Area */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm">
                <div className="max-w-[1680px] w-full mx-auto px-6 py-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={() => navigate(-1)}
                                className="p-2.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
                            >
                                <ArrowLeft size={20} />
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                                    <TrendingUp className="text-indigo-600" size={24} />
                                    {dashboardTitle}
                                </h1>
                                <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">{dashboardSubtitle}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Phase Switcher */}
                            <div className="flex bg-slate-100 p-1 rounded-xl mr-2">
                                {['all', '1', '2', '3'].map((p) => (
                                    <button
                                        key={p}
                                        onClick={() => setFilters(prev => ({ ...prev, phase: p }))}
                                        className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all ${filters.phase === p
                                            ? 'bg-white text-indigo-600 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-700'
                                            }`}
                                    >
                                        {p === 'all' ? 'Global' : `Phase ${p}`}
                                    </button>
                                ))}
                            </div>

                            <button
                                onClick={() => setShowFilters(!showFilters)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all text-sm font-bold ${showFilters ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
                            >
                                <Filter size={16} />
                                {showFilters ? 'Hide Filters' : 'Show Filters'}
                            </button>
                            <button
                                onClick={fetchAnalytics}
                                className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all border border-transparent hover:border-indigo-100 group shadow-sm bg-white"
                                title="Refresh Data"
                            >
                                <RefreshCw size={18} className={`${loading ? 'animate-spin' : 'group-active:rotate-180 transition-transform'}`} />
                            </button>
                        </div>
                    </div>

                    {/* Dynamic Filter Bar */}
                    {showFilters && (
                        <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-9 gap-3 animate-in slide-in-from-top-2 duration-300">
                            <SearchableFilterSelect
                                label="Client"
                                icon={<Briefcase />}
                                value={filters.client}
                                onChange={(val) => setFilters(prev => ({ ...prev, client: val }))}
                                allLabel="All Clients"
                                options={filterOptions?.clients}
                                placeholder="Search clients..."
                            />

                            <SearchableFilterSelect
                                label="Department"
                                icon={<Inbox />}
                                value={filters.department}
                                onChange={(val) => setFilters(prev => ({ ...prev, department: val }))}
                                allLabel="All Departments"
                                options={filterOptions?.departments}
                                placeholder="Search departments..."
                            />

                            <SearchableFilterSelect
                                label="Position"
                                icon={<Search />}
                                value={filters.position}
                                onChange={(val) => setFilters(prev => ({ ...prev, position: val }))}
                                allLabel="All Roles"
                                options={filterOptions?.positions}
                                placeholder="Search roles..."
                            />

                            <SearchableFilterSelect
                                label="Pulled By"
                                icon={<Users />}
                                value={filters.pulledBy}
                                onChange={(val) => setFilters(prev => ({ ...prev, pulledBy: val }))}
                                allLabel="All Pulled By"
                                options={filterOptions?.pulledBys}
                                placeholder="Search sourcers..."
                            />

                            <SearchableFilterSelect
                                label="Uploaded By"
                                icon={<Users />}
                                value={filters.uploadedBy}
                                onChange={(val) => setFilters(prev => ({ ...prev, uploadedBy: val }))}
                                allLabel="All Uploaded By"
                                options={filterOptions?.uploadedBys}
                                placeholder="Search uploaders..."
                            />

                            <SearchableFilterSelect
                                label="Called By"
                                icon={<Users />}
                                value={filters.calledBy}
                                onChange={(val) => setFilters(prev => ({ ...prev, calledBy: val }))}
                                allLabel="All Called By"
                                options={filterOptions?.calledBys}
                                placeholder="Search callers..."
                                align="right"
                            />

                            <SearchableFilterSelect
                                label="Req / Version"
                                icon={<Briefcase />}
                                value={filters.requisitionId}
                                onChange={(val) => setFilters(prev => ({ ...prev, requisitionId: val }))}
                                allLabel="All Versions"
                                options={filterOptions?.requisitions}
                                placeholder="Search requisitions..."
                                align="right"
                            />

                            <div className="relative col-span-2 lg:col-span-1 grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block px-1">From</label>
                                    <input
                                        type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange}
                                        className="w-full px-2 py-2 bg-slate-50 border-transparent focus:bg-white focus:border-indigo-500 rounded-xl text-[11px] font-bold transition-all"
                                    />
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase mb-1 block px-1">To</label>
                                    <input
                                        type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange}
                                        className="w-full px-2 py-2 bg-slate-50 border-transparent focus:bg-white focus:border-indigo-500 rounded-xl text-[11px] font-bold transition-all"
                                    />
                                </div>
                            </div>
                            <div className="flex items-end pb-0.5">
                                <button
                                    onClick={resetFilters}
                                    className="w-full py-2 text-xs font-extrabold text-slate-500 hover:text-indigo-600 transition-colors uppercase tracking-widest"
                                >
                                    Reset
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>


            <div className="max-w-[1680px] w-full mx-auto px-6 py-8 space-y-8">

                {/* Active User Performance Tracer Banner */}
                {(filters.pulledBy || filters.uploadedBy) && (
                    <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-xl px-3.5 py-2 flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-xs animate-fade-in-down">
                        <div className="flex items-center gap-2.5">
                            <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                                {(filters.pulledBy || filters.uploadedBy).charAt(0).toUpperCase()}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wide flex items-center gap-1">
                                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    Recruiter Tracer:
                                </span>
                                <span className="text-xs font-bold text-slate-800">
                                    {filters.pulledBy || filters.uploadedBy}
                                </span>
                                <span className="text-[11px] text-slate-500 hidden md:inline">
                                    • Metrics and positions reflect this recruiter's work
                                </span>
                            </div>
                        </div>
                        <button
                            onClick={() => navigate(getUserDashboardUrl(filters.pulledBy || filters.uploadedBy))}
                            className="flex items-center gap-1.5 px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg shadow-xs transition-colors whitespace-nowrap self-end sm:self-auto"
                        >
                            <span>Open Candidate Dossier</span>
                            <ExternalLink size={12} />
                        </button>
                    </div>
                )}

                {/* 1. TOP METRICS CARDS */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                    <KpiCard label="Total Requisitions" val={topMetrics?.totalReqs} icon={<Briefcase />} color="indigo" />
                    <KpiCard label="Positions Open" val={topMetrics?.totalOpenPositions} icon={<TrendingUp />} color="emerald" />
                    <KpiCard
                        label={filters.phase === '1' ? "Total Sourced" : filters.phase === '2' ? "Pool from Ph 1" : filters.phase === '3' ? "Pool from Ph 2" : "Total Sourced"}
                        val={topMetrics?.totalSourced}
                        icon={<Users />}
                        color="blue"
                    />
                    <KpiCard label="Interviews Scheduled" val={topMetrics?.interviewsScheduled} icon={<Calendar />} color="purple" />
                    <KpiCard label="Offers Released" val={topMetrics?.offersReleased} icon={<Award />} color="amber" />
                    <KpiCard label="Total Joined" val={topMetrics?.totalJoined} icon={<UserCheck />} color="pink" />
                    <KpiCard label="Offer Acceptance Rate" val={`${topMetrics?.offerAcceptanceRate}%`} icon={<CheckSquare />} color="cyan" />
                    <KpiCard
                        label={filters.phase === 'all' ? "Joining Conv. Rate" : "Progression Rate"}
                        val={`${topMetrics?.conversionRate || topMetrics?.joiningConversionRate}%`}
                        icon={<TrendingUp />}
                        color="orange"
                    />
                    <KpiCard label="Avg Time to Hire" val={`${topMetrics?.avgTimeToHire} Days`} icon={<Clock />} color="slate" />
                    <KpiCard label="Avg Time to Fill" val={`${topMetrics?.avgTimeToFill} Days`} icon={<Calendar />} color="red" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* 2. PIPELINE DISTRIBUTION (Donut) */}
                    <DashboardCard title="Pipeline Distribution" sub="Candidate spread across stages" icon={<PieIcon />} color="indigo" className="lg:col-span-1">
                        <div className="h-75">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={pipelineDistribution}
                                        cx="50%" cy="50%"
                                        innerRadius={70} outerRadius={110}
                                        paddingAngle={4} dataKey="value"
                                    >
                                        {pipelineDistribution?.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip content={<CustomTooltip />} />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 600 }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </DashboardCard>

                    {/* 3. RECRUITMENT FUNNEL */}
                    <DashboardCard title="Recruitment Funnel" sub="Conversion efficiency through levels" icon={<Filter />} color="emerald" className="lg:col-span-2">
                        <div className="h-75">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart layout="vertical" data={recruitmentFunnel} margin={{ top: 10, right: 60, left: 20, bottom: 10 }}>
                                    <XAxis type="number" hide />
                                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: '#64748b' }} width={80} />
                                    <Tooltip cursor={{ fill: '#f1f5f9' }} content={<CustomTooltip />} />
                                    <Bar dataKey="value" fill="#10b981" radius={[0, 12, 12, 0]} barSize={34}>
                                        <LabelList dataKey="value" position="right" style={{ fontSize: '11px', fontWeight: 800, fill: '#334155' }} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="grid grid-cols-4 gap-4 mt-4 px-4">
                            {recruitmentFunnel?.slice(1).map((step, i) => {
                                const prev = recruitmentFunnel[i].value;
                                const conv = prev > 0 ? ((step.value / prev) * 100).toFixed(1) : 0;
                                return (
                                    <div key={i} className="text-center">
                                        <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">{step.name} Conv.</div>
                                        <div className="text-xs font-extrabold text-emerald-600 bg-emerald-50 py-1 rounded-lg">{conv}%</div>
                                    </div>
                                );
                            })}
                        </div>
                    </DashboardCard>
                </div>

                {/* PUBLIC APPLICATIONS ANALYSIS */}
                {publicAppBreakdown && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in slide-in-from-bottom-2 duration-300">
                        {/* Status Breakdown Card */}
                        <DashboardCard title="Public Applications" sub="Review & conversion status" icon={<Globe />} color="blue" className="lg:col-span-1">
                            <div className="flex flex-col justify-between h-full space-y-6">
                                <div className="flex items-center justify-between bg-blue-50/50 p-4 rounded-2xl border border-blue-100/50">
                                    <div>
                                        <div className="text-[10px] font-black text-blue-600 uppercase tracking-wider">Total Received</div>
                                        <div className="text-3xl font-black text-slate-800">{publicAppBreakdown.total || 0}</div>
                                    </div>
                                    <Globe className="text-blue-500 opacity-80" size={32} />
                                </div>

                                <div className="space-y-4">
                                    <ProgressBarLabel label="Pending Review" val={publicAppBreakdown.pending || 0} max={publicAppBreakdown.total || 1} color="bg-amber-500" />
                                    <ProgressBarLabel label="Shortlisted" val={publicAppBreakdown.shortlisted || 0} max={publicAppBreakdown.total || 1} color="bg-sky-500" />
                                    <ProgressBarLabel label="Transferred to Candidate" val={publicAppBreakdown.transferred || 0} max={publicAppBreakdown.total || 1} color="bg-indigo-500" />
                                    <ProgressBarLabel label="Rejected" val={publicAppBreakdown.rejected || 0} max={publicAppBreakdown.total || 1} color="bg-rose-500" />
                                </div>
                            </div>
                        </DashboardCard>

                        {/* Sourcing Channels Card */}
                        <DashboardCard title="Public Sourcing Channels" sub="Traffic by public job board" icon={<PieIcon />} color="cyan" className="lg:col-span-1">
                            <div className="h-64">
                                {publicSourceAnalysis?.length > 0 ? (
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={publicSourceAnalysis}
                                                cx="50%" cy="50%"
                                                innerRadius={60} outerRadius={90}
                                                paddingAngle={4} dataKey="value"
                                            >
                                                {publicSourceAnalysis.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip content={<CustomTooltip />} />
                                            <Legend iconType="circle" wrapperStyle={{ fontSize: '10px', fontWeight: 600 }} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <div className="flex items-center justify-center h-full text-xs font-bold text-slate-400">
                                        No source channel data available
                                    </div>
                                )}
                            </div>
                        </DashboardCard>

                        {/* Popular Postings Card */}
                        <DashboardCard title="Popular Public Postings" sub="Most applied active jobs" icon={<Briefcase />} color="indigo" className="lg:col-span-1">
                            <div className="overflow-y-auto max-h-64 rounded-xl border border-slate-100">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-slate-50 border-b border-slate-100">
                                            <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider">Position</th>
                                            <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-right">Apps</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {(positionPerformance || [])
                                            .filter(pos => pos.publicAppsCount > 0)
                                            .sort((a, b) => b.publicAppsCount - a.publicAppsCount)
                                            .slice(0, 5)
                                            .map((pos, i) => (
                                                <tr key={i} className="hover:bg-slate-50/80 transition-colors border-b border-slate-50 last:border-0 font-medium">
                                                    <td className="px-4 py-3">
                                                        <div className="font-bold text-slate-800">{pos.title}</div>
                                                        <div className="text-[10px] text-slate-400 font-semibold">{pos.client}</div>
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-extrabold text-indigo-600">{pos.publicAppsCount || 0}</td>
                                                </tr>
                                            ))}
                                        {!(positionPerformance || []).some(pos => pos.publicAppsCount > 0) && (
                                            <tr>
                                                <td colSpan="2" className="px-4 py-8 text-center text-slate-400 font-bold">
                                                    No public applications recorded.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </DashboardCard>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* 4. DEPARTMENT HIRING ANALYSIS */}
                    <DashboardCard title="Department Analysis" sub="Hiring volume by functional area" icon={<Inbox />} color="blue">
                        <div className="h-87.5">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={departmentAnalysis} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#94a3b8' }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Legend iconType="circle" />
                                    <Bar dataKey="sourced" name="Sourced" fill="#6366f1" radius={[6, 6, 0, 0]} barSize={12} />
                                    <Bar dataKey="interviewed" name="Interviewed" fill="#8b5cf6" radius={[6, 6, 0, 0]} barSize={12} />
                                    <Bar dataKey="offered" name="Offered" fill="#f59e0b" radius={[6, 6, 0, 0]} barSize={12} />
                                    <Bar dataKey="joined" name="Joined" fill="#10b981" radius={[6, 6, 0, 0]} barSize={12} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </DashboardCard>

                    {/* 10. MONTHLY HIRING TREND */}
                    <DashboardCard title="Hiring Trend" sub="Month-over-month performance" icon={<TrendingUp />} color="pink">
                        <div className="h-87.5">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={monthlyTrend}>
                                    <defs>
                                        <linearGradient id="colorSourced" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1} />
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#94a3b8' }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Area type="monotone" dataKey="sourced" name="Sourced" stroke="#6366f1" fillOpacity={1} fill="url(#colorSourced)" strokeWidth={3} />
                                    <Line type="monotone" dataKey="joined" name="Joined" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </DashboardCard>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* 5. RECRUITER PERFORMANCE */}
                    <DashboardCard title="Sourcing Productivity" sub="Efficiency ranking for sourcing team" icon={<Award />} color="purple">
                        <div className="overflow-x-auto rounded-xl border border-slate-100">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-100">
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider">Team Member</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Reqs</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Source</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Intv.</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Offer</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Join</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-right">Conv. %</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {sourcingPerformance?.map((rec, i) => (
                                        <tr key={i} className="hover:bg-slate-50/80 transition-colors border-b border-slate-50 last:border-0 font-medium">
                                            <td className="px-4 py-3">
                                                <button
                                                    onClick={() => navigate(getUserDashboardUrl(rec.name))}
                                                    className="text-slate-800 font-bold hover:text-indigo-600 hover:underline flex items-center gap-1.5 text-left group"
                                                    title={`Open ${rec.name}'s performance tracker`}
                                                >
                                                    <span>{rec.name}</span>
                                                    <ExternalLink size={11} className="text-slate-400 group-hover:text-indigo-600 transition-colors" />
                                                </button>
                                            </td>
                                            <td className="px-4 py-3 text-center text-slate-600 font-semibold">{rec.requisitionsCount ?? '-'}</td>
                                            <td className="px-4 py-3 text-center text-slate-600">{rec.sourced}</td>
                                            <td className="px-4 py-3 text-center text-slate-600">{rec.interviews}</td>
                                            <td className="px-4 py-3 text-center text-slate-600">{rec.offers}</td>
                                            <td className="px-4 py-3 text-center text-emerald-600 font-bold">{rec.joined}</td>
                                            <td className="px-4 py-3 text-right">
                                                <span className="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-600 font-extrabold">{rec.conversion}%</span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </DashboardCard>

                    {/* 6. POSITION PERFORMANCE */}
                    <DashboardCard title="Position Insights" sub="Individual requisition progress" icon={<Briefcase />} color="amber">
                        <div className="overflow-x-auto rounded-xl border border-slate-100">
                            <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-100">
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider">Position</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Open</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Public Apps</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Intv.</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-center">Join</th>
                                        <th className="px-4 py-3 font-bold text-slate-500 uppercase tracking-wider text-right">Health %</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {positionPerformance?.slice(0, 10).map((pos, i) => {
                                        const health = pos.open > 0 ? (pos.joined / pos.open) * 100 : 0;
                                        return (
                                            <tr key={i} className="hover:bg-slate-50/80 transition-colors border-b border-slate-50 last:border-0 font-medium">
                                                <td className="px-4 py-3">
                                                    <div className="font-bold text-slate-800">{pos.title}</div>
                                                    <div className="text-[10px] text-slate-400 font-semibold">{pos.client}</div>
                                                </td>
                                                <td className="px-4 py-3 text-center font-bold text-slate-600">{pos.open}</td>
                                                <td className="px-4 py-3 text-center text-slate-600 font-bold">{pos.publicAppsCount || 0}</td>
                                                <td className="px-4 py-3 text-center text-slate-600">{pos.interviewed}</td>
                                                <td className="px-4 py-3 text-center text-emerald-600 font-bold">{pos.joined}</td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1.5 overflow-hidden min-w-15">
                                                        <div className="bg-emerald-500 h-full transition-all" style={{ width: `${Math.min(100, health)}%` }}></div>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </DashboardCard>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* 7. TIME METRICS */}
                    <DashboardCard title="Time to Hire" sub="Processing speeds (Avg Days)" icon={<Clock />} color="slate">
                        <div className="h-62.5">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={timeMetrics} margin={{ top: 20, right: 30, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <Tooltip cursor={{ fill: '#f8fafc' }} />
                                    <Bar dataKey="value" name="Avg Days" fill="#64748b" radius={[8, 8, 8, 8]} barSize={40}>
                                        <LabelList dataKey="value" position="top" style={{ fontSize: '12px', fontWeight: 800, fill: '#1e293b' }} />
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </DashboardCard>

                    {/* 8. SOURCE ANALYSIS */}
                    <DashboardCard title="Sourcing Effectiveness" sub="High-yield channels" icon={<Users />} color="cyan">
                        <div className="h-62.5">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={sourceAnalysis} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} />
                                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Bar dataKey="sourced" name="Sourced" fill="#06b6d4" radius={[6, 6, 0, 0]} barSize={20} />
                                    <Line type="monotone" dataKey="joined" name="Joined" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </DashboardCard>

                    {/* 9. JOINING EFFICIENCY METRIC */}
                    <div className="bg-white rounded-4xl p-6 shadow-xl border border-gray-200 flex flex-col justify-between relative overflow-hidden h-full min-h-80">
                        <div className="relative z-10">
                            <div className="p-2.5 bg-gray-100 w-fit rounded-xl mb-5">
                                <TrendingUp size={20} className="text-gray-800" />
                            </div>

                            <h3 className="text-xl font-bold mb-3 tracking-tight leading-tight text-black">
                                Joining Efficiency
                                <br />
                                Metric
                            </h3>

                            <p className="text-gray-600 text-xs leading-relaxed mb-6">
                                Sourced to Joined conversion ratio highlights the ROI of your recruitment sourcing machinery.
                            </p>

                            <div className="space-y-5">
                                <div className="flex items-end gap-2">
                                    <span className="text-5xl font-bold leading-none text-black">
                                        {topMetrics?.totalSourced}
                                    </span>
                                    <span className="text-gray-500 text-sm mb-1">
                                        Sourced Candidates
                                    </span>
                                </div>

                                <div className="flex items-center gap-3">
                                    <div className="grow h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-indigo-600 transition-all duration-1000"
                                            style={{
                                                width: `${topMetrics?.joiningConversionRate}%`,
                                            }}
                                        ></div>
                                    </div>

                                    <span className="text-lg font-bold text-black">
                                        {topMetrics?.joiningConversionRate}%
                                    </span>
                                </div>

                                <div className="bg-gray-50 p-3 rounded-2xl border border-gray-200">
                                    <div className="text-[9px] font-semibold text-gray-500 uppercase tracking-widest mb-1">
                                        Efficiency Ratio
                                    </div>

                                    <div className="text-2xl font-bold text-black">
                                        100 :
                                        {(
                                            (topMetrics?.totalJoined /
                                                (topMetrics?.totalSourced || 1)) *
                                            100
                                        ).toFixed(0)}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <TrendingUp className="absolute -right-12 -bottom-12 size-64 text-gray-200 opacity-20" />
                    </div>
                </div>

            </div>
        </div>
    );
};

// HELPER COMPONENTS

const KpiCard = ({ label, val, icon, color }) => {
    const colorMap = {
        indigo: 'text-indigo-600 bg-indigo-50 border-indigo-100',
        emerald: 'text-emerald-600 bg-emerald-50 border-emerald-100',
        blue: 'text-blue-600 bg-blue-50 border-blue-100',
        purple: 'text-purple-600 bg-purple-50 border-purple-100',
        amber: 'text-amber-600 bg-amber-50 border-amber-100',
        pink: 'text-pink-600 bg-pink-50 border-pink-100',
        cyan: 'text-cyan-600 bg-cyan-50 border-cyan-100',
        orange: 'text-orange-600 bg-orange-50 border-orange-100',
        slate: 'text-slate-600 bg-slate-50 border-slate-200',
        red: 'text-red-600 bg-red-50 border-red-100'
    };

    return (
        <div className={`bg-white rounded-2xl p-5 shadow-sm border border-slate-100 hover:shadow-md transition-all group relative overflow-hidden`}>
            <div className="flex flex-col gap-3 relative z-10">
                <div className={`p-2 w-fit rounded-xl ${colorMap[color]}`}>
                    {React.cloneElement(icon, { size: 18 })}
                </div>
                <div>
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">{label}</div>
                    <div className="text-2xl font-black text-slate-800 tracking-tight">{val}</div>
                </div>
            </div>
            <div className={`absolute -right-4 -bottom-4 opacity-[0.03] transition-transform group-hover:scale-110 duration-500`}>
                {React.cloneElement(icon, { size: 96 })}
            </div>
        </div>
    );
};

const DashboardCard = ({ title, sub, icon, color, children, className = '' }) => {
    const colorMap = {
        indigo: 'bg-indigo-50 text-indigo-600',
        emerald: 'bg-emerald-50 text-emerald-600',
        blue: 'bg-blue-50 text-blue-600',
        purple: 'bg-purple-50 text-purple-600',
        amber: 'bg-amber-50 text-amber-600',
        pink: 'bg-pink-50 text-pink-600',
        cyan: 'bg-cyan-50 text-cyan-600',
        slate: 'bg-slate-50 text-slate-600'
    };

    return (
        <div className={`bg-white rounded-4xl p-8 shadow-sm border border-slate-100 flex flex-col ${className}`}>
            <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-2xl ${colorMap[color]}`}>
                        {React.cloneElement(icon, { size: 22 })}
                    </div>
                    <div>
                        <h3 className="text-lg font-black text-slate-800 leading-tight">{title}</h3>
                        <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">{sub}</p>
                    </div>
                </div>
                <button className="p-2 text-slate-300 hover:text-slate-500 transition-colors">
                    {/* <Download size={20} /> */}
                </button>
            </div>
            <div className="grow">
                {children}
            </div>
        </div>
    );
};

const ProgressBarLabel = ({ label, val, max, color }) => {
    const pct = max > 0 ? ((val / max) * 100).toFixed(0) : 0;
    return (
        <div>
            <div className="flex justify-between text-xs font-bold text-slate-600 mb-1.5 px-1">
                <span>{label}</span>
                <span>{val} ({pct}%)</span>
            </div>
            <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div className={`${color} h-full transition-all duration-500`} style={{ width: `${pct}%` }}></div>
            </div>
        </div>
    );
};

export default GlobalTADashboard;
