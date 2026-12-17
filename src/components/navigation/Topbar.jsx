import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Bell, Briefcase, Building, Calendar, ChevronRight, Clock, FileText, Megaphone, RefreshCw, Settings, Shield, ShieldCheck, User, Plus, Sun, Moon, Sunrise, Timer, Search, Sparkles } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { format, isPast, isToday } from 'date-fns';
import toast from 'react-hot-toast';
import api from '@/lib/apiClient';
import socket from '@/lib/socket';
import { useAuth } from '@/features/auth/context/AuthContext';

const SubmitClaimModal = lazy(() => import('@/features/reimbursement/components/SubmitClaimModal'));

const LiveClock = () => {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timerId = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(timerId);
    }, []);

    return (
        <div className="hidden md:flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-slate-700 shadow-2xs">
            <Timer size={13} className="text-indigo-600" />
            <span className="font-mono text-xs font-bold text-slate-800">
                {format(now, 'hh:mm:ss a')}
            </span>
        </div>
    );
};

const GreetingMeta = ({ user }) => {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timerId = window.setInterval(() => setNow(new Date()), 60000);
        return () => window.clearInterval(timerId);
    }, []);

    const hour = now.getHours();
    const GreetingIcon = hour < 12 ? Sunrise : hour < 17 ? Sun : Moon;
    const greetingText = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

    return (
        <div className="hidden md:flex items-center gap-2.5">
            <div>
                <div className="flex items-center gap-1.5 leading-none">
                    <GreetingIcon size={12} className="text-amber-500" />
                    <span className="text-xs font-bold text-slate-800">
                        {greetingText}, {user?.firstName || 'User'}
                    </span>
                </div>
                <p className="text-[10px] text-slate-400 leading-none mt-1">
                    {user?.designation || user?.department || 'Team Member'} • {format(now, 'EEE, dd MMM yyyy')}
                </p>
            </div>
        </div>
    );
};

