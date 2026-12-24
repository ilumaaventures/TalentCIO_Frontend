import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { getBinSummary } from '@/features/recycle-bin/api/bin';
import { canAccessRecruitment } from '@/config/accessPolicies';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  Briefcase,
  Building,
  Building2,
  Calendar,
  Calculator,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Clock,
  Database,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GitBranch,
  History,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Mail,
  Megaphone,
  Network,
  Award,
  BadgeDollarSign,
  ShieldCheck,
  Settings,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  UserPlus,
  UserSearch,
  Users,
  Workflow,
  X
} from 'lucide-react';

const CRM_NAV_SECTIONS = [
  {
    title: 'Cockpit',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, permissions: ['crm.view', 'crm.leads.read', 'crm.deals.read', 'crm.analytics.read', 'crm.admin'] },
    ]
  },
  {
    title: 'Sales Hub',
    items: [
      { id: 'leads', label: 'Leads', icon: Users, permissions: ['crm.leads.read', 'crm.leads.create', 'crm.admin'] },
      { id: 'import-data', label: 'Database', icon: Database, permissions: ['crm.data.import', 'crm.leads.create', 'crm.leads.read', 'crm.admin'] },
      { id: 'deals', label: 'Opportunities', icon: Briefcase, permissions: ['crm.deals.read', 'crm.deals.create', 'crm.admin'] },
      { id: 'pipelines', label: 'Pipelines', icon: GitBranch, permissions: ['crm.pipelines.read', 'crm.pipelines.manage', 'crm.admin'] },
      { id: 'contacts', label: 'Contacts', icon: UserPlus, permissions: ['crm.contacts.read', 'crm.contacts.manage', 'crm.admin'] },
      { id: 'companies', label: 'Companies', icon: Building2, permissions: ['crm.accounts.read', 'crm.accounts.manage', 'crm.admin'] },
      { id: 'follow-ups', label: 'Follow-ups', icon: Clock, permissions: ['crm.followups.read', 'crm.followups.manage', 'crm.admin'] },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare, permissions: ['crm.tasks.read', 'crm.tasks.manage', 'crm.admin'] },
      { id: 'calendar', label: 'Calendar', icon: Calendar, permissions: ['crm.tasks.read', 'crm.tasks.manage', 'crm.admin'] },
      { id: 'activities', label: 'Activities', icon: Activity, permissions: ['crm.activities.read', 'crm.activities.create', 'crm.admin'] },
    ]
  },
  {
    title: 'Growth & Automation',
    items: [
      { id: 'email-templates', label: 'Email Templates', icon: Mail, permissions: ['crm.growth.read', 'crm.growth.manage', 'crm.communication.send', 'crm.admin'] },
      { id: 'email', label: 'Email Hub', icon: Mail, permissions: ['crm.communication.read', 'crm.communication.send', 'crm.admin'] },
      { id: 'sequences', label: 'Sequences', icon: Layers, permissions: ['crm.growth.read', 'crm.growth.manage', 'crm.admin'] },
      { id: 'campaigns', label: 'Campaigns', icon: Megaphone, permissions: ['crm.growth.read', 'crm.growth.manage', 'crm.admin'] },
      { id: 'workflows', label: 'Workflows', icon: Workflow, permissions: ['crm.workflows.read', 'crm.workflows.manage', 'crm.admin'] },
    ]
  },
  {
    title: 'Analytics & Quotas',
    items: [
      { id: 'forecast', label: 'Forecast', icon: TrendingUp, permissions: ['crm.forecast.read', 'crm.forecast.manage', 'crm.admin'] },
      { id: 'targets', label: 'Targets', icon: Target, permissions: ['crm.forecast.read', 'crm.forecast.manage', 'crm.admin'] },
      { id: 'reports', label: 'Reports', icon: BarChart3, permissions: ['crm.analytics.read', 'crm.admin'] },
      { id: 'commissions', label: 'Commissions', icon: BadgeDollarSign, permissions: ['crm.commissions.read', 'crm.commissions.manage', 'crm.admin'] },
      { id: 'leaderboard', label: 'Leaderboard', icon: Award, permissions: ['crm.forecast.read', 'crm.commissions.read', 'crm.admin'] },
    ]
  },
  {
    title: 'Administration',
    items: [
      { id: 'ai-assistant', label: 'AI Assistant', icon: Sparkles, permissions: ['crm.ai.use', 'crm.admin'] },
      { id: 'audit-logs', label: 'Audit Logs', icon: History, permissions: ['crm.admin'] },
      { id: 'data-tools', label: 'Data Tools', icon: FolderKanban, permissions: ['crm.data.import', 'crm.data.export', 'crm.data.merge', 'crm.admin'] },
      { id: 'settings', label: 'Settings', icon: Settings, permissions: ['crm.admin'] },
    ]
  }
];

