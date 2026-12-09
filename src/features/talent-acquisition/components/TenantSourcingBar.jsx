import React from 'react';
import { Building2, Copy, Trash2, Users } from 'lucide-react';

const TenantSourcingBar = ({
    isOwner = false,
    tenantSummary = [],
    duplicateSummary = null,
    selectedTenantId = 'All',
    onSelectTenant,
    duplicatesOnly = false,
    onToggleDuplicatesOnly,
    selectedCandidateIds = [],
    canDeleteCandidates = false,
    onBulkDelete,
    deletingBulk = false
}) => {
    const showTenantSummary = isOwner && (
        tenantSummary.length > 1
        || duplicateSummary?.allowDuplicateCandidates
        || (duplicateSummary?.duplicateCandidateCount || 0) > 0
    );

    if (!showTenantSummary) {
        return null;
    }

    const totalAcrossTenants = tenantSummary.reduce((sum, item) => sum + (Number(item?.totalCandidates) || 0), 0);
    const duplicateCount = Number(duplicateSummary?.duplicateCandidateCount || 0);
    const showDuplicateFilter = Boolean(duplicateSummary?.allowDuplicateCandidates || duplicateCount > 0);

    return (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                    <Building2 size={13} className="text-indigo-500" />
                    Tenant Sourcing:
                </span>

                <button
                    type="button"
                    onClick={() => onSelectTenant?.('All')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                        selectedTenantId === 'All' && !duplicatesOnly
                            ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                >
                    <Users size={12} />
                    <span>All Tenants</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        selectedTenantId === 'All' && !duplicatesOnly
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-200 text-slate-700'
                    }`}>
                        {totalAcrossTenants}
                    </span>
                </button>

                {tenantSummary.map((tenant) => {
                    const isSelected = String(selectedTenantId) === String(tenant.companyId);
                    return (
                        <button
                            key={tenant.companyId}
                            type="button"
                            onClick={() => onSelectTenant?.(isSelected ? 'All' : tenant.companyId)}
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                                isSelected
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
                            }`}
                            title={tenant.subdomain ? `${tenant.name} (${tenant.subdomain})` : tenant.name}
                        >
                            <span className="max-w-36 truncate">{tenant.name}</span>
                            {tenant.isOwner && (
                                <span className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded ${
                                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                                }`}>
                                    Owner
                                </span>
                            )}
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                isSelected ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'
                            }`}>
                                {tenant.totalCandidates || 0}
                            </span>
                        </button>
                    );
                })}

                {showDuplicateFilter && (
                    <button
                        type="button"
                        onClick={() => onToggleDuplicatesOnly?.()}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                            duplicatesOnly
                                ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                : duplicateCount > 0
                                    ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                    : 'bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100'
                        }`}
                        title="Show duplicate candidates submitted across tenants so you can select and delete duplicates"
                    >
                        <Copy size={12} />
                        <span>Duplicate Entries</span>
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            duplicatesOnly
                                ? 'bg-white/20 text-white'
                                : duplicateCount > 0
                                    ? 'bg-amber-200 text-amber-900'
                                    : 'bg-slate-200 text-slate-600'
                        }`}>
                            {duplicateCount}
                        </span>
                    </button>
                )}
            </div>

            {canDeleteCandidates && selectedCandidateIds.length > 0 && (
                <button
                    type="button"
                    onClick={() => onBulkDelete?.()}
                    disabled={deletingBulk}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 text-xs font-semibold shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
                >
                    <Trash2 size={13} />
                    <span>{deletingBulk ? 'Deleting...' : `Delete Selected (${selectedCandidateIds.length})`}</span>
                </button>
            )}
        </div>
    );
};

export default TenantSourcingBar;
