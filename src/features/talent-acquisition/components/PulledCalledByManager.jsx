import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '@/lib/apiClient';
import { Plus, Trash2, Save, X, Check, Loader, Search, Users } from 'lucide-react';
import { toast } from 'react-hot-toast';
import Skeleton from '@/components/ui/Skeleton';

const getRoleNames = (userItem) => (
    (userItem?.roles || [])
        .map((role) => (typeof role === 'string' ? role : role?.name || ''))
        .filter(Boolean)
);

const getUserInitials = (userItem) => (
    `${(userItem?.firstName || '')[0] || ''}${(userItem?.lastName || '')[0] || ''}`.toUpperCase() || 'U'
);

const matchesUserSearchAndRole = (userItem, searchQuery, roleFilter) => {
    const searchLower = searchQuery.trim().toLowerCase();
    const fullName = `${userItem?.firstName || ''} ${userItem?.lastName || ''}`.toLowerCase();
    const email = (userItem?.email || '').toLowerCase();
    const employeeCode = (userItem?.employeeCode || '').toLowerCase();
    const matchesSearch = !searchLower
        || fullName.includes(searchLower)
        || email.includes(searchLower)
        || employeeCode.includes(searchLower);

    const roleNames = getRoleNames(userItem);
    const matchesRole = !roleFilter
        || roleNames.some((roleName) => roleName.toLowerCase() === roleFilter.toLowerCase());

    return matchesSearch && matchesRole;
};

