import { hasModuleEnabled } from './enabledModules';

export const ADMIN_ROLES = ['Admin', 'Super Admin', 'System Admin'];

export const ATTENDANCE_SETTINGS_PERMISSIONS = ['user.update'];
export const EMAIL_SETTINGS_PERMISSIONS = ['settings.email.view', 'settings.email.manage'];
export const NOTIFICATION_SETTINGS_PERMISSIONS = ['settings.notification.view', 'settings.notification.manage'];
export const COMPANY_SETTINGS_PERMISSIONS = ['settings.company.view', 'settings.company.manage'];
export const USER_ACCESS_PERMISSIONS = ['user.read'];
export const ROLE_ACCESS_PERMISSIONS = ['role.read'];
export const LEAVE_CONFIG_PERMISSIONS = ['leave.config.manage'];
export const BIN_VIEW_PERMISSIONS = ['bin.view'];
export const DASHBOARD_VIEW_PERMISSIONS = ['dashboard.view'];
export const SALARY_CALCULATOR_PERMISSIONS = ['payroll.calculator.view'];
export const ONBOARDING_VIEW_PERMISSIONS = [
    'onboarding.view',
    'onboarding.document.review',
    'onboarding.document.request',
    'onboarding.credential.manage',
    'onboarding.complete',
    'onboarding.manage'
];
export const OFFBOARDING_VIEW_PERMISSIONS = [
    'offboarding.read',
    'offboarding.create',
    'offboarding.update'
];
export const HR_EMAIL_PERMISSIONS = ['hr_email.send'];
export const OFFBOARDING_PERMISSIONS = OFFBOARDING_VIEW_PERMISSIONS;
export const TA_CONFIG_PERMISSIONS = ['ta.manage', 'ta.config.view', 'ta.config.edit'];
export const TA_WORKFLOWS_ACCESS_PERMISSIONS = [
    ...TA_CONFIG_PERMISSIONS,
    'ta.requisition.create',
    'ta.requisition.update',
    'ta.requisition.manage.assigned',
    'ta.requisition.manage.all',
    'ta.candidate.manage.assigned',
    'ta.candidate.manage.all',
    'ta.create',
    'ta.edit'
];
export const TA_ANALYTICS_PERMISSIONS = ['ta.manage', 'ta.analytics.global', 'ta.analytics.assigned'];
export const RECRUITMENT_VIEW_PERMISSIONS = ['recruitment.view'];
export const TA_EMAIL_TEMPLATE_PERMISSIONS = ['ta.email_template.manage'];
export const TA_CLIENT_EMAIL_HISTORY_PERMISSIONS = ['ta.email_history.client.view'];
export const BUSINESS_UNIT_ACCESS_PERMISSIONS = ['business_unit.read', 'business_unit.create', 'business_unit.update'];
export const CLIENT_ACCESS_PERMISSIONS = ['client.read', 'client.create', 'client.update'];
export const CLIENT_CREATE_PERMISSIONS = ['client.create'];
export const CLIENT_UPDATE_PERMISSIONS = ['client.update'];
export const ORG_CHART_VIEW_PERMISSIONS = ['org_chart.view', 'org.chart.view'];
export const ORG_CHART_MANAGE_PERMISSIONS = ['org_chart.manage', 'org.chart.manage'];
export const DEPARTMENT_ACCESS_PERMISSIONS = ['department.read', 'department.create', 'department.update'];
export const DESIGNATION_ACCESS_PERMISSIONS = ['designation.read', 'designation.create', 'designation.update'];
export const PROJECT_USER_PERFORMANCE_PERMISSIONS = ['project.userperformance.view'];
export const PROJECT_VIEW_TEAM_PERMISSIONS = ['project.view_team'];

const hasAnyRole = (user, roles = []) => (
    Array.isArray(roles) && roles.some((role) => user?.roles?.includes(role))
);

const hasAnyPermission = (user, permissions = []) => (
    Array.isArray(permissions) && permissions.some((permission) => user?.permissions?.includes(permission))
);

export const isAdminUser = (user) => (
    hasAnyRole(user, ADMIN_ROLES)
    || Boolean(user?.hasAllPermissions)
    || user?.permissions?.includes('*')
);

export const canAccessUsers = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, USER_ACCESS_PERMISSIONS)
    || Number(user?.directReportsCount || 0) > 0
);

export const canAccessTAAnalytics = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, TA_ANALYTICS_PERMISSIONS)
    || Boolean(user?.isTAAnalyticsViewer)
);

export const canAccessRecruitment = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, RECRUITMENT_VIEW_PERMISSIONS)
);

export const canViewTACandidateDetails = (user) => (
    Boolean(user?.hasAllPermissions)
    || user?.permissions?.includes('*')
    || user?.permissions?.includes('ta.candidate.manage.all')
    || user?.permissions?.includes('ta.candidate.manage.assigned')
    || user?.permissions?.includes('ta.interview.evaluate')
    || user?.isTAParticipant === true
);

