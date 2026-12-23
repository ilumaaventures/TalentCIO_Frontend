import React from 'react';

const NON_WORKFORCE_OPTIONS = ['Internal', 'Vendor'];

/**
 * Shared Total Workforce toggle paired with the conditional Internal / Vendor selector.
 * When Total Workforce is Yes, Internal and Vendor remain visible but disabled.
 * When Total Workforce is No, Internal and Vendor become active and selectable.
 */
const WorkforceSelectionFields = ({
    isTotalWorkforce,
    nonWorkforceType,
    onChange,
    compact = false,
    className = '',
}) => {
    const isExcluded = isTotalWorkforce === false;

    const handleWorkforceToggle = (included) => {
        onChange({
            isTotalWorkforce: included,
            nonWorkforceType: included ? '' : (nonWorkforceType || '')
        });
    };

    const handleCategorySelect = (category) => {
        if (!isExcluded) return;
        onChange({
            isTotalWorkforce: false,
            nonWorkforceType: category
        });
    };

    const labelClass = compact
        ? 'block text-[11px] font-bold text-slate-600 uppercase mb-1'
        : 'block text-xs font-bold text-slate-500 uppercase mb-1';

    const inactiveLabelClass = compact
        ? 'block text-[11px] font-bold text-slate-400 uppercase mb-1'
        : 'block text-xs font-bold text-slate-400 uppercase mb-1';

    const btnBase = compact ? 'px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all' : 'px-4 py-1.5 text-xs font-semibold rounded-lg border transition-all';

    return (
        <div className={className || (compact ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'grid grid-cols-1 md:grid-cols-2 gap-6')}>
            <div>
                <label className={labelClass}>
                    {compact ? 'Count in Total Workforce' : 'Total Workforce'}
                </label>
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    <button
                        type="button"
                        onClick={() => handleWorkforceToggle(true)}
                        className={`${btnBase} cursor-pointer ${
                            !isExcluded
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        Yes
                    </button>
                    <button
                        type="button"
                        onClick={() => handleWorkforceToggle(false)}
                        className={`${btnBase} cursor-pointer ${
                            isExcluded
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        No
                    </button>
                    <span className="text-[11px] text-slate-400 leading-tight">
                        {!isExcluded ? 'Count in headcount' : 'Exclude from headcount'}
                    </span>
                </div>
            </div>

            <div>
                <label className={isExcluded ? labelClass : inactiveLabelClass}>
                    Workforce Category {isExcluded && <span className="text-red-500">*</span>}
                </label>
                <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                    {NON_WORKFORCE_OPTIONS.map((option) => {
                        const isSelected = isExcluded && nonWorkforceType === option;
                        return (
                            <button
                                key={option}
                                type="button"
                                disabled={!isExcluded}
                                onClick={() => handleCategorySelect(option)}
                                className={`${btnBase} ${
                                    !isExcluded
                                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                        : isSelected
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm cursor-pointer'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 cursor-pointer'
                                }`}
                            >
                                {option}
                            </button>
                        );
                    })}
                    <span className="text-[11px] text-slate-400 leading-tight">
                        {!isExcluded
                            ? "Active when Total Workforce is 'No'"
                            : nonWorkforceType === 'Internal'
                                ? 'Internal user'
                                : nonWorkforceType === 'Vendor'
                                    ? 'Vendor user'
                                    : 'Select Internal or Vendor'}
                    </span>
                </div>
            </div>
        </div>
    );
};

export default WorkforceSelectionFields;
