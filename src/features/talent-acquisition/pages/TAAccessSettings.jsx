import React, { useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, Building2, Loader, ShieldCheck, Users, UserSquare2, Search, X } from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '@/lib/apiClient';
import Skeleton from '@/components/ui/Skeleton';
import UserMultiSelect from '@/components/common/UserMultiSelect';
import { useAuth } from '@/features/auth/context/AuthContext';
import useDebouncedValue from '@/hooks/useDebouncedValue';

const tabOptions = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'roles', label: 'Role Permissions', icon: UserSquare2 },
    { id: 'requisitions', label: 'Requisition Access', icon: BriefcaseBusiness },
    { id: 'clients', label: 'Client Assignment', icon: Building2 },
    { id: 'users', label: 'User Coverage', icon: Users }
];

const TA_PERMISSION_SUB_TABS = [
    { id: 'all', label: 'All' },
    { id: 'requisition', label: 'Requisition' },
    { id: 'candidate', label: 'Candidates' },
    { id: 'manage', label: 'Manage' }
];

const CLIENT_CARD_MIN_HEIGHT_PX = 84;
const USER_CARD_MIN_HEIGHT_PX = 96;

const getTAPermissionCategory = (permissionKey = '') => {
    if (permissionKey.startsWith('ta.requisition.')) return 'requisition';
    if (permissionKey.startsWith('ta.candidate.')) return 'candidate';
    return 'manage';
};

const filterTAPermissionsByTab = (permissionsList = [], activeTab = 'all') => {
    if (activeTab === 'all') return permissionsList;
    return permissionsList.filter((permission) => getTAPermissionCategory(permission.key) === activeTab);
};

const getTAPermissionSections = (permissionsList = [], activeTab = 'all') => {
    const candidatePermissions = permissionsList.filter((permission) => permission.key.startsWith('ta.candidate.'));
    if (activeTab === 'candidate') {
        return [
            { id: 'candidate', label: 'Candidate Permissions', permissions: candidatePermissions }
        ].filter((section) => section.permissions.length > 0);
    }

    if (activeTab === 'all') {
        const requisitionPermissions = permissionsList.filter((permission) => permission.key.startsWith('ta.requisition.'));
        const managePermissions = permissionsList.filter((permission) => (
            !permission.key.startsWith('ta.requisition.')
            && !permission.key.startsWith('ta.candidate.')
        ));

        return [
            { id: 'requisition', label: 'Requisition Permissions', permissions: requisitionPermissions },
            { id: 'candidate', label: 'Candidate Permissions', permissions: candidatePermissions },
            { id: 'manage', label: 'Manage Permissions', permissions: managePermissions }
        ].filter((section) => section.permissions.length > 0);
    }

    return [{ id: activeTab, label: '', permissions: permissionsList }];
};

const StatCard = ({ label, value, hint }) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{label}</p>
        <p className="mt-3 text-3xl font-black tracking-tight text-slate-900">{value}</p>
        <p className="mt-2 text-sm text-slate-500">{hint}</p>
    </div>
);