export const canViewTAClientEmails = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, TA_CLIENT_EMAIL_HISTORY_PERMISSIONS)
);

export const canAccessOrgChart = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, ORG_CHART_VIEW_PERMISSIONS)
    || Boolean(user)
);

export const canManageOrgChart = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, ORG_CHART_MANAGE_PERMISSIONS)
);

export const canViewOrgChartStats = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, ORG_CHART_VIEW_PERMISSIONS)
    || hasAnyPermission(user, ORG_CHART_MANAGE_PERMISSIONS)
);

export const canAccessBusinessUnits = (user) => (
    hasModuleEnabled(user?.company?.enabledModules || [], 'businessUnits') && (
        isAdminUser(user)
        || hasAnyPermission(user, [
            'business_unit.read',
            'business_unit.create',
            'business_unit.update',
            'business_unit.delete'
        ])
    )
);

export const CRM_ACCESS_PERMISSIONS = [
    'crm.view',
    'crm.leads.read',
    'crm.deals.read',
    'crm.analytics.read',
    'crm.admin'
];

export const canAccessCrm = (user) => (
    hasModuleEnabled(user?.company?.enabledModules || [], 'crm') && (
        isAdminUser(user)
        || hasAnyPermission(user, CRM_ACCESS_PERMISSIONS)
        || (Array.isArray(user?.permissions) && user.permissions.some((p) => typeof p === 'string' && p.startsWith('crm.')))
    )
);

export const PMS_ACCESS_PERMISSIONS = [
    'pms.view',
    'pms.cycle.manage',
    'pms.kra.manage',
    'pms.kpi.manage',
    'pms.goal.create',
    'pms.self_review.submit',
    'pms.manager_review.submit',
    'pms.feedback_360.manage',
    'pms.calibration.manage',
    'pms.ratings.publish',
    'pms.pip.manage',
    'pms.dev_plan.manage',
    'pms.continuous_feedback.use',
    'pms.reports.view',
    'pms.analytics.view',
    'pms.admin'
];

export const canAccessPms = (user) => {
    if (!hasModuleEnabled(user?.company?.enabledModules || [], 'performance')) return false;
    if (isAdminUser(user)) return true;
    const userRoles = Array.isArray(user?.roles) ? user.roles : [];
    const roleNames = userRoles.map((r) => (typeof r === 'string' ? r : r?.name || '')).filter(Boolean);
    const isHrOrManager = roleNames.some((r) => /admin|hr|manager/i.test(r)) || (Number(user?.directReportsCount) > 0);
    if (isHrOrManager) return true;
    return hasAnyPermission(user, [
        'pms.admin',
        'pms.view.all',
        'pms.can.edit.all',
        'pms.manage.team',
        'pms.cycle.manage',
        'pms.kra.manage',
        'pms.kpi.manage',
        'pms.calibration.manage',
        'pms.ratings.publish',
        'pms.reports.view',
        'pms.analytics.view',
    ]);
};

export const canManagePms = (user) => (
    hasModuleEnabled(user?.company?.enabledModules || [], 'performance')
    && (
        isAdminUser(user)
        || hasAnyPermission(user, ['pms.admin', 'pms.cycle.manage', 'pms.calibration.manage', 'pms.ratings.publish'])
    )
);

export const REIMBURSEMENT_MANAGE_PERMISSIONS = ['reimbursement.manage', 'reimbursement.approval'];
export const REIMBURSEMENT_PAY_PERMISSIONS = ['reimbursement.mark_paid', 'reimbursement.manage'];

export const canManageReimbursements = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, REIMBURSEMENT_MANAGE_PERMISSIONS)
);

export const canPayReimbursements = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, REIMBURSEMENT_PAY_PERMISSIONS)
);

export const ESS_DOCUMENT_MANAGE_PERMISSIONS = ['ess_document.manage', 'ess_document.create', 'ess_document.delete'];
export const canManageEssDocuments = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, ESS_DOCUMENT_MANAGE_PERMISSIONS)
);

export const HELPDESK_MANAGE_PERMISSIONS = ['helpdesk.manage', 'helpdesk.types.manage'];
export const canManageHelpdesk = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, HELPDESK_MANAGE_PERMISSIONS)
);

export const LEAVE_MANAGE_PERMISSIONS = ['leave.manage', 'leave.view_all', 'leave.approve', 'leave.config.manage'];
export const canManageLeaves = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, LEAVE_MANAGE_PERMISSIONS)
);

export const MEETING_PERMISSIONS = ['meeting.read', 'meeting.create', 'meeting.edit', 'meeting.delete', 'meeting.manage'];
export const canManageMeetings = (user) => (
    isAdminUser(user)
    || hasAnyPermission(user, ['meeting.manage', 'meeting.edit', 'meeting.delete'])
);