const getPageMetadata = (pathname) => {
    if (!pathname || pathname === '/' || pathname === '/dashboard') {
        return { title: 'Dashboard', subtitle: 'Overview & workspace summary' };
    }
    if (pathname === '/ess') {
        return { title: 'My Space', subtitle: 'Your personalised employee hub' };
    }
    if (pathname === '/ess/documents') {
        return { title: 'Company Documents', subtitle: 'Policies, forms & circulars', back: '/profile?tab=company-documents', backLabel: 'Profile' };
    }
    if (pathname === '/ess/payslips' || pathname === '/payslips') {
        return { title: 'My Payslips', subtitle: 'View and download salary statements', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/ess/reimbursements') {
        return { title: 'My Reimbursements', subtitle: 'Expense claims & tracking', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/ess/reimbursements/approvals') {
        return { title: 'Approval Queue', subtitle: 'Reimbursement claims awaiting action', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/ess/performance') {
        return { title: 'My Performance', subtitle: 'Appraisals, goals, continuous feedback & growth', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/leaves') {
        return { title: 'Leave Management', subtitle: 'Apply and track leave requests', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/leave-config') {
        return { title: 'Leave Settings', subtitle: 'Configure leave types & balances', back: '/leaves', backLabel: 'Leaves' };
    }
    if (pathname === '/attendance') {
        return { title: 'Attendance', subtitle: 'Daily check-in, logs & regularization', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/attendance/flexible-off' || pathname === '/flexible-off') {
        return { title: 'Flexible Off Selection', subtitle: 'Select your weekly off days', back: '/attendance', backLabel: 'Attendance' };
    }
    if (pathname === '/attendance-settings') {
        return { title: 'Attendance Settings', subtitle: 'Shifts & policies', back: '/attendance', backLabel: 'Attendance' };
    }
    if (pathname === '/timesheet') {
        return { title: 'Timesheet', subtitle: 'Log & review working hours', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/holidays') {
        return { title: 'Holiday Calendar', subtitle: 'Company declared holidays', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/helpdesk') {
        return { title: 'Help Desk', subtitle: 'Raise & manage support queries', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname.startsWith('/helpdesk/')) {
        return { title: 'Help Desk', subtitle: 'Support ticket details', back: '/helpdesk', backLabel: 'Help Desk' };
    }
    if (pathname === '/discussions') {
        return { title: 'Discussions', subtitle: 'Team discussion channels' };
    }
    if (pathname === '/announcements') {
        return { title: 'Announcements', subtitle: 'Company news & broadcast feed', back: '/ess', backLabel: 'My Space' };
    }
    if (pathname === '/users') {
        return { title: 'Employee Directory', subtitle: 'View and manage team members' };
    }
    if (pathname.startsWith('/users/')) {
        return { title: 'Employee Profile', subtitle: 'Profile details & records', back: '/users', backLabel: 'Users' };
    }
    if (pathname === '/roles') {
        return { title: 'Role Management', subtitle: 'Configure roles & permissions', back: '/profile?tab=settings', backLabel: 'Settings' };
    }
    if (pathname === '/organization/departments') {
        return { title: 'Departments', subtitle: 'Organize teams and department structures', back: '/profile?tab=settings', backLabel: 'Settings' };
    }
    if (pathname === '/organization/designations') {
        return { title: 'Designations', subtitle: 'Manage job titles and designation structures', back: '/profile?tab=settings', backLabel: 'Settings' };
    }
    if (pathname === '/organization/chart') {
        return { title: 'Organization Chart', subtitle: 'Visual company hierarchy' };
    }
    if (pathname === '/profile') {
        return { title: 'My Profile', subtitle: 'Personal, employment & account details' };
    }
    if (pathname === '/clients') {
        return { title: 'Clients', subtitle: 'Client accounts & organizations' };
    }
    if (pathname.startsWith('/clients/')) {
        return { title: 'Client Details', subtitle: 'Client information & engagements', back: '/clients', backLabel: 'Clients' };
    }
    if (pathname === '/business-units') {
        return { title: 'Business Units', subtitle: 'Company business divisions' };
    }
    if (pathname === '/projects') {
        return { title: 'Projects', subtitle: 'Company projects & milestones' };
    }
    if (pathname.startsWith('/projects/')) {
        return { title: 'Project Details', subtitle: 'Project information & team', back: '/projects', backLabel: 'Projects' };
    }
    if (pathname === '/onboarding') {
        return { title: 'Onboarding', subtitle: 'New hire onboarding workflows' };
    }
    if (pathname === '/offboarding') {
        return { title: 'Offboarding', subtitle: 'Employee exit workflows' };
    }
    if (pathname.startsWith('/hr-email')) {
        return { title: 'Send HR Email', subtitle: 'Company communications' };
    }
    if (pathname === '/meetings' || pathname.startsWith('/meetings')) {
        return { title: 'Meetings & Minutes', subtitle: 'Schedule meetings & track action items' };
    }
    if (pathname === '/talent' || pathname.startsWith('/talent/')) {
        return { title: 'Talent Card', subtitle: 'Talent profiles & competencies' };
    }
    if (pathname.startsWith('/ta/view/')) {
        return { title: 'Requisition Details', subtitle: 'Loading...', back: '/ta/clients', backLabel: 'Talent Acquisition' };
    }
    if (pathname === '/ta' || pathname.startsWith('/ta/')) {
        return {
            title: 'Talent Acquisition Dashboard',
            subtitle: 'Requisitions, clients, interviews, candidates, and applications in one workspace.'
        };
    }
    if (pathname === '/recruitment' || pathname.startsWith('/recruitment/')) {
        const bucketMatch = pathname.match(/^\/recruitment\/positions\/([^/]+)\/bucket\/?$/);
        if (bucketMatch) {
            return {
                title: 'Approved Candidate Bucket',
                subtitle: '',
                back: '/recruitment?tab=buckets'
            };
        }
        return { title: 'Recruitment', subtitle: '' };
    }
    if (pathname === '/settings/email') {
        return { title: 'Email Settings', subtitle: 'SMTP & email configurations' };
    }
    if (pathname === '/settings/notifications') {
        return { title: 'Notification Settings', subtitle: 'Preferences & alerts' };
    }
    if (pathname === '/payroll' || pathname.startsWith('/payroll')) {
        return { title: 'Payroll', subtitle: 'Salary calculation & compensation management' };
    }
    if (pathname === '/salary-calculator') {
        return { title: 'Salary Calculator', subtitle: 'Payroll & CTC computation' };
    }
    if (pathname === '/crm' || pathname.startsWith('/crm')) {
        return { title: 'Sales CRM', subtitle: 'Pipeline, leads & deals workspace' };
    }
    if (pathname === '/performance' || pathname.startsWith('/performance')) {
        return {
            title: 'Performance Management',
            subtitle: 'Cycles, appraisals, goals, calibration & analytics',
            back: '/ess/performance',
            backLabel: 'My Performance'
        };
    }
    if (pathname === '/bin') {
        return { title: 'Recycle Bin', subtitle: 'Deleted items & recovery' };
    }
    return null;
};

const Topbar = ({ toggleSidebar }) => {
    const { user, hasModule } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const userDisplayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'User';
    const hasTalentAcquisition = hasModule('talentAcquisition');
    const isAdmin = user?.roles?.some((role) => ['Admin', 'Super Admin', 'System Admin'].includes(role?.name || role))
        || user?.hasAllPermissions
        || user?.permissions?.includes('*');
    const hasDashboardAccess = isAdmin || user?.permissions?.includes('dashboard.view');
    const canUseCrmAi = isAdmin || user?.permissions?.includes('crm.ai.use') || user?.permissions?.includes('crm.admin');
    const canCreateCrm = isAdmin || ['crm.leads.create', 'crm.deals.create', 'crm.tasks.manage', 'crm.contacts.manage', 'crm.accounts.manage', 'crm.admin'].some(p => user?.permissions?.includes(p));
    const homeRoute = hasDashboardAccess ? '/' : (hasModule('mySpace') ? '/ess' : (hasModule('attendance') ? '/attendance' : '/'));
    const [notifications, setNotifications] = useState([]);
    const [interviews, setInterviews] = useState([]);
    const [showDropdown, setShowDropdown] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const [showSubmitClaimModal, setShowSubmitClaimModal] = useState(false);
    const [bucketCounts, setBucketCounts] = useState(null);
    const [hiringRequestTopbar, setHiringRequestTopbar] = useState(null);

    const dropdownRef = useRef(null);
    const profileMenuRef = useRef(null);
    const navigateRef = useRef(navigate);
    const hasAdminRole = user?.roles?.some((role) => role === 'Admin' || role?.name === 'Admin');
    const hasDossierModule = user?.company?.enabledModules?.includes('employeeDossier');
    const canApproveDossier = hasAdminRole || user?.permissions?.includes('dossier.approve');
    const isManager = hasAdminRole || user?.directReportsCount > 0 || canApproveDossier;
    const canViewRolesSettings = hasAdminRole || user?.permissions?.includes('role.read') || user?.hasAllPermissions;
    const canViewAttendanceSettings = user?.company?.enabledModules?.includes('attendance') && (hasAdminRole || user?.permissions?.includes('user.update') || user?.hasAllPermissions);
    const canViewLeavePolicies = user?.company?.enabledModules?.includes('leaves') && (hasAdminRole || user?.permissions?.includes('leave.config.manage') || user?.hasAllPermissions);
    const canViewProfileSettings = canViewRolesSettings || canViewAttendanceSettings || canViewLeavePolicies;
    const isRolesPage = location.pathname === '/roles';
    const isProjectsPage = location.pathname === '/projects';
    const canCreateProject = hasAdminRole || user?.permissions?.includes('project.create') || user?.hasAllPermissions;
    const isAnnouncementsPage = location.pathname === '/announcements';
    const isEssPage = location.pathname === '/ess' || location.pathname.startsWith('/ess');
    const isCrmPage = location.pathname === '/crm' || location.pathname.startsWith('/crm');
    const isTalentAcquisitionPage = location.pathname === '/ta' || location.pathname.startsWith('/ta/');
    const profileTabs = [
        { id: 'personal', label: 'Personal', icon: User },
        { id: 'employment', label: 'Employment History', icon: Briefcase },
        ...(hasDossierModule ? [
            { id: 'hris', label: 'EIS', icon: Shield },
            { id: 'documents', label: 'Documents', icon: FileText },
            { id: 'history', label: 'Activities', icon: Calendar }
        ] : []),
        ...(hasDossierModule && canApproveDossier ? [
            { id: 'requests', label: 'Requests', icon: AlertCircle }
        ] : []),
        ...(canViewProfileSettings ? [
            { id: 'settings', label: 'Settings', icon: Settings }
        ] : [])
    ];

    const fetchNotificationBootstrap = useCallback(async () => {
        try {
            const res = await api.get('/notifications/bootstrap', {
                params: { includeInterviews: hasTalentAcquisition }
            });
            setNotifications(res.data?.notifications || []);
            setInterviews(res.data?.interviews || []);
        } catch (error) {
            console.error('Failed to fetch notification bootstrap:', error);
        }
    }, [hasTalentAcquisition]);

    useEffect(() => {
        const handleBucketCounts = (e) => setBucketCounts(e.detail || null);
        window.addEventListener('recruitment:bucket-counts', handleBucketCounts);
        return () => window.removeEventListener('recruitment:bucket-counts', handleBucketCounts);
    }, []);

    useEffect(() => {
        const handleHiringRequestTopbar = (e) => setHiringRequestTopbar(e.detail || null);
        window.addEventListener('ta:hiring-request-topbar', handleHiringRequestTopbar);
        return () => window.removeEventListener('ta:hiring-request-topbar', handleHiringRequestTopbar);
    }, []);

    useEffect(() => {
        navigateRef.current = navigate;
    }, [navigate]);

    useEffect(() => {
        if (!user?._id) return;
        const timerId = window.setTimeout(() => {
            fetchNotificationBootstrap();
        }, 0);

        return () => window.clearTimeout(timerId);
    }, [fetchNotificationBootstrap, user?._id]);

    useEffect(() => {
        if (!user) return;

        const handleSocketNotification = (newNotif) => {
            setNotifications(prev => [newNotif, ...prev]);

            if (newNotif?.preferenceKey === 'announcement_published') {
                const toastId = toast.custom((toastInstance) => (
                    <div
                        className={`pointer-events-auto flex w-[360px] items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl transition ${
                            toastInstance.visible ? 'animate-enter' : 'animate-leave'
                        }`}
                    >
                        <div className="mt-1 flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                            <Megaphone size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900">New announcement: {newNotif?.title || 'Company update'}</div>
                            <div className="mt-1 text-sm text-slate-500">{newNotif?.message || 'A new announcement is available for you.'}</div>
                            <div className="mt-3 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        toast.dismiss(toastId);
                                        navigateRef.current('/announcements', {
                                            state: {
                                                highlightAnnouncementId: newNotif?.metadata?.announcementId || '',
                                                refreshAnnouncements: true,
                                            },
                                        });
                                    }}
                                    className="rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                                >
                                    View
                                </button>
                                <button
                                    type="button"
                                    onClick={() => toast.dismiss(toastId)}
                                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                                >
                                    Dismiss
                                </button>
                            </div>
                        </div>
                    </div>
                ), {
                    duration: 6000,
                });
            }

            if (
                newNotif?.preferenceKey === 'ess_document_published' ||
                newNotif?.preferenceKey === 'ess_document.published' ||
                newNotif?.metadata?.preferenceKey === 'ess_document_published' ||
                newNotif?.metadata?.preferenceKey === 'ess_document.published'
            ) {
                const toastId = toast.custom((toastInstance) => (
                    <div
                        className={`pointer-events-auto flex w-[380px] items-start gap-3 rounded-2xl border border-indigo-100 bg-white p-4 shadow-xl ring-1 ring-indigo-500/10 transition ${
                            toastInstance.visible ? 'animate-enter' : 'animate-leave'
                        }`}
                    >
                        <div className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                            <ShieldCheck size={20} />
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900">{newNotif?.title || 'New Policy Published'}</div>
                            <div className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">{newNotif?.message || 'A new document has been published for your review.'}</div>
                            <div className="mt-3 flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        toast.dismiss(toastId);
                                        navigateRef.current((newNotif?.link && newNotif?.link !== '/ess/documents') ? newNotif.link : '/profile?tab=company-documents');
                                    }}
                                    className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                                >
                                    Review & Accept
                                </button>
                                <button
                                    type="button"
                                    onClick={() => toast.dismiss(toastId)}
                                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                                >
                                    Dismiss
                                </button>
                            </div>
                        </div>
                    </div>
                ), {
                    duration: 8000,
                });
            }
        };

        const handleInterviewUpdate = () => {
            fetchNotificationBootstrap();
        };

        const handleRefresh = () => {
            fetchNotificationBootstrap();
        };

        socket.on('notification', handleSocketNotification);
        socket.on('interview_update', handleInterviewUpdate);
        window.addEventListener('refreshNotifications', handleRefresh);

        return () => {
            socket.off('notification', handleSocketNotification);
            socket.off('interview_update', handleInterviewUpdate);
            window.removeEventListener('refreshNotifications', handleRefresh);
        };
    }, [fetchNotificationBootstrap, hasTalentAcquisition, user]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
            }

            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
                setShowProfileMenu(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const todaysInterviews = interviews.filter(inv =>
        inv.scheduledDate && isToday(new Date(inv.scheduledDate))
    );

    const getStatusText = (inv) => {
        if (!inv.scheduledDate) return 'Not Scheduled';
        if (isPast(new Date(inv.scheduledDate))) return 'Overdue';
        return format(new Date(inv.scheduledDate), 'h:mm a');
    };

    const handleMarkAsRead = async (id, link, notifObj = null) => {
        let targetLink = link;
        const notifTitle = notifObj?.title || '';
        const notifMsg = notifObj?.message || '';

        if (
            targetLink === '/attendance/approvals' ||
            targetLink === '/attendance/me' ||
            targetLink === '/attendance/regularize' ||
            (!targetLink && (notifTitle.toLowerCase().includes('regularization') || notifMsg.toLowerCase().includes('regularization')))
        ) {
            targetLink = '/attendance?tab=regularize';
        }

        if (targetLink) {
            navigate(targetLink);
        }
        setShowDropdown(false);

        // Fire-and-forget: mark as read in the background
        try {
            await api.patch(`/notifications/${id}/read`);
            setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
        } catch (error) {
            console.error('Failed to mark notification as read:', error);
        }
    };

    const handleMarkAllAsRead = async () => {
        try {
            await api.post('/notifications/read-all');
            setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
        } catch (error) {
            console.error('Failed to mark all as read:', error);
        }
    };

    const getIconForType = (type) => {
        switch (type) {
            case 'Policy': return <ShieldCheck size={16} className="text-indigo-600" />;
            case 'Interview': return <Calendar size={16} className="text-indigo-600" />;
            case 'Approval': return <Clock size={16} className="text-amber-600" />;
            case 'Action': return <ChevronRight size={16} className="text-blue-600" />;
            case 'Alert': return <Bell size={16} className="text-red-600" />;
            case 'Task': return <Calendar size={16} className="text-amber-600" />;
            default: return <Bell size={16} className="text-slate-600" />;
        }
    };

    const getBgForType = (type) => {
        switch (type) {
            case 'Policy': return 'bg-indigo-50';
            case 'Interview': return 'bg-indigo-50';
            case 'Approval': return 'bg-amber-50';
            case 'Action': return 'bg-blue-50';
            case 'Alert': return 'bg-red-50';
            case 'Task': return 'bg-amber-50';
            default: return 'bg-slate-50';
        }
    };

    const allNotifications = [
        ...todaysInterviews.map(inv => ({
            _id: `task-${inv.roundId}`,
            title: `Today's Interview: ${inv.candidateName}`,
            message: `Level: ${inv.levelName} for ${inv.role} at ${getStatusText(inv)}.`,
            type: 'Task',
            isRead: false,
            createdAt: inv.scheduledDate || new Date().toISOString(),
            link: `/ta/hiring-request/${inv.hiringRequestId}/candidate/${inv.candidateId}/view?phase=${inv.phase || 1}`,
            isTask: true
        })),
        ...notifications
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const totalUnreadCount = allNotifications.filter(n => !n.isRead).length;
    const handleProfileTabNavigate = (tabId) => {
        setShowProfileMenu(false);
        navigate(`/profile?tab=${tabId}`);
    };

    const handleOpenCreateRole = () => {
        window.dispatchEvent(new CustomEvent('roles:open-create-modal'));
    };

    const handleOpenCreateProject = () => {
        window.dispatchEvent(new CustomEvent('projects:open-create-modal'));
    };

    return (
        <>
            <style>{`
                @keyframes profileMenuGlassIn {
                    from {
                        opacity: 0;
                        transform: translateY(10px) scale(0.96);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) scale(1);
                    }
                }

                @keyframes profileMenuItemIn {
                    from {
                        opacity: 0;
                        transform: translateY(12px) translateX(-8px) scale(0.98);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0) translateX(0) scale(1);
                    }
                }
            `}</style>
            <div className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-4 fixed top-0 right-0 left-0 md:left-52 z-30 shadow-xs transition-all duration-300">
                <div className="flex items-center gap-2 sm:gap-4 min-w-0 md:flex-1">
                    <button
                        onClick={toggleSidebar}
                        className="md:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-md transition-colors shrink-0"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" x2="20" y1="12" y2="12" /><line x1="4" x2="20" y1="6" y2="6" /><line x1="4" x2="20" y1="18" y2="18" /></svg>
                    </button>
                    <button
                        type="button"
                        onClick={() => navigate(homeRoute)}
                        className="md:hidden font-bold text-indigo-700 text-lg tracking-tight flex items-center gap-1.5 sm:gap-2 shrink-0"
                    >
                        <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0">
                            <span className="text-white font-black text-sm">T</span>
                        </div>
                        <span className="hidden min-[380px]:inline">TalentCio</span>
                    </button>
                    {(() => {
                        if (location.pathname === '/ess') {
                            return <GreetingMeta user={user} />;
                        }
                        if (location.pathname.startsWith('/ta/view/') && hiringRequestTopbar) {
                            return (
                                <div className="hidden md:flex items-center gap-3 min-w-0">
                                    <button
                                        type="button"
                                        onClick={() => navigate(hiringRequestTopbar.backPath || '/ta/clients')}
                                        className="p-2 hover:bg-slate-100/80 rounded-full text-slate-500 hover:text-slate-700 transition-all duration-200 group shrink-0 cursor-pointer"
                                        aria-label="Go back"
                                        title="Go back"
                                    >
                                        <ArrowLeft size={18} className="group-hover:-translate-x-0.5 transition-transform" />
                                    </button>
                                    <div className="flex flex-col min-w-0">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <h1 className="text-sm font-bold text-slate-900 leading-tight truncate max-w-[260px] lg:max-w-[360px]">
                                                {hiringRequestTopbar.title}
                                            </h1>
                                            {hiringRequestTopbar.isShared && (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                                                    Shared
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium leading-none mt-1">
                                            <span className="flex items-center gap-1 truncate">
                                                <Building size={10} className="shrink-0" />
                                                {hiringRequestTopbar.department || '-'}
                                            </span>
                                            {hiringRequestTopbar.requestCode && (
                                                <>
                                                    <span className="w-1 h-1 rounded-full bg-slate-300 shrink-0" />
                                                    <span className="shrink-0">{hiringRequestTopbar.requestCode}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        }
                        const pageInfo = getPageMetadata(location.pathname);
                        if (!pageInfo) return null;
                        const subtitle = pageInfo.title === 'Approved Candidate Bucket' && bucketCounts
                            ? `Total Resumes: ${bucketCounts.total ?? 0} | Approved: ${bucketCounts.approved ?? 0} | Pending: ${bucketCounts.pending ?? 0} | Rejected: ${bucketCounts.rejected ?? 0}`
                            : pageInfo.subtitle;
                        return (
                            <div className="hidden md:flex items-center gap-3">
                                {pageInfo.back && (
                                    <button
                                        type="button"
                                        onClick={() => navigate(pageInfo.back)}
                                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-slate-800 shrink-0"
                                        aria-label={`Back to ${pageInfo.backLabel || 'previous page'}`}
                                        title={`Back to ${pageInfo.backLabel || 'previous page'}`}
                                    >
                                        <ArrowLeft size={16} />
                                    </button>
                                )}
                                <div>
                                    <h1 className="text-sm font-bold text-slate-800 leading-none">{pageInfo.title}</h1>
                                    {subtitle && (
                                        <p className="text-[11px] text-slate-400 mt-1 leading-none">{subtitle}</p>
                                    )}
                                </div>
                            </div>
                        );
                    })()}
                </div>

                {location.pathname.startsWith('/ta/view/') && hiringRequestTopbar?.availableTabs?.length > 0 && (
                    <div className="hidden md:flex items-center bg-slate-100/80 p-1 rounded-xl border border-slate-200/60 mx-auto shrink-0">
                        {hiringRequestTopbar.availableTabs.map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent('ta:hiring-request-tab-change', { detail: tab }))}
                                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 capitalize cursor-pointer ${
                                    hiringRequestTopbar.activeTab === tab
                                        ? 'bg-white text-blue-600 shadow-sm ring-1 ring-black/5'
                                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
                                }`}
                            >
                                {tab}
                            </button>
                        ))}
                    </div>
                )}

                <div className="flex items-center gap-1.5 sm:gap-3 ml-auto md:ml-0 md:flex-1 md:justify-end shrink-0">
                    {/* Live Clock Ticker - Visible Everywhere on Navbar */}
                    <LiveClock />

                    {/* Quick Action - Only on /ta */}
                    {location.pathname === '/ta' && (
                        <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent('ta:dashboard-refresh'))}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 cursor-pointer"
                            title="Refresh Talent Acquisition Dashboard"
                        >
                            <RefreshCw size={12} />
                            <span className="hidden sm:inline">Refresh</span>
                        </button>
                    )}

                    {/* Quick Action - Only on /recruitment */}
                    {(location.pathname === '/recruitment' || location.pathname === '/recruitment/') && (
                        <button
                            type="button"
                            onClick={() => navigate('/recruitment/positions/new')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
                        >
                            <Plus size={13} />
                            <span>Create Position / Upload JD</span>
                        </button>
                    )}

                    {/* Quick Actions - Only on My Space (/ess) */}
                    {location.pathname === '/ess' && (
                        <>
                            {hasModule('leaves') && (
                                <button
                                    type="button"
                                    onClick={() => navigate('/leaves')}
                                    className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors shadow-2xs cursor-pointer"
                                >
                                    <Calendar size={13} />
                                    <span>Apply Leave</span>
                                </button>
                            )}

                            {hasModule('reimbursements') && (
                                <button
                                    type="button"
                                    onClick={() => setShowSubmitClaimModal(true)}
                                    className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 px-2.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                                >
                                    <Plus size={13} />
                                    <span>Claim Expense</span>
                                </button>
                            )}
                        </>
                    )}

                    {isCrmPage && (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent('crm:open-command-palette'))}
                                className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200/90 bg-slate-50/80 hover:bg-slate-100 text-xs text-slate-500 transition-colors cursor-pointer shadow-2xs w-36 lg:w-48"
                                title="Search CRM records (Ctrl+K)"
                            >
                                <Search size={13} className="text-slate-400 shrink-0" />
                                <span className="truncate">Search records...</span>
                                <kbd className="ml-auto text-[10px] font-mono bg-white border border-slate-200 rounded px-1 text-slate-400">
                                    Ctrl K
                                </kbd>
                            </button>

                            {canUseCrmAi && (
                                <button
                                    type="button"
                                    onClick={() => navigate('/crm?tab=ai-assistant')}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors shadow-2xs cursor-pointer"
                                    title="Open AI Copilot"
                                >
                                    <Sparkles size={13} className="text-indigo-600" />
                                    <span className="hidden sm:inline">AI Copilot</span>
                                </button>
                            )}

                            {canCreateCrm && (
                                <button
                                    type="button"
                                    onClick={() => window.dispatchEvent(new CustomEvent('crm:open-quick-create'))}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                                    title="Create new Lead, Opportunity, or Task"
                                >
                                    <Plus size={13} />
                                    <span>Create</span>
                                </button>
                            )}
                        </div>
                    )}

                    {!isTalentAcquisitionPage && (
                        <div className="hidden lg:flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 px-2 py-1.5">
                            <button
                                type="button"
                                onClick={() => navigate('/announcements')}
                                className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                                    isAnnouncementsPage
                                        ? 'bg-white text-blue-700 shadow-sm ring-1 ring-blue-200'
                                        : 'text-slate-600 hover:bg-white hover:text-slate-800'
                                }`}
                            >
                                <Megaphone size={14} />
                                <span>Announcements</span>
                            </button>
                        </div>
                    )}
                    {isRolesPage && (
                        <button
                            type="button"
                            onClick={handleOpenCreateRole}
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
                        >
                            <Shield size={14} />
                            <span className="hidden sm:inline">Create Role</span>
                        </button>
                    )}
                    {isProjectsPage && canCreateProject && (
                        <button
                            type="button"
                            onClick={handleOpenCreateProject}
                            className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg sm:rounded-xl bg-blue-600 px-2 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 cursor-pointer shrink-0 whitespace-nowrap"
                            title="Create New Project"
                        >
                            <Plus size={13} className="shrink-0" strokeWidth={2.5} />
                            <span className="hidden sm:inline">New Project</span>
                            <span className="sm:hidden">Project</span>
                        </button>
                    )}
                    <div className="relative" ref={dropdownRef}>
                        <button
                            onClick={() => setShowDropdown(!showDropdown)}
                            className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors relative"
                        >
                            <Bell size={20} />
                            {totalUnreadCount > 0 && (
                                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border border-white animate-pulse"></span>
                            )}
                        </button>

                        {showDropdown && (
                            <div className="absolute right-0 mt-2 w-80 sm:w-80 bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2">
                                <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                                    <h3 className="font-bold text-slate-800">Notifications</h3>
                                    <span className="bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-0.5 rounded-full">
                                        {totalUnreadCount}
                                    </span>
                                </div>

                                <div className="max-h-[350px] overflow-y-auto">
                                    {allNotifications.length === 0 ? (
                                        <div className="p-6 text-center text-slate-500 flex flex-col items-center">
                                            <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                                                <Bell size={20} className="text-slate-400" />
                                            </div>
                                            <p className="font-medium text-slate-700">All caught up!</p>
                                            <p className="text-xs mt-1">No pending notifications or tasks.</p>
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-slate-100">
                                            {allNotifications.map((notif) => (
                                                <div
                                                    key={notif._id}
                                                    onClick={() => {
                                                        if (notif.isTask) {
                                                            navigate(notif.link);
                                                            setShowDropdown(false);
                                                        } else {
                                                            handleMarkAsRead(notif._id, notif.link, notif);
                                                        }
                                                    }}
                                                    className={`p-4 transition-colors cursor-pointer group ${!notif.isRead ? 'bg-indigo-50/30' : 'hover:bg-slate-50'}`}
                                                >
                                                    <div className="flex gap-3">
                                                        <div className={`mt-0.5 min-w-[32px] w-8 h-8 rounded-full flex items-center justify-center ${getBgForType(notif.type)}`}>
                                                            {getIconForType(notif.type)}
                                                        </div>
                                                        <div>
                                                            <h4 className={`text-sm ${!notif.isRead ? 'font-bold text-slate-900' : 'font-medium text-slate-700'} group-hover:text-indigo-600 transition-colors`}>
                                                                {notif.isTask ? <span className="text-amber-600 bg-amber-50 px-1 py-0.5 rounded-[4px] text-[10px] mr-1 uppercase">Task</span> : null}
                                                                {notif.title}
                                                            </h4>
                                                            <p className="text-xs text-slate-500 mt-1">
                                                                {notif.message}
                                                            </p>
                                                            <span className="text-[10px] text-slate-400 mt-2 block font-medium">
                                                                {format(new Date(notif.createdAt), 'MMM d, h:mm a')}
                                                            </span>
                                                        </div>
                                                        {!notif.isRead && (
                                                            <div className="w-2 h-2 bg-indigo-500 rounded-full shrink-0 ml-auto mt-1.5" />
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {totalUnreadCount > 0 && notifications.some(n => !n.isRead) && (
                                    <div className="p-2 bg-slate-50 border-t border-slate-100 flex justify-center">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleMarkAllAsRead();
                                            }}
                                            className="text-xs font-bold text-indigo-600 hover:text-indigo-800 px-4 py-2 hover:bg-indigo-50 rounded-lg transition-colors w-full text-center"
                                        >
                                            Mark all as read
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="w-px h-6 bg-slate-200"></div>

                    <div
                        className="relative"
                        ref={profileMenuRef}
                        onMouseEnter={() => setShowProfileMenu(true)}
                        onMouseLeave={() => setShowProfileMenu(false)}
                    >
                        <button
                            type="button"
                            onClick={() => navigate('/profile')}
                            onFocus={() => setShowProfileMenu(true)}
                            className="w-8 h-8 overflow-hidden bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center font-bold text-xs shadow-inner border border-indigo-200 transition-colors hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                            aria-label="Open profile"
                        >
                            {user?.profilePicture ? (
                                <img
                                    src={user.profilePicture}
                                    alt={userDisplayName}
                                    className="h-full w-full object-cover"
                                />
                            ) : (
                                <>{user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}</>
                            )}
                        </button>

                        {showProfileMenu && (
                            <div className="absolute right-0 top-full z-50 pt-2">
                                <div
                                    className="min-w-[220px] w-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
                                    style={{ animation: 'profileMenuGlassIn 220ms cubic-bezier(0.16, 1, 0.3, 1) both' }}
                                >
                                    <div className="px-2 py-2 space-y-0.5">
                                        {profileTabs.map((tab, index) => {
                                            const Icon = tab.icon;

                                            return (
                                                <button
                                                    key={tab.id}
                                                    type="button"
                                                    onClick={() => handleProfileTabNavigate(tab.id)}
                                                    className="group flex w-full items-center justify-end gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 transition-all hover:bg-indigo-50/70 hover:text-indigo-600 cursor-pointer"
                                                    style={{
                                                        opacity: 0,
                                                        animation: 'profileMenuItemIn 280ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
                                                        animationDelay: `${60 + (index * 40)}ms`,
                                                        borderBottom: index === profileTabs.length - 1 ? 'none' : '1px solid #f1f5f9'
                                                    }}
                                                >
                                                    <Icon size={16} className="shrink-0 text-slate-400 transition-colors group-hover:text-indigo-600" />
                                                    <span className="text-right">
                                                        {tab.label}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {showSubmitClaimModal && (
                <Suspense fallback={null}>
                    <SubmitClaimModal onClose={() => setShowSubmitClaimModal(false)} onSuccess={() => {}} />
                </Suspense>
            )}
        </>
    );
};

export default Topbar;
