import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
    ArrowRight,
    BriefcaseBusiness,
    Building2,
    CalendarDays,
    CheckCircle2,
    Clock3,
    FileText,
    FileX,
    Globe,
    RefreshCw,
    Target,
    Users,
    Search,
    SlidersHorizontal,
    Filter,
    MoreVertical,
    Eye,
    Ban,
    AlertTriangle,
    AlertCircle,
    ExternalLink,
    BarChart3,
    Layers,
    TrendingUp,
    UserCheck,
    Send,
    X,
    Share2,
    FolderKanban
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from 'recharts';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import Skeleton from '@/components/ui/Skeleton';

const PublicApplicationsView = lazy(() => import('@/features/talent-acquisition/components/PublicApplicationsView'));
import {
    createNoCacheRequestConfig,
    invalidateTACaches,
    readTAClientsCache,
    refreshTAClientsCache
} from '@/features/talent-acquisition/utils/taCache';
import { useAuth } from '@/features/auth/context/AuthContext';
import { formatInterviewDate } from '@/features/talent-acquisition/utils/candidateHelpers';

const requestStatusClasses = {
    Draft: 'bg-slate-100 text-slate-600 border-slate-200',
    Submitted: 'bg-blue-50 text-blue-700 border-blue-200',
    Pending_L1: 'bg-amber-50 text-amber-700 border-amber-200',
    Pending_Final: 'bg-purple-50 text-purple-700 border-purple-200',
    Pending_Approval: 'bg-amber-50 text-amber-700 border-amber-200',
    'Pending Approval': 'bg-amber-50 text-amber-700 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Closed: 'bg-slate-100 text-slate-600 border-slate-200',
    On_Hold: 'bg-slate-200 text-slate-700 border-slate-300'
};

const interviewStatusClasses = {
    Scheduled: 'bg-blue-50 text-blue-700',
    Pending: 'bg-amber-50 text-amber-700',
    Completed: 'bg-emerald-50 text-emerald-700',
    Cancelled: 'bg-rose-50 text-rose-700',
    Rescheduled: 'bg-violet-50 text-violet-700',
    Passed: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    Failed: 'bg-rose-50 text-rose-700 border border-rose-200'
};

const formatCompact = (value) => {
    const numeric = Number(value || 0);
    if (!Number.isFinite(numeric)) return '0';
    return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(numeric);
};

const formatShortDate = (value) => {
    if (!value) return 'TBD';
    return format(new Date(value), 'dd MMM yyyy');
};

const formatShortDateTime = (value) => {
    if (!value) return 'Schedule pending';
    return formatInterviewDate(value) || format(new Date(value), 'dd MMM, hh:mm a');
};

const formatRelativeTimestamp = (value) => {
    if (!value) return 'Pending';
    return formatDistanceToNow(new Date(value), { addSuffix: true });
};

const monthLabel = (value) => {
    if (!value) return '';
    return format(new Date(`${value}-01`), 'MMM');
};

const getInitials = (...parts) => parts
    .filter(Boolean)
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'TA';

const StatCard = ({ label, value, tone, meta, icon }) => {
    const IconComponent = icon;

    return (
        <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className={`absolute inset-x-0 top-0 h-1 ${tone}`} />
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
                    <p className="font-ta-head mt-1 text-[1.1rem] font-bold tracking-tight text-slate-900">{value}</p>
                    <p className="mt-0.5 text-[9.5px] text-slate-500">{meta}</p>
                </div>
                <div className="rounded-lg bg-slate-100 p-1.5 text-slate-600">
                    <IconComponent size={14} />
                </div>
            </div>
        </div>
    );
};

const primaryStatThemes = {
    blue: {
        accent: 'bg-blue-600',
        surface: 'from-blue-50/70 via-white to-white',
        icon: 'bg-blue-100 text-blue-700',
        meta: 'text-blue-700/80'
    },
    emerald: {
        accent: 'bg-emerald-600',
        surface: 'from-emerald-50/70 via-white to-white',
        icon: 'bg-emerald-100 text-emerald-700',
        meta: 'text-emerald-700/80'
    },
    amber: {
        accent: 'bg-amber-500',
        surface: 'from-amber-50/70 via-white to-white',
        icon: 'bg-amber-100 text-amber-700',
        meta: 'text-amber-700/80'
    },
    violet: {
        accent: 'bg-violet-600',
        surface: 'from-violet-50/70 via-white to-white',
        icon: 'bg-violet-100 text-violet-700',
        meta: 'text-violet-700/80'
    }
};

const PrimaryStatCard = ({ label, value, meta, icon, theme = 'blue' }) => {
    const IconComponent = icon;
    const styles = primaryStatThemes[theme] || primaryStatThemes.blue;

    return (
        <div className={`relative overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br ${styles.surface} p-3.5 shadow-xs`}>
            <div className={`absolute inset-x-0 top-0 h-1 ${styles.accent}`} />
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[8.5px] font-bold uppercase tracking-[0.15em] text-slate-500">{label}</p>
                    <p className="font-ta-head mt-1 text-[1.15rem] font-bold tracking-tight text-slate-900 sm:text-[1.25rem]">{value}</p>
                    <p className={`mt-0.5 text-[9.5px] font-medium ${styles.meta}`}>{meta}</p>
                </div>
                <div className={`rounded-lg p-2 ${styles.icon}`}>
                    <IconComponent size={15} />
                </div>
            </div>
        </div>
    );
};

const trendCardThemes = {
    emerald: {
        accent: 'bg-emerald-600',
        icon: 'bg-emerald-50 text-emerald-700'
    },
    blue: {
        accent: 'bg-blue-600',
        icon: 'bg-blue-50 text-blue-700'
    },
    amber: {
        accent: 'bg-amber-500',
        icon: 'bg-amber-50 text-amber-700'
    },
    rose: {
        accent: 'bg-rose-500',
        icon: 'bg-rose-50 text-rose-700'
    }
};