const PulledCalledByManager = ({ canManage = false, roles = [], showModal = false, setShowModal }) => {
    const [assignedUsers, setAssignedUsers] = useState([]);
    const [availableUsers, setAvailableUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [tableSearch, setTableSearch] = useState('');
    const [tableRoleFilter, setTableRoleFilter] = useState('');

    const [selectedUserIds, setSelectedUserIds] = useState(new Set());
    const [modalSearch, setModalSearch] = useState('');
    const [modalRoleFilter, setModalRoleFilter] = useState('');

    const fetchAssignedUsers = useCallback(async () => {
        try {
            setLoading(true);
            const res = await api.get('/ta/pulled-called-by');
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setAssignedUsers(data);
        } catch (error) {
            console.error('Failed to fetch Pulled By / Called By users:', error);
            toast.error('Failed to load Pulled By / Called By users');
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchAvailableUsers = useCallback(async () => {
        if (!canManage) return;
        try {
            const res = await api.get('/ta/pulled-called-by/available-users');
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setAvailableUsers(data);
        } catch (error) {
            console.error('Failed to fetch available users:', error);
        }
    }, [canManage]);

    useEffect(() => {
        fetchAssignedUsers();
        fetchAvailableUsers();
    }, [fetchAssignedUsers, fetchAvailableUsers]);

    useEffect(() => {
        if (showModal) {
            setSelectedUserIds(new Set(assignedUsers.map((u) => u._id)));
            setModalSearch('');
            setModalRoleFilter('');
        }
    }, [showModal, assignedUsers]);

    const roleFilterOptions = useMemo(() => {
        const names = new Set(roles.map((r) => (typeof r === 'string' ? r : r?.name)).filter(Boolean));
        [...assignedUsers, ...availableUsers].forEach((u) => {
            getRoleNames(u).forEach((name) => names.add(name));
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [roles, assignedUsers, availableUsers]);

    const filteredAssignedUsers = useMemo(
        () => assignedUsers.filter((u) => matchesUserSearchAndRole(u, tableSearch, tableRoleFilter)),
        [assignedUsers, tableSearch, tableRoleFilter]
    );

    const filteredModalUsers = useMemo(
        () => availableUsers.filter((u) => u.isActive !== false && matchesUserSearchAndRole(u, modalSearch, modalRoleFilter)),
        [availableUsers, modalSearch, modalRoleFilter]
    );

    const openModal = () => setShowModal?.(true);
    const closeModal = () => setShowModal?.(false);

    const toggleModalUser = (userId) => {
        setSelectedUserIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) next.delete(userId);
            else next.add(userId);
            return next;
        });
    };

    const selectAllFiltered = () => {
        setSelectedUserIds((prev) => {
            const next = new Set(prev);
            filteredModalUsers.forEach((u) => next.add(u._id));
            return next;
        });
    };

    const deselectAllFiltered = () => {
        setSelectedUserIds((prev) => {
            const next = new Set(prev);
            filteredModalUsers.forEach((u) => next.delete(u._id));
            return next;
        });
    };

    const handleSaveModal = async () => {
        try {
            setSaving(true);
            const res = await api.put('/ta/pulled-called-by', {
                userIds: Array.from(selectedUserIds)
            });
            const updated = res.data?.data || [];
            setAssignedUsers(updated);
            toast.success('Pulled By / Called By users updated successfully');
            closeModal();
            fetchAvailableUsers();
        } catch (error) {
            console.error('Failed to save Pulled By / Called By users:', error);
            toast.error(error.response?.data?.message || 'Failed to update users');
        } finally {
            setSaving(false);
        }
    };

    const handleRemoveUser = async (userId, userName) => {
        if (!window.confirm(`Remove ${userName || 'this user'} from Pulled By / Called By dropdown options?`)) return;
        try {
            await api.delete(`/ta/pulled-called-by/${userId}`);
            setAssignedUsers((prev) => prev.filter((u) => u._id !== userId));
            toast.success('User removed successfully');
            fetchAvailableUsers();
        } catch (error) {
            console.error('Failed to remove user:', error);
            toast.error(error.response?.data?.message || 'Failed to remove user');
        }
    };

    return (
        <div className="space-y-4 animate-in fade-in duration-300">
            {/* Search & Filter Toolbar */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 flex-1">
                    <div className="relative flex-1 min-w-[220px] max-w-md">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search users by name, email, code..."
                            value={tableSearch}
                            onChange={(e) => setTableSearch(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-slate-50/50"
                        />
                    </div>

                    <div className="relative min-w-[160px]">
                        <select
                            value={tableRoleFilter}
                            onChange={(e) => setTableRoleFilter(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-slate-50/50 text-slate-700"
                        >
                            <option value="">All Roles</option>
                            {roleFilterOptions.map((roleName) => (
                                <option key={roleName} value={roleName}>{roleName}</option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-xs text-slate-500 font-medium px-3 py-1.5 bg-slate-100 rounded-lg">
                        Showing <span className="font-bold text-slate-800">{filteredAssignedUsers.length}</span> of <span className="font-bold text-slate-800">{assignedUsers.length}</span> Users
                    </div>
                    {canManage && (
                        <button
                            type="button"
                            onClick={openModal}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 shadow-sm transition-colors"
                        >
                            <Plus size={16} /> Add / Manage
                        </button>
                    )}
                </div>
            </div>

            {/* Data Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                {loading ? (
                    <div className="p-6">
                        {[...Array(3)].map((_, i) => (
                            <Skeleton key={i} className="h-14 w-full mb-3 last:mb-0 rounded-lg" />
                        ))}
                    </div>
                ) : assignedUsers.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-blue-100 shadow-sm">
                            <Users size={32} />
                        </div>
                        <h3 className="text-base font-bold text-slate-800 mb-1">No Pulled By / Called By Users Added Yet</h3>
                        <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">
                            Add specific team members here for the Profile Pulled By and Called By fields. Only users added to this section will appear in those dropdowns.
                        </p>
                        {canManage && (
                            <button
                                type="button"
                                onClick={openModal}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors"
                            >
                                <Plus size={18} /> Choose Users
                            </button>
                        )}
                    </div>
                ) : filteredAssignedUsers.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 text-sm">
                        No users match your search criteria. Try clearing the search or filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200">
                                    <th className="font-semibold text-slate-600 text-xs uppercase tracking-wider px-6 py-3.5">User</th>
                                    <th className="font-semibold text-slate-600 text-xs uppercase tracking-wider px-6 py-3.5">Role(s)</th>
                                    <th className="font-semibold text-slate-600 text-xs uppercase tracking-wider px-6 py-3.5">Department & Designation</th>
                                    <th className="font-semibold text-slate-600 text-xs uppercase tracking-wider px-6 py-3.5">Status</th>
                                    <th className="font-semibold text-slate-600 text-xs uppercase tracking-wider px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                                {filteredAssignedUsers.map((userItem) => {
                                    const roleNames = getRoleNames(userItem);
                                    const deptName = userItem.departmentRef?.name || userItem.department || '';
                                    const desigTitle = userItem.designationRef?.title || '';

                                    return (
                                        <tr key={userItem._id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="px-6 py-4 align-middle">
                                                <div className="flex items-center gap-3">
                                                    {userItem.profilePicture ? (
                                                        <img src={userItem.profilePicture} alt="" className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                                                    ) : (
                                                        <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs border border-indigo-200/60">
                                                            {getUserInitials(userItem)}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                                                            <span>{userItem.firstName} {userItem.lastName}</span>
                                                            {userItem.employeeCode && (
                                                                <span className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                                                    {userItem.employeeCode}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs text-slate-500">{userItem.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 align-middle">
                                                <div className="flex flex-wrap gap-1.5 max-w-[260px]">
                                                    {roleNames.length > 0 ? (
                                                        roleNames.map((roleName, idx) => (
                                                            <span key={idx} className="text-xs px-2.5 py-0.5 rounded-md font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                                                                {roleName}
                                                            </span>
                                                        ))
                                                    ) : (
                                                        <span className="text-xs text-slate-400 italic">No role assigned</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 align-middle">
                                                <div className="text-sm text-slate-700 font-medium">{deptName || '—'}</div>
                                                {desigTitle && <div className="text-xs text-slate-500">{desigTitle}</div>}
                                            </td>
                                            <td className="px-6 py-4 align-middle">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                    Active in Dropdown
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right align-middle">
                                                {canManage ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveUser(userItem._id, `${userItem.firstName} ${userItem.lastName}`)}
                                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                        title="Remove User"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                ) : (
                                                    <span className="text-xs font-semibold text-slate-400">Read only</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Manage Users Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
                            <div>
                                <h3 className="text-lg font-bold text-slate-800">Manage Pulled By / Called By Users</h3>
                                <p className="text-xs text-slate-500">Only selected users below will appear in the Profile Pulled By and Called By dropdown lists.</p>
                            </div>
                            <button
                                type="button"
                                onClick={closeModal}
                                className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-lg transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-4 border-b border-slate-100 bg-white flex flex-col sm:flex-row gap-3">
                            <div className="relative flex-1">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search users by name, email, code..."
                                    value={modalSearch}
                                    onChange={(e) => setModalSearch(e.target.value)}
                                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                />
                            </div>
                            <div className="min-w-[150px]">
                                <select
                                    value={modalRoleFilter}
                                    onChange={(e) => setModalRoleFilter(e.target.value)}
                                    className="w-full px-3 py-1.5 text-sm border border-slate-200 rounded-lg outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 bg-white"
                                >
                                    <option value="">All Roles</option>
                                    {roleFilterOptions.map((roleName) => (
                                        <option key={roleName} value={roleName}>{roleName}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="px-6 py-2.5 bg-blue-50/60 border-b border-blue-100/80 flex items-center justify-between text-xs">
                            <div className="font-semibold text-blue-900">
                                {selectedUserIds.size} user{selectedUserIds.size !== 1 ? 's' : ''} selected
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={selectAllFiltered}
                                    className="text-blue-700 hover:text-blue-900 font-semibold hover:underline"
                                >
                                    Select All Filtered ({filteredModalUsers.length})
                                </button>
                                <span className="text-blue-300">|</span>
                                <button
                                    type="button"
                                    onClick={deselectAllFiltered}
                                    className="text-slate-600 hover:text-slate-800 font-medium hover:underline"
                                >
                                    Deselect Filtered
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 divide-y divide-slate-100 max-h-[50vh]">
                            {filteredModalUsers.length === 0 ? (
                                <div className="py-8 text-center text-slate-400 text-sm">
                                    No users found matching your search.
                                </div>
                            ) : (
                                filteredModalUsers.map((u) => {
                                    const isSelected = selectedUserIds.has(u._id);
                                    const roleNames = getRoleNames(u);

                                    return (
                                        <div
                                            key={u._id}
                                            onClick={() => toggleModalUser(u._id)}
                                            className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors ${isSelected ? 'bg-blue-50/50 hover:bg-blue-50' : 'hover:bg-slate-50'}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => {}}
                                                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                />
                                                {u.profilePicture ? (
                                                    <img src={u.profilePicture} alt="" className="w-8 h-8 rounded-full object-cover border border-slate-200" />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs">
                                                        {getUserInitials(u)}
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                                                        <span>{u.firstName} {u.lastName}</span>
                                                        {u.employeeCode && (
                                                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
                                                                {u.employeeCode}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-slate-500">{u.email}</div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {roleNames.slice(0, 2).map((roleName, idx) => (
                                                    <span key={idx} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                                        {roleName}
                                                    </span>
                                                ))}
                                                {isSelected && (
                                                    <span className="text-[11px] font-bold text-blue-600 px-2 py-0.5 rounded bg-blue-100 flex items-center gap-1">
                                                        <Check size={12} /> Added
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
                            <div className="text-xs text-slate-500">
                                {selectedUserIds.size} user{selectedUserIds.size !== 1 ? 's' : ''} will appear in Pulled By / Called By
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    disabled={saving}
                                    className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveModal}
                                    disabled={saving}
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50"
                                >
                                    {saving ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
                                    Save Users
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PulledCalledByManager;