const SectionCard = ({ title, description, children, actions = null, className = '', bodyClassName = '' }) => (
    <section className={`rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
            <div>
                <h2 className="text-lg font-bold text-slate-900">{title}</h2>
                {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
            </div>
            {actions}
        </div>
        <div className={`min-h-0 p-5 ${bodyClassName}`}>{children}</div>
    </section>
);

const formatUserName = (user) => {
    if (!user) return 'Unassigned';
    return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Unassigned';
};

const formatRequestCreatedDate = (value) => {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '-' : format(date, 'dd MMM yyyy');
};

const normalizeClientName = (value) => String(value || '').trim().toLowerCase();

const getUserAssignedRequestsCoverage = (targetUser, requestsList = []) => {
    if (!targetUser) {
        return {
            assignedRequests: [],
            directAssignedRequests: [],
            clientAssignedRequests: []
        };
    }

    const normalizedUserId = String(targetUser._id);
    const includesUser = (list = []) => list.some((entry) => String(entry?._id || entry) === normalizedUserId);
    const assignedClientNames = new Set(
        (Array.isArray(targetUser.taAssignedClients) ? targetUser.taAssignedClients : [])
            .map(normalizeClientName)
            .filter(Boolean)
    );

    return requestsList.reduce((coverage, request) => {
        const hasDirectAssignment = includesUser(request.assignedUsers || []);
        const hasClientAssignment = assignedClientNames.has(normalizeClientName(request.client));

        if (!hasDirectAssignment && !hasClientAssignment) {
            return coverage;
        }

        const enrichedRequest = {
            ...request,
            accessReason: hasDirectAssignment && hasClientAssignment
                ? 'Direct + client'
                : hasDirectAssignment
                    ? 'Direct requisition'
                    : 'Client assignment'
        };

        coverage.assignedRequests.push(enrichedRequest);
        if (hasDirectAssignment) {
            coverage.directAssignedRequests.push(enrichedRequest);
        }
        if (hasClientAssignment) {
            coverage.clientAssignedRequests.push(enrichedRequest);
        }

        return coverage;
    }, {
        assignedRequests: [],
        directAssignedRequests: [],
        clientAssignedRequests: []
    });
};

const AccessUserList = ({ title, users = [], emptyLabel }) => (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p>
        {users.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
                {users.map((user) => (
                    <span
                        key={user._id || user.email || `${title}-${formatUserName(user)}`}
                        className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700"
                    >
                        {formatUserName(user)}
                    </span>
                ))}
            </div>
        ) : (
            <p className="mt-2 text-sm font-medium text-slate-500">{emptyLabel}</p>
        )}
    </div>
);

const AccessRequestList = ({ title, requests = [], emptyLabel }) => (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</p>
        {requests.length ? (
            <div className="mt-3 space-y-2">
                {requests.map((request) => (
                    <div
                        key={`${title}-${request._id}`}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2"
                    >
                        <p className="text-sm font-semibold text-slate-800">{request.title}</p>
                        <p className="mt-1 text-xs text-slate-500">
                            {request.requestId} • {request.client || 'No client'}
                            {request.createdAt ? ` • Created ${formatRequestCreatedDate(request.createdAt)}` : ''}
                        </p>
                        {request.accessReason ? (
                            <span className="mt-2 inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                                {request.accessReason}
                            </span>
                        ) : null}
                    </div>
                ))}
            </div>
        ) : (
            <p className="mt-2 text-sm font-medium text-slate-500">{emptyLabel}</p>
        )}
    </div>
);

const RequisitionSnapshotCard = ({ request }) => (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-start justify-between gap-4">
            <div>
                <p className="text-sm font-bold text-slate-900">{request.title}</p>
                <p className="text-xs text-slate-500">
                    {request.requestId} • {request.client || 'No client'}
                    {request.createdAt ? ` • Created ${formatRequestCreatedDate(request.createdAt)}` : ''}
                </p>
            </div>
            <span className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                {request.status}
            </span>
        </div>
        {request.accessReason ? (
            <span className="mt-2 inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                {request.accessReason}
            </span>
        ) : null}
        <div className="mt-3 grid gap-2 text-sm text-slate-600">
            <p><span className="font-semibold text-slate-700">Hiring Manager:</span> {formatUserName(request.ownership?.hiringManager)}</p>
            <p><span className="font-semibold text-slate-700">Assigned Users:</span> {(request.assignedUsers || []).length}</p>
            <p><span className="font-semibold text-slate-700">Analytics Viewers:</span> {(request.analyticsViewers || []).length}</p>
            <p><span className="font-semibold text-slate-700">Interview Panel:</span> {(request.ownership?.interviewPanel || []).length}</p>
        </div>
    </div>
);

const TAAccessSettings = () => {
    const { user } = useAuth();
    const canConfigEdit = user?.permissions?.includes('ta.manage')
        || user?.permissions?.includes('ta.config.edit')
        || user?.permissions?.includes('*');
    const canManageRolePermissions = user?.permissions?.includes('ta.manage')
        || user?.permissions?.includes('*');
    const [loading, setLoading] = useState(true);
    const [savingRoleId, setSavingRoleId] = useState('');
    const [savingRequestId, setSavingRequestId] = useState('');
    const [savingClientName, setSavingClientName] = useState('');
    const [activeTab, setActiveTab] = useState('overview');
    const [permissions, setPermissions] = useState([]);
    const [clients, setClients] = useState([]);
    const [roles, setRoles] = useState([]);
    const [users, setUsers] = useState([]);
    const [requests, setRequests] = useState([]);
    const [selectedRoleId, setSelectedRoleId] = useState('');
    const [selectedRolePermissionIds, setSelectedRolePermissionIds] = useState([]);
    const [taPermissionTab, setTaPermissionTab] = useState('all');
    const [selectedRequestId, setSelectedRequestId] = useState('');
    const [selectedClientName, setSelectedClientName] = useState('');
    const [selectedUserId, setSelectedUserId] = useState('');
    const [overviewSelectedUserId, setOverviewSelectedUserId] = useState('');
    const [clientAssignedUserIdsDraft, setClientAssignedUserIdsDraft] = useState([]);
    const [requestAccessDraft, setRequestAccessDraft] = useState({
        assignedUsers: [],
        analyticsViewers: [],
        interviewPanel: []
    });
    const [userSearch, setUserSearch] = useState('');
    const [requestSearch, setRequestSearch] = useState('');
    const debouncedRequestSearch = useDebouncedValue(requestSearch, 250);

    const filteredRequests = useMemo(() => {
        const query = debouncedRequestSearch.trim().toLowerCase();
        if (!query) return requests;
        return requests.filter((req) => {
            const titleMatch = String(req?.title || '').toLowerCase().includes(query);
            const idMatch = String(req?.requestId || '').toLowerCase().includes(query);
            const clientMatch = String(req?.client || '').toLowerCase().includes(query);
            return titleMatch || idMatch || clientMatch;
        });
    }, [requests, debouncedRequestSearch]);
    const [showWarningModal, setShowWarningModal] = useState(false);
    const [warningModalConfig, setWarningModalConfig] = useState({
        clientName: '',
        userNames: '',
        userIds: [],
        onConfirm: null
    });

    const fetchOverview = async ({ preserveSelections = true } = {}) => {
        try {
            setLoading(true);
            const response = await api.get('/ta/settings/access/overview');
            const nextPermissions = response.data?.permissions || [];
            const nextClients = response.data?.clients || [];
            const nextRoles = response.data?.roles || [];
            const nextUsers = response.data?.users || [];
            const nextRequests = response.data?.requests || [];

            setPermissions(nextPermissions);
            setClients(nextClients);
            setRoles(nextRoles);
            setUsers(nextUsers);
            setRequests(nextRequests);

            setSelectedRoleId((current) => {
                if (preserveSelections && current && nextRoles.some((role) => role._id === current)) {
                    return current;
                }
                return nextRoles[0]?._id || '';
            });

            setSelectedRequestId((current) => {
                if (preserveSelections && current && nextRequests.some((request) => request._id === current)) {
                    return current;
                }
                return nextRequests[0]?._id || '';
            });

            setSelectedClientName((current) => {
                if (preserveSelections && current && nextClients.includes(current)) {
                    return current;
                }
                return nextClients[0] || '';
            });
        } catch (error) {
            console.error('Failed to load TA access settings:', error);
            toast.error(error.response?.data?.message || 'Failed to load TA access settings');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOverview({ preserveSelections: false });
    }, []);

    const selectedRole = useMemo(
        () => roles.find((role) => role._id === selectedRoleId) || null,
        [roles, selectedRoleId]
    );

    useEffect(() => {
        if (!selectedRole) {
            setSelectedRolePermissionIds([]);
            return;
        }

        setTaPermissionTab('all');
        setSelectedRolePermissionIds(
            Array.isArray(selectedRole.taPermissions)
                ? selectedRole.taPermissions.map((permission) => permission._id)
                : []
        );
    }, [selectedRole]);

    const selectedRequest = useMemo(
        () => requests.find((request) => request._id === selectedRequestId) || null,
        [requests, selectedRequestId]
    );

    useEffect(() => {
        if (!selectedRequest) {
            setRequestAccessDraft({
                assignedUsers: [],
                analyticsViewers: [],
                interviewPanel: []
            });
            return;
        }

        setRequestAccessDraft({
            assignedUsers: Array.isArray(selectedRequest.assignedUsers)
                ? selectedRequest.assignedUsers.map((user) => user?._id || user).filter(Boolean)
                : [],
            analyticsViewers: Array.isArray(selectedRequest.analyticsViewers)
                ? selectedRequest.analyticsViewers.map((user) => user?._id || user).filter(Boolean)
                : [],
            interviewPanel: Array.isArray(selectedRequest.ownership?.interviewPanel)
                ? selectedRequest.ownership.interviewPanel.map((user) => user?._id || user).filter(Boolean)
                : []
        });
    }, [selectedRequest]);

    useEffect(() => {
        if (!selectedClientName) {
            setClientAssignedUserIdsDraft([]);
            return;
        }

        setClientAssignedUserIdsDraft(
            users
                .filter((user) => (
                    Array.isArray(user.taAssignedClients)
                        ? user.taAssignedClients.includes(selectedClientName)
                        : false
                ))
                .map((user) => user._id)
        );
    }, [selectedClientName, users]);

    const filteredUsers = useMemo(() => {
        const query = userSearch.trim().toLowerCase();
        if (!query) return users;

        return users.filter((user) => (
            `${user.firstName || ''} ${user.lastName || ''}`.toLowerCase().includes(query)
            || String(user.email || '').toLowerCase().includes(query)
            || String(user.employeeCode || '').toLowerCase().includes(query)
        ));
    }, [userSearch, users]);

    useEffect(() => {
        setSelectedUserId((current) => {
            if (current && filteredUsers.some((user) => user._id === current)) {
                return current;
            }
            return filteredUsers[0]?._id || '';
        });
    }, [filteredUsers]);

    const usersById = useMemo(
        () => new Map(users.map((user) => [String(user._id), user])),
        [users]
    );

    const selectedRequestAssignedUsers = useMemo(
        () => requestAccessDraft.assignedUsers
            .map((userId) => usersById.get(String(userId)))
            .filter(Boolean),
        [requestAccessDraft.assignedUsers, usersById]
    );

    const selectedRequestAnalyticsViewers = useMemo(
        () => requestAccessDraft.analyticsViewers
            .map((userId) => usersById.get(String(userId)))
            .filter(Boolean),
        [requestAccessDraft.analyticsViewers, usersById]
    );

    const selectedRequestInterviewPanel = useMemo(
        () => requestAccessDraft.interviewPanel
            .map((userId) => usersById.get(String(userId)))
            .filter(Boolean),
        [requestAccessDraft.interviewPanel, usersById]
    );

    const selectedUser = useMemo(
        () => filteredUsers.find((user) => user._id === selectedUserId)
            || users.find((user) => user._id === selectedUserId)
            || null,
        [filteredUsers, selectedUserId, users]
    );

    const overviewSelectedUser = useMemo(
        () => users.find((user) => user._id === overviewSelectedUserId) || null,
        [users, overviewSelectedUserId]
    );

    const overviewAssignedRequests = useMemo(
        () => getUserAssignedRequestsCoverage(overviewSelectedUser, requests).assignedRequests,
        [overviewSelectedUser, requests]
    );

    const userCoverage = useMemo(() => {
        if (!selectedUser) {
            return {
                assignedRequests: [],
                directAssignedRequests: [],
                clientAssignedRequests: [],
                hiringManagerOn: [],
                analyticsViewerOn: [],
                interviewPanelOn: [],
                interviewRoundsOn: []
            };
        }

        const normalizedUserId = String(selectedUser._id);
        const includesUser = (list = []) => list.some((entry) => String(entry?._id || entry) === normalizedUserId);
        const assignedRequests = getUserAssignedRequestsCoverage(selectedUser, requests);

        return {
            assignedRequests: assignedRequests.assignedRequests,
            directAssignedRequests: assignedRequests.directAssignedRequests,
            clientAssignedRequests: assignedRequests.clientAssignedRequests,
            hiringManagerOn: requests.filter((request) => String(request.ownership?.hiringManager?._id || request.ownership?.hiringManager || '') === normalizedUserId),
            analyticsViewerOn: requests.filter((request) => includesUser(request.analyticsViewers || [])),
            interviewPanelOn: requests.filter((request) => includesUser(request.ownership?.interviewPanel || [])),
            interviewRoundsOn: requests.filter((request) => includesUser(request.interviewerIds || []))
        };
    }, [requests, selectedUser]);

    const stats = useMemo(() => {
        const uniqueInterviewerIds = new Set();
        requests.forEach((request) => {
            (request.interviewerIds || []).forEach((userId) => uniqueInterviewerIds.add(String(userId)));
        });

        return {
            taRoles: roles.length,
            activeUsers: users.filter((user) => user.isActive !== false).length,
            sharedRequisitions: requests.filter((request) => (request.assignedUsers || []).length > 0 || (request.analyticsViewers || []).length > 0).length,
            activeInterviewers: uniqueInterviewerIds.size
        };
    }, [requests, roles, users]);

    const toggleRolePermission = (permissionId) => {
        setSelectedRolePermissionIds((current) => (
            current.includes(permissionId)
                ? current.filter((id) => id !== permissionId)
                : [...current, permissionId]
        ));
    };

    const visibleRolePermissions = useMemo(
        () => filterTAPermissionsByTab(permissions, taPermissionTab),
        [permissions, taPermissionTab]
    );
    const visibleRolePermissionSections = useMemo(
        () => getTAPermissionSections(visibleRolePermissions, taPermissionTab),
        [visibleRolePermissions, taPermissionTab]
    );

    const handleSaveRolePermissions = async () => {
        if (!selectedRole) return;

        try {
            setSavingRoleId(selectedRole._id);
            const response = await api.put(`/ta/settings/access/roles/${selectedRole._id}`, {
                permissionIds: selectedRolePermissionIds
            });

            const updatedRole = response.data?.role;
            setRoles((current) => current.map((role) => (
                role._id === updatedRole?._id ? updatedRole : role
            )));
            toast.success(response.data?.message || 'TA role permissions updated');
        } catch (error) {
            console.error('Failed to save TA role permissions:', error);
            toast.error(error.response?.data?.message || 'Failed to update TA role permissions');
        } finally {
            setSavingRoleId('');
        }
    };

    const executeSaveRequestAccess = async (unassignClientUsers = []) => {
        try {
            setSavingRequestId(selectedRequest._id);
            const response = await api.put(`/ta/settings/access/requisitions/${selectedRequest._id}`, {
                ...requestAccessDraft,
                unassignClientUsers
            });
            await fetchOverview();
            toast.success(response.data?.message || 'Requisition access updated');
        } catch (error) {
            console.error('Failed to save requisition access:', error);
            toast.error(error.response?.data?.message || 'Failed to update requisition access');
        } finally {
            setSavingRequestId('');
        }
    };

    const handleSaveRequestAccess = async () => {
        if (!selectedRequest) return;

        // Compare selectedRequest.assignedUsers with requestAccessDraft.assignedUsers to find removed users
        const originalAssignedIds = (selectedRequest.assignedUsers || []).map((u) => typeof u === 'string' ? u : u._id);
        const updatedAssignedIds = requestAccessDraft.assignedUsers || [];
        const removedUserIds = originalAssignedIds.filter((id) => !updatedAssignedIds.includes(id));

        const clientName = selectedRequest.client;
        const clientAssignedUsersRemoved = removedUserIds.filter((id) => {
            const u = usersById.get(String(id));
            return u && Array.isArray(u.taAssignedClients) && u.taAssignedClients.includes(clientName);
        });

        if (clientAssignedUsersRemoved.length > 0) {
            const userNames = clientAssignedUsersRemoved.map((id) => {
                const u = usersById.get(String(id));
                return u ? `${u.firstName || ''} ${u.lastName || ''}`.trim() : id;
            }).join(', ');

            setWarningModalConfig({
                clientName,
                userNames,
                userIds: clientAssignedUsersRemoved,
                onConfirm: async () => {
                    setShowWarningModal(false);
                    await executeSaveRequestAccess(clientAssignedUsersRemoved);
                }
            });
            setShowWarningModal(true);
            return;
        }

        await executeSaveRequestAccess([]);
    };

    const toggleClientUserAssignment = (userId) => {
        setClientAssignedUserIdsDraft((current) => (
            current.includes(userId)
                ? current.filter((id) => id !== userId)
                : [...current, userId]
        ));
    };

    const handleSaveClientAssignments = async () => {
        if (!selectedClientName) return;

        try {
            setSavingClientName(selectedClientName);
            const response = await api.put('/ta/settings/access/clients/assignments', {
                clientName: selectedClientName,
                userIds: clientAssignedUserIdsDraft
            });
            await fetchOverview();
            toast.success(response.data?.message || 'TA client assignments updated');
        } catch (error) {
            console.error('Failed to save TA client assignments:', error);
            toast.error(error.response?.data?.message || 'Failed to update TA client assignments');
        } finally {
            setSavingClientName('');
        }
    };

    if (loading) {
        return (
            <div className="space-y-6">
                <Skeleton className="h-20 w-full rounded-2xl" />
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="h-32 w-full rounded-2xl" />
                    ))}
                </div>
                <Skeleton className="h-[520px] w-full rounded-2xl" />
            </div>
        );
    }

    return (
        <div className="space-y-6 px-4 py-6 sm:px-6 lg:px-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-600">Talent Acquisition Settings</p>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">TA Access Settings</h1>
                <p className="mt-2 max-w-3xl text-sm text-slate-500">
                    Manage Talent Acquisition permissions, client assignment, requisition sharing, analytics viewers, and interviewer coverage from one place.
                </p>
                {!canConfigEdit ? (
                    <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                        This page is in read-only mode. You can review TA access coverage, but saving changes requires TA configuration edit access.
                    </div>
                ) : null}
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <StatCard label="TA Roles" value={stats.taRoles} hint="Roles with Talent Acquisition permissions available to configure." />
                <StatCard label="Active Users" value={stats.activeUsers} hint="Active workspace users included in TA assignment coverage." />
                <StatCard label="Shared Requisitions" value={stats.sharedRequisitions} hint="Requisitions with assigned users or analytics viewers configured." />
                <StatCard label="Interviewers" value={stats.activeInterviewers} hint="Users currently assigned to at least one interview round." />
            </div>

            <div className="flex flex-wrap gap-3">
                {tabOptions.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                                isActive
                                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                            }`}
                        >
                            <Icon size={16} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {activeTab === 'overview' && (
                <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
                    <SectionCard
                        title="User Coverage"
                        description="See who currently participates in TA through client assignment, requisition sharing, hiring ownership, analytics visibility, or interview rounds."
                    >
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200">
                                <thead className="bg-slate-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">User</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Roles</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Assigned</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Clients</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Hiring Manager</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Analytics</th>
                                        <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Interview Rounds</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 bg-white">
                                    {users.slice(0, 12).map((user) => {
                                        const isSelected = overviewSelectedUser?._id === user._id;
                                        return (
                                            <tr
                                                key={user._id}
                                                onClick={() => setOverviewSelectedUserId((current) => (current === user._id ? '' : user._id))}
                                                className={`cursor-pointer transition-colors ${isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                                            >
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-slate-800">{formatUserName(user)}</p>
                                                    <p className="text-xs text-slate-500">{user.email}</p>
                                                </td>
                                                <td className="px-4 py-3 text-sm text-slate-600">{user.roles.join(', ') || '-'}</td>
                                                <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.assignedRequests}</td>
                                                <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.clientAssignments || 0}</td>
                                                <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.hiringManagerOn}</td>
                                                <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.analyticsViewerOn}</td>
                                                <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.interviewRoundsAssigned}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </SectionCard>

                    <SectionCard
                        title={overviewSelectedUser ? `${formatUserName(overviewSelectedUser)} — Assigned Requisitions` : 'Requisition Access Snapshot'}
                        description={overviewSelectedUser
                            ? `Showing ${overviewAssignedRequests.length} assigned requisition${overviewAssignedRequests.length === 1 ? '' : 's'} for ${formatUserName(overviewSelectedUser)}.`
                            : 'Quick view of the current access shape across the latest requisitions.'}
                        actions={overviewSelectedUser ? (
                            <button
                                type="button"
                                onClick={() => setOverviewSelectedUserId('')}
                                className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                            >
                                Show Snapshot
                            </button>
                        ) : null}
                        bodyClassName={overviewSelectedUser ? 'scrollbar-subtle max-h-[calc(100vh-15rem)] overflow-y-auto pr-2' : ''}
                    >
                        {overviewSelectedUser ? (
                            overviewAssignedRequests.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                                    No requisitions are assigned to {formatUserName(overviewSelectedUser)}.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {overviewAssignedRequests.map((request) => (
                                        <RequisitionSnapshotCard key={request._id} request={request} />
                                    ))}
                                </div>
                            )
                        ) : (
                            <div className="space-y-3">
                                {requests.slice(0, 8).map((request) => (
                                    <RequisitionSnapshotCard key={request._id} request={request} />
                                ))}
                            </div>
                        )}
                    </SectionCard>
                </div>
            )}

            {activeTab === 'roles' && (
                <div className="grid gap-6 xl:grid-cols-[280px_1fr]">
                    <SectionCard
                        title="Roles"
                        description="Choose a role to manage only its Talent Acquisition permissions."
                    >
                        <div className="space-y-2">
                            {roles.map((role) => (
                                <button
                                    key={role._id}
                                    type="button"
                                    onClick={() => setSelectedRoleId(role._id)}
                                    className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                                        selectedRoleId === role._id
                                            ? 'border-blue-200 bg-blue-50'
                                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <div>
                                            <p className="font-semibold text-slate-800">{role.name}</p>
                                            <p className="text-xs text-slate-500">{role.taPermissions.length} TA permissions enabled</p>
                                        </div>
                                        {role.isSystem ? (
                                            <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                                System
                                            </span>
                                        ) : null}
                                    </div>
                                </button>
                            ))}
                        </div>
                    </SectionCard>

                    <SectionCard
                        title={selectedRole ? `${selectedRole.name} TA Permissions` : 'TA Permissions'}
                        description="This editor keeps non-TA permissions intact and updates only the Talent Acquisition capability set."
                        actions={selectedRole ? (
                            <button
                                type="button"
                                onClick={handleSaveRolePermissions}
                                disabled={!canManageRolePermissions || savingRoleId === selectedRole._id || selectedRole.isSystem}
                                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                                {savingRoleId === selectedRole._id ? <Loader size={16} className="animate-spin" /> : null}
                                Save Role Permissions
                            </button>
                        ) : null}
                    >
                        {!selectedRole ? (
                            <p className="text-sm text-slate-500">Select a role to begin.</p>
                        ) : selectedRole.isSystem ? (
                            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                                System roles are shown here for visibility, but they cannot be edited from TA Access Settings.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {!canManageRolePermissions ? (
                                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                                        Role permission editing requires `ta.manage`. Users with `ta.config.edit` can still manage the other TA access sections, but the Roles tab is read-only.
                                    </div>
                                ) : null}
                                <div className="flex flex-wrap gap-2">
                                    {TA_PERMISSION_SUB_TABS.map((tab) => {
                                        const isActive = taPermissionTab === tab.id;
                                        const tabCount = filterTAPermissionsByTab(permissions, tab.id).length;

                                        return (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setTaPermissionTab(tab.id)}
                                                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                                                    isActive
                                                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                                                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                                                }`}
                                            >
                                                {tab.label} ({tabCount})
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="space-y-4">
                                {visibleRolePermissionSections.map((section) => (
                                    <div key={section.id} className="space-y-3">
                                        {section.label ? (
                                            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                                {section.label}
                                            </div>
                                        ) : null}
                                        <div className="grid gap-3 md:grid-cols-2">
                                        {section.permissions.map((permission) => {
                                            const isChecked = selectedRolePermissionIds.includes(permission._id);
                                            return (
                                                <label
                                                    key={permission._id}
                                                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                                                        isChecked ? 'border-blue-200 bg-blue-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => toggleRolePermission(permission._id)}
                                                        disabled={!canManageRolePermissions}
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">{permission.key}</p>
                                                        <p className="mt-1 text-xs text-slate-500">{permission.description || 'Talent Acquisition permission'}</p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                        </div>
                                    </div>
                                ))}
                                {visibleRolePermissions.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                                        No permissions available in this Talent Acquisition sub-tab.
                                    </div>
                                ) : null}
                                </div>
                            </div>
                        )}
                    </SectionCard>
                </div>
            )}

            {activeTab === 'requisitions' && (
                <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
                    <SectionCard
                        title="Requisitions"
                        description="Select a requisition to manage hiring coverage, shared users, analytics viewers, and interview panel members."
                        className="overflow-hidden xl:max-h-[calc(100vh-8.5rem)]"
                        bodyClassName="scrollbar-subtle max-h-[calc(100vh-15rem)] overflow-y-auto overflow-x-hidden pr-2 pb-3"
                    >
                        <div className="mb-3">
                            <div className="relative">
                                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={requestSearch}
                                    onChange={(e) => setRequestSearch(e.target.value)}
                                    placeholder="Search title, ID, or client..."
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-8 text-xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                                {requestSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setRequestSearch('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            {filteredRequests.length === 0 ? (
                                <p className="py-4 text-center text-xs text-slate-400">
                                    No requisitions match &quot;{debouncedRequestSearch}&quot;
                                </p>
                            ) : (
                                filteredRequests.map((request) => (
                                    <button
                                        key={request._id}
                                        type="button"
                                        onClick={() => setSelectedRequestId(request._id)}
                                        className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                                            selectedRequestId === request._id
                                                ? 'border-blue-200 bg-blue-50'
                                                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="font-semibold text-slate-800">{request.title}</p>
                                            {request.isShared ? (
                                                <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-700">
                                                    Shared
                                                </span>
                                            ) : null}
                                        </div>
                                        <p className="mt-1 text-xs text-slate-500">{request.requestId} • {request.client || 'No client'}</p>
                                        {request.createdAt ? (
                                            <p className="mt-1 text-[11px] font-medium text-slate-400">
                                                Created {formatRequestCreatedDate(request.createdAt)}
                                            </p>
                                        ) : null}
                                        <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-500">
                                            <span>{(request.assignedUsers || []).length} assigned</span>
                                            <span>{(request.analyticsViewers || []).length} analytics</span>
                                            <span>{(request.ownership?.interviewPanel || []).length} panel</span>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </SectionCard>

                    <SectionCard
                        title={selectedRequest ? `${selectedRequest.title} Access` : 'Requisition Access'}
                        description="Adjust who is shared on this requisition. Candidate visibility follows working assignments and interviewer coverage, while analytics viewers remain analytics-only."
                        actions={selectedRequest ? (
                            <button
                                type="button"
                                onClick={handleSaveRequestAccess}
                                disabled={!canConfigEdit || savingRequestId === selectedRequest._id}
                                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                                {savingRequestId === selectedRequest._id ? <Loader size={16} className="animate-spin" /> : null}
                                Save Access
                            </button>
                        ) : null}
                    >
                        {!selectedRequest ? (
                            <p className="text-sm text-slate-500">Select a requisition to begin.</p>
                        ) : (
                            <div className="space-y-6">
                                <div className="grid gap-4 md:grid-cols-3">
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                            {selectedRequest.isShared ? 'Share Mode' : 'Hiring Manager'}
                                        </p>
                                        <p className="mt-2 text-sm font-semibold text-slate-800">
                                            {selectedRequest.isShared
                                                ? `Shared (${selectedRequest.accessLevel === 'view_only' ? 'View Only' : 'Full Access'})`
                                                : formatUserName(selectedRequest.ownership?.hiringManager)}
                                        </p>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Candidate Coverage</p>
                                        <p className="mt-2 text-sm font-semibold text-slate-800">{selectedRequest.candidateCount || 0} candidates • {selectedRequest.interviewRoundsCount || 0} interview rounds</p>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Created Date</p>
                                        <p className="mt-2 text-sm font-semibold text-slate-800">
                                            {formatRequestCreatedDate(selectedRequest.createdAt)}
                                        </p>
                                    </div>
                                </div>

                                <div className="grid gap-4 xl:grid-cols-3">
                                    <AccessUserList
                                        title="Assigned Users"
                                        users={selectedRequestAssignedUsers}
                                        emptyLabel="No assigned users yet"
                                    />
                                    <AccessUserList
                                        title="Analytics Viewers"
                                        users={selectedRequestAnalyticsViewers}
                                        emptyLabel="No analytics viewers yet"
                                    />
                                    <AccessUserList
                                        title="Interview Panel"
                                        users={selectedRequestInterviewPanel}
                                        emptyLabel="No interview panel members yet"
                                    />
                                </div>

                                <div className="grid gap-6 lg:grid-cols-3">
                                    <div>
                                        <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Assigned Users</label>
                                        <UserMultiSelect
                                            users={users.filter((user) => user.isActive !== false)}
                                            selectedUserIds={requestAccessDraft.assignedUsers}
                                            onChange={(selectedUserIds) => setRequestAccessDraft((current) => ({ ...current, assignedUsers: selectedUserIds }))}
                                            placeholder="Share requisition access"
                                            disabled={!canConfigEdit}
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Analytics Viewers</label>
                                        <UserMultiSelect
                                            users={users.filter((user) => user.isActive !== false)}
                                            selectedUserIds={requestAccessDraft.analyticsViewers}
                                            onChange={(selectedUserIds) => setRequestAccessDraft((current) => ({ ...current, analyticsViewers: selectedUserIds }))}
                                            placeholder="Select analytics viewers"
                                            disabled={!canConfigEdit}
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Interview Panel</label>
                                        <UserMultiSelect
                                            users={users.filter((user) => user.isActive !== false)}
                                            selectedUserIds={requestAccessDraft.interviewPanel}
                                            onChange={(selectedUserIds) => setRequestAccessDraft((current) => ({ ...current, interviewPanel: selectedUserIds }))}
                                            placeholder="Select interview panel"
                                            disabled={!canConfigEdit}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </SectionCard>
                </div>
            )}

            {activeTab === 'clients' && (
                <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
                    <SectionCard
                        title="Clients"
                        description="Select a client to view and manage which users are assigned to it."
                    >
                        <div
                            className="space-y-2"
                        >
                            {clients.map((clientName) => {
                                const assignedCount = users.filter((user) => (
                                    Array.isArray(user.taAssignedClients)
                                        ? user.taAssignedClients.includes(clientName)
                                        : false
                                )).length;

                                return (
                                    <button
                                        key={clientName}
                                        type="button"
                                        onClick={() => setSelectedClientName(clientName)}
                                        className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                                            selectedClientName === clientName
                                                ? 'border-blue-200 bg-blue-50'
                                                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                        }`}
                                        style={{ minHeight: `${CLIENT_CARD_MIN_HEIGHT_PX}px` }}
                                    >
                                        <p className="font-semibold text-slate-800">{clientName}</p>
                                        <p className="mt-2 text-[11px] font-semibold text-slate-500">
                                            {assignedCount} users assigned
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </SectionCard>

                    <SectionCard
                        title={selectedClientName ? `${selectedClientName} User Assignment` : 'Client Assignment'}
                        description="Choose which users should automatically access the selected client's requisitions and candidates."
                        actions={selectedClientName ? (
                            <button
                                type="button"
                                onClick={handleSaveClientAssignments}
                                disabled={!canConfigEdit || savingClientName === selectedClientName}
                                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                                {savingClientName === selectedClientName ? <Loader size={16} className="animate-spin" /> : null}
                                Save Client Assignment
                            </button>
                        ) : null}
                    >
                        {!selectedClientName ? (
                            <p className="text-sm text-slate-500">Select a client to begin.</p>
                        ) : clients.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                                No TA clients are available yet. Create requisitions with client names first, then assign those clients here.
                            </div>
                        ) : (
                            <div className="space-y-6">
                                <div className="grid gap-4 md:grid-cols-3">
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Assigned Users</p>
                                        <p className="mt-2 text-sm font-semibold text-slate-800">{clientAssignedUserIdsDraft.length}</p>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Available Users</p>
                                        <p className="mt-2 text-sm font-semibold text-slate-800">{users.length}</p>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                                        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Access Behavior</p>
                                        <p className="mt-2 text-sm font-semibold text-slate-800">Assigned users get access to this client's requisitions and candidates</p>
                                    </div>
                                </div>

                                <div
                                    className="md:hidden"
                                >
                                    <div className="grid gap-3">
                                        {users.map((user) => {
                                            const isChecked = clientAssignedUserIdsDraft.includes(user._id);
                                            return (
                                                <label
                                                    key={user._id}
                                                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                                                        isChecked ? 'border-blue-200 bg-blue-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                                    }`}
                                                    style={{ minHeight: `${USER_CARD_MIN_HEIGHT_PX}px` }}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => toggleClientUserAssignment(user._id)}
                                                        disabled={!canConfigEdit}
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">{formatUserName(user)}</p>
                                                        <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                                                        <p className="mt-2 text-xs text-slate-500">Grant this user automatic TA access for {selectedClientName}.</p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div
                                    className="hidden md:block"
                                >
                                    <div className="grid gap-3 md:grid-cols-2">
                                        {users.map((user) => {
                                            const isChecked = clientAssignedUserIdsDraft.includes(user._id);
                                            return (
                                                <label
                                                    key={user._id}
                                                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                                                        isChecked ? 'border-blue-200 bg-blue-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                                    }`}
                                                    style={{ minHeight: `${USER_CARD_MIN_HEIGHT_PX}px` }}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isChecked}
                                                        onChange={() => toggleClientUserAssignment(user._id)}
                                                        disabled={!canConfigEdit}
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">{formatUserName(user)}</p>
                                                        <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                                                        <p className="mt-2 text-xs text-slate-500">Grant this user automatic TA access for {selectedClientName}.</p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}
                    </SectionCard>
                </div>
            )}

            {activeTab === 'users' && (
                <SectionCard
                    title="User Access Coverage"
                    description="Review how Talent Acquisition work is distributed across users through role permissions, client assignment, requisition sharing, and interview rounds."
                >
                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <input
                            type="text"
                            value={userSearch}
                            onChange={(event) => setUserSearch(event.target.value)}
                            placeholder="Search by name, email, or employee code"
                            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 md:max-w-md"
                        />
                        <p className="text-sm text-slate-500">{filteredUsers.length} users</p>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200">
                            <thead className="bg-slate-50">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">User</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Roles</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Assigned Requests</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Assigned Clients</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Hiring Manager On</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Analytics Viewer On</th>
                                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-500">Interview Rounds</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                                {filteredUsers.map((user) => (
                                    <tr
                                        key={user._id}
                                        onClick={() => setSelectedUserId(user._id)}
                                        className={`cursor-pointer transition-colors ${
                                            selectedUserId === user._id ? 'bg-blue-50' : 'hover:bg-slate-50'
                                        }`}
                                    >
                                        <td className="px-4 py-3">
                                            <p className="font-semibold text-slate-800">{formatUserName(user)}</p>
                                            <p className="text-xs text-slate-500">{user.email}</p>
                                        </td>
                                        <td className="px-4 py-3 text-sm text-slate-600">{user.roles.join(', ') || '-'}</td>
                                        <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.assignedRequests}</td>
                                        <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.clientAssignments || 0}</td>
                                        <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.hiringManagerOn}</td>
                                        <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.analyticsViewerOn}</td>
                                        <td className="px-4 py-3 text-sm font-semibold text-slate-700">{user.interviewRoundsAssigned}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {selectedUser ? (
                        <div className="mt-6 space-y-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                            <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                                <div>
                                    <h3 className="text-xl font-bold text-slate-900">{formatUserName(selectedUser)} Access Details</h3>
                                    <p className="mt-1 text-sm text-slate-500">
                                        {selectedUser.email}{selectedUser.employeeCode ? ` • ${selectedUser.employeeCode}` : ''}
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {(selectedUser.roles || []).map((role) => (
                                        <span
                                            key={`${selectedUser._id}-${role}`}
                                            className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700"
                                        >
                                            {role}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-3">
                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Assigned Clients</p>
                                    <p className="mt-2 text-sm font-semibold text-slate-800">
                                        {(selectedUser.taAssignedClients || []).length ? selectedUser.taAssignedClients.join(', ') : 'No client assignments'}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Assigned Requests</p>
                                    <p className="mt-2 text-sm font-semibold text-slate-800">{userCoverage.assignedRequests.length}</p>
                                    <p className="mt-1 text-xs text-slate-500">
                                        Direct: {selectedUser.directAssignedRequests || 0} | Via client: {selectedUser.clientDerivedRequests || 0}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Interview Rounds</p>
                                    <p className="mt-2 text-sm font-semibold text-slate-800">{selectedUser.interviewRoundsAssigned || 0}</p>
                                </div>
                            </div>

                            <div className="grid gap-4 xl:grid-cols-2">
                                <AccessRequestList
                                    title="Shared Requisitions"
                                    requests={userCoverage.assignedRequests}
                                    emptyLabel="No requisitions shared directly or through client assignment"
                                />
                                <AccessRequestList
                                    title="Hiring Manager On"
                                    requests={userCoverage.hiringManagerOn}
                                    emptyLabel="Not acting as hiring manager on any requisition"
                                />
                                <AccessRequestList
                                    title="Analytics Viewer On"
                                    requests={userCoverage.analyticsViewerOn}
                                    emptyLabel="No analytics viewer access yet"
                                />
                                <AccessRequestList
                                    title="Interview Panel On"
                                    requests={userCoverage.interviewPanelOn}
                                    emptyLabel="Not part of any interview panel"
                                />
                                <AccessRequestList
                                    title="Interview Round Coverage"
                                    requests={userCoverage.interviewRoundsOn}
                                    emptyLabel="No interview rounds assigned"
                                />
                            </div>
                        </div>
                    ) : null}
                </SectionCard>
            )}
            {showWarningModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 relative animate-in zoom-in-95 duration-200">
                        <h3 className="text-lg font-bold text-slate-900">Confirm User Removal</h3>
                        <p className="mt-3 text-sm text-slate-600">
                            Client <span className="font-semibold text-slate-800">"{warningModalConfig.clientName}"</span> is assigned to the user(s): <span className="font-semibold text-slate-800">{warningModalConfig.userNames}</span>.
                        </p>
                        <p className="mt-3 text-sm text-slate-600">
                            If you remove these user(s) from this requisition, then client <span className="font-semibold text-slate-800">"{warningModalConfig.clientName}"</span> will be automatically unassigned from them.
                        </p>
                        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 font-medium">
                            Note: To ensure they do not lose access to other requisitions under this client, they will be given direct (particular) access to all other requisitions of this client.
                        </div>
                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => setShowWarningModal(false)}
                                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={warningModalConfig.onConfirm}
                                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors"
                            >
                                Confirm and Proceed
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TAAccessSettings;