const TrendMetricCard = ({ label, value, meta, icon, trend, theme = 'blue' }) => {
    const IconComponent = icon;
    const styles = trendCardThemes[theme] || trendCardThemes.blue;

    const direction = trend?.direction || 'flat';
    const trendTone = direction === 'flat'
        ? 'bg-slate-100 text-slate-600'
        : trend?.improved
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-rose-50 text-rose-700';
    const trendArrow = direction === 'up' ? '↑' : direction === 'down' ? '↓' : '→';

    return (
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className={`mb-2 h-1 w-10 rounded-full ${styles.accent}`} />
            <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                    <p className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-slate-400">{label}</p>
                    <p className="font-ta-head mt-1 text-[1.05rem] font-bold tracking-tight text-slate-900">{value}</p>
                    <p className="mt-0.5 text-[9px] text-slate-500 line-clamp-1">{meta}</p>
                </div>
                <div className={`rounded-lg p-1.5 ${styles.icon}`}>
                    <IconComponent size={14} />
                </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${trendTone}`}>
                    <span>{trendArrow}</span>
                    <span>{trend?.delta ?? 0}%</span>
                </span>
                <span className="text-[8.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">Vs previous month</span>
            </div>
        </div>
    );
};

const SectionCard = ({ title, action, children }) => (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2.5">
            <h3 className="font-ta-head text-[11px] font-bold text-slate-800">{title}</h3>
            {action}
        </div>
        <div className="p-3.5">{children}</div>
    </section>
);

const LoadingDashboard = () => (
    <div className="space-y-6">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-28 w-full rounded-xl" />
            ))}
        </div>
        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Skeleton className="h-[320px] w-full rounded-2xl" />
            <Skeleton className="h-[320px] w-full rounded-2xl" />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
            <Skeleton className="h-[300px] w-full rounded-2xl" />
            <Skeleton className="h-[300px] w-full rounded-2xl" />
        </div>
    </div>
);

const calculateDateRange = (filterType, customFrom, customTo) => {
    if (!filterType || filterType === 'all') {
        return { startDate: '', endDate: '' };
    }
    const now = new Date();
    if (filterType === 'today') {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        return {
            startDate: start.toISOString(),
            endDate: end.toISOString()
        };
    }
    if (filterType === 'last2days') {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        return {
            startDate: start.toISOString(),
            endDate: end.toISOString()
        };
    }
    if (filterType === 'this_week') {
        const dayOfWeek = now.getDay();
        const diffToMonday = (dayOfWeek + 6) % 7;
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0);
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        return {
            startDate: start.toISOString(),
            endDate: end.toISOString()
        };
    }
    if (filterType === 'custom') {
        let startDate = '';
        let endDate = '';
        if (customFrom) {
            const start = new Date(`${customFrom}T00:00:00`);
            if (!isNaN(start.getTime())) startDate = start.toISOString();
        }
        if (customTo) {
            const end = new Date(`${customTo}T23:59:59.999`);
            if (!isNaN(end.getTime())) endDate = end.toISOString();
        }
        return { startDate, endDate };
    }
    return { startDate: '', endDate: '' };
};

const TalentAcquisitionDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [analytics, setAnalytics] = useState(null);
    const [requests, setRequests] = useState([]);
    const [clients, setClients] = useState([]);
    const [interviews, setInterviews] = useState([]);
    const [clientStatusFilter, setClientStatusFilter] = useState('Active');
    const [openMenuClientId, setOpenMenuClientId] = useState(null);
    const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
    const [statusUpdatingId, setStatusUpdatingId] = useState(null);
    const [publicApplications, setPublicApplications] = useState([]);
    const [positionSearchTerm, setPositionSearchTerm] = useState('');
    const [positionFilterStatus, setPositionFilterStatus] = useState('ALL');
    const [showAllPublicPositionsModal, setShowAllPublicPositionsModal] = useState(false);
    const [modalPositionSearchTerm, setModalPositionSearchTerm] = useState('');
    const [showAllRequisitionsModal, setShowAllRequisitionsModal] = useState(false);
    const [modalReqSearchTerm, setModalReqSearchTerm] = useState('');
    const [pendingSharedRequests, setPendingSharedRequests] = useState([]);
    const [acceptShareTarget, setAcceptShareTarget] = useState(null);
    const [denyShareTarget, setDenyShareTarget] = useState(null);
    const [selectedShareClientName, setSelectedShareClientName] = useState('');
    const [respondingShareId, setRespondingShareId] = useState(null);

    const getSavedVal = (key, defaultVal) => {
        try {
            const saved = sessionStorage.getItem('ta_candidate_filters');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed[key] !== undefined) return parsed[key];
            }
        } catch (e) {
            console.error(e);
        }
        return defaultVal;
    };

    // Global Candidate Search states
    const [candidateSearchText, setCandidateSearchText] = useState(() => getSavedVal('search', ''));
    const [searchTriggerVal, setSearchTriggerVal] = useState('');
    const [selectedSources, setSelectedSources] = useState(() => getSavedVal('sources', []));
    const [minExp, setMinExp] = useState(() => getSavedVal('minExp', ''));
    const [maxExp, setMaxExp] = useState(() => getSavedVal('maxExp', ''));
    const [searchSkills, setSearchSkills] = useState(() => getSavedVal('skills', []));
    const [searchClient, setSearchClient] = useState(() => getSavedVal('client', ''));
    const [searchLocation, setSearchLocation] = useState(() => getSavedVal('location', ''));
    const [maxNoticePeriod, setMaxNoticePeriod] = useState(() => getSavedVal('maxNoticePeriod', ''));
    const [minCurrentCTC, setMinCurrentCTC] = useState(() => getSavedVal('minCurrentCTC', ''));
    const [maxCurrentCTC, setMaxCurrentCTC] = useState(() => getSavedVal('maxCurrentCTC', ''));
    const [minExpectedCTC, setMinExpectedCTC] = useState(() => getSavedVal('minExpectedCTC', ''));
    const [maxExpectedCTC, setMaxExpectedCTC] = useState(() => getSavedVal('maxExpectedCTC', ''));
    const [searchInHandOffer, setSearchInHandOffer] = useState(() => getSavedVal('inHandOffer', ''));
    const [searchDecision, setSearchDecision] = useState(() => getSavedVal('decision', ''));
    const [dateFilter, setDateFilter] = useState(() => getSavedVal('dateFilter', 'all'));
    const [customFromDate, setCustomFromDate] = useState(() => getSavedVal('customFromDate', ''));
    const [customToDate, setCustomToDate] = useState(() => getSavedVal('customToDate', ''));
    const [candidateResults, setCandidateResults] = useState([]);
    const [isSearchLoading, setIsSearchLoading] = useState(false);
    const [searchPage, setSearchPage] = useState(() => getSavedVal('searchPage', 1));
    const [searchPagination, setSearchPagination] = useState({ currentPage: 1, totalPages: 1, count: 0, limit: 15 });
    const [showFilters, setShowFilters] = useState(() => getSavedVal('showFilters', false));
    const [availableSources, setAvailableSources] = useState([]);
    const [availableSkills, setAvailableSkills] = useState([]);
    const [skillsFilterText, setSkillsFilterText] = useState('');
    // Public Applications mode
    const showPublicApps = false;
    const [publicAppReviewStatus, setPublicAppReviewStatus] = useState(() => getSavedVal('publicAppReviewStatus', ''));
    const [publicAppResults, setPublicAppResults] = useState([]);
    const [publicAppPagination, setPublicAppPagination] = useState({ currentPage: 1, totalPages: 1, count: 0, limit: 15 });

    // Requisitions tab state
    const [reqSearchInput, setReqSearchInput] = useState('');
    const [debouncedReqSearch, setDebouncedReqSearch] = useState('');

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedReqSearch(reqSearchInput), 300);
        return () => window.clearTimeout(timer);
    }, [reqSearchInput]);
    const [reqStatusFilter, setReqStatusFilter] = useState('All');
    const [reqTypeFilter, setReqTypeFilter] = useState(() => {
        const t = searchParams.get('type') || searchParams.get('subtab');
        return t === 'shared' ? 'shared' : t === 'shared_by_me' ? 'shared_by_me' : t === 'internal' ? 'internal' : 'all';
    });
    const [reqPage, setReqPage] = useState(1);
    const [reqLimit, setReqLimit] = useState(30);
    const [reqList, setReqList] = useState([]);
    const [reqTotalPages, setReqTotalPages] = useState(1);
    const [reqTotalRequests, setReqTotalRequests] = useState(0);
    const [isReqLoading, setIsReqLoading] = useState(false);

    const sharedRequestsCount = useMemo(() => {
        return requests.filter(r => r.isShared).length;
    }, [requests]);

    const sharedByMeCount = useMemo(() => {
        return requests.filter(r => !r.isShared && ((r.sharedWithCount || 0) > 0 || (Array.isArray(r.sharedTenants) && r.sharedTenants.length > 0))).length;
    }, [requests]);

    const internalRequestsCount = useMemo(() => {
        return requests.filter(r => !r.isShared).length;
    }, [requests]);

    useEffect(() => {
        const t = searchParams.get('type') || searchParams.get('subtab');
        if (t === 'shared') {
            setReqTypeFilter('shared');
        } else if (t === 'shared_by_me') {
            setReqTypeFilter('shared_by_me');
        } else if (t === 'internal') {
            setReqTypeFilter('internal');
        } else if (t === 'all') {
            setReqTypeFilter('all');
        }
    }, [searchParams]);

    const handleSelectReqType = (type) => {
        setReqTypeFilter(type);
        setReqPage(1);
        const newParams = new URLSearchParams(searchParams);
        if (type === 'all') {
            newParams.delete('type');
            newParams.delete('subtab');
        } else {
            newParams.set('type', type);
        }
        navigate(`/ta?${newParams.toString()}`, { replace: true });
    };

    // Applied states used for search execution
    const defaultAppliedFilters = useMemo(() => ({
        search: '', sources: [], minExp: '', maxExp: '', skills: [], client: '',
        location: '', maxNoticePeriod: '', minCurrentCTC: '', maxCurrentCTC: '',
        minExpectedCTC: '', maxExpectedCTC: '', inHandOffer: '', decision: '', publicAppReviewStatus: '',
        dateFilter: 'all', customFromDate: '', customToDate: '', startDate: '', endDate: ''
    }), []);

    const [appliedFilters, setAppliedFilters] = useState(() => {
        try {
            const saved = sessionStorage.getItem('ta_candidate_filters');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.appliedFilters !== undefined) return parsed.appliedFilters;
                const dFilter = parsed.dateFilter ?? 'all';
                const cFrom = parsed.customFromDate ?? '';
                const cTo = parsed.customToDate ?? '';
                const dateRange = calculateDateRange(dFilter, cFrom, cTo);
                return {
                    search: parsed.search ?? '',
                    sources: parsed.sources ?? [],
                    minExp: parsed.minExp ?? '',
                    maxExp: parsed.maxExp ?? '',
                    skills: parsed.skills ?? [],
                    client: parsed.client ?? '',
                    location: parsed.location ?? '',
                    maxNoticePeriod: parsed.maxNoticePeriod ?? '',
                    minCurrentCTC: parsed.minCurrentCTC ?? '',
                    maxCurrentCTC: parsed.maxCurrentCTC ?? '',
                    minExpectedCTC: parsed.minExpectedCTC ?? '',
                    maxExpectedCTC: parsed.maxExpectedCTC ?? '',
                    inHandOffer: parsed.inHandOffer ?? '',
                    decision: parsed.decision ?? '',
                    publicAppReviewStatus: parsed.publicAppReviewStatus ?? '',
                    dateFilter: dFilter,
                    customFromDate: cFrom,
                    customToDate: cTo,
                    startDate: dateRange.startDate,
                    endDate: dateRange.endDate
                };
            }
        } catch (e) {
            console.error(e);
        }
        return {
            search: '', sources: [], minExp: '', maxExp: '', skills: [], client: '',
            location: '', maxNoticePeriod: '', minCurrentCTC: '', maxCurrentCTC: '',
            minExpectedCTC: '', maxExpectedCTC: '', inHandOffer: '', decision: '', publicAppReviewStatus: '',
            dateFilter: 'all', customFromDate: '', customToDate: '', startDate: '', endDate: ''
        };
    });

    useEffect(() => {
        const stateToSave = {
            search: candidateSearchText,
            sources: selectedSources,
            minExp,
            maxExp,
            skills: searchSkills,
            client: searchClient,
            location: searchLocation,
            maxNoticePeriod,
            minCurrentCTC,
            maxCurrentCTC,
            minExpectedCTC,
            maxExpectedCTC,
            inHandOffer: searchInHandOffer,
            decision: searchDecision,
            showFilters,
            searchPage,
            appliedFilters,
            showPublicApps,
            publicAppReviewStatus,
            dateFilter,
            customFromDate,
            customToDate
        };
        sessionStorage.setItem('ta_candidate_filters', JSON.stringify(stateToSave));
    }, [
        candidateSearchText,
        selectedSources,
        minExp,
        maxExp,
        searchSkills,
        searchClient,
        searchLocation,
        maxNoticePeriod,
        minCurrentCTC,
        maxCurrentCTC,
        minExpectedCTC,
        maxExpectedCTC,
        searchInHandOffer,
        searchDecision,
        showFilters,
        searchPage,
        appliedFilters,
        showPublicApps,
        publicAppReviewStatus,
        dateFilter,
        customFromDate,
        customToDate
    ]);

    const canViewAnalytics = useMemo(() => (
        user?.roles?.some(role => ['Admin', 'Super Admin', 'System Admin'].includes(role)) ||
        user?.permissions?.includes('ta.analytics.global') ||
        user?.permissions?.includes('ta.analytics.assigned') ||
        user?.permissions?.includes('*') ||
        user?.isTAAnalyticsViewer
    ), [user]);

    const canViewCandidates = useMemo(() => (
        user?.roles?.some(role => ['Admin', 'Super Admin', 'System Admin'].includes(role)) ||
        user?.permissions?.includes('ta.candidate.view') ||
        user?.permissions?.includes('ta.candidate.manage.assigned') ||
        user?.permissions?.includes('ta.candidate.manage.all') ||
        user?.permissions?.includes('ta.view') ||
        user?.permissions?.includes('ta.manage') ||
        user?.permissions?.includes('*')
    ), [user]);

const ALLOWED_APPLICATIONS_COMPANY_IDS = [
    '69b50b31aea9daa0857991ba',
    '69ba634ff8783714f16caafa'
];

const canShowApplicationsTab = (user) => {
    if (user?.company?.settings?.careers?.enableUnlistedApplications) {
        return true;
    }

    const companyId = user?.company?._id || user?.companyId || user?.company;
    const companyIdStr = typeof companyId === 'object' ? String(companyId?._id || companyId) : String(companyId || '');

    const isAllowedCompany = ALLOWED_APPLICATIONS_COMPANY_IDS.includes(companyIdStr);
    const isAllowedHost = typeof window !== 'undefined' && Boolean(
        window.location.hostname.toLowerCase().includes('ilumaa') ||
        window.location.href.toLowerCase().includes('ilumaa.talentcio.in')
    );

    return isAllowedCompany || isAllowedHost;
};

    const isInterviewerOnlyUser = useMemo(() => (
        Boolean(user?.permissions?.includes('ta.interview.evaluate'))
        && !user?.roles?.some((role) => ['Admin', 'Super Admin', 'System Admin'].includes(role))
        && !user?.permissions?.includes('ta.candidate.manage.assigned')
        && !user?.permissions?.includes('ta.candidate.manage.all')
        && !user?.permissions?.includes('ta.view')
        && !user?.permissions?.includes('ta.manage')
        && !user?.permissions?.includes('ta.edit')
        && !user?.permissions?.includes('*')
    ), [user]);

    const availableTabs = useMemo(() => {
        // Pure interviewers only access Requisitions and Interviews.
        if (isInterviewerOnlyUser) {
            return ['requisitions', 'interviews'];
        }
        const tabs = [];
        if (canViewAnalytics) tabs.push('overview');
        tabs.push('requisitions', 'clients', 'interviews');
        if (canViewCandidates) {
            tabs.push('candidates');
            if (canShowApplicationsTab(user)) {
                tabs.push('applications');
            }
        }
        return tabs;
    }, [canViewAnalytics, canViewCandidates, isInterviewerOnlyUser, user]);


    const activeTab = useMemo(() => {
        const currentTab = searchParams.get('tab');
        return availableTabs.includes(currentTab) ? currentTab : availableTabs[0];
    }, [availableTabs, searchParams]);

    useEffect(() => {
        const fetchSearchMetaData = async () => {
            try {
                const [sourcesRes, skillsRes] = await Promise.all([
                    api.get('/ta/candidates/sources'),
                    api.get('/ta/candidates/skills/distinct')
                ]);
                if (Array.isArray(sourcesRes.data)) {
                    setAvailableSources(sourcesRes.data.map(s => s.name));
                }
                if (Array.isArray(skillsRes.data)) {
                    setAvailableSkills(skillsRes.data);
                }
            } catch (err) {
                console.error('Error fetching search metadata:', err);
            }
        };

        if (activeTab === 'candidates') {
            void fetchSearchMetaData();
        }
    }, [activeTab]);

    const fetchGlobalCandidates = useCallback(async () => {
        if (showPublicApps) return; // handled by fetchPublicApplications
        setIsSearchLoading(true);
        try {
            const params = {
                page: searchPage,
                limit: 15
            };

            if (appliedFilters.search.trim()) {
                params.search = appliedFilters.search.trim();
            }

            if (appliedFilters.sources.length > 0) {
                params.source = appliedFilters.sources.join(',');
            }

            if (appliedFilters.minExp !== '') {
                params.minExperience = appliedFilters.minExp;
            }

            if (appliedFilters.maxExp !== '') {
                params.maxExperience = appliedFilters.maxExp;
            }

            if (appliedFilters.skills && appliedFilters.skills.length > 0) {
                params.skills = appliedFilters.skills.join(',');
            }

            if (appliedFilters.client.trim()) {
                params.client = appliedFilters.client.trim();
            }

            if (appliedFilters.location.trim()) {
                params.location = appliedFilters.location.trim();
            }

            if (appliedFilters.maxNoticePeriod !== '') {
                params.maxNoticePeriod = appliedFilters.maxNoticePeriod;
            }

            if (appliedFilters.minCurrentCTC !== '') {
                params.minCurrentCTC = appliedFilters.minCurrentCTC;
            }

            if (appliedFilters.maxCurrentCTC !== '') {
                params.maxCurrentCTC = appliedFilters.maxCurrentCTC;
            }

            if (appliedFilters.minExpectedCTC !== '') {
                params.minExpectedCTC = appliedFilters.minExpectedCTC;
            }

            if (appliedFilters.maxExpectedCTC !== '') {
                params.maxExpectedCTC = appliedFilters.maxExpectedCTC;
            }

            if (appliedFilters.inHandOffer !== '') {
                params.inHandOffer = appliedFilters.inHandOffer;
            }

            if (appliedFilters.decision !== '') {
                params.decision = appliedFilters.decision;
            }

            const hasPublicApp = showPublicApps || (appliedFilters.sources && appliedFilters.sources.some(s => s.toLowerCase() === 'public application'));
            if (hasPublicApp && appliedFilters.dateFilter && appliedFilters.dateFilter !== 'all') {
                params.dateFilter = appliedFilters.dateFilter;
                if (appliedFilters.startDate) {
                    params.startDate = appliedFilters.startDate;
                }
                if (appliedFilters.endDate) {
                    params.endDate = appliedFilters.endDate;
                }
            }

            const response = await api.get('/ta/candidates/global/search', { params });
            if (response.data) {
                setCandidateResults(response.data.candidates || []);
                setSearchPagination({
                    currentPage: response.data.currentPage || 1,
                    totalPages: response.data.totalPages || 1,
                    count: response.data.count || 0,
                    limit: response.data.limit || 15
                });
            }
        } catch (err) {
            console.error('Error fetching global search candidates:', err);
        } finally {
            setIsSearchLoading(false);
        }
    }, [searchPage, appliedFilters, showPublicApps]);

    const fetchPublicApplications = useCallback(async () => {
        if (!showPublicApps) return;
        setIsSearchLoading(true);
        try {
            const params = { page: searchPage, limit: 15 };
            if (appliedFilters.search?.trim()) params.search = appliedFilters.search.trim();
            if (appliedFilters.minExp !== '') params.minExperience = appliedFilters.minExp;
            if (appliedFilters.maxExp !== '') params.maxExperience = appliedFilters.maxExp;
            if (appliedFilters.client?.trim()) params.client = appliedFilters.client.trim();
            if (appliedFilters.maxNoticePeriod !== '') params.maxNoticePeriod = appliedFilters.maxNoticePeriod;
            if (appliedFilters.minCurrentCTC !== '') params.minCurrentCTC = appliedFilters.minCurrentCTC;
            if (appliedFilters.maxCurrentCTC !== '') params.maxCurrentCTC = appliedFilters.maxCurrentCTC;
            if (appliedFilters.minExpectedCTC !== '') params.minExpectedCTC = appliedFilters.minExpectedCTC;
            if (appliedFilters.maxExpectedCTC !== '') params.maxExpectedCTC = appliedFilters.maxExpectedCTC;
            if (appliedFilters.publicAppReviewStatus) params.reviewStatus = appliedFilters.publicAppReviewStatus;
            if (appliedFilters.startDate) params.startDate = appliedFilters.startDate;
            if (appliedFilters.endDate) params.endDate = appliedFilters.endDate;
            const response = await api.get('/ta/candidates/global/public-applications/search', { params });
            if (response.data) {
                setPublicAppResults(response.data.applications || []);
                setPublicAppPagination({
                    currentPage: response.data.currentPage || 1,
                    totalPages: response.data.totalPages || 1,
                    count: response.data.count || 0,
                    limit: response.data.limit || 15
                });
            }
        } catch (err) {
            console.error('Error fetching public applications:', err);
        } finally {
            setIsSearchLoading(false);
        }
    }, [searchPage, appliedFilters, showPublicApps]);

    useEffect(() => {
        if (activeTab === 'candidates') {
            if (showPublicApps) {
                void fetchPublicApplications();
            } else {
                void fetchGlobalCandidates();
            }
        }
    }, [activeTab, searchPage, appliedFilters, fetchGlobalCandidates, fetchPublicApplications, showPublicApps]);

    const fetchRequisitionsTab = useCallback(async () => {
        setIsReqLoading(true);
        try {
            const params = {
                page: reqPage,
                limit: reqLimit,
            };
            if (debouncedReqSearch.trim()) {
                params.search = debouncedReqSearch.trim();
            }
            if (reqStatusFilter && reqStatusFilter !== 'All') {
                params.status = reqStatusFilter;
            }
            if (reqTypeFilter && reqTypeFilter !== 'all') {
                params.type = reqTypeFilter;
            }

            const response = await api.get('/ta/hiring-request', createNoCacheRequestConfig(params));
            if (response.data) {
                setReqList(response.data.requests || []);
                setReqTotalPages(response.data.totalPages || 1);
                setReqTotalRequests(response.data.totalRequests || 0);
            }
        } catch (err) {
            console.error('Error fetching requisitions tab list:', err);
        } finally {
            setIsReqLoading(false);
        }
    }, [reqPage, reqLimit, debouncedReqSearch, reqStatusFilter, reqTypeFilter]);

    const hasSeededReqListRef = useRef(false);

    useEffect(() => {
        if (activeTab === 'requisitions') {
            const isDefaultReqView = reqPage === 1 && !debouncedReqSearch.trim() && reqStatusFilter === 'All' && reqTypeFilter === 'all';
            if (isDefaultReqView && hasSeededReqListRef.current) {
                hasSeededReqListRef.current = false;
                return;
            }
            void fetchRequisitionsTab();
        }
    }, [activeTab, reqPage, reqLimit, debouncedReqSearch, reqStatusFilter, reqTypeFilter, fetchRequisitionsTab]);

    const loadDashboard = useCallback(async ({ silent = false } = {}) => {
        if (silent) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }
        setError('');

        const cachedClients = readTAClientsCache();
        if (cachedClients?.data?.length) {
            setClients(cachedClients.data);
        }

        const analyticsPromise = canViewAnalytics
            ? api.get('/ta/analytics/global', createNoCacheRequestConfig())
            : Promise.resolve({ data: { data: null } });

        const [analyticsResult, requestsResult, interviewsResult, clientsResult, publicAppsResult, pendingSharesResult] = await Promise.allSettled([
            analyticsPromise,
            api.get('/ta/hiring-request', createNoCacheRequestConfig({ page: 1, limit: 100 })),
            api.get('/ta/candidates/my/interviews', createNoCacheRequestConfig()),
            refreshTAClientsCache(),
            api.get('/ta/public-applications', createNoCacheRequestConfig()),
            api.get('/ta/shared-requests/pending', createNoCacheRequestConfig()).catch(() => ({ data: { pendingRequests: [] } }))
        ]);

        const failures = [];

        if (analyticsResult.status === 'fulfilled') {
            setAnalytics(analyticsResult.value.data?.data || null);
        } else if (canViewAnalytics) {
            failures.push('analytics');
        }

        if (requestsResult.status === 'fulfilled') {
            const fetchedReqs = requestsResult.value.data?.requests || [];
            const totalReqs = requestsResult.value.data?.totalRequests ?? fetchedReqs.length;
            setRequests(fetchedReqs);
            if (reqPage === 1 && !debouncedReqSearch.trim() && reqStatusFilter === 'All' && reqTypeFilter === 'all') {
                setReqList(fetchedReqs.slice(0, reqLimit));
                setReqTotalRequests(totalReqs);
                setReqTotalPages(Math.ceil(totalReqs / reqLimit) || 1);
                hasSeededReqListRef.current = true;
            }
        } else {
            failures.push('requisitions');
        }

        if (interviewsResult.status === 'fulfilled') {
            setInterviews(Array.isArray(interviewsResult.value.data) ? interviewsResult.value.data : []);
        } else {
            failures.push('interviews');
        }

        if (clientsResult.status === 'fulfilled') {
            setClients(Array.isArray(clientsResult.value) ? clientsResult.value : []);
        } else if (!cachedClients?.data?.length) {
            failures.push('clients');
        }

        if (publicAppsResult.status === 'fulfilled') {
            setPublicApplications(Array.isArray(publicAppsResult.value.data) ? publicAppsResult.value.data : []);
        }

        if (pendingSharesResult.status === 'fulfilled') {
            setPendingSharedRequests(Array.isArray(pendingSharesResult.value.data?.pendingRequests) ? pendingSharesResult.value.data.pendingRequests : []);
        }

        const totalExpectedFailures = canViewAnalytics ? 4 : 3;

        if (failures.length === totalExpectedFailures) {
            setError('Unable to load the TA dashboard right now.');
        }

        setLoading(false);
        setRefreshing(false);
    }, [canViewAnalytics]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            void loadDashboard();
        }, 0);

        return () => window.clearTimeout(timer);
    }, [loadDashboard]);

    const topMetrics = useMemo(() => analytics?.topMetrics || {}, [analytics]);
    const pendingRequestsCount = useMemo(
        () => requests.filter((item) => ['Pending_Approval', 'Pending_L1', 'Pending_Final', 'Submitted'].includes(item.status)).length,
        [requests]
    );
    const approvedRequestsCount = useMemo(
        () => requests.filter((item) => item.status === 'Approved').length,
        [requests]
    );
    const activeRequests = useMemo(
        () => requests.filter((item) => String(item.status || '').toLowerCase() !== 'closed'),
        [requests]
    );
    const recentRequests = useMemo(() => activeRequests.slice(0, 10), [activeRequests]);
    const modalFilteredRequests = useMemo(() => {
        if (!modalReqSearchTerm.trim()) return activeRequests;
        const term = modalReqSearchTerm.toLowerCase().trim();
        return activeRequests.filter((r) => {
            const title = (r.roleDetails?.title || '').toLowerCase();
            const client = (r.client || '').toLowerCase();
            const dept = (r.roleDetails?.department || '').toLowerCase();
            return title.includes(term) || client.includes(term) || dept.includes(term);
        });
    }, [activeRequests, modalReqSearchTerm]);
    const filteredClients = useMemo(() => {
        if (clientStatusFilter === 'Active') {
            return clients.filter((c) => (c.status || 'Active') === 'Active');
        }
        if (clientStatusFilter === 'Inactive') {
            return clients.filter((c) => c.status === 'Inactive');
        }
        return clients;
    }, [clients, clientStatusFilter]);
    const topClients = useMemo(() => filteredClients, [filteredClients]);

    useEffect(() => {
        const handleOutsideClick = (e) => {
            if (!e.target.closest('.client-menu-container')) {
                setOpenMenuClientId(null);
            }
        };
        const handleScroll = () => {
            setOpenMenuClientId(null);
        };
        document.addEventListener('click', handleOutsideClick);
        window.addEventListener('scroll', handleScroll, true);
        return () => {
            document.removeEventListener('click', handleOutsideClick);
            window.removeEventListener('scroll', handleScroll, true);
        };
    }, []);

    const handleToggleClientStatus = useCallback(async (client, newStatus) => {
        setOpenMenuClientId(null);
        if (newStatus === 'Inactive') {
            const confirmed = window.confirm(`Are you sure you want to mark "${client.name}" as inactive?\n\nThis will automatically close and unpublish all associated requisitions in Talent Acquisition.`);
            if (!confirmed) return;
        }
        const targetKey = client.id || client._id || client.name;
        setStatusUpdatingId(targetKey);
        try {
            await api.put('/ta/clients/status', {
                clientId: client.id,
                clientName: client.name,
                status: newStatus
            });
            invalidateTACaches();
            await refreshTAClientsCache();
            await loadDashboard({ silent: true });
        } catch (err) {
            console.error('Failed to update client status:', err);
        } finally {
            setStatusUpdatingId(null);
        }
    }, [loadDashboard]);
    const trendData = useMemo(
        () => (analytics?.monthlyTrend || []).map((entry) => ({ ...entry, label: monthLabel(entry.month) })),
        [analytics]
    );
    const sourcingPerformance = useMemo(() => (analytics?.sourcingPerformance || []).slice(0, 5), [analytics]);
    const sourceAnalysis = useMemo(
        () => (analytics?.sourceAnalysis || []).map((item) => ({
            ...item,
            name: item.name === 'Public Job Board' ? 'Public Applications' : item.name
        })),
        [analytics]
    );
    const metricTrends = useMemo(() => analytics?.metricTrends || {}, [analytics]);
    const overviewSourceAnalysis = useMemo(() => {
        const sorted = [...sourceAnalysis].sort((a, b) => Number(b.sourced || 0) - Number(a.sourced || 0));
        const publicApplicationsIndex = sorted.findIndex((item) => item.name === 'Public Applications');

        if (publicApplicationsIndex === -1 || sorted.length <= 6 || publicApplicationsIndex < 6) {
            return sorted.slice(0, 6);
        }

        return [...sorted.slice(0, 5), sorted[publicApplicationsIndex]];
    }, [sourceAnalysis]);
    const maxSourceValue = useMemo(
        () => Math.max(1, ...sourceAnalysis.map((item) => Number(item.sourced || item.value || 0))),
        [sourceAnalysis]
    );

    const primaryStatCards = useMemo(() => ([
        {
            label: 'Total Positions Open',
            value: formatCompact(topMetrics.totalOpenPositions ?? 0),
            meta: `${approvedRequestsCount} approved requisitions live`,
            theme: 'blue',
            icon: BriefcaseBusiness
        },
        {
            label: 'Total Requisitions',
            value: formatCompact(topMetrics.totalReqs ?? requests.length),
            meta: `${pendingRequestsCount} waiting for review`,
            theme: 'emerald',
            icon: FileText
        },
        {
            label: 'Offers Released',
            value: formatCompact(topMetrics.offersReleased ?? 0),
            meta: `${topMetrics.offerAcceptanceRate || 0}% offer acceptance rate`,
            theme: 'amber',
            icon: Target
        },
        {
            label: 'Total Joined',
            value: formatCompact(topMetrics.totalJoined ?? 0),
            meta: `${topMetrics.avgTimeToHire || 0} days avg. to hire`,
            theme: 'violet',
            icon: CheckCircle2
        }
    ]), [approvedRequestsCount, pendingRequestsCount, requests.length, topMetrics]);

    const overviewTrendCards = useMemo(() => ([
        {
            label: 'Offer Acceptance Rate',
            value: `${topMetrics.offerAcceptanceRate || 0}%`,
            meta: 'Joined candidates from released offers',
            theme: 'emerald',
            icon: Target,
            trend: metricTrends.offerAcceptanceRate
        },
        {
            label: 'Joining Conversion Rate',
            value: `${topMetrics.joiningConversionRate || 0}%`,
            meta: 'Joinees converted from total sourced pool',
            theme: 'blue',
            icon: Users,
            trend: metricTrends.joiningConversionRate
        },
        {
            label: 'Avg Time to Hire',
            value: `${topMetrics.avgTimeToHire || 0} days`,
            meta: 'Average sourcing-to-joining cycle time',
            theme: 'amber',
            icon: Clock3,
            trend: metricTrends.avgTimeToHire
        },
        {
            label: 'Avg Time to Fill',
            value: `${topMetrics.avgTimeToFill || 0} days`,
            meta: 'Average requisition closure turnaround',
            theme: 'rose',
            icon: CalendarDays,
            trend: metricTrends.avgTimeToFill
        }
    ]), [metricTrends, topMetrics]);

    const publicProfilesData = useMemo(() => {
        if (!Array.isArray(publicApplications) || publicApplications.length === 0) {
            return {
                positions: [],
                totalCount: 0,
                totalWebsite: 0,
                totalPublicPost: 0,
                totalPending: 0,
                totalShortlisted: 0,
                totalTransferred: 0,
                totalRejected: 0
            };
        }

        const groups = {};

        publicApplications.forEach((app) => {
            const reqObj = (app.hiringRequestId && typeof app.hiringRequestId === 'object') ? app.hiringRequestId : null;
            const matchingReq = reqObj || (app.hiringRequestId ? requests.find(r => String(r._id) === String(app.hiringRequestId)) : null);

            // Skip closed applications/requisitions
            if (matchingReq && String(matchingReq.status || '').toLowerCase() === 'closed') {
                return;
            }

            const rawReqId = reqObj?._id 
                || (typeof app.hiringRequestId === 'string' ? app.hiringRequestId : (app.hiringRequestId?._id || null))
                || matchingReq?._id;
            let reqId = rawReqId ? String(rawReqId) : null;

            if (!reqId && app.desiredPosition) {
                const matchedByTitle = requests.find(r => 
                    r.roleDetails?.title && (
                        r.roleDetails.title.toLowerCase().trim() === app.desiredPosition.toLowerCase().trim() ||
                        r.roleDetails.title.toLowerCase().includes(app.desiredPosition.toLowerCase().trim()) ||
                        app.desiredPosition.toLowerCase().includes(r.roleDetails.title.toLowerCase().trim())
                    )
                );
                if (matchedByTitle?._id) {
                    reqId = String(matchedByTitle._id);
                }
            }

            const isUnlisted = !reqId;
            const title = isUnlisted
                ? 'Unlisted Requisition'
                : ((reqObj?.roleDetails?.title?.trim())
                    || (matchingReq?.roleDetails?.title?.trim())
                    || (app.desiredPosition && app.desiredPosition.trim())
                    || 'Requisition');

            const department = (reqObj?.roleDetails?.department?.trim())
                || (matchingReq?.roleDetails?.department?.trim())
                || 'General';

            const client = (reqObj?.client?.trim())
                || (matchingReq?.client?.trim())
                || 'Direct Candidate';

            const sourcedCount = (typeof app.sourcedCandidatesCount === 'number')
                ? app.sourcedCandidatesCount
                : (typeof reqObj?.totalSourcedCandidates === 'number'
                    ? reqObj.totalSourcedCandidates
                    : (matchingReq?.totalSourcedCandidates ?? 0));

            const isResourceGatewayPublic = Boolean(
                reqObj?.isResourceGatewayPublic ??
                matchingReq?.isResourceGatewayPublic ??
                false
            );

            const appTimestamp = new Date(
                app.createdAt || app.appliedDate || app.updatedAt ||
                matchingReq?.createdAt || matchingReq?.requisitionDate || matchingReq?.openingDate || 0
            ).getTime();

            const groupKey = isUnlisted ? '__unlisted__' : (reqId || title);

            if (!groups[groupKey]) {
                groups[groupKey] = {
                    title,
                    department,
                    client,
                    totalProfiles: 0,
                    rgProfilesCount: 0,
                    isResourceGatewayPublic,
                    totalSourcedCandidates: isUnlisted ? null : sourcedCount,
                    websiteCount: 0,
                    publicPostCount: 0,
                    pendingCount: 0,
                    shortlistedCount: 0,
                    transferredCount: 0,
                    rejectedCount: 0,
                    reqId: isUnlisted ? null : reqId,
                    isUnlisted,
                    desiredPositions: app.desiredPosition ? [app.desiredPosition] : [],
                    latestDate: appTimestamp
                };
            } else {
                if (appTimestamp > (groups[groupKey].latestDate || 0)) {
                    groups[groupKey].latestDate = appTimestamp;
                }
                if (isResourceGatewayPublic) {
                    groups[groupKey].isResourceGatewayPublic = true;
                }
                if (app.desiredPosition && !groups[groupKey].desiredPositions?.includes(app.desiredPosition)) {
                    groups[groupKey].desiredPositions = groups[groupKey].desiredPositions || [];
                    groups[groupKey].desiredPositions.push(app.desiredPosition);
                }
                if (!isUnlisted) {
                    if (!groups[groupKey].reqId && reqId) {
                        groups[groupKey].reqId = reqId;
                    }
                    if ((!groups[groupKey].totalSourcedCandidates || groups[groupKey].totalSourcedCandidates === 0) && sourcedCount > 0) {
                        groups[groupKey].totalSourcedCandidates = sourcedCount;
                    }
                }
            }

            groups[groupKey].totalProfiles += 1;

            const src = (app.source || '').toLowerCase();
            const isFromRG = src.includes('resource gateway') || src.includes('rg career') || src.includes('rg page') || src === 'rg';
            if (isFromRG) {
                groups[groupKey].rgProfilesCount += 1;
            }

            const isWebsite = !src || src.includes('website') || src.includes('portal') || src.includes('career') || src.includes('opportunity') || src.includes('direct') || src.includes('general');
            if (isWebsite) {
                groups[groupKey].websiteCount += 1;
            } else {
                groups[groupKey].publicPostCount += 1;
            }

            const status = (app.reviewStatus || 'Pending Review').trim().toLowerCase();
            if (status.includes('shortlist')) {
                groups[groupKey].shortlistedCount += 1;
            } else if (status.includes('transfer')) {
                groups[groupKey].transferredCount += 1;
            } else if (status.includes('reject')) {
                groups[groupKey].rejectedCount += 1;
            } else {
                groups[groupKey].pendingCount += 1;
            }
        });

        const positionList = Object.values(groups).sort((a, b) => {
            const dateDiff = (b.latestDate || 0) - (a.latestDate || 0);
            if (dateDiff !== 0) return dateDiff;
            return b.totalProfiles - a.totalProfiles;
        });
        const totalCount = publicApplications.length;
        const totalWebsite = positionList.reduce((acc, p) => acc + p.websiteCount, 0);
        const totalPublicPost = positionList.reduce((acc, p) => acc + p.publicPostCount, 0);
        const totalPending = positionList.reduce((acc, p) => acc + p.pendingCount, 0);
        const totalShortlisted = positionList.reduce((acc, p) => acc + p.shortlistedCount, 0);
        const totalTransferred = positionList.reduce((acc, p) => acc + p.transferredCount, 0);
        const totalRejected = positionList.reduce((acc, p) => acc + p.rejectedCount, 0);

        return {
            positions: positionList.map(p => ({
                ...p,
                percentage: totalCount > 0 ? Number(((p.totalProfiles / totalCount) * 100).toFixed(1)) : 0
            })),
            totalCount,
            totalWebsite,
            totalPublicPost,
            totalPending,
            totalShortlisted,
            totalTransferred,
            totalRejected
        };
    }, [publicApplications, requests]);

    const filteredPositions = useMemo(() => {
        return publicProfilesData.positions.filter((pos) => {
            const term = positionSearchTerm.toLowerCase().trim();
            if (!term) return true;
            return (
                pos.title.toLowerCase().includes(term) ||
                pos.department.toLowerCase().includes(term) ||
                pos.client.toLowerCase().includes(term) ||
                (pos.desiredPositions && pos.desiredPositions.some(dp => dp.toLowerCase().includes(term)))
            );
        });
    }, [publicProfilesData.positions, positionSearchTerm]);

    const modalFilteredPositions = useMemo(() => {
        if (!modalPositionSearchTerm.trim()) return publicProfilesData.positions;
        const term = modalPositionSearchTerm.toLowerCase().trim();
        return publicProfilesData.positions.filter((pos) => (
            pos.title.toLowerCase().includes(term) ||
            pos.department.toLowerCase().includes(term) ||
            pos.client.toLowerCase().includes(term) ||
            (pos.desiredPositions && pos.desiredPositions.some(dp => dp.toLowerCase().includes(term)))
        ));
    }, [publicProfilesData.positions, modalPositionSearchTerm]);

    const openAcceptShareModal = (shareReq) => {
        setAcceptShareTarget(shareReq);
        const activeClientsList = clients.filter((c) => (c.status || 'Active') === 'Active');
        const matchingClient = activeClientsList.find(
            (c) => c.name?.toLowerCase() === (shareReq.originClient || '').toLowerCase()
        );
        setSelectedShareClientName(matchingClient ? matchingClient.name : (activeClientsList[0]?.name || ''));
    };

    const handleAcceptSharedRequest = async (e) => {
        e.preventDefault();
        if (!acceptShareTarget) return;
        const chosenClient = selectedShareClientName.trim();
        if (!chosenClient) {
            toast.error('Please select a client to assign this requisition under.');
            return;
        }
        const matchedClient = clients.find(
            (c) => (c.name || '').trim().toLowerCase() === chosenClient.toLowerCase()
        );
        try {
            setRespondingShareId(acceptShareTarget._id);
            const res = await api.post(`/ta/hiring-request/${acceptShareTarget._id}/respond-share`, {
                action: 'accept',
                clientName: matchedClient?.name || chosenClient,
                clientId: matchedClient?.id && matchedClient.id !== matchedClient.name ? matchedClient.id : undefined
            });
            toast.success(res.data?.message || `Requisition accepted under "${chosenClient}"`);
            setPendingSharedRequests((prev) => prev.filter((item) => item._id !== acceptShareTarget._id));
            setAcceptShareTarget(null);
            setSelectedShareClientName('');
            invalidateTACaches();
            window.dispatchEvent(new Event('refreshNotifications'));
            await loadDashboard({ silent: true });
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.message || 'Failed to accept shared requisition');
        } finally {
            setRespondingShareId(null);
        }
    };

    const handleRejectSharedRequest = async (shareReq) => {
        if (!shareReq?._id) return;
        try {
            setRespondingShareId(shareReq._id);
            const res = await api.post(`/ta/hiring-request/${shareReq._id}/respond-share`, {
                action: 'reject'
            });
            toast.success(res.data?.message || 'Shared requisition request declined');
            setPendingSharedRequests((prev) => prev.filter((item) => item._id !== shareReq._id));
            setDenyShareTarget(null);
            window.dispatchEvent(new Event('refreshNotifications'));
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.message || 'Failed to decline shared requisition');
        } finally {
            setRespondingShareId(null);
        }
    };

    const renderOverview = () => (
        <div className="space-y-7">
            {/* ========================================================================= */}
            {/* INCOMING CROSS-TENANT SHARED REQUISITION REQUESTS                         */}
            {/* ========================================================================= */}
            {pendingSharedRequests.length > 0 && (
                <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-white p-4 sm:p-5 shadow-xs space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                                <Share2 size={18} />
                            </div>
                            <div>
                                <h2 className="font-ta-head text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                                    Incoming Shared Requisition Requests
                                    <span className="inline-flex items-center rounded-full bg-indigo-100 px-2 py-0.5 text-[9.5px] font-bold text-indigo-700">
                                        {pendingSharedRequests.length} Pending
                                    </span>
                                </h2>
                                <p className="text-[10px] text-slate-500">
                                    External workspaces have shared requisitions with you. Accept and assign a client to view them under that client, or deny the request.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {pendingSharedRequests.map((item) => {
                            const isBusy = respondingShareId === item._id;
                            const shareScopeLabel = item.shareType === 'all'
                                ? 'All Data'
                                : item.shareType === 'phase1'
                                    ? 'Phase 1 Only'
                                    : item.shareType === 'phase2'
                                        ? 'Phase 2 Only'
                                        : 'Public Applications';
                            return (
                                <div
                                    key={item._id}
                                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs flex flex-col justify-between gap-3"
                                >
                                    <div className="space-y-1.5">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                                        {item.requestId}
                                                    </span>
                                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                                                        From: {item.originCompanyName || item.originCompanySubdomain || 'Partner Workspace'}
                                                    </span>
                                                </div>
                                                <h3 className="text-xs font-bold text-slate-900 mt-1 truncate">
                                                    {item.roleTitle}
                                                </h3>
                                            </div>
                                            <span className={`shrink-0 text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                                                item.accessLevel === 'view_only'
                                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            }`}>
                                                {item.accessLevel === 'view_only' ? 'View Only' : 'Full Access'}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
                                            {item.department && <span>Dept: <strong className="text-slate-700">{item.department}</strong></span>}
                                            <span>Positions: <strong className="text-slate-700">{item.openPositions}</strong></span>
                                            <span>Scope: <strong className="text-slate-700">{shareScopeLabel}</strong></span>
                                            {item.originClient && <span>Source Client: <strong className="text-slate-700">{item.originClient}</strong></span>}
                                        </div>
                                        <p className="text-[9.5px] text-slate-400">
                                            Shared {item.sharedAt ? formatRelativeTimestamp(item.sharedAt) : 'recently'}
                                            {item.sharedBy?.firstName ? ` by ${item.sharedBy.firstName} ${item.sharedBy.lastName || ''}` : ''}
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => setDenyShareTarget(item)}
                                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 transition disabled:opacity-50 cursor-pointer"
                                        >
                                            <Ban size={12} />
                                            Deny
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => openAcceptShareModal(item)}
                                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 transition shadow-2xs disabled:opacity-50 cursor-pointer"
                                        >
                                            <CheckCircle2 size={12} />
                                            Accept
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}
            {/* ========================================================================= */}
            {/* FIRST HALF: Inbound & Public Profiles Received via Website & Public Posts */}
            {/* ========================================================================= */}
            <section className="space-y-4">
                {/* Section Header */}
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 via-blue-700 to-indigo-600 text-white shadow-md shadow-blue-500/20">
                        <Globe size={20} />
                    </div>
                    <div>
                        <h2 className="font-ta-head text-sm sm:text-base font-bold tracking-tight text-slate-900">
                            Public Profiles Intake & Position Distribution
                        </h2>
                    </div>
                </div>

                {/* Hero Banner: Real Total Public Profiles Received (White Background Theme) */}
                <div className="relative overflow-hidden rounded-2xl bg-white p-3.5 sm:p-4 text-slate-900 shadow-sm border border-slate-200/90">
                    <div className="absolute right-0 top-0 -mt-10 -mr-10 h-56 w-56 rounded-full bg-blue-50/70 blur-3xl pointer-events-none" />
                    <div className="absolute left-1/3 bottom-0 -mb-10 h-40 w-40 rounded-full bg-indigo-50/50 blur-2xl pointer-events-none" />

                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-semibold text-blue-700 border border-blue-200/60">
                                    Websites & Public Posts Channels
                                </span>
                                <span className="text-[9px] text-slate-500 font-medium">Real-time Sourcing</span>
                            </div>
                            <div>
                                <div className="flex items-baseline gap-2 flex-wrap">
                                    <span className="font-ta-head text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                                        Total {publicProfilesData.totalCount}
                                    </span>
                                    <span className="text-[11px] sm:text-xs font-semibold text-slate-600">
                                        Public {publicProfilesData.totalCount === 1 ? 'Profile' : 'Profiles'} Received
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Position Titles & Profiles Count Showcase */}
                <SectionCard
                    title="Public Applications by Requisition"
                    action={
                        publicProfilesData.positions.length > 5 ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setModalPositionSearchTerm('');
                                    setShowAllPublicPositionsModal(true);
                                }}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 hover:text-blue-700 transition"
                            >
                                View all ({publicProfilesData.positions.length})
                                <ArrowRight size={13} />
                            </button>
                        ) : null
                    }
                >
                    <div className="space-y-3.5">
                        {publicProfilesData.positions.length > 0 ? (
                            <>
                                {/* Search Toolbar */}
                                <div className="flex items-center justify-between gap-2.5 pb-1">
                                    <div className="relative flex-1 max-w-sm">
                                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            value={positionSearchTerm}
                                            onChange={(e) => setPositionSearchTerm(e.target.value)}
                                            placeholder="Search requisition name..."
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                                        />
                                        {positionSearchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setPositionSearchTerm('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 hover:text-slate-600"
                                            >
                                                Clear
                                            </button>
                                        )}
                                    </div>
                                    <span className="text-[11px] font-medium text-slate-500">
                                        {filteredPositions.length} {filteredPositions.length === 1 ? 'Requisition' : 'Requisitions'}
                                    </span>
                                </div>

                                {/* Requisitions Row Format */}
                                {filteredPositions.length ? (
                                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                                        {/* Table Header */}
                                        <div className="hidden sm:grid sm:grid-cols-12 border-b border-slate-200 bg-slate-50/90 px-4 py-2 text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                                            <div className="sm:col-span-4">Requisition Name</div>
                                            <div className="sm:col-span-2">Client Name</div>
                                            <div className="sm:col-span-2 text-center">Total Sourced Candidates</div>
                                            <div className="sm:col-span-2 text-center">RG Public Profiles</div>
                                            <div className="sm:col-span-2 text-right">Public Profiles</div>
                                        </div>

                                        {/* Table Rows: Recent 5 */}
                                        <div className="divide-y divide-slate-100">
                                            {filteredPositions.slice(0, 5).map((pos) => (
                                                <div
                                                    key={pos.title}
                                                    onClick={() => {
                                                        if (pos.reqId) {
                                                            navigate(`/ta/view/${pos.reqId}?tab=public applications`);
                                                        } else {
                                                            navigate('/ta?tab=applications');
                                                        }
                                                    }}
                                                    className="group flex flex-col sm:grid sm:grid-cols-12 sm:items-center px-4 py-2.5 hover:bg-blue-50/40 cursor-pointer transition-colors"
                                                >
                                                    {/* Requisition Name */}
                                                    <div className="sm:col-span-4 flex items-center gap-2 min-w-0">
                                                        <BriefcaseBusiness size={13} className="text-blue-600 shrink-0" />
                                                        <span 
                                                            className="text-[11px] font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate" 
                                                            title={pos.title + (pos.desiredPositions?.length ? ` (${pos.desiredPositions.join(', ')})` : '')}
                                                        >
                                                            {pos.title}
                                                        </span>
                                                    </div>

                                                    {/* Client Name */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-start mt-1.5 sm:mt-0 text-[11px] min-w-0">
                                                        <span className="text-[10px] text-slate-500 sm:hidden font-medium">Client Name:</span>
                                                        <span className="truncate text-slate-700 font-medium" title={pos.client || '-'}>
                                                            {pos.client || '-'}
                                                        </span>
                                                    </div>

                                                    {/* Total Sourced Candidates on that Requisition */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-center mt-1.5 sm:mt-0 text-[11px]">
                                                        {!pos.isUnlisted && (
                                                            <>
                                                                <span className="text-[10px] text-slate-500 sm:hidden font-medium">Total Sourced Candidates:</span>
                                                                <span className="inline-flex items-center justify-center min-w-[26px] px-2 py-0.5 rounded-md bg-slate-100 font-bold text-slate-800 text-[11px]">
                                                                    {pos.totalSourcedCandidates ?? 0}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>

                                                    {/* RG Public Profiles on that Requisition */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-center mt-1.5 sm:mt-0 text-[11px]">
                                                        {pos.isResourceGatewayPublic ? (
                                                            <>
                                                                <span className="text-[10px] text-slate-500 sm:hidden font-medium">RG Public Profiles:</span>
                                                                <span className="inline-flex items-center justify-center min-w-[26px] px-2 py-0.5 rounded-md bg-cyan-50 border border-cyan-200/70 font-bold text-cyan-700 text-[11px]">
                                                                    {pos.rgProfilesCount ?? 0}
                                                                </span>
                                                            </>
                                                        ) : null}
                                                    </div>

                                                    {/* Public Profiles on that Requisition */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-end mt-1.5 sm:mt-0 text-[11px]">
                                                        <span className="text-[10px] text-slate-500 sm:hidden font-medium">Public Profiles:</span>
                                                        <span className="inline-flex items-center justify-center min-w-[26px] px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200/70 font-bold text-blue-700 text-[11px]">
                                                            {pos.totalProfiles}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Show More / View All bar if more than 5 */}
                                        {filteredPositions.length > 5 && (
                                            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
                                                <span className="text-[11.5px] font-medium text-slate-500">
                                                    Showing recent 5 of {filteredPositions.length} requisitions
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setModalPositionSearchTerm(positionSearchTerm);
                                                        setShowAllPublicPositionsModal(true);
                                                    }}
                                                    className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 transition"
                                                >
                                                    View all ({publicProfilesData.positions.length})
                                                    <ArrowRight size={13} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
                                        <FileText size={24} className="mx-auto text-slate-400 mb-2" />
                                        <p className="text-xs font-semibold text-slate-700">No requisitions match your search</p>
                                        <p className="text-[10.5px] text-slate-500 mt-0.5">Try clearing your search term.</p>
                                        {positionSearchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setPositionSearchTerm('')}
                                                className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                                Clear Search
                                            </button>
                                        )}
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
                                <Globe size={24} className="mx-auto text-slate-400 mb-2" />
                                <p className="text-xs font-semibold text-slate-700">No public applications received yet</p>
                                <p className="text-[10.5px] text-slate-500 mt-0.5 max-w-sm mx-auto">
                                    Candidate applications received directly through official careers portals and public job postings will appear here in real-time.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => navigate('/ta?tab=applications')}
                                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 shadow-xs"
                                >
                                    <Users size={13} />
                                    View Applications Hub
                                </button>
                            </div>
                        )}
                    </div>
                </SectionCard>

                {/* View All Requisitions Pop-up Modal */}
                {showAllPublicPositionsModal && typeof document !== 'undefined' && createPortal(
                    <div 
                        className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/60 p-4 sm:p-6 backdrop-blur-xs"
                        onClick={() => setShowAllPublicPositionsModal(false)}
                    >
                        <div 
                            className="relative flex flex-col w-full max-w-4xl max-h-[88vh] rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-slate-50/80">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                                        <BriefcaseBusiness size={18} />
                                    </div>
                                    <div>
                                        <h3 className="font-ta-head text-base font-bold text-slate-900">
                                            All Requisitions & Public Applications
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Showing {modalFilteredPositions.length} of {publicProfilesData.positions.length} requisitions
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowAllPublicPositionsModal(false)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition"
                                    title="Close"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Modal Search Toolbar */}
                            <div className="border-b border-slate-100 bg-white px-5 py-3">
                                <div className="relative">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={modalPositionSearchTerm}
                                        onChange={(e) => setModalPositionSearchTerm(e.target.value)}
                                        placeholder="Search requisition name..."
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-8 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                                        autoFocus
                                    />
                                    {modalPositionSearchTerm && (
                                        <button
                                            type="button"
                                            onClick={() => setModalPositionSearchTerm('')}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-600"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Modal Table Content (Scrollable) */}
                            <div className="flex-1 overflow-y-auto p-5">
                                {modalFilteredPositions.length ? (
                                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                                        {/* Table Header (Sticky) */}
                                        <div className="sticky top-0 z-10 hidden sm:grid sm:grid-cols-12 border-b border-slate-200 bg-slate-100/95 px-4 py-2.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-600 backdrop-blur-xs">
                                            <div className="sm:col-span-4">Requisition Name</div>
                                            <div className="sm:col-span-2">Client Name</div>
                                            <div className="sm:col-span-2 text-center">Total Sourced Candidates</div>
                                            <div className="sm:col-span-2 text-center">RG Public Profiles</div>
                                            <div className="sm:col-span-2 text-right">Public Profiles</div>
                                        </div>

                                        {/* Table Rows */}
                                        <div className="divide-y divide-slate-100">
                                            {modalFilteredPositions.map((pos) => (
                                                <div
                                                    key={pos.title}
                                                    onClick={() => {
                                                        setShowAllPublicPositionsModal(false);
                                                        if (pos.reqId) {
                                                            navigate(`/ta/view/${pos.reqId}?tab=public applications`);
                                                        } else {
                                                            navigate('/ta?tab=applications');
                                                        }
                                                    }}
                                                    className="group flex flex-col sm:grid sm:grid-cols-12 sm:items-center px-4 py-3 hover:bg-blue-50/50 cursor-pointer transition-colors"
                                                    title="Click to open public applications for this requisition"
                                                >
                                                    {/* Requisition Name */}
                                                    <div className="sm:col-span-4 flex items-center gap-2 min-w-0">
                                                        <BriefcaseBusiness size={14} className="text-blue-600 shrink-0 group-hover:scale-110 transition-transform" />
                                                        <span 
                                                            className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate" 
                                                            title={pos.title + (pos.desiredPositions?.length ? ` (${pos.desiredPositions.join(', ')})` : '')}
                                                        >
                                                            {pos.title}
                                                        </span>
                                                    </div>

                                                    {/* Client Name */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-start mt-1.5 sm:mt-0 text-xs min-w-0">
                                                        <span className="text-[11px] text-slate-500 sm:hidden font-medium">Client Name:</span>
                                                        <span className="truncate text-slate-700 font-medium" title={pos.client || '-'}>
                                                            {pos.client || '-'}
                                                        </span>
                                                    </div>

                                                    {/* Total Sourced Candidates */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-center mt-1.5 sm:mt-0 text-xs">
                                                        {!pos.isUnlisted && (
                                                            <>
                                                                <span className="text-[11px] text-slate-500 sm:hidden font-medium">Total Sourced Candidates:</span>
                                                                <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-slate-100 font-bold text-slate-800 text-xs">
                                                                    {pos.totalSourcedCandidates ?? 0}
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>

                                                    {/* RG Public Profiles */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-center mt-1.5 sm:mt-0 text-xs">
                                                        {pos.isResourceGatewayPublic ? (
                                                            <>
                                                                <span className="text-[11px] text-slate-500 sm:hidden font-medium">RG Public Profiles:</span>
                                                                <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-cyan-50 border border-cyan-200/70 font-bold text-cyan-700 text-xs">
                                                                    {pos.rgProfilesCount ?? 0}
                                                                </span>
                                                            </>
                                                        ) : null}
                                                    </div>

                                                    {/* Public Profiles */}
                                                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-end mt-1.5 sm:mt-0 text-xs">
                                                        <span className="text-[11px] text-slate-500 sm:hidden font-medium">Public Profiles:</span>
                                                        <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200/70 font-bold text-blue-700 text-xs group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                                            {pos.totalProfiles}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
                                        <FileText size={24} className="mx-auto text-slate-400 mb-2" />
                                        <p className="text-xs font-semibold text-slate-700">No requisitions match your search</p>
                                        <p className="text-[10.5px] text-slate-500 mt-0.5">Try clearing your search term.</p>
                                        {modalPositionSearchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setModalPositionSearchTerm('')}
                                                className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                                Clear Search
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
                                <span>Click any requisition to open its public applications</span>
                                <button
                                    type="button"
                                    onClick={() => setShowAllPublicPositionsModal(false)}
                                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 transition shadow-2xs"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </section>

            {/* ========================================================================= */}
            {/* SECTION DIVIDER: Separation between First Half and Second Half           */}
            {/* ========================================================================= */}
            <div className="relative py-2">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-slate-300/80" />
                </div>
                <div className="relative flex items-center justify-between">
                    <div className="bg-[#f4f5f7] pr-3 flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-white shadow-xs">
                            <BarChart3 size={13} />
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md shadow-2xs">
                            Requisition & Sourcing Analytics
                        </span>
                    </div>
                    <div className="bg-[#f4f5f7] pl-3">
                        <Link to="/ta/analysis" className="text-[10.5px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                            Full KPI Analytics <ArrowRight size={11} />
                        </Link>
                    </div>
                </div>
            </div>

            {/* ========================================================================= */}
            {/* SECOND HALF: Current Executive Analytics Suite & Requisition Performance  */}
            {/* ========================================================================= */}
            <section className="space-y-4">
                {/* 1. Primary Stat Cards */}
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {primaryStatCards.map((card) => <PrimaryStatCard key={card.label} {...card} />)}
                </div>

                {/* 2. Trend Metric Cards */}
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {overviewTrendCards.map((card) => <TrendMetricCard key={card.label} {...card} />)}
                </div>

                {/* 3. Charts Row: Hiring Momentum & Source Breakdown */}
                <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
                    <SectionCard
                        title="Hiring Momentum"
                        action={<span className="text-[8.5px] font-bold uppercase tracking-[0.14em] text-slate-400">Last sourced trend</span>}
                    >
                        {trendData.length ? (
                            <div className="h-56">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={trendData}>
                                        <defs>
                                            <linearGradient id="taTrendFill" x1="0" x2="0" y1="0" y2="1">
                                                <stop offset="0%" stopColor="#1A56DB" stopOpacity={0.25} />
                                                <stop offset="100%" stopColor="#1A56DB" stopOpacity={0.03} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid vertical={false} stroke="#e2e8f0" />
                                        <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={9} />
                                        <YAxis tickLine={false} axisLine={false} fontSize={9} width={24} />
                                        <Tooltip />
                                        <Area type="monotone" dataKey="sourced" stroke="#1A56DB" strokeWidth={2.5} fill="url(#taTrendFill)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <p className="text-[10px] text-slate-500">Not enough trend data yet.</p>
                        )}
                    </SectionCard>

                    <SectionCard
                        title="Source Breakdown"
                        action={<Link to="/ta/analysis" className="text-[10px] font-semibold text-blue-600 hover:text-blue-700">Open full analysis</Link>}
                    >
                        <div className="space-y-3">
                            {overviewSourceAnalysis.length ? overviewSourceAnalysis.map((item) => (
                                <div key={item.name}>
                                    <div className="mb-1.5 flex items-center justify-between text-[10px]">
                                        <span className="font-semibold text-slate-700">{item.name}</span>
                                        <span className="text-slate-500">{formatCompact(item.sourced || 0)}</span>
                                    </div>
                                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                                        <div
                                            className="h-full rounded-full bg-blue-600"
                                            style={{ width: `${Math.max(8, ((item.sourced || 0) / maxSourceValue) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            )) : (
                                <p className="text-[10px] text-slate-500">No source data available yet.</p>
                            )}
                        </div>
                    </SectionCard>
                </div>

                {/* 4. Operational Table: Recent Requisitions (Full Width) */}
                <SectionCard
                    title="Recent Requisitions"
                    action={
                        <div className="flex items-center gap-3">
                            {activeRequests.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setModalReqSearchTerm('');
                                        setShowAllRequisitionsModal(true);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 hover:text-blue-700 transition"
                                >
                                    View all ({activeRequests.length})
                                    <ArrowRight size={13} />
                                </button>
                            )}
                            <Link to="/ta?tab=clients" className="text-[10px] font-semibold text-slate-500 hover:text-slate-700">Open client workspace</Link>
                        </div>
                    }
                >
                    <div className="scrollbar-hide overflow-x-auto">
                        {recentRequests.length ? (
                            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                                <table className="min-w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 bg-slate-50/90 text-left text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-500">
                                            <th className="px-4 py-2.5">Requisition Name</th>
                                            <th className="px-3.5 py-2.5">Client Name</th>
                                            <th className="px-3.5 py-2.5">Department Name</th>
                                            <th className="px-3.5 py-2.5 text-center">Total Sourced Candidates</th>
                                            <th className="px-3.5 py-2.5 text-center">Relevant Candidates</th>
                                            <th className="px-3.5 py-2.5 text-center">Interview Scheduled Candidates</th>
                                            <th className="px-3.5 py-2.5">Requisition Opens Date</th>
                                            <th className="px-4 py-2.5 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {recentRequests.map((request) => (
                                            <tr 
                                                key={request._id} 
                                                onClick={() => navigate(`/ta/view/${request._id}${request.status === 'Approved' || request.status === 'Closed' ? '?tab=applications' : ''}`)}
                                                className="group hover:bg-blue-50/40 cursor-pointer transition-colors"
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <BriefcaseBusiness size={14} className="text-blue-600 shrink-0 group-hover:scale-105 transition-transform" />
                                                        <span 
                                                            className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate max-w-[220px]" 
                                                            title={request.roleDetails?.title}
                                                        >
                                                            {request.roleDetails?.title || 'Untitled Requisition'}
                                                        </span>
                                                        {request.isShared && (
                                                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0" title={`Shared by ${request.originCompanyName || 'another workspace'}`}>
                                                                <Share2 size={9} /> Shared
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-3 text-slate-700 font-medium whitespace-nowrap">{request.client || '-'}</td>
                                                <td className="px-3.5 py-3 text-slate-700 whitespace-nowrap">{request.roleDetails?.department || 'General'}</td>
                                                <td className="px-3.5 py-3 text-center">
                                                    <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-slate-100 font-bold text-slate-800 text-xs">
                                                        {request.totalSourcedCandidates ?? 0}
                                                    </span>
                                                </td>
                                                <td className="px-3.5 py-3 text-center">
                                                    <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70 font-bold text-emerald-700 text-xs">
                                                        {request.totalInterestedCandidates ?? 0}
                                                    </span>
                                                </td>
                                                <td className="px-3.5 py-3 text-center">
                                                    <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-purple-50 border border-purple-200/70 font-bold text-purple-700 text-xs">
                                                        {request.totalInterviewScheduledCandidates ?? 0}
                                                    </span>
                                                </td>
                                                <td className="px-3.5 py-3 whitespace-nowrap">
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold text-slate-800 text-xs">
                                                            {request.createdAt ? format(new Date(request.createdAt), 'dd MMM yyyy') : '-'}
                                                        </span>
                                                        {request.createdAt && (
                                                            <span className="text-[9.5px] text-slate-400">
                                                                {formatRelativeTimestamp(request.createdAt)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/ta/view/${request._id}${request.status === 'Approved' || request.status === 'Closed' ? '?tab=applications' : ''}`);
                                                        }}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-blue-600 hover:text-white hover:border-blue-600"
                                                    >
                                                        View
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {/* Footer showing Recent 10 + View All if > 10 */}
                                {activeRequests.length > 10 && (
                                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
                                        <span className="text-[11.5px] font-medium text-slate-500">
                                            Showing recent 10 of {activeRequests.length} requisitions
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setModalReqSearchTerm('');
                                                setShowAllRequisitionsModal(true);
                                            }}
                                            className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700 transition"
                                        >
                                            View all ({activeRequests.length})
                                            <ArrowRight size={13} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <p className="text-[10px] text-slate-500">No requisitions found for this workspace yet.</p>
                        )}
                    </div>
                </SectionCard>



                {/* All Requisitions Pop-up Modal */}
                {showAllRequisitionsModal && typeof document !== 'undefined' && createPortal(
                    <div
                        className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/60 p-4 sm:p-6 backdrop-blur-xs animate-in fade-in duration-200"
                        onClick={() => setShowAllRequisitionsModal(false)}
                    >
                        <div
                            className="relative flex flex-col w-full max-w-5xl max-h-[88vh] rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 bg-slate-50/80">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                                        <BriefcaseBusiness size={18} />
                                    </div>
                                    <div>
                                        <h3 className="font-ta-head text-base font-bold text-slate-900">
                                            All Requisitions
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            Showing {modalFilteredRequests.length} of {activeRequests.length} requisitions
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowAllRequisitionsModal(false)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition"
                                    title="Close"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Modal Search Toolbar */}
                            <div className="border-b border-slate-100 bg-white px-5 py-3">
                                <div className="relative">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={modalReqSearchTerm}
                                        onChange={(e) => setModalReqSearchTerm(e.target.value)}
                                        placeholder="Search by requisition name, client, department..."
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-8 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 transition"
                                        autoFocus
                                    />
                                    {modalReqSearchTerm && (
                                        <button
                                            type="button"
                                            onClick={() => setModalReqSearchTerm('')}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 hover:text-slate-600"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Modal Table Content (Scrollable) */}
                            <div className="flex-1 overflow-y-auto p-5">
                                {modalFilteredRequests.length ? (
                                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                                        <table className="min-w-full text-xs">
                                            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-100/95 text-left text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-500 backdrop-blur-xs">
                                                <tr>
                                                    <th className="px-4 py-2.5">Requisition Name</th>
                                                    <th className="px-3.5 py-2.5">Client Name</th>
                                                    <th className="px-3.5 py-2.5">Department Name</th>
                                                    <th className="px-3.5 py-2.5 text-center">Total Sourced Candidates</th>
                                                    <th className="px-3.5 py-2.5 text-center">Relevant Candidates</th>
                                                    <th className="px-3.5 py-2.5 text-center">Interview Scheduled Candidates</th>
                                                    <th className="px-3.5 py-2.5">Requisition Opens Date</th>
                                                    <th className="px-4 py-2.5 text-right">Action</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {modalFilteredRequests.map((request) => (
                                                    <tr
                                                        key={request._id}
                                                        onClick={() => {
                                                            setShowAllRequisitionsModal(false);
                                                            navigate(`/ta/view/${request._id}${request.status === 'Approved' || request.status === 'Closed' ? '?tab=applications' : ''}`);
                                                        }}
                                                        className="group hover:bg-blue-50/40 cursor-pointer transition-colors"
                                                    >
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-2 min-w-0">
                                                                <BriefcaseBusiness size={14} className="text-blue-600 shrink-0 group-hover:scale-105 transition-transform" />
                                                                <span className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors truncate max-w-[220px]" title={request.roleDetails?.title}>
                                                                    {request.roleDetails?.title || 'Untitled Requisition'}
                                                                </span>
                                                                {request.isShared && (
                                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0" title={`Shared by ${request.originCompanyName || 'another workspace'}`}>
                                                                        <Share2 size={9} /> Shared
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-3.5 py-3 text-slate-700 font-medium whitespace-nowrap">{request.client || '-'}</td>
                                                        <td className="px-3.5 py-3 text-slate-700 whitespace-nowrap">{request.roleDetails?.department || 'General'}</td>
                                                        <td className="px-3.5 py-3 text-center">
                                                            <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-slate-100 font-bold text-slate-800 text-xs">
                                                                {request.totalSourcedCandidates ?? 0}
                                                            </span>
                                                        </td>
                                                        <td className="px-3.5 py-3 text-center">
                                                            <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70 font-bold text-emerald-700 text-xs">
                                                                {request.totalInterestedCandidates ?? 0}
                                                            </span>
                                                        </td>
                                                        <td className="px-3.5 py-3 text-center">
                                                            <span className="inline-flex items-center justify-center min-w-[28px] px-2.5 py-0.5 rounded-md bg-purple-50 border border-purple-200/70 font-bold text-purple-700 text-xs">
                                                                {request.totalInterviewScheduledCandidates ?? 0}
                                                            </span>
                                                        </td>
                                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                                            <div className="flex flex-col">
                                                                <span className="font-semibold text-slate-800 text-xs">
                                                                    {request.createdAt ? format(new Date(request.createdAt), 'dd MMM yyyy') : '-'}
                                                                </span>
                                                                {request.createdAt && (
                                                                    <span className="text-[9.5px] text-slate-400">
                                                                        {formatRelativeTimestamp(request.createdAt)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setShowAllRequisitionsModal(false);
                                                                    navigate(`/ta/view/${request._id}${request.status === 'Approved' || request.status === 'Closed' ? '?tab=applications' : ''}`);
                                                                }}
                                                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-blue-600 hover:text-white hover:border-blue-600"
                                                            >
                                                                View
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
                                        <FileText size={24} className="mx-auto text-slate-400 mb-2" />
                                        <p className="text-xs font-semibold text-slate-700">No requisitions match your search</p>
                                        <p className="text-[10.5px] text-slate-500 mt-0.5">Try clearing your search term.</p>
                                        {modalReqSearchTerm && (
                                            <button
                                                type="button"
                                                onClick={() => setModalReqSearchTerm('')}
                                                className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                                Clear Search
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3 text-xs text-slate-500">
                                <span>Click any requisition row or View button to open details</span>
                                <button
                                    type="button"
                                    onClick={() => setShowAllRequisitionsModal(false)}
                                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 transition shadow-2xs"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
            </section>
        </div>
    );

    const renderRequisitions = () => (
        <SectionCard
            title="Requisition Command View"
            action={<Link to="/ta/create-request" className="text-[11px] font-semibold text-blue-600 hover:text-blue-700">+ Create new requisition</Link>}
        >
            {/* Top Metric Cards (Includes Shared Requisitions card only when shared requisitions exist) */}
            <div className={`mb-6 grid gap-4 ${sharedRequestsCount > 0 ? 'grid-cols-2 lg:grid-cols-5' : 'grid-cols-2 md:grid-cols-4'}`}>
                <div 
                    onClick={() => handleSelectReqType('all')}
                    className={`rounded-xl p-3.5 cursor-pointer transition-all border ${
                        reqTypeFilter === 'all' 
                            ? 'bg-white border-blue-300 ring-2 ring-blue-500/20 shadow-xs' 
                            : 'bg-slate-50 border-slate-100 hover:bg-slate-100/80'
                    }`}
                >
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">Total Requisitions</p>
                    <p className="font-ta-head mt-2 text-xl font-bold text-slate-950">{reqTotalRequests || requests.length}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">Approved</p>
                    <p className="font-ta-head mt-2 text-xl font-bold text-emerald-600">{approvedRequestsCount}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">Pending Review</p>
                    <p className="font-ta-head mt-2 text-xl font-bold text-amber-600">{pendingRequestsCount}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">Closed</p>
                    <p className="font-ta-head mt-2 text-xl font-bold text-slate-600">{requests.filter((item) => item.status === 'Closed').length}</p>
                </div>

                {/* Shared Requisitions Card — ONLY rendered when there are shared requisitions */}
                {sharedRequestsCount > 0 && (
                    <div 
                        onClick={() => handleSelectReqType(reqTypeFilter === 'shared' ? 'all' : 'shared')}
                        className={`group relative overflow-hidden rounded-xl p-3.5 cursor-pointer transition-all border ${
                            reqTypeFilter === 'shared'
                                ? 'bg-indigo-50/90 border-indigo-300 ring-2 ring-indigo-500/25 shadow-xs'
                                : 'bg-gradient-to-br from-indigo-50/60 to-purple-50/40 border-indigo-200/80 hover:border-indigo-300 hover:bg-indigo-50'
                        }`}
                        title="Click to view shared requisitions"
                    >
                        <div className="flex items-center justify-between">
                            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-indigo-700 flex items-center gap-1.5">
                                <Share2 size={12} className="text-indigo-600" />
                                Shared Requisitions
                            </p>
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-100 text-indigo-700">
                                {reqTypeFilter === 'shared' ? 'Active' : 'Shared'}
                            </span>
                        </div>
                        <div className="mt-2 flex items-baseline justify-between">
                            <p className="font-ta-head text-xl font-bold text-indigo-950">{sharedRequestsCount}</p>
                            <span className="text-[10px] font-medium text-indigo-600 group-hover:underline">
                                {reqTypeFilter === 'shared' ? 'Filtered ✓' : 'View shared →'}
                            </span>
                        </div>
                    </div>
                )}
            </div>

            {/* Scope Filter Tabs (All / Internal / Shared) */}
            <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-slate-200/80 pb-2.5">
                <button
                    type="button"
                    onClick={() => handleSelectReqType('all')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        reqTypeFilter === 'all'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                >
                    <FolderKanban size={13} />
                    All Requisitions
                    <span className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${reqTypeFilter === 'all' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        {requests.length}
                    </span>
                </button>

                <button
                    type="button"
                    onClick={() => handleSelectReqType('internal')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        reqTypeFilter === 'internal'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                    }`}
                >
                    <BriefcaseBusiness size={13} />
                    Internal Requisitions
                    <span className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${reqTypeFilter === 'internal' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                        {internalRequestsCount}
                    </span>
                </button>

                {sharedRequestsCount > 0 && (
                    <button
                        type="button"
                        onClick={() => handleSelectReqType('shared')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                            reqTypeFilter === 'shared'
                                ? 'bg-indigo-600 text-white shadow-xs'
                                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                        }`}
                    >
                        <Share2 size={13} />
                        Shared with Us
                        <span className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${reqTypeFilter === 'shared' ? 'bg-indigo-700 text-white' : 'bg-indigo-200/80 text-indigo-900'}`}>
                            {sharedRequestsCount}
                        </span>
                    </button>
                )}

                <button
                    type="button"
                    onClick={() => handleSelectReqType('shared_by_me')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        reqTypeFilter === 'shared_by_me'
                            ? 'bg-violet-600 text-white shadow-xs'
                            : 'bg-violet-50 text-violet-700 hover:bg-violet-100 border border-violet-200'
                    }`}
                >
                    <Share2 size={13} />
                    Shared by Us
                    <span className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${reqTypeFilter === 'shared_by_me' ? 'bg-violet-700 text-white' : 'bg-violet-200/80 text-violet-900'}`}>
                        {sharedByMeCount}
                    </span>
                </button>
            </div>

            {/* Banner when viewing Shared Requisitions */}
            {reqTypeFilter === 'shared' && (
                <div className="mb-4 flex items-center justify-between rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-purple-50/50 to-white px-3.5 py-2.5 text-xs text-indigo-900">
                    <div className="flex items-center gap-2">
                        <Share2 size={15} className="text-indigo-600 shrink-0" />
                        <span>
                            Showing requisitions shared from other workspaces. Candidate actions update live according to the granted scope.
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleSelectReqType('all')}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline shrink-0"
                    >
                        Show all requisitions
                    </button>
                </div>
            )}

            {reqTypeFilter === 'shared_by_me' && (
                <div className="mb-4 flex items-center justify-between rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50/80 via-indigo-50/50 to-white px-3.5 py-2.5 text-xs text-violet-900">
                    <div className="flex items-center gap-2">
                        <Share2 size={15} className="text-violet-600 shrink-0" />
                        <span>
                            Showing requisitions your workspace has shared with partner companies, along with each partner&apos;s acceptance status.
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleSelectReqType('all')}
                        className="text-[11px] font-semibold text-violet-600 hover:underline shrink-0"
                    >
                        Show all requisitions
                    </button>
                </div>
            )}

            {/* Search & Filter Controls */}
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between bg-slate-50/70 p-3 rounded-xl border border-slate-200/80">
                <div className="relative flex-1 max-w-md">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={reqSearchInput}
                        onChange={(e) => {
                            setReqSearchInput(e.target.value);
                            setReqPage(1);
                        }}
                        placeholder="Search requisition ID, title, client, department..."
                        className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    {reqSearchInput && (
                        <button
                            type="button"
                            onClick={() => {
                                setReqSearchInput('');
                                setReqPage(1);
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
                        >
                            ×
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <span>Status:</span>
                        <select
                            value={reqStatusFilter}
                            onChange={(e) => {
                                setReqStatusFilter(e.target.value);
                                setReqPage(1);
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                        >
                            <option value="All">All Statuses</option>
                            <option value="Approved">Approved</option>
                            <option value="Pending_Approval">Pending Approval</option>
                            <option value="Submitted">Submitted</option>
                            <option value="Draft">Draft</option>
                            <option value="Closed">Closed</option>
                            <option value="Rejected">Rejected</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <span>Show:</span>
                        <select
                            value={reqLimit}
                            onChange={(e) => {
                                setReqLimit(Number(e.target.value));
                                setReqPage(1);
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
                        >
                            <option value={30}>30 per page</option>
                            <option value={50}>50 per page</option>
                            <option value={100}>100 per page</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="overflow-x-auto min-h-[300px]">
                {isReqLoading ? (
                    <div className="py-12 text-center text-xs font-medium text-slate-400 animate-pulse">
                        Loading requisitions...
                    </div>
                ) : (
                    <table className="min-w-full text-xs">
                        <thead>
                            <tr className="border-b border-slate-200 text-left text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                <th className="px-4 py-3">Role / Request ID</th>
                                <th className="px-4 py-3">Client</th>
                                <th className="px-4 py-3">Department</th>
                                <th className="px-4 py-3">Created Date</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {reqList.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                                        {reqTypeFilter === 'shared'
                                            ? 'No shared requisitions found.'
                                            : reqTypeFilter === 'shared_by_me'
                                                ? 'You have not shared any requisitions with other companies yet.'
                                                : reqTypeFilter === 'internal'
                                                    ? 'No internal requisitions found.'
                                                    : 'No requisitions found matching your search.'}
                                    </td>
                                </tr>
                            ) : (
                                reqList.map((request) => {
                                    const outgoingShares = Array.isArray(request.sharedWithTenants) && request.sharedWithTenants.length > 0
                                        ? request.sharedWithTenants
                                        : (Array.isArray(request.sharedTenants) ? request.sharedTenants.map((st) => ({
                                            companyId: st.companyId?._id || st.companyId,
                                            name: st.tenantName || st.companyId?.name || st.tenantSubdomain || 'Partner Workspace',
                                            status: st.status || 'Accepted'
                                        })) : []);

                                    return (
                                    <tr
                                        key={request._id}
                                        className="cursor-pointer border-b border-slate-100 transition hover:bg-slate-50"
                                        onClick={() => navigate(`/ta/view/${request._id}${request.status === 'Approved' || request.status === 'Closed' ? '?tab=applications' : ''}`)}
                                    >
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <p className="font-semibold text-slate-900">{request.roleDetails?.title || 'No Title'}</p>
                                                {request.isShared && (
                                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0" title={request.sharedAt ? `Shared by ${request.originCompanyName || 'another workspace'} on ${formatShortDateTime(request.sharedAt)}` : `Shared by ${request.originCompanyName || 'another workspace'}`}>
                                                        <Share2 size={9} /> From: {request.originCompanyName || request.originCompanySubdomain || 'Partner'}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-500">{request.requestId}</p>
                                            {!request.isShared && outgoingShares.length > 0 && (
                                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                                    <span className="text-[9.5px] font-semibold text-slate-400">Shared with:</span>
                                                    {outgoingShares.map((st, idx) => (
                                                        <span
                                                            key={st.companyId || idx}
                                                            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-semibold border ${
                                                                st.status === 'Accepted'
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                    : st.status === 'Rejected'
                                                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                                        : 'bg-violet-50 text-violet-700 border-violet-200'
                                                            }`}
                                                        >
                                                            {st.name}
                                                            {st.status ? ` (${st.status})` : ''}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-xs text-slate-600">{request.client || 'General'}</td>
                                        <td className="px-4 py-3.5 text-xs text-slate-600">{request.roleDetails?.department || '—'}</td>
                                        <td className="px-4 py-3.5 text-xs text-slate-600">{formatShortDate(request.createdAt)}</td>
                                        <td className="px-4 py-3.5">
                                            <span className={`rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-[0.16em] ${requestStatusClasses[request.status] || requestStatusClasses.Draft}`}>
                                                {String(request.status || 'Draft').replaceAll('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    navigate(`/ta/view/${request._id}${request.status === 'Approved' || request.status === 'Closed' ? '?tab=applications' : ''}`);
                                                }}
                                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                                            >
                                                View
                                            </button>
                                        </td>
                                    </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Pagination Footer */}
            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row text-xs">
                <div className="text-slate-500 font-medium">
                    Showing <span className="font-bold text-slate-800">{reqList.length ? (reqPage - 1) * reqLimit + 1 : 0}</span> to <span className="font-bold text-slate-800">{Math.min(reqPage * reqLimit, reqTotalRequests)}</span> of <span className="font-bold text-slate-800">{reqTotalRequests}</span> requisitions
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={reqPage <= 1 || isReqLoading}
                        onClick={() => setReqPage((prev) => Math.max(1, prev - 1))}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        Previous
                    </button>

                    <span className="px-2 font-bold text-slate-700">
                        Page {reqPage} of {reqTotalPages}
                    </span>

                    <button
                        type="button"
                        disabled={reqPage >= reqTotalPages || isReqLoading}
                        onClick={() => setReqPage((prev) => Math.min(reqTotalPages, prev + 1))}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        Next
                    </button>
                </div>
            </div>
        </SectionCard>
    );

    const renderClients = () => (
        <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
                <StatCard label="Tracked Clients" value={formatCompact(clients.length)} meta="Across TA hiring requests" tone="bg-blue-600" icon={Building2} />
                <StatCard label="Active Positions" value={formatCompact(clients.reduce((sum, item) => sum + (item.activePositions || 0), 0))} meta="Live approved requisitions" tone="bg-emerald-600" icon={BriefcaseBusiness} />
                <StatCard label="Pending Positions" value={formatCompact(clients.reduce((sum, item) => sum + (item.pendingPositions || 0), 0))} meta="Waiting on workflow action" tone="bg-amber-500" icon={Clock3} />
            </div>

            <SectionCard
                title="Client Workspace Snapshot"
                action={
                    <div className="flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200">
                        {['All', 'Active', 'Inactive'].map((filter) => (
                            <button
                                key={filter}
                                type="button"
                                onClick={() => setClientStatusFilter(filter)}
                                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                                    clientStatusFilter === filter
                                        ? 'bg-white text-slate-900 shadow-xs'
                                        : 'text-slate-500 hover:text-slate-700'
                                }`}
                            >
                                {filter}
                            </button>
                        ))}
                    </div>
                }
            >
                <div className="overflow-x-auto">
                    {filteredClients.length ? (
                        <table className="min-w-full text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 text-left text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                    <th className="px-4 py-3">Client</th>
                                    <th className="px-4 py-3">Active</th>
                                    <th className="px-4 py-3">Pending</th>
                                    <th className="px-4 py-3">Closed</th>
                                    <th className="px-4 py-3">Rejected</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredClients.map((client, index) => {
                                    const clientKey = client.id || client._id || (client.name ? `${client.name}-${index}` : index);
                                    return (
                                        <tr
                                            key={clientKey}
                                            className="cursor-pointer border-b border-slate-100 transition hover:bg-slate-50"
                                            onClick={() => navigate(`/ta/hiring-requests/${encodeURIComponent(client.name)}`)}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter' || event.key === ' ') {
                                                    event.preventDefault();
                                                    navigate(`/ta/hiring-requests/${encodeURIComponent(client.name)}`);
                                                }
                                            }}
                                            role="button"
                                            tabIndex={0}
                                        >
                                            <td className="px-4 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">
                                                        {getInitials(client.name)}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="font-semibold text-slate-900">{client.name}</p>
                                                            {client.status === 'Inactive' && (
                                                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500 border border-slate-200">
                                                                    Inactive
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-[11px] text-slate-500">Talent Acquisition workspace</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">{client.activePositions || 0}</td>
                                            <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">{client.pendingPositions || 0}</td>
                                            <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">{client.closedPositions || 0}</td>
                                            <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">{client.rejectedPositions || 0}</td>
                                            <td className="px-4 py-3.5 text-right relative">
                                                <div className="relative inline-block text-left client-menu-container">
                                                    <button
                                                        type="button"
                                                        onClick={(event) => {
                                                            event.stopPropagation();
                                                            if (openMenuClientId === clientKey) {
                                                                setOpenMenuClientId(null);
                                                            } else {
                                                                const rect = event.currentTarget.getBoundingClientRect();
                                                                setMenuPosition({
                                                                    top: rect.bottom + 4,
                                                                    left: Math.max(10, rect.right - 144)
                                                                });
                                                                setOpenMenuClientId(clientKey);
                                                            }
                                                        }}
                                                        disabled={statusUpdatingId === (client.id || client._id || client.name)}
                                                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                                                        title="Options"
                                                    >
                                                        <MoreVertical size={15} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    ) : (
                        <p className="text-[11px] text-slate-500">No {clientStatusFilter.toLowerCase()} clients found.</p>
                    )}
                </div>

                {openMenuClientId && typeof document !== 'undefined' && createPortal(
                    (() => {
                        const client = filteredClients.find(
                            (c, index) => (c.id || c._id || (c.name ? `${c.name}-${index}` : index)) === openMenuClientId
                        );
                        if (!client) return null;
                        return (
                            <div
                                className="client-menu-container fixed z-50 w-36 rounded-xl border border-slate-200 bg-white py-1 shadow-xl text-left text-xs font-medium text-slate-700"
                                style={{ top: `${menuPosition.top}px`, left: `${menuPosition.left}px` }}
                                onClick={(e) => e.stopPropagation()}
                            >
                                <button
                                    type="button"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        setOpenMenuClientId(null);
                                        navigate(`/ta/hiring-requests/${encodeURIComponent(client.name)}`);
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-2 hover:bg-slate-50 transition text-slate-700 font-semibold"
                                >
                                    <Eye size={13} className="text-slate-500" />
                                    <span>View</span>
                                </button>
                                {client.status === 'Inactive' ? (
                                    <button
                                        type="button"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            handleToggleClientStatus(client, 'Active');
                                        }}
                                        className="flex w-full items-center gap-2 px-3 py-2 hover:bg-emerald-50 text-emerald-700 transition font-semibold"
                                    >
                                        <CheckCircle2 size={13} />
                                        <span>Mark as Active</span>
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            handleToggleClientStatus(client, 'Inactive');
                                        }}
                                        className="flex w-full items-center gap-2 px-3 py-2 hover:bg-rose-50 text-rose-600 transition font-semibold"
                                    >
                                        <Ban size={13} />
                                        <span>Mark as Inactive</span>
                                    </button>
                                )}
                            </div>
                        );
                    })(),
                    document.body
                )}
            </SectionCard>
        </div>
    );

    const renderInterviews = () => (
        <SectionCard
            title="Interview Queue"
        >
            <div className="overflow-x-auto">
                {interviews.length ? (
                    <table className="min-w-full text-xs">
                        <thead>
                            <tr className="border-b border-slate-200 text-left text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                <th className="px-4 py-3">Candidate</th>
                                <th className="px-4 py-3">Applied For</th>
                                <th className="px-4 py-3">Round</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Scheduled</th>
                                <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {interviews.map((interview) => (
                                <tr key={`${interview.candidateId}-${interview.roundId}`} className="border-b border-slate-100 transition hover:bg-slate-50">
                                    <td className="px-4 py-3.5">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-[10px] font-bold text-white">
                                                {getInitials(interview.candidateName)}
                                            </div>
                                            <div>
                                                <p className="font-semibold text-slate-900">{interview.candidateName}</p>
                                                <p className="text-[11px] text-slate-500">{interview.status}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3.5 text-xs text-slate-700">{interview.role}</td>
                                    <td className="px-4 py-3.5 text-xs text-slate-700">{interview.levelName}</td>
                                    <td className="px-4 py-3.5">
                                        <span className={`rounded-full px-2 py-1 text-[9px] font-bold ${interviewStatusClasses[interview.status] || 'bg-slate-100 text-slate-700'}`}>
                                            {interview.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3.5 text-[11px] text-slate-500">{formatShortDateTime(interview.scheduledDate)}</td>
                                    <td className="px-4 py-3.5 text-right">
                                        <button
                                            type="button"
                                            onClick={() => navigate(`/ta/hiring-request/${interview.hiringRequestId}/candidate/${interview.candidateId}/view?phase=${interview.phase || 1}`)}
                                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                                        >
                                            View
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <p className="text-[11px] text-slate-500">You have no pending or scheduled interview rounds assigned right now.</p>
                )}
            </div>
        </SectionCard>
    );

    const renderCandidates = () => {
        const isPublicAppFilterApplied = showPublicApps || selectedSources.some(s => s.toLowerCase() === 'public application');

        const applyFilterState = (overrides = {}) => {
            const nextSources = overrides.sources !== undefined ? overrides.sources : selectedSources;
            const hasPublicApp = showPublicApps || nextSources.some(s => s.toLowerCase() === 'public application');
            const nextDateFilter = hasPublicApp
                ? (overrides.dateFilter !== undefined ? overrides.dateFilter : dateFilter)
                : 'all';
            const nextCustomFrom = hasPublicApp
                ? (overrides.customFromDate !== undefined ? overrides.customFromDate : customFromDate)
                : '';
            const nextCustomTo = hasPublicApp
                ? (overrides.customToDate !== undefined ? overrides.customToDate : customToDate)
                : '';
            const dateRange = hasPublicApp
                ? calculateDateRange(nextDateFilter, nextCustomFrom, nextCustomTo)
                : { startDate: '', endDate: '' };

            setSearchPage(1);
            setAppliedFilters({
                search: overrides.search !== undefined ? overrides.search : candidateSearchText,
                sources: nextSources,
                minExp: overrides.minExp !== undefined ? overrides.minExp : minExp,
                maxExp: overrides.maxExp !== undefined ? overrides.maxExp : maxExp,
                skills: overrides.skills !== undefined ? overrides.skills : searchSkills,
                client: overrides.client !== undefined ? overrides.client : searchClient,
                location: overrides.location !== undefined ? overrides.location : searchLocation,
                maxNoticePeriod: overrides.maxNoticePeriod !== undefined ? overrides.maxNoticePeriod : maxNoticePeriod,
                minCurrentCTC: overrides.minCurrentCTC !== undefined ? overrides.minCurrentCTC : minCurrentCTC,
                maxCurrentCTC: overrides.maxCurrentCTC !== undefined ? overrides.maxCurrentCTC : maxCurrentCTC,
                minExpectedCTC: overrides.minExpectedCTC !== undefined ? overrides.minExpectedCTC : minExpectedCTC,
                maxExpectedCTC: overrides.maxExpectedCTC !== undefined ? overrides.maxExpectedCTC : maxExpectedCTC,
                inHandOffer: overrides.inHandOffer !== undefined ? overrides.inHandOffer : searchInHandOffer,
                decision: overrides.decision !== undefined ? overrides.decision : searchDecision,
                publicAppReviewStatus: overrides.publicAppReviewStatus !== undefined ? overrides.publicAppReviewStatus : publicAppReviewStatus,
                dateFilter: nextDateFilter,
                customFromDate: nextCustomFrom,
                customToDate: nextCustomTo,
                startDate: dateRange.startDate,
                endDate: dateRange.endDate
            });
        };

        const handleSearchSubmit = (e) => {
            if (e) e.preventDefault();
            applyFilterState();
        };

        const handleKeyDownSubmit = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                applyFilterState();
            }
        };

        const handleResetFilters = () => {
            setCandidateSearchText('');
            setSelectedSources([]);
            setMinExp('');
            setMaxExp('');
            setSearchSkills([]);
            setSearchClient('');
            setSearchLocation('');
            setMaxNoticePeriod('');
            setMinCurrentCTC('');
            setMaxCurrentCTC('');
            setMinExpectedCTC('');
            setMaxExpectedCTC('');
            setSearchInHandOffer('');
            setSearchDecision('');
            setSkillsFilterText('');
            setPublicAppReviewStatus('');
            setDateFilter('all');
            setCustomFromDate('');
            setCustomToDate('');
            setSearchPage(1);
            setAppliedFilters({
                search: '',
                sources: [],
                minExp: '',
                maxExp: '',
                skills: [],
                client: '',
                location: '',
                maxNoticePeriod: '',
                minCurrentCTC: '',
                maxCurrentCTC: '',
                minExpectedCTC: '',
                maxExpectedCTC: '',
                inHandOffer: '',
                decision: '',
                publicAppReviewStatus: '',
                dateFilter: 'all',
                customFromDate: '',
                customToDate: '',
                startDate: '',
                endDate: ''
            });
        };

        const toggleSource = (sourceName) => {
            setSelectedSources(prev =>
                prev.includes(sourceName)
                    ? prev.filter(s => s !== sourceName)
                    : [...prev, sourceName]
            );
        };

        const activeFiltersCount = [
            selectedSources.length > 0,
            minExp !== '',
            maxExp !== '',
            searchSkills.length > 0,
            searchClient.trim() !== '',
            searchLocation.trim() !== '',
            maxNoticePeriod !== '',
            minCurrentCTC !== '',
            maxCurrentCTC !== '',
            minExpectedCTC !== '',
            maxExpectedCTC !== '',
            searchInHandOffer !== '',
            searchDecision !== '',
            publicAppReviewStatus !== '',
            (isPublicAppFilterApplied && dateFilter !== 'all')
        ].filter(Boolean).length;

        const isFilterActive = !!(
            appliedFilters.search?.trim() ||
            appliedFilters.sources?.length > 0 ||
            appliedFilters.minExp !== '' ||
            appliedFilters.maxExp !== '' ||
            appliedFilters.skills?.length > 0 ||
            appliedFilters.client?.trim() !== '' ||
            appliedFilters.location?.trim() !== '' ||
            appliedFilters.maxNoticePeriod !== '' ||
            appliedFilters.minCurrentCTC !== '' ||
            appliedFilters.maxCurrentCTC !== '' ||
            appliedFilters.minExpectedCTC !== '' ||
            appliedFilters.maxExpectedCTC !== '' ||
            appliedFilters.inHandOffer !== '' ||
            appliedFilters.decision !== '' ||
            appliedFilters.publicAppReviewStatus !== '' ||
            (isPublicAppFilterApplied && appliedFilters.dateFilter && appliedFilters.dateFilter !== 'all')
        );

        return (
            <div className="space-y-6">
                {/* Search & Action Bar */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <form onSubmit={handleSearchSubmit}>
                        <div className="flex flex-col gap-3 md:flex-row md:items-center">
                            <div className="relative flex-1">
                                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={candidateSearchText}
                                    onChange={(e) => setCandidateSearchText(e.target.value)}
                                    onKeyDown={handleKeyDownSubmit}
                                    placeholder={showPublicApps ? 'Search public applications by name, email, phone or cover note...' : 'Search candidates by name, email, phone, location, company, skill or keyword...'}
                                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-xs font-medium text-slate-900 placeholder-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-500"
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-3">

                                <button
                                    type="button"
                                    onClick={() => setShowFilters(!showFilters)}
                                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-sm transition ${showFilters || activeFiltersCount > 0
                                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                        }`}
                                >
                                    <SlidersHorizontal size={14} />
                                    <span>Filters</span>
                                    {activeFiltersCount > 0 && (
                                        <span className="ml-1 rounded-full bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                            {activeFiltersCount}
                                        </span>
                                    )}
                                </button>
                                <button
                                    type="submit"
                                    className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
                                >
                                    Search
                                </button>
                                {(candidateSearchText || activeFiltersCount > 0) && (
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>

                    {/* Advanced Filters Panel */}
                    {showFilters && (
                        <div className="mt-4 border-t border-slate-100 pt-4">
                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                                {/* Experience Range */}
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                        Experience (Years)
                                    </label>
                                    <div className="mt-2 flex items-center gap-2">
                                        <input
                                            type="number"
                                            value={minExp}
                                            onChange={(e) => setMinExp(e.target.value)}
                                            onKeyDown={handleKeyDownSubmit}
                                            placeholder="Min"
                                            min="0"
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                        />
                                        <span className="text-slate-400 text-xs">to</span>
                                        <input
                                            type="number"
                                            value={maxExp}
                                            onChange={(e) => setMaxExp(e.target.value)}
                                            onKeyDown={handleKeyDownSubmit}
                                            placeholder="Max"
                                            min="0"
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                        />
                                    </div>
                                </div>

                                {/* Notice Period */}
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                        Max Notice Period (Days)
                                    </label>
                                    <input
                                        type="number"
                                        value={maxNoticePeriod}
                                        onChange={(e) => setMaxNoticePeriod(e.target.value)}
                                        onKeyDown={handleKeyDownSubmit}
                                        placeholder="e.g. 30"
                                        min="0"
                                        className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                    />
                                </div>

                                {/* Location */}
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                        Location (Current/Pref)
                                    </label>
                                    <input
                                        type="text"
                                        value={searchLocation}
                                        onChange={(e) => setSearchLocation(e.target.value)}
                                        onKeyDown={handleKeyDownSubmit}
                                        placeholder="e.g. Bangalore, Noida"
                                        className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                    />
                                </div>

                                {/* Client Filter */}
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                        Client Name
                                    </label>
                                    <input
                                        type="text"
                                        value={searchClient}
                                        onChange={(e) => setSearchClient(e.target.value)}
                                        onKeyDown={handleKeyDownSubmit}
                                        placeholder="e.g. Acme Corp"
                                        className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                    />
                                </div>

                                {/* Current CTC Range */}
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                        Current CTC (LPA)
                                    </label>
                                    <div className="mt-2 flex items-center gap-2">
                                        <input
                                            type="number"
                                            value={minCurrentCTC}
                                            onChange={(e) => setMinCurrentCTC(e.target.value)}
                                            onKeyDown={handleKeyDownSubmit}
                                            placeholder="Min"
                                            min="0"
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                        />
                                        <span className="text-slate-400 text-xs">to</span>
                                        <input
                                            type="number"
                                            value={maxCurrentCTC}
                                            onChange={(e) => setMaxCurrentCTC(e.target.value)}
                                            onKeyDown={handleKeyDownSubmit}
                                            placeholder="Max"
                                            min="0"
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                        />
                                    </div>
                                </div>

                                {/* Expected CTC Range */}
                                <div>
                                    <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                        Expected CTC (LPA)
                                    </label>
                                    <div className="mt-2 flex items-center gap-2">
                                        <input
                                            type="number"
                                            value={minExpectedCTC}
                                            onChange={(e) => setMinExpectedCTC(e.target.value)}
                                            onKeyDown={handleKeyDownSubmit}
                                            placeholder="Min"
                                            min="0"
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                        />
                                        <span className="text-slate-400 text-xs">to</span>
                                        <input
                                            type="number"
                                            value={maxExpectedCTC}
                                            onChange={(e) => setMaxExpectedCTC(e.target.value)}
                                            onKeyDown={handleKeyDownSubmit}
                                            placeholder="Max"
                                            min="0"
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                        />
                                    </div>
                                </div>

                                {/* Skills Search Autocomplete */}
                                <div className="relative">
                                    <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                        Skills (Select from Database)
                                    </label>
                                    <input
                                        type="text"
                                        value={skillsFilterText}
                                        onChange={(e) => setSkillsFilterText(e.target.value)}
                                        onKeyDown={handleKeyDownSubmit}
                                        placeholder="Type to search skills..."
                                        className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none transition focus:border-blue-500 focus:bg-white"
                                    />
                                    {skillsFilterText.trim() && (
                                        <div className="absolute z-10 mt-1 max-h-40 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                                            {availableSkills
                                                .filter(skill =>
                                                    skill.toLowerCase().includes(skillsFilterText.toLowerCase()) &&
                                                    !searchSkills.includes(skill)
                                                )
                                                .map(skill => (
                                                    <button
                                                        key={skill}
                                                        type="button"
                                                        onClick={() => {
                                                            const next = [...searchSkills, skill];
                                                            setSearchSkills(next);
                                                            setSkillsFilterText('');
                                                            applyFilterState({ skills: next });
                                                        }}
                                                        className="w-full px-3 py-2 text-left text-xs text-slate-700 transition hover:bg-slate-100"
                                                    >
                                                        {skill}
                                                    </button>
                                                ))
                                            }
                                        </div>
                                    )}
                                    {searchSkills.length > 0 && (
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {searchSkills.map(skill => (
                                                <span
                                                    key={skill}
                                                    className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-blue-700"
                                                >
                                                    <span>{skill}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const next = searchSkills.filter(s => s !== skill);
                                                            setSearchSkills(next);
                                                            applyFilterState({ skills: next });
                                                        }}
                                                        className="text-blue-500 hover:text-blue-700 text-xs font-bold font-mono"
                                                    >
                                                        ×
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Hiring Status / Decision — only for regular candidates */}
                                {!showPublicApps && (
                                    <div>
                                        <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                            Hiring Status
                                        </label>
                                        <select
                                            value={searchDecision}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setSearchDecision(val);
                                                applyFilterState({ decision: val });
                                            }}
                                            onKeyDown={handleKeyDownSubmit}
                                            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
                                        >
                                            <option value="">All Statuses</option>
                                            <option value="Shortlisted">Shortlisted</option>
                                            <option value="Profile Shared">Profile Shared</option>
                                            <option value="Rejected">Rejected</option>
                                            <option value="On Hold">On Hold</option>
                                            <option value="Did Not Turn Up">Did Not Turn Up</option>
                                            <option value="Offer Sent">Offer Sent</option>
                                            <option value="Offer Accepted">Offer Accepted</option>
                                            <option value="Joined">Joined</option>
                                            <option value="No Show">No Show</option>
                                        </select>
                                    </div>
                                )}

                                {/* Review Status — only for public applications */}
                                {showPublicApps && (
                                    <div>
                                        <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                            Review Status
                                        </label>
                                        <select
                                            value={publicAppReviewStatus}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setPublicAppReviewStatus(val);
                                                applyFilterState({ publicAppReviewStatus: val });
                                            }}
                                            onKeyDown={handleKeyDownSubmit}
                                            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
                                        >
                                            <option value="">All Review Statuses</option>
                                            <option value="Pending Review">Pending Review</option>
                                            <option value="Shortlisted">Shortlisted</option>
                                            <option value="Rejected">Rejected</option>
                                            <option value="Transferred">Transferred to Pipeline</option>
                                        </select>
                                    </div>
                                )}

                                {/* In Hand Offer — only for regular candidates */}
                                {!showPublicApps && (
                                    <div>
                                        <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                                            Has In Hand Offer?
                                        </label>
                                        <select
                                            value={searchInHandOffer}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setSearchInHandOffer(val);
                                                applyFilterState({ inHandOffer: val });
                                            }}
                                            onKeyDown={handleKeyDownSubmit}
                                            className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
                                        >
                                            <option value="">All Candidates</option>
                                            <option value="true">Yes</option>
                                            <option value="false">No</option>
                                        </select>
                                    </div>
                                )}

                                {/* Source Filter — only for regular candidates */}
                                {!showPublicApps && (
                                    <div className="md:col-span-2 lg:col-span-4">
                                        <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400 mb-2">
                                            Candidate Sources
                                        </label>
                                        <div className="flex flex-wrap gap-2">
                                            {[
                                                'Public Application',
                                                'Consultancy',
                                                'Direct Upload',
                                                'indeed',
                                                'Internal Database',
                                                'Job Portal',
                                                'LinkedIn',
                                                'naukri',
                                                'Other',
                                                'Referral'

                                            ].map((sourceName) => {
                                                const isSelected = selectedSources.includes(sourceName);
                                                return (
                                                    <button
                                                        key={sourceName}
                                                        type="button"
                                                        onClick={() => {
                                                            const isPublicApp = sourceName.toLowerCase() === 'public application';
                                                            const next = isSelected
                                                                ? selectedSources.filter(s => s !== sourceName)
                                                                : [...selectedSources, sourceName];
                                                            setSelectedSources(next);
                                                            if (isPublicApp && isSelected) {
                                                                setDateFilter('all');
                                                                setCustomFromDate('');
                                                                setCustomToDate('');
                                                                applyFilterState({ sources: next, dateFilter: 'all', customFromDate: '', customToDate: '' });
                                                            } else {
                                                                applyFilterState({ sources: next });
                                                            }
                                                        }}
                                                        className={`rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition border ${isSelected
                                                            ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                                                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                                                            }`}
                                                    >
                                                        {sourceName}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100 pt-3">
                                {/* Date Filter Dropdown & Custom Range Pickers: Only show when Public Application filter is applied */}
                                {isPublicAppFilterApplied ? (
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <div className="flex items-center gap-2">
                                            <label htmlFor="dateFilterSelect" className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                                                <CalendarDays size={14} className="text-slate-400" />
                                                <span>Date Filter:</span>
                                            </label>
                                            <select
                                                id="dateFilterSelect"
                                                value={dateFilter}
                                                onChange={(e) => {
                                                    const nextVal = e.target.value;
                                                    setDateFilter(nextVal);
                                                    if (nextVal !== 'custom') {
                                                        applyFilterState({ dateFilter: nextVal });
                                                    }
                                                }}
                                                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-500 cursor-pointer"
                                            >
                                                <option value="all">All</option>
                                                <option value="today">Today</option>
                                                <option value="last2days">Last 2 Days</option>
                                                <option value="this_week">This Week</option>
                                                <option value="custom">Custom Date Range</option>
                                            </select>
                                        </div>

                                        {dateFilter === 'custom' && (
                                            <div className="flex flex-wrap items-center gap-2 animate-in fade-in duration-150">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[11px] font-medium text-slate-500">From Date:</span>
                                                    <input
                                                        type="date"
                                                        value={customFromDate}
                                                        onChange={(e) => setCustomFromDate(e.target.value)}
                                                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-500"
                                                    />
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[11px] font-medium text-slate-500">To Date:</span>
                                                    <input
                                                        type="date"
                                                        value={customToDate}
                                                        onChange={(e) => setCustomToDate(e.target.value)}
                                                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-1 focus:ring-blue-500"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div />
                                )}

                                {/* Reset and Apply Buttons at the end */}
                                <div className="flex items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={handleResetFilters}
                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                    >
                                        Reset Filters
                                    </button>
                                    <button
                                        type="submit"
                                        className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                                    >
                                        Apply Filters
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                    </form>
                </div>

                {/* Candidate Results / Public Applications Table */}
                <SectionCard
                    title={showPublicApps
                        ? `Public Applications (${publicAppPagination.count})`
                        : `All Candidates (${searchPagination.count})`
                    }
                    action={
                        <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                            {showPublicApps
                                ? `Page ${publicAppPagination.currentPage} of ${publicAppPagination.totalPages}`
                                : `Page ${searchPagination.currentPage} of ${searchPagination.totalPages}`
                            }
                        </span>
                    }
                >
                    <div className="scrollbar-hide overflow-x-auto">
                        {isSearchLoading ? (
                            <div className="space-y-4 py-6">
                                <Skeleton className="h-10 w-full rounded-lg" />
                                <Skeleton className="h-10 w-full rounded-lg" />
                                <Skeleton className="h-10 w-full rounded-lg" />
                                <Skeleton className="h-10 w-full rounded-lg" />
                            </div>
                        ) : showPublicApps ? (
                            // ─── Public Applications Table ───────────────────────────────
                            publicAppResults.length > 0 ? (
                                <table className="min-w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-left text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                            <th className="px-4 py-3">Applicant</th>
                                            <th className="px-4 py-3">Contact</th>
                                            <th className="px-4 py-3">Applied For</th>
                                            <th className="px-4 py-3">Current CTC</th>
                                            <th className="px-4 py-3">Expected CTC</th>
                                            <th className="px-4 py-3">Notice (Days)</th>
                                            <th className="px-4 py-3">Review Status</th>
                                            <th className="px-4 py-3">Applied On</th>
                                            <th className="px-4 py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {publicAppResults.map((app) => {
                                            const reviewStatusColors = {
                                                'Pending Review': 'bg-amber-50 text-amber-700 border-amber-200',
                                                'Shortlisted': 'bg-sky-50 text-sky-700 border-sky-200',
                                                'Rejected': 'bg-rose-50 text-rose-700 border-rose-200',
                                                'Transferred': 'bg-blue-50 text-blue-700 border-blue-200'
                                            };
                                            const statusStyle = reviewStatusColors[app.reviewStatus] || 'bg-slate-100 text-slate-600 border-slate-200';
                                            return (
                                                <tr key={app._id} className="border-b border-slate-100 transition hover:bg-slate-50">
                                                    <td className="px-4 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-700">
                                                                {getInitials(app.candidateName)}
                                                            </div>
                                                            <div>
                                                                <p className="font-semibold text-slate-900">{app.candidateName}</p>
                                                                {app.coverNote && (
                                                                    <p className="text-[10px] text-slate-400 max-w-[160px] truncate" title={app.coverNote}>
                                                                        {app.coverNote}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="text-slate-700">{app.email}</p>
                                                        <p className="text-[10px] text-slate-400">{app.mobile}</p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="font-medium text-slate-800">
                                                            {app.hiringRequestId?.roleDetails?.title || '—'}
                                                        </p>
                                                        <p className="text-[10px] text-slate-500">
                                                            {app.hiringRequestId?.clientConfidential
                                                                ? 'Confidential Client'
                                                                : app.hiringRequestId?.client || '—'}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-700 font-medium">
                                                        {app.currentCTC != null ? `${app.currentCTC} LPA` : '—'}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-700 font-medium">
                                                        {app.expectedCTC != null ? `${app.expectedCTC} LPA` : '—'}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-700">
                                                        {app.noticePeriod != null ? `${app.noticePeriod}d` : '—'}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] ${statusStyle}`}>
                                                            {app.reviewStatus}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-[11px] text-slate-500">
                                                        {formatShortDate(app.createdAt)}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-right">
                                                        <div className="flex items-center justify-end gap-2">
                                                            {app.resumeUrl && String(app.resumeUrl).startsWith('http') ? (
                                                                <a
                                                                    href={app.resumeUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                                                                    title="View/Download Resume"
                                                                >
                                                                    <FileText size={12} className="text-slate-500" />
                                                                    <span>Resume</span>
                                                                </a>
                                                            ) : null}
                                                            {app.hiringRequestId?._id && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => navigate(`/ta/view/${app.hiringRequestId._id}?tab=applications`)}
                                                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                                                                >
                                                                    View Req
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            ) : (
                                <div className="py-8 text-center">
                                    <p className="text-sm font-semibold text-slate-800">No public applications found</p>
                                    <p className="mt-1 text-xs text-slate-500">Try adjusting your filters or check back later.</p>
                                </div>
                            )
                        ) : candidateResults.length > 0 ? (
                            // ─── Regular Candidates Table ─────────────────────────────────
                            <table className="min-w-full text-xs">
                                <thead>
                                    <tr className="border-b border-slate-200 text-left text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                        <th className="px-4 py-3">Candidate</th>
                                        <th className="px-4 py-3">Exp</th>
                                        <th className="px-4 py-3">Source</th>
                                        <th className="px-4 py-3">Matched Skills</th>
                                        <th className="px-4 py-3">Requisition & Client</th>
                                        <th className="px-4 py-3">Sourced By</th>
                                        <th className="px-4 py-3 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {candidateResults.map((candidate) => {
                                        const isFilterActive = activeFiltersCount > 0 || Boolean(candidateSearchText?.trim()) || Boolean(appliedFilters.search?.trim());
                                        const allSkills = [
                                            ...(candidate.mustHaveSkills || []).map(s => typeof s?.skill === 'object' ? s.skill?.name : s?.skill),
                                            ...(candidate.niceToHaveSkills || []).map(s => typeof s?.skill === 'object' ? s.skill?.name : s?.skill)
                                        ].filter(Boolean);

                                        return (
                                            <tr key={candidate._id} className="border-b border-slate-100 transition hover:bg-slate-50">
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                                                            {getInitials(candidate.candidateName)}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <p className="font-semibold text-slate-900">{candidate.candidateName}</p>
                                                                {candidate.confidenceRating !== undefined && candidate.confidenceRating !== null && (
                                                                    <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide border ${candidate.confidenceRating >= 75
                                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                        : candidate.confidenceRating >= 50
                                                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                                                        }`}>
                                                                        {candidate.confidenceRating}% {isFilterActive ? 'Match' : 'Strength'}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[10px] text-slate-500">
                                                                {candidate.email || 'No email'} • {candidate.mobile || 'No mobile'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5 text-xs text-slate-700 font-medium">
                                                    {candidate.totalExperience || 0} yrs
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                                        {candidate.source}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex flex-wrap gap-1 max-w-[200px]">
                                                        {allSkills.slice(0, 3).map((skill, index) => (
                                                            <span
                                                                key={`${skill}-${index}`}
                                                                className="rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700 border border-blue-100"
                                                            >
                                                                {skill}
                                                            </span>
                                                        ))}
                                                        {allSkills.length > 3 && (
                                                            <span className="rounded bg-slate-100 px-1 py-0.5 text-[9px] font-semibold text-slate-500">
                                                                +{allSkills.length - 3}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-medium text-slate-800">
                                                        {candidate.hiringRequestId?.roleDetails?.title || 'Direct Application'}
                                                    </p>
                                                    <p className="text-[10px] text-slate-500">
                                                        {candidate.hiringRequestId?.clientConfidential
                                                            ? 'Confidential Client'
                                                            : candidate.hiringRequestId?.client || 'General'}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-medium text-slate-700">
                                                        {candidate.uploadedBy ? `${candidate.uploadedBy.firstName} ${candidate.uploadedBy.lastName}`.trim() : 'System'}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400">
                                                        {formatShortDate(candidate.createdAt)}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5 text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        {candidate.resumeUrl && String(candidate.resumeUrl).startsWith('http') ? (
                                                            <a
                                                                href={candidate.resumeUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                                                                title="View/Download Resume"
                                                            >
                                                                <FileText size={12} className="text-slate-500" />
                                                                <span>Resume</span>
                                                            </a>
                                                        ) : (
                                                            <span
                                                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-400 cursor-not-allowed line-through"
                                                                title="Resume not available"
                                                            >
                                                                <FileX size={12} className="text-slate-400" />
                                                                <span>Resume</span>
                                                            </span>
                                                        )}
                                                        {candidate.isPublicApplication ? (
                                                            candidate.hiringRequestId?._id && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => navigate(`/ta/view/${candidate.hiringRequestId._id}?tab=applications`)}
                                                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                                                                >
                                                                    View Req
                                                                </button>
                                                            )
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const hrId = candidate.hiringRequestId?._id || candidate.hiringRequestId;
                                                                    if (hrId) {
                                                                        window.open(`/ta/hiring-request/${hrId}/candidate/${candidate._id}/view`, '_blank');
                                                                    } else {
                                                                        console.error("No hiring request ID found for candidate view");
                                                                    }
                                                                }}
                                                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                                                            >
                                                                View
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        ) : (
                            <div className="py-8 text-center">
                                <p className="text-sm font-semibold text-slate-800">No candidates found</p>
                                <p className="mt-1 text-xs text-slate-500">Try modifying your filters or search keywords.</p>
                            </div>
                        )}
                    </div>

                    {/* Pagination Controls */}
                    {(showPublicApps ? publicAppPagination.totalPages : searchPagination.totalPages) > 1 && (
                        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
                            <span className="text-slate-500">
                                {showPublicApps
                                    ? `Showing ${((searchPage - 1) * 15) + 1} to ${Math.min(searchPage * 15, publicAppPagination.count)} of ${publicAppPagination.count} applications`
                                    : `Showing ${((searchPage - 1) * 15) + 1} to ${Math.min(searchPage * 15, searchPagination.count)} of ${searchPagination.count} candidates`
                                }
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={searchPage === 1 || isSearchLoading}
                                    onClick={() => setSearchPage(prev => Math.max(prev - 1, 1))}
                                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Previous
                                </button>
                                <button
                                    type="button"
                                    disabled={searchPage === (showPublicApps ? publicAppPagination.totalPages : searchPagination.totalPages) || isSearchLoading}
                                    onClick={() => setSearchPage(prev => Math.min(prev + 1, showPublicApps ? publicAppPagination.totalPages : searchPagination.totalPages))}
                                    className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    )}
                </SectionCard>
            </div>
        );
    };

    const renderApplications = () => (
        <div className="space-y-6">
            <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
                <PublicApplicationsView />
            </Suspense>
        </div>
    );

    return (
        <div className="font-ta-body min-h-screen bg-[#f4f5f7] p-4 sm:p-5 lg:p-6">
            {loading ? (
                <LoadingDashboard />
            ) : (
                <div className="space-y-5">
                    <section className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h1 className="font-ta-head text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                                Talent Acquisition Dashboard
                            </h1>
                            <p className="mt-0.5 text-[9.5px] text-slate-500">
                                Requisitions, clients, interviews, candidates, and applications in one workspace.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => loadDashboard({ silent: true })}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
                        >
                            <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
                            Refresh
                        </button>
                    </section>

                    {error ? (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] font-medium text-rose-700">
                            {error}
                        </div>
                    ) : null}

                    {canViewAnalytics && activeTab === 'overview' && renderOverview()}
                    {activeTab === 'requisitions' && renderRequisitions()}
                    {activeTab === 'clients' && renderClients()}
                    {activeTab === 'interviews' && renderInterviews()}
                    {activeTab === 'candidates' && renderCandidates()}
                    {activeTab === 'applications' && renderApplications()}
                </div>
            )}

            {acceptShareTarget && createPortal(
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-indigo-100 text-indigo-600">
                                    <Building2 size={18} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Accept Shared Requisition</h3>
                                    <p className="text-[11px] text-slate-500">
                                        {acceptShareTarget.requestId} &bull; {acceptShareTarget.roleTitle}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAcceptShareTarget(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleAcceptSharedRequest} className="p-5 space-y-4">
                            <div className="rounded-xl bg-indigo-50/60 border border-indigo-100 p-3 text-xs text-slate-700 space-y-1">
                                <p>
                                    Shared from <strong>{acceptShareTarget.originCompanyName || acceptShareTarget.originCompanySubdomain}</strong>
                                </p>
                                {acceptShareTarget.originClient && (
                                    <p className="text-[11px] text-slate-500">
                                        Original client: <span className="font-semibold text-slate-700">{acceptShareTarget.originClient}</span>
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    In which client do you want to see this requisition? *
                                </label>
                                {clients.length > 0 ? (
                                    <select
                                        value={selectedShareClientName}
                                        onChange={(e) => setSelectedShareClientName(e.target.value)}
                                        required
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                                    >
                                        <option value="" disabled>-- Select Client --</option>
                                        {clients.map((c) => (
                                            <option key={c.id || c.name} value={c.name}>
                                                {c.name}{c.status === 'Inactive' ? ' (Inactive)' : ''}
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        value={selectedShareClientName}
                                        onChange={(e) => setSelectedShareClientName(e.target.value)}
                                        placeholder="Enter client name (e.g. General)"
                                        required
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                                    />
                                )}
                                <p className="mt-1.5 text-[11px] text-slate-500">
                                    Once accepted, this requisition will appear under the selected client in Clients and Requisitions.
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setAcceptShareTarget(null)}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={respondingShareId === acceptShareTarget._id || !selectedShareClientName.trim()}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition shadow-sm disabled:opacity-50 cursor-pointer"
                                >
                                    <CheckCircle2 size={14} />
                                    {respondingShareId === acceptShareTarget._id ? 'Accepting...' : 'Accept & Assign Client'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {denyShareTarget && createPortal(
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-rose-50/60">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
                                    <AlertTriangle size={18} />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">Deny Shared Requisition</h3>
                                    <p className="text-[11px] text-slate-500">
                                        {denyShareTarget.requestId} &bull; {denyShareTarget.roleTitle}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDenyShareTarget(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="rounded-xl bg-rose-50/70 border border-rose-200/70 p-3.5 text-xs text-slate-700 space-y-1.5">
                                <p className="font-semibold text-rose-800">
                                    Are you sure you want to deny this shared requisition request?
                                </p>
                                <p className="text-[11px] text-slate-600 leading-relaxed">
                                    Once denied, this requisition from <strong>{denyShareTarget.originCompanyName || denyShareTarget.originCompanySubdomain || 'Partner Workspace'}</strong> will no longer be shown in your workspace, and the sharing company will be notified.
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setDenyShareTarget(null)}
                                    disabled={respondingShareId === denyShareTarget._id}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleRejectSharedRequest(denyShareTarget)}
                                    disabled={respondingShareId === denyShareTarget._id}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 transition shadow-sm disabled:opacity-50 cursor-pointer"
                                >
                                    <Ban size={14} />
                                    {respondingShareId === denyShareTarget._id ? 'Denying...' : 'Yes, Deny Request'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default TalentAcquisitionDashboard;