const TA_DASHBOARD_VIEWS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'requisitions', label: 'Requisitions', icon: FolderKanban },
  { id: 'clients', label: 'Clients', icon: Building2 },
  { id: 'interviews', label: 'Interviews', icon: CalendarClock },
  { id: 'candidates', label: 'Candidates', icon: Users },
  { id: 'applications', label: 'Applications', icon: FileText }
];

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

// Returns true for users who are ONLY interviewers — they have ta.interview.evaluate
// but none of the broader TA permissions that would give them full access.
const isInterviewerOnlyUser = (user) => (
  Boolean(user?.permissions?.includes('ta.interview.evaluate'))
  && !user?.roles?.some((role) => ['Admin', 'Super Admin', 'System Admin'].includes(role))
  && !user?.permissions?.includes('ta.candidate.manage.assigned')
  && !user?.permissions?.includes('ta.candidate.manage.all')
  && !user?.permissions?.includes('ta.view')
  && !user?.permissions?.includes('ta.manage')
  && !user?.permissions?.includes('ta.edit')
  && !user?.permissions?.includes('*')
);

const Sidebar = ({ isOpen, onClose }) => {
  const { user, logout, hasModule } = useAuth();
  const isAdmin = user?.roles?.some(role => ['Admin', 'Super Admin', 'System Admin'].includes(role))
    || user?.permissions?.includes('*');
  const location = useLocation();
  const [recycleBinCount, setRecycleBinCount] = useState(0);
  const userDisplayName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'User';
  const workspaceBranding = user?.company?.settings?.workspaceBranding || {};
  const workspaceLogoMode = ['talentcio', 'company', 'none'].includes(String(workspaceBranding.displayMode || '').toLowerCase())
    ? String(workspaceBranding.displayMode || '').toLowerCase()
    : 'talentcio';
  const workspaceLogoAlignment = ['left', 'center', 'right'].includes(String(workspaceBranding.logoAlignment || '').toLowerCase())
    ? String(workspaceBranding.logoAlignment || '').toLowerCase()
    : 'left';
  const workspaceLogoSize = Math.min(
    Math.max(Number(workspaceBranding.logoSize) || 140, 80),
    170
  );
  const companyLogoUrl = user?.company?.settings?.logo || user?.company?.logo || '';
  const sidebarLogoSrc = workspaceLogoMode === 'talentcio'
    ? '/dark-logo-compact.png'
    : workspaceLogoMode === 'company'
      ? companyLogoUrl
      : '';
  const sidebarLogoAlignmentClass = workspaceLogoAlignment === 'center'
    ? 'justify-center'
    : workspaceLogoAlignment === 'right'
      ? 'justify-end'
      : 'justify-start';
  const sidebarLogoAlt = workspaceLogoMode === 'company'
    ? `${user?.company?.name || 'Company'} logo`
    : 'TalentCIO';
  const canViewTAAnalytics = isAdmin
    || user?.permissions?.includes('ta.manage')
    || user?.permissions?.includes('ta.analytics.global')
    || user?.permissions?.includes('ta.analytics.assigned')
    || user?.permissions?.includes('*')
    || user?.isTAAnalyticsViewer;
  const canViewCandidates = isAdmin
    || user?.permissions?.includes('ta.candidate.view')
    || user?.permissions?.includes('ta.candidate.manage.assigned')
    || user?.permissions?.includes('ta.candidate.manage.all')
    || user?.permissions?.includes('ta.view')
    || user?.permissions?.includes('ta.manage');
  const requestedTATab = new URLSearchParams(location.search).get('tab');
  const currentTATab = requestedTATab === 'analytics'
    ? (canViewTAAnalytics ? 'overview' : 'requisitions')
    : (!canViewTAAnalytics && requestedTATab === 'overview')
      ? 'requisitions'
      : (requestedTATab || (canViewTAAnalytics ? 'overview' : 'requisitions'));
  const isTalentAcquisitionRoute = location.pathname === '/ta'
    || location.pathname.startsWith('/ta/')
    || location.pathname === '/recruitment'
    || location.pathname.startsWith('/recruitment/');
  const isCrmRoute = location.pathname === '/crm' || location.pathname.startsWith('/crm/');
  const isMySpaceRoute = location.pathname.startsWith('/ess')
    || location.pathname === '/performance'
    || location.pathname.startsWith('/performance/')
    || location.pathname === '/attendance'
    || location.pathname.startsWith('/attendance/')
    || location.pathname === '/leaves'
    || location.pathname.startsWith('/leaves/')
    || location.pathname === '/timesheet'
    || location.pathname.startsWith('/timesheet/')
    || location.pathname === '/holidays'
    || location.pathname.startsWith('/holidays/')
    || location.pathname === '/helpdesk'
    || location.pathname.startsWith('/helpdesk/')
    || location.pathname === '/announcements'
    || location.pathname.startsWith('/announcements/');
  const requestedCrmTab = new URLSearchParams(location.search).get('tab');
  const currentCrmTab = requestedCrmTab || 'dashboard';
  const isCustomAppRoute = isTalentAcquisitionRoute || isCrmRoute;
  const canAccessTA = user?.company?.enabledModules?.includes('talentAcquisition') && (
    isAdmin
    || user?.permissions?.includes('ta.view')
    || user?.permissions?.includes('ta.candidate.manage.assigned')
    || user?.permissions?.includes('ta.candidate.manage.all')
    || user?.permissions?.includes('ta.candidate.view')
    || user?.permissions?.includes('ta.candidate.edit')
    || user?.permissions?.includes('ta.interview.evaluate')
    || user?.permissions?.includes('ta.candidate.make_decision')
    || user?.permissions?.includes('ta.candidate.transfer')
    || user?.permissions?.includes('ta.manage')
    || user?.permissions?.includes('ta.config.view')
    || user?.permissions?.includes('ta.config.edit')
    || user?.isTAParticipant
    || canViewTAAnalytics
    || canAccessRecruitment(user)
  );
  const canViewTAConfig = isAdmin
    || user?.permissions?.includes('ta.manage')
    || user?.permissions?.includes('ta.config.view')
    || user?.permissions?.includes('ta.config.edit')
    || user?.permissions?.includes('*');
  const canManagePulledCalledBy = canViewTAConfig
    || user?.permissions?.includes('ta.requisition.create')
    || user?.permissions?.includes('ta.requisition.update')
    || user?.permissions?.includes('ta.requisition.manage.assigned')
    || user?.permissions?.includes('ta.requisition.manage.all')
    || user?.permissions?.includes('ta.candidate.manage.assigned')
    || user?.permissions?.includes('ta.candidate.manage.all')
    || user?.permissions?.includes('ta.create')
    || user?.permissions?.includes('ta.edit');
  const showDashboard = isAdmin
    || user?.hasAllPermissions
    || user?.permissions?.includes('dashboard.view')
    || user?.permissions?.includes('*');
  const showAttendance = user?.company?.enabledModules?.includes('attendance');
  const showLeaves = user?.company?.enabledModules?.includes('leaves');
  const showHolidays = hasModule('holidays');
  const showTimesheet = user?.company?.enabledModules?.includes('timesheet');
  const showMeetings = user?.company?.enabledModules?.includes('meetingsOfMinutes');
  const showHelpDesk = user?.company?.enabledModules?.includes('helpdesk');
  const showEss = hasModule('mySpace');
  const showTalent = (hasModule('talentCard') || hasModule('talentcard')) && isAdmin;
  const showEmployees = user?.company?.enabledModules?.includes('userManagement') && (isAdmin || user?.permissions?.includes('user.read') || user?.directReportsCount > 0);
  const showOnboarding = user?.company?.enabledModules?.includes('onboarding') && (
    isAdmin
    || user?.permissions?.includes('onboarding.view')
    || user?.permissions?.includes('onboarding.document.review')
    || user?.permissions?.includes('onboarding.document.request')
    || user?.permissions?.includes('onboarding.credential.manage')
    || user?.permissions?.includes('onboarding.complete')
    || user?.permissions?.includes('onboarding.manage')
    || user?.permissions?.includes('*')
  );
  const showOffboarding = user?.company?.enabledModules?.includes('offboarding') && (
    isAdmin
    || user?.permissions?.includes('offboarding.read')
    || user?.permissions?.includes('offboarding.create')
    || user?.permissions?.includes('offboarding.update')
    || user?.permissions?.includes('*')
  );
  const showHREmail = user?.company?.enabledModules?.includes('hrEmail') && (
    isAdmin
    || user?.permissions?.includes('hr_email.send')
    || user?.permissions?.includes('*')
  );
  const showRecycleBin = isAdmin || user?.permissions?.includes('bin.view');
  const showBusinessUnits = hasModule('businessUnits') && (
    isAdmin
    || user?.permissions?.includes('business_unit.read')
    || user?.permissions?.includes('business_unit.create')
    || user?.permissions?.includes('business_unit.update')
    || user?.permissions?.includes('*')
  );
  const showClients = hasModule('clients') && (
    isAdmin
    || user?.permissions?.includes('client.read')
    || user?.permissions?.includes('client.create')
    || user?.permissions?.includes('client.update')
    || user?.permissions?.includes('*')
  );
  const showProjects = hasModule('projects');
  const showCrm = hasModule('crm') && (
    isAdmin
    || user?.permissions?.includes('crm.view')
    || user?.permissions?.includes('crm.admin')
    || user?.permissions?.includes('*')
    || user?.permissions?.some((p) => typeof p === 'string' && p.startsWith('crm.'))
  );
  const showOrgChart = hasModule('organization') && Boolean(user);
  const showOrgStructureSection = showOrgChart;
  const showMainSection = showDashboard || showEss || showMeetings || canAccessTA || showCrm;
  const showOrganizationSection = showEmployees || showTalent || showOnboarding || showOffboarding || showHREmail;
  const showProjectManagementSection = showBusinessUnits || showClients || showProjects;
  const showEmailSettings = isAdmin
    || user?.permissions?.includes('settings.email.view')
    || user?.permissions?.includes('settings.email.manage')
    || user?.permissions?.includes('*');
  const showNotificationSettings = isAdmin
    || user?.permissions?.includes('settings.notification.view')
    || user?.permissions?.includes('settings.notification.manage')
    || user?.permissions?.includes('*');
  const showPayroll = (hasModule('payroll') || user?.company?.enabledModules?.includes('payroll')) && (
    isAdmin
    || user?.permissions?.includes('payroll.calculator.view')
    || user?.permissions?.includes('payroll.config.manage')
    || user?.permissions?.includes('payroll.salary.view')
    || user?.permissions?.includes('*')
  );
  const homeRoute = showDashboard ? '/' : (showEss ? '/ess' : (showAttendance ? '/attendance' : '/'));
  const sectionLabelClass = isCustomAppRoute
    ? 'px-2.5 mb-2 text-[9px] font-semibold uppercase tracking-[0.24em] text-white'
    : 'px-2.5 mb-2 text-[9px] font-semibold uppercase tracking-[0.24em] text-[#FFFFFF]';
  const sidebarCardClass = isCustomAppRoute
    ? 'rounded-2xl border border-white/12 bg-white/[0.07] backdrop-blur-sm'
    : 'rounded-2xl border border-white/6 bg-white/[0.03]';
  const sidebarShellClass = isCrmRoute
    ? 'bg-gradient-to-b from-[#0f172a] via-[#0b1329] to-[#020617] border-r border-slate-800'
    : isTalentAcquisitionRoute
    ? 'bg-gradient-to-b from-[#134a85] via-[#0f3d70] to-[#0a2f57] border-r border-blue-200/15'
    : 'bg-[#111315] border-r border-white/6';
  const sidebarLinkClass = isCustomAppRoute
    ? 'flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] font-medium text-white transition-all duration-200 hover:bg-white/10 hover:text-white'
    : 'zoho-sidebar-link';
  const sidebarLinkActiveClass = isCustomAppRoute
    ? 'flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12px] font-semibold text-white bg-blue-600/30 text-blue-200 shadow-[0_10px_24px_rgba(6,22,48,0.28)] ring-1 ring-blue-500/40'
    : 'zoho-sidebar-link-active';
  const sidebarSubtleTextClass = isCustomAppRoute ? 'text-white' : 'text-[#FFFFFF]';
  const sidebarDividerClass = isCustomAppRoute ? 'border-white/10' : 'border-white/6';
  const sidebarLogoutClass = isCustomAppRoute
    ? 'mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-white transition-colors hover:bg-white/10 hover:text-white'
    : 'mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FFFFFF] transition-colors hover:bg-white/5 hover:text-white';
  const getSidebarLinkClass = (isLinkActive) => (isLinkActive ? sidebarLinkActiveClass : sidebarLinkClass);

  useEffect(() => {
    let isActive = true;

    const loadBinCount = () => {
      if (!showRecycleBin) return;
      getBinSummary()
        .then((response) => {
          if (isActive) {
            setRecycleBinCount(response.data?.total || 0);
          }
        })
        .catch(() => {
          if (isActive) {
            setRecycleBinCount(0);
          }
        });
    };

    if (showRecycleBin) {
      loadBinCount();
      window.addEventListener('bin:updated', loadBinCount);
    }

    return () => {
      isActive = false;
      window.removeEventListener('bin:updated', loadBinCount);
    };
  }, [showRecycleBin]);

  const taShortcuts = [
    {
      label: 'Access Settings',
      to: '/ta/settings/access',
      icon: ShieldCheck,
      visible: isAdmin || canViewTAConfig,
      isActive: location.pathname === '/ta/settings/access'
    },
    {
      label: 'Full Analytics',
      to: '/ta/analysis',
      icon: BarChart3,
      visible: canViewTAAnalytics,
      isActive: location.pathname === '/ta/analysis'
    },
    {
      label: canViewTAConfig ? 'Workflow Settings' : 'Pulled By / Called By',
      to: canViewTAConfig ? '/ta/workflows' : '/ta/workflows?tab=pulled-called-by',
      icon: Workflow,
      visible: canViewTAConfig || canManagePulledCalledBy,
      isActive: location.pathname === '/ta/workflows'
    },
    {
      label: 'Phase Templates',
      to: '/ta/settings/phase-templates',
      icon: Settings,
      visible: canViewTAConfig,
      isActive: location.pathname === '/ta/settings/phase-templates'
    },
    {
      label: 'Email Templates',
      to: '/ta/email-templates',
      icon: Mail,
      visible: isAdmin || user?.permissions?.includes('ta.email_template.manage') || user?.permissions?.includes('*'),
      isActive: location.pathname === '/ta/email-templates'
    },
    {
      label: 'Email History',
      to: '/ta/email-history',
      icon: History,
      visible: canAccessTA,
      isActive: location.pathname === '/ta/email-history'
    }
  ].filter((item) => item.visible);

  // Overlay for mobile
  const overlay = (
    <div
      className={`fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 md:hidden ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      onClick={onClose}
    />
  );

  return (
    <>
      {overlay}
      <aside
        className={`
            ${sidebarShellClass} text-white flex flex-col shadow-xl z-50 fixed inset-y-0 left-0
            transition-transform duration-300 ease-in-out md:translate-x-0 w-52
            ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        <div className={`flex items-start justify-between px-4 py-4 ${sidebarDividerClass ? `border-b ${sidebarDividerClass}` : ''}`}>
          <Link to={homeRoute} onClick={onClose} className="min-w-0">
            <div className={`flex h-10 w-[160px] items-center ${sidebarLogoAlignmentClass}`}>
              {sidebarLogoSrc ? (
                <div style={{ width: `${workspaceLogoSize}px` }}>
                  <img
                    src={sidebarLogoSrc}
                    alt={sidebarLogoAlt}
                    className="block max-h-10 w-full object-contain"
                  />
                </div>
              ) : (
                <div className="h-10 w-[160px]" aria-hidden="true" />
              )}
            </div>
          </Link>
          {/* Mobile Close Button */}
          <button onClick={onClose} className="md:hidden text-white hover:text-white">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 scrollbar-hide">
          {isCrmRoute ? (
            <>
              <div className="mb-6 px-1">
                <Link
                  to="/"
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold transition ${sidebarSubtleTextClass} hover:text-white`}
                  onClick={onClose}
                >
                  <ArrowLeft size={14} />
                  <span>Back to workspace</span>
                </Link>
                <h2 className="mt-3 text-lg font-semibold text-white flex items-center gap-2">
                  <TrendingUp size={20} className="text-blue-400" />
                  <span>Sales CRM</span>
                </h2>
              </div>

              {CRM_NAV_SECTIONS.map((section) => {
                const visibleItems = section.items.filter((item) => {
                  if (isAdmin) return true;
                  if (!item.permissions || item.permissions.length === 0) return true;
                  return item.permissions.some((perm) => user?.permissions?.includes(perm));
                });

                if (visibleItems.length === 0) return null;

                return (
                  <div key={section.title} className="mb-5">
                    <div className={sectionLabelClass}>{section.title}</div>
                    <div className="space-y-1">
                      {visibleItems.map((item) => {
                        const Icon = item.icon;
                        const isItemActive = currentCrmTab === item.id;

                        return (
                          <Link
                            key={item.id}
                            to={`/crm?tab=${item.id}`}
                            className={getSidebarLinkClass(isItemActive)}
                            onClick={onClose}
                          >
                            <Icon size={18} />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          ) : isTalentAcquisitionRoute ? (
            <>
              <div className="mb-6 px-1">
                <Link
                  to="/"
                  className={`inline-flex items-center gap-1.5 text-[11px] font-semibold transition ${sidebarSubtleTextClass} hover:text-white`}
                  onClick={onClose}
                >
                  <ArrowLeft size={14} />
                  <span>Back to workspace</span>
                </Link>
                <h2 className="mt-2.5 text-base font-semibold text-white">
                  Talent Acquisition
                </h2>
              </div>

              <div className={sectionLabelClass}>Main</div>
              <div className="mb-6 space-y-1">
                {TA_DASHBOARD_VIEWS.filter((item) => {
                  const interviewerOnly = isInterviewerOnlyUser(user);

                  // Pure interviewers can only see Requisitions and Interviews tabs.
                  if (interviewerOnly && !['requisitions', 'interviews'].includes(item.id)) {
                    return false;
                  }

                  if (!canViewTAAnalytics && item.id === 'overview') {
                    return false;
                  }
                  if (!canViewCandidates && item.id === 'candidates') {
                    return false;
                  }

                  if (item.id === 'applications' && (!canViewCandidates || !canShowApplicationsTab(user))) {
                    return false;
                  }

                  return true;
                }).map((item) => {
                  const Icon = item.icon;
                  const isDashboardViewActive = location.pathname === '/ta' && currentTATab === item.id;

                  const isRecruitmentActive = location.pathname === '/recruitment' || location.pathname.startsWith('/recruitment/');

                  return (
                    <React.Fragment key={item.id}>
                      <Link
                        to={`/ta?tab=${item.id}`}
                        className={getSidebarLinkClass(isDashboardViewActive)}
                        onClick={onClose}
                      >
                        <Icon size={18} />
                        <span>{item.label}</span>
                      </Link>
                      {item.id === 'clients' && canAccessRecruitment(user) && (
                        <Link
                          to="/recruitment"
                          className={getSidebarLinkClass(isRecruitmentActive)}
                          onClick={onClose}
                        >
                          <UserSearch size={18} />
                          <span>Recruitment</span>
                        </Link>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              <div className={sectionLabelClass}>Manage</div>
              {taShortcuts.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    className={getSidebarLinkClass(item.isActive)}
                    onClick={onClose}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </>
          ) : (
            <>
              {showMainSection && <div className={sectionLabelClass}>Main</div>}
              {showDashboard && (
                <Link to="/" className={getSidebarLinkClass(location.pathname === '/')} onClick={onClose}>
                  <Users size={18} />
                  <span>Dashboard</span>
                </Link>
              )}
              {showEss && (
                <Link to="/ess" className={getSidebarLinkClass(isMySpaceRoute)} onClick={onClose}>
                  <LayoutGrid size={18} />
                  <span>My Space</span>
                </Link>
              )}
              {showMeetings && (
                <Link
                  to={(isAdmin || user?.permissions?.includes('discussion.read')) ? "/discussions" : "/meetings"}
                  className={getSidebarLinkClass(location.pathname === '/meetings' || location.pathname.startsWith('/discussions'))}
                  onClick={onClose}
                >
                  <ClipboardList size={18} />
                  <span>Meetings</span>
                </Link>
              )}



              {canAccessTA && (
                <Link
                  to="/ta"
                  className={getSidebarLinkClass(isTalentAcquisitionRoute)}
                  onClick={onClose}
                >
                  <Briefcase size={18} />
                  <span>Talent Acquisition</span>
                </Link>
              )}

              {showCrm && (
                <Link
                  to="/crm"
                  className={getSidebarLinkClass(location.pathname === '/crm' || location.pathname.startsWith('/crm/'))}
                  onClick={onClose}
                >
                  <TrendingUp size={18} />
                  <span>Sales CRM</span>
                </Link>
              )}


              {showOrganizationSection && <div className="mt-8"><div className={sectionLabelClass}>Manage</div></div>}
              {showEmployees && (
                <Link to="/users" className={getSidebarLinkClass(location.pathname === '/users')} onClick={onClose}>
                  <Users size={18} />
                  <span>Employees</span>
                </Link>
              )}
              {showTalent && (
                <Link to="/talent" className={getSidebarLinkClass(location.pathname === '/talent' || location.pathname.startsWith('/talent/'))} onClick={onClose}>
                  <Award size={18} />
                  <span>Talent Card</span>
                </Link>
              )}
              {showOnboarding && (
                <Link to="/onboarding" className={getSidebarLinkClass(location.pathname === '/onboarding')} onClick={onClose}>
                  <UserPlus size={18} />
                  <span>Onboarding</span>
                </Link>
              )}
              {showOffboarding && (
                <Link to="/offboarding" className={getSidebarLinkClass(location.pathname === '/offboarding')} onClick={onClose}>
                  <LogOut size={18} />
                  <span>Offboarding</span>
                </Link>
              )}
              {showHREmail && (
                <Link to="/hr-email/send" className={getSidebarLinkClass(location.pathname === '/hr-email/send' || location.pathname === '/hr-email/history')} onClick={onClose}>
                  <Mail size={18} />
                  <span>Send HR Email</span>
                </Link>
              )}
              {showRecycleBin && (
                <Link to="/bin" className={getSidebarLinkClass(location.pathname === '/bin')} onClick={onClose}>
                  <Trash2 size={18} />
                  <span>Recycle Bin</span>
                  <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-inherit">
                    {recycleBinCount}
                  </span>
                </Link>
              )}

              {showOrgStructureSection && (
                <>
                  <div className="mt-8"><div className={sectionLabelClass}>Organization</div></div>

                  {showOrgChart && (
                    <Link to="/organization/chart" className={getSidebarLinkClass(location.pathname === '/organization/chart')} onClick={onClose}>
                      <Network size={18} />
                      <span>Org Chart</span>
                    </Link>
                  )}
                </>
              )}

              {showProjectManagementSection && (
                <>
                  <div className="mt-8"><div className={sectionLabelClass}>Projects</div></div>

                  {showBusinessUnits && (
                    <Link to="/business-units" className={getSidebarLinkClass(location.pathname === '/business-units')} onClick={onClose}>
                      <Building size={18} />
                      <span>Business Units</span>
                    </Link>
                  )}

                  {showClients && (
                    <Link to="/clients" className={getSidebarLinkClass(location.pathname === '/clients')} onClick={onClose}>
                      <Users size={18} />
                      <span>Clients</span>
                    </Link>
                  )}

                  {showProjects && <Link to="/projects" className={getSidebarLinkClass(location.pathname === '/projects')} onClick={onClose}>
                    <Briefcase size={18} />
                    <span>Projects</span>
                  </Link>}
                </>
              )}

              {(showEmailSettings || showNotificationSettings) && (
                <>
                  <div className="mt-8"><div className={sectionLabelClass}>Settings</div></div>
                  {showNotificationSettings && (
                    <Link to="/settings/notifications" className={getSidebarLinkClass(location.pathname === '/settings/notifications')} onClick={onClose}>
                      <Bell size={18} />
                      <span>Notification Settings</span>
                    </Link>
                  )}
                  <Link to="/settings/email" className={getSidebarLinkClass(location.pathname === '/settings/email')} onClick={onClose}>
                    <Mail size={18} />
                    <span>Email Settings</span>
                  </Link>
                </>
              )}

              {/* Payroll Section */}
              {showPayroll && (
                <>
                  <div className="mt-8"><div className={sectionLabelClass}>Payroll</div></div>
                  <Link to="/payroll" className={getSidebarLinkClass(location.pathname === '/payroll' || location.pathname === '/salary-calculator')} onClick={onClose}>
                    <BadgeDollarSign size={18} />
                    <span>Payroll</span>
                  </Link>
                </>
              )}

            </>
          )}
        </div>

        <div className={`p-4 border-t ${sidebarDividerClass}`}>
          <Link
            to="/profile"
            className={`${sidebarCardClass} flex items-center gap-3 p-3 transition-colors group ${isCustomAppRoute ? 'hover:bg-white/10' : 'hover:bg-white/[0.05]'}`}
            onClick={onClose}
          >
            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white/10 text-xs font-bold text-white ring-1 ring-white/10">
              {user?.profilePicture ? (
                <img
                  src={user.profilePicture}
                  alt={userDisplayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                user?.firstName?.charAt(0)
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="truncate text-xs font-semibold text-white">{user?.firstName || userDisplayName}</div>

              {user?.reportingManagers && user.reportingManagers.length > 0 && (
                <div className={`mt-0.5 truncate text-[10px] uppercase tracking-[0.16em] ${sidebarSubtleTextClass}`}>
                  Reports to: {user.reportingManagers.map(m => m.firstName).join(', ')}
                </div>
              )}
            </div>
          </Link>
          <button
            onClick={logout}
            className={sidebarLogoutClass}
          >
            <LogOut size={14} /> <span>Log Out</span>
          </button>

        </div>
      </aside>
    </>
  );
};

export default Sidebar;
