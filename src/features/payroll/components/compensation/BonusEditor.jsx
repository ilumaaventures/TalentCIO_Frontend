import React from 'react';
import { Plus, Trash2, Calendar } from 'lucide-react';

const MONTHS = [
    { value: 1, label: 'Jan' },
    { value: 2, label: 'Feb' },
    { value: 3, label: 'Mar' },
    { value: 4, label: 'Apr' },
    { value: 5, label: 'May' },
    { value: 6, label: 'Jun' },
    { value: 7, label: 'Jul' },
    { value: 8, label: 'Aug' },
    { value: 9, label: 'Sep' },
    { value: 10, label: 'Oct' },
    { value: 11, label: 'Nov' },
    { value: 12, label: 'Dec' }
];

const MAX_MONTHS_BY_FREQ = {
    quarterly: 4,
    semi_annually: 2,
    'semi-annually': 2,
    annually: 1,
    one_time: 1
};

const BonusEditor = ({ formData, calculateSalaryBreakdown }) => {
    const bonuses = formData?.salary?.bonuses || [];

    const handleAdd = () => {
        const list = [...bonuses, { name: '', amount: '', frequency: 'annually', payoutMonths: [], addedInAnnualCTC: true }];
        calculateSalaryBreakdown({ bonuses: list });
    };

    const handleNameChange = (idx, name) => {
        const list = [...bonuses];
        list[idx] = { ...list[idx], name };
        calculateSalaryBreakdown({ bonuses: list });
    };

    const handleFrequencyChange = (idx, frequency) => {
        const list = [...bonuses];
        const maxMonths = MAX_MONTHS_BY_FREQ[frequency] || 0;
        const existingMonths = Array.isArray(list[idx]?.payoutMonths) ? list[idx].payoutMonths : [];
        list[idx] = {
            ...list[idx],
            frequency,
            payoutMonths: maxMonths > 0 ? existingMonths.slice(0, maxMonths) : []
        };
        calculateSalaryBreakdown({ bonuses: list });
    };

    const handleTogglePayoutMonth = (idx, monthVal) => {
        const list = [...bonuses];
        const item = list[idx] || {};
        const freq = String(item.frequency || 'annually').toLowerCase();
        const maxMonths = MAX_MONTHS_BY_FREQ[freq] || 0;
        if (maxMonths === 0) return;

        const current = Array.isArray(item.payoutMonths)
            ? item.payoutMonths.map(Number).filter(m => m >= 1 && m <= 12)
            : [];

        let next;
        if (current.includes(monthVal)) {
            next = current.filter(m => m !== monthVal);
        } else if (maxMonths === 1) {
            next = [monthVal];
        } else if (current.length < maxMonths) {
            next = [...current, monthVal].sort((a, b) => a - b);
        } else {
            next = [...current.slice(1), monthVal].sort((a, b) => a - b);
        }

        list[idx] = { ...item, payoutMonths: next };
        calculateSalaryBreakdown({ bonuses: list });
    };

    const handleAmountChange = (idx, rawVal) => {
        const cleaned = String(rawVal ?? '').replace(/[^0-9.]/g, '');
        const list = [...bonuses];
        list[idx] = { ...list[idx], amount: cleaned };
        calculateSalaryBreakdown({ bonuses: list });
    };

    const handleAddedInCTCChange = (idx, addedInAnnualCTC) => {
        const list = [...bonuses];
        list[idx] = { ...list[idx], addedInAnnualCTC };
        calculateSalaryBreakdown({ bonuses: list });
    };

    const handleDelete = (idx) => {
        const list = bonuses.filter((_, i) => i !== idx);
        calculateSalaryBreakdown({ bonuses: list });
    };

    return (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Bonus & Variable Pay</span>
                    <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded-full font-bold">Bonus Only</span>
                </div>
                <button
                    type="button"
                    onClick={handleAdd}
                    className="px-2.5 py-1 text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                >
                    <Plus size={12} /> Add Bonus
                </button>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
                Define performance, annual, retention, or periodic bonuses for this employee. Choose payout frequency (Monthly, Quarterly, Semi-Annually, Annually, or One-Time).
            </p>

            {bonuses.length === 0 ? (
                <div className="text-slate-400 text-xs text-center py-4 border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
                    No bonuses defined. Click "+ Add Bonus" above to add one.
                </div>
            ) : (
                <div className="space-y-2">
                    {bonuses.map((item, idx) => {
                        const freq = String(item.frequency || 'annually').toLowerCase();
                        const maxMonths = MAX_MONTHS_BY_FREQ[freq] || 0;
                        const selectedMonths = Array.isArray(item.payoutMonths)
                            ? item.payoutMonths.map(Number).filter(m => m >= 1 && m <= 12)
                            : [];

                        return (
                            <div
                                key={idx}
                                className="bg-amber-50/30 hover:bg-amber-50/50 p-2.5 rounded-xl border border-amber-200/80 transition-colors space-y-2"
                            >
                                <div className="flex items-center gap-2.5 w-full overflow-x-auto min-w-0">
                                    <div className="flex-1 min-w-[130px]">
                                        <input
                                            type="text"
                                            placeholder="e.g. Performance Bonus, Annual Bonus"
                                            value={item.name || ''}
                                            onChange={(e) => handleNameChange(idx, e.target.value)}
                                            className="w-full px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs placeholder:text-slate-400"
                                        />
                                    </div>

                                    <div className="w-36 shrink-0">
                                        <select
                                            value={item.frequency || 'annually'}
                                            onChange={(e) => handleFrequencyChange(idx, e.target.value)}
                                            className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs cursor-pointer"
                                        >
                                            <option value="monthly">Monthly</option>
                                            <option value="quarterly">Quarterly</option>
                                            <option value="semi_annually">Semi-Annually</option>
                                            <option value="annually">Annually</option>
                                            <option value="one_time">One-Time</option>
                                        </select>
                                    </div>

                                    <div className="relative w-32 shrink-0">
                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 select-none pointer-events-none">
                                            ₹
                                        </span>
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            placeholder="0"
                                            value={item.amount !== undefined && item.amount !== null ? item.amount : ''}
                                            onChange={(e) => handleAmountChange(idx, e.target.value)}
                                            className="w-full pl-7 pr-2.5 py-1.5 text-xs font-mono font-bold text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
                                        />
                                    </div>

                                    <label
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer select-none text-xs font-semibold shrink-0 shadow-2xs transition-all ${item.addedInAnnualCTC !== false
                                            ? 'bg-emerald-50/90 border-emerald-300 text-emerald-800'
                                            : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                                            }`}
                                        title={item.addedInAnnualCTC !== false ? 'Included in Annual CTC / Potential Package' : 'Additional bonus outside CTC'}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={item.addedInAnnualCTC !== false}
                                            onChange={(e) => handleAddedInCTCChange(idx, e.target.checked)}
                                            className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                        />
                                        <span className="whitespace-nowrap text-[11px] font-bold">
                                            {item.addedInAnnualCTC !== false ? 'In CTC' : 'Outside CTC'}
                                        </span>
                                    </label>

                                    <button
                                        type="button"
                                        onClick={() => handleDelete(idx)}
                                        className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 cursor-pointer shrink-0 transition-colors"
                                        title="Remove bonus"
                                    >
                                        <Trash2 size={15} />
                                    </button>
                                </div>

                                {maxMonths > 0 && (
                                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-amber-200/60">
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 shrink-0">
                                            <Calendar size={12} className="text-amber-600" />
                                            Payout Month{maxMonths > 1 ? 's' : ''}:
                                        </span>
                                        <div className="flex flex-wrap items-center gap-1">
                                            {MONTHS.map(m => {
                                                const active = selectedMonths.includes(m.value);
                                                return (
                                                    <button
                                                        key={m.value}
                                                        type="button"
                                                        onClick={() => handleTogglePayoutMonth(idx, m.value)}
                                                        className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
                                                            active
                                                                ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                                                                : 'bg-white text-slate-600 border-slate-200 hover:border-amber-400 hover:text-amber-700'
                                                        }`}
                                                    >
                                                        {m.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        <span className={`text-[10px] font-medium ml-auto ${selectedMonths.length === 0 ? 'text-amber-600' : 'text-slate-500'}`}>
                                            {selectedMonths.length === 0
                                                ? `Select ${maxMonths} month${maxMonths > 1 ? 's' : ''} to include in payroll`
                                                : `${selectedMonths.length}/${maxMonths} selected`}
                                        </span>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default BonusEditor;
