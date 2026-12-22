import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Save, Loader2, Info, Settings, Shield, RotateCcw, SlidersHorizontal } from 'lucide-react';
import api from '@/lib/apiClient';
import { DEFAULT_PAYROLL_CONFIG, DEFAULT_DISPLAY_PREFERENCES } from '@/features/payroll/utils/payroll';

const COMPENSATION_TYPES = [
  { id: 'monthly_salary', name: 'Monthly Fixed Salary' },
  { id: 'hourly', name: 'Hourly Wage' },
  { id: 'daily_wage', name: 'Daily Wage' },
  { id: 'weekly_salary', name: 'Weekly Salary' },
  { id: 'piece_rate', name: 'Piece-Rate Pay' },
  { id: 'project_based', name: 'Project-Based Payment' },
  { id: 'milestone_based', name: 'Milestone-Based Payment' },
  { id: 'attendance_based', name: 'Attendance-Based Salary' },
  { id: 'timesheet_based', name: 'Timesheet-Based Salary' },
  { id: 'commission_only', name: 'Commission Only' },
  { id: 'salary_plus_commission', name: 'Salary + Commission' },
  { id: 'retainer', name: 'Retainer/Consultant Payment' },
];

const STATUTORY_FLAGS = [
  { key: 'pfEligible', name: 'Provident Fund (PF)' },
  { key: 'esiEligible', name: 'ESI Scheme' },
  { key: 'ptApplicable', name: 'Professional Tax (PT)' },
  { key: 'gratuityEligible', name: 'Gratuity' },
  { key: 'lwfApplicable', name: 'LWF' },
  { key: 'ltaEligible', name: 'LTA' },
];

const STRATEGY_DEFAULTS = {
  monthly_salary: { pfEligible: true, esiEligible: true, ptApplicable: true, gratuityEligible: true, lwfApplicable: true, ltaEligible: true },
  attendance_based: { pfEligible: true, esiEligible: true, ptApplicable: true, gratuityEligible: true, lwfApplicable: true, ltaEligible: true },
  salary_plus_commission: { pfEligible: true, esiEligible: true, ptApplicable: true, gratuityEligible: true, lwfApplicable: true, ltaEligible: true },
  weekly_salary: { pfEligible: true, esiEligible: true, ptApplicable: true, gratuityEligible: true, lwfApplicable: true, ltaEligible: true },
  
  hourly: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
  daily_wage: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
  piece_rate: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
  project_based: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
  milestone_based: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
  timesheet_based: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
  commission_only: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
  retainer: { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false },
};

const getBaselineComponents = (config) => [
  { id: 'basic',                    name: 'Basic Salary',                  type: 'earning',   taxable: true,  linkedTo: 'ctc_percent',   linkValue: config.basicPercent ?? 0.5,           frequency: 'monthly', includeInCTC: true },
  { id: 'hra',                      name: 'HRA',                           type: 'earning',   taxable: false, linkedTo: 'basic_percent', linkValue: config.hraPercent ?? 0.5,             frequency: 'monthly', includeInCTC: true },
];

const mergeSalaryComponents = (loadedComponents, config) => {
  const baselines = getBaselineComponents(config);
  const others = [
    { id: 'special',          name: 'Special Allowance',  type: 'earning',   taxable: true,  linkedTo: 'fixed',       linkValue: 0, frequency: 'monthly', includeInCTC: true },
    { id: 'flexi',            name: 'Flexi Allowance',    type: 'earning',   taxable: false, linkedTo: 'remainder',   linkValue: 0, frequency: 'monthly', includeInCTC: true },
    { id: 'broadband',        name: 'Broadband',          type: 'earning',   taxable: false, linkedTo: 'fixed',       linkValue: 0, frequency: 'monthly', includeInCTC: true },
    { id: 'petrol',           name: 'Petrol',             type: 'earning',   taxable: false, linkedTo: 'fixed',       linkValue: 0, frequency: 'monthly', includeInCTC: true },
    { id: 'lta',              name: 'LTA',                type: 'earning',   taxable: false, linkedTo: 'fixed',       linkValue: 0, frequency: 'monthly', includeInCTC: true },
    { id: 'conveyance',       name: 'Conveyance',         type: 'earning',   taxable: false, linkedTo: 'fixed',       linkValue: 0, frequency: 'monthly', includeInCTC: true },
    { id: 'medical',          name: 'Medical Allowance',  type: 'earning',   taxable: false, linkedTo: 'fixed',       linkValue: 0, frequency: 'monthly', includeInCTC: true },
  ];

  const map = new Map();

  if (!loadedComponents || loadedComponents.length === 0) {
    const basicComp = baselines.find(b => b.id === 'basic');
    const hraComp = baselines.find(b => b.id === 'hra');
    if (basicComp) map.set('basic', basicComp);
    if (hraComp) map.set('hra', hraComp);
    others.forEach(o => map.set(o.id, o));
    baselines.forEach(b => {
      if (!map.has(b.id)) map.set(b.id, b);
    });
    return Array.from(map.values());
  }

  loadedComponents.forEach(c => {
    if (c.id && ![
      'pf_rate_employee', 'pf_rate_employer', 'pf_salary_ceiling',
      'esi_rate_employee', 'esi_rate_employer', 'esi_threshold',
      'lwf_employer', 'lwf_employee', 'gratuity_rate',
      'default_working_days', 'default_insurance_amount', 'lta_max_percent'
    ].includes(c.id)) {
      map.set(c.id, {
        ...c,
        includeInCTC: c.type === 'deduction' ? Boolean(c.deductFromFlexi || c.includeInCTC) : (c.includeInCTC !== undefined ? Boolean(c.includeInCTC) : true),
        deductFromFlexi: c.type === 'deduction' ? Boolean(c.deductFromFlexi || c.includeInCTC) : false
      });
    }
  });

  baselines.forEach(b => {
    if (map.has(b.id)) {
      const existing = map.get(b.id);
      map.set(b.id, { ...b, ...existing, linkValue: b.linkValue });
    } else {
      map.set(b.id, b);
    }
  });

  return Array.from(map.values());
};

const isStatutoryOrSpecial = (id) => {
  return ['basic', 'hra'].includes(id);
};

const PayrollSettings = ({ embed = false, onSave }) => {
  const [form, setForm] = useState(DEFAULT_PAYROLL_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleReset = () => {
    if (!window.confirm(
      'Reset all payroll settings to factory defaults?\n\nThis will restore default salary components, PF, ESI, LWF, Gratuity rates, and general policy values.\n\nClick OK to confirm.'
    )) return;
    const defaultComponents = mergeSalaryComponents([], DEFAULT_PAYROLL_CONFIG);
    setForm({
      ...DEFAULT_PAYROLL_CONFIG,
      salaryComponents: defaultComponents,
      compensationTypeDefaults: {},
      displayPreferences: { ...DEFAULT_DISPLAY_PREFERENCES }
    });
    toast.success('Settings reset to defaults. Click Save to apply.');
  };

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await api.get('/payroll/config');
        const data = res.data || {};
        const mergedConfig = {
          ...DEFAULT_PAYROLL_CONFIG,
          ...data,
          displayPreferences: {
            ...DEFAULT_DISPLAY_PREFERENCES,
            ...(data.displayPreferences || {})
          }
        };
        const mergedComponents = mergeSalaryComponents(data.salaryComponents, mergedConfig);

        setForm({
          ...mergedConfig,
          salaryComponents: mergedComponents
        });
      } catch (error) {
        console.error(error);
        toast.error('Failed to load payroll configuration settings');
      } finally {
        setLoading(false);
      }
    };

    fetchConfig();
  }, []);

  const handleFieldChange = (field, value) => {
    setForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleDisplayPrefToggle = (prefKey) => {
    setForm(prev => {
      const currentPrefs = { ...DEFAULT_DISPLAY_PREFERENCES, ...(prev.displayPreferences || {}) };
      return {
        ...prev,
        displayPreferences: {
          ...currentPrefs,
          [prefKey]: !currentPrefs[prefKey]
        }
      };
    });
  };

  const handleOverrideChange = (compensationType, flagKey, overrideValue) => {
    setForm((prev) => {
      const currentDefaults = { ...(prev.compensationTypeDefaults || {}) };
      const currentTypeOverrides = { ...(currentDefaults[compensationType] || {}) };
      const baseDefaults = STRATEGY_DEFAULTS[compensationType] || {};
      const baseVal = Boolean(baseDefaults[flagKey]);
      const systemBase = baseVal ? 'default_eligible' : 'default_exempt';
      
      if (overrideValue === systemBase) {
        delete currentTypeOverrides[flagKey];
      } else {
        currentTypeOverrides[flagKey] = overrideValue;
      }
      
      if (Object.keys(currentTypeOverrides).length === 0) {
        delete currentDefaults[compensationType];
      } else {
        currentDefaults[compensationType] = currentTypeOverrides;
      }
      
      return {
        ...prev,
        compensationTypeDefaults: currentDefaults
      };
    });
  };

  const addComponent = () => {
    const newId = `custom_${Date.now()}`;
    const newComponent = {
      id: newId,
      name: 'New Allowance',
      type: 'earning',
      taxable: false,
      linkedTo: 'fixed',
      linkValue: 0,
      frequency: 'monthly',
      includeInCTC: true
    };

    setForm(prev => ({
      ...prev,
      salaryComponents: [...(prev.salaryComponents || []), newComponent]
    }));
  };

  const deleteComponent = (index) => {
    setForm(prev => {
      const copy = [...(prev.salaryComponents || [])];
      copy.splice(index, 1);
      return {
        ...prev,
        salaryComponents: copy
      };
    });
  };

  const updateComponent = (index, field, value) => {
    setForm(prev => {
      const copy = [...(prev.salaryComponents || [])];
      const updated = { ...copy[index], [field]: value };
      if (field === 'linkedTo' && value === 'remainder') {
        updated.linkValue = 0;
        updated.includeInCTC = true;
      }
      if (field === 'type') {
        if (value === 'deduction') {
          updated.deductFromFlexi = false;
          updated.includeInCTC = false;
        } else if (value === 'earning') {
          updated.deductFromFlexi = false;
          updated.includeInCTC = true;
        }
      }
      copy[index] = updated;
      
      const next = {
        ...prev,
        salaryComponents: copy
      };

      if (updated.id === 'basic' && field === 'linkValue') {
        next.basicPercent = Number(value);
      }
      if (updated.id === 'hra' && field === 'linkValue') {
        next.hraPercent = Number(value);
      }

      return next;
    });
  };

  const handleSave = async () => {
    try {
      const components = form.salaryComponents || [];
      const remainderComps = components.filter(c => c.linkedTo === 'remainder');
      if (remainderComps.length !== 1) {
        toast.error(`Exactly one salary component must be linked to 'Remainder Balance' to act as the CTC balancing component. Currently found: ${remainderComps.length}`);
        return;
      }

      const remainderComp = remainderComps[0];
      if (remainderComp.type !== 'earning') {
        toast.error(`The remainder balancing component ("${remainderComp.name}") must be an Earning type.`);
        return;
      }

      const names = new Set();
      for (const c of components) {
        const trimmedName = (c.name || '').trim();
        if (!trimmedName) {
          toast.error('Component name cannot be empty');
          return;
        }
        const lowerName = trimmedName.toLowerCase();
        if (names.has(lowerName)) {
          toast.error(`Component name "${trimmedName}" is duplicated. Component names must be unique.`);
          return;
        }
        names.add(lowerName);

        if (c.linkedTo === 'ctc_percent' || c.linkedTo === 'basic_percent') {
          const val = Number(c.linkValue);
          if (isNaN(val) || val < 0 || val > 1) {
            toast.error(`Percentage value for "${c.name}" must be between 0% and 100% (currently ${(val || 0) * 100}%).`);
            return;
          }
        } else if (c.linkedTo === 'fixed') {
          const val = Number(c.linkValue);
          if (isNaN(val) || val < 0) {
            toast.error(`Fixed value for "${c.name}" cannot be negative.`);
            return;
          }
        }
      }

      const basic = components.find(c => c.id === 'basic');
      if (basic) {
        if (basic.linkedTo !== 'ctc_percent') {
          toast.error('Basic Salary must be linked to CTC %.');
          return;
        }
        const basicVal = Number(basic.linkValue);
        if (basicVal <= 0 || basicVal > 1) {
          toast.error('Basic Salary CTC percentage must be between 1% and 100% (typically 50%).');
          return;
        }
      }

      const hra = components.find(c => c.id === 'hra');
      if (hra) {
        if (hra.linkedTo !== 'basic_percent' && hra.linkedTo !== 'ctc_percent' && hra.linkedTo !== 'fixed') {
          toast.error('HRA must be linked to Basic %, CTC %, or Fixed.');
          return;
        }
      }

      if (form.pfCalculationType === 'fixed') {
        if (isNaN(Number(form.pfAmountEmployee)) || Number(form.pfAmountEmployee) < 0 ||
            isNaN(Number(form.pfAmountEmployer)) || Number(form.pfAmountEmployer) < 0) {
          toast.error('PF Flat Amounts cannot be negative.');
          return;
        }
      } else {
        const pfRateVal = Number(form.pfRate);
        const pfEmpRateVal = Number(form.pfEmployerRate);
        if (isNaN(pfRateVal) || pfRateVal < 0 || pfRateVal > 1 ||
            isNaN(pfEmpRateVal) || pfEmpRateVal < 0 || pfEmpRateVal > 1) {
          toast.error('PF Rates must be between 0% and 100%.');
          return;
        }
        if (isNaN(Number(form.pfCap)) || Number(form.pfCap) < 0) {
          toast.error('PF Salary Cap cannot be negative.');
          return;
        }
      }

      const esiEmpRateVal = Number(form.esiEmployeeRate);
      const esiEmployerRateVal = Number(form.esiEmployerRate);
      if (isNaN(esiEmpRateVal) || esiEmpRateVal < 0 || esiEmpRateVal > 1 ||
          isNaN(esiEmployerRateVal) || esiEmployerRateVal < 0 || esiEmployerRateVal > 1) {
        toast.error('ESI Rates must be between 0% and 100%.');
        return;
      }
      if (isNaN(Number(form.esiBasicThreshold)) || Number(form.esiBasicThreshold) < 0) {
        toast.error('ESI Salary Limit cannot be negative.');
        return;
      }

      if (isNaN(Number(form.lwfEmployee)) || Number(form.lwfEmployee) < 0 ||
          isNaN(Number(form.lwfEmployer)) || Number(form.lwfEmployer) < 0) {
        toast.error('LWF Share values cannot be negative.');
        return;
      }

      const gratuityRateVal = Number(form.gratuityRate);
      if (isNaN(gratuityRateVal) || gratuityRateVal < 0 || gratuityRateVal > 1) {
        toast.error('Gratuity Rate must be between 0% and 100%.');
        return;
      }

      const workingDays = Number(form.defaultWorkingDays);
      if (isNaN(workingDays) || workingDays <= 0 || workingDays > 31) {
        toast.error('Default Working Days must be a positive integer between 1 and 31.');
        return;
      }

      const ltaMax = Number(form.ltaMaxPercent);
      if (isNaN(ltaMax) || ltaMax < 0 || ltaMax > 1) {
        toast.error('LTA Max Allowance must be between 0% and 100%.');
        return;
      }

      if (isNaN(Number(form.defaultInsurance)) || Number(form.defaultInsurance) < 0) {
        toast.error('Default Corporate Health Insurance cannot be negative.');
        return;
      }

      setSaving(true);
      const payload = {};
      const allKeys = [...Object.keys(DEFAULT_PAYROLL_CONFIG), 'salaryComponents'];
      allKeys.forEach(key => {
        const value = form[key];
        if (key === 'salaryComponents') {
          const seen = new Set();
          payload[key] = Array.isArray(value) ? value
            .filter(c => c.id)
            .map(c => ({
              id: c.id,
              name: c.name || '',
              type: c.type || 'earning',
              taxable: !!c.taxable,
              includeInCTC: c.type === 'deduction' ? Boolean(c.deductFromFlexi || c.includeInCTC) : (c.includeInCTC !== undefined ? Boolean(c.includeInCTC) : true),
              deductFromFlexi: c.type === 'deduction' ? Boolean(c.deductFromFlexi || c.includeInCTC) : false,
              linkedTo: c.linkedTo || 'fixed',
              linkValue: c.linkedTo === 'remainder' ? 0 : Number(c.linkValue) || 0,
              frequency: c.frequency || 'monthly'
            }))
            .filter(c => {
              if (seen.has(c.id)) return false;
              seen.add(c.id);
              return true;
            }) : [];
        } else if (key === 'pfCalculationType') {
          payload[key] = value || 'percent';
        } else if (key === 'compensationTypeDefaults') {
          payload[key] = (value && typeof value === 'object') ? value : {};
        } else if (key === 'displayPreferences') {
          payload[key] = (value && typeof value === 'object') ? value : {};
        } else {
          payload[key] = Number(value) || 0;
        }
      });
      payload.compensationTypeDefaults = form.compensationTypeDefaults || {};
      payload.displayPreferences = {
        ...DEFAULT_DISPLAY_PREFERENCES,
        ...(form.displayPreferences || {})
      };

      await api.put('/payroll/config', payload);
      toast.success('Payroll configuration settings saved successfully');
      if (onSave) {
        onSave();
      }
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || 'Failed to save payroll settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className={embed ? "space-y-6 p-1" : "p-6 max-w-7xl mx-auto space-y-6"}>
      {!embed && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
              <Settings className="w-6 h-6 text-blue-600" />
              Payroll Settings
            </h1>
            <p className="text-slate-500 text-sm mt-1">Configure company salary structures, custom component allocations, and statutory rates.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleReset}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white text-slate-600 text-sm font-semibold rounded-lg border border-slate-300 hover:bg-slate-50 hover:text-rose-600 hover:border-rose-300 disabled:opacity-50 transition-colors shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              Reset to Default
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          </div>
        </div>
      )}

      {embed && (
        <div className="flex justify-end items-center gap-2 border-b border-slate-100 pb-4">
          <button
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-white text-slate-600 text-sm font-semibold rounded-lg border border-slate-300 hover:bg-slate-50 hover:text-rose-600 hover:border-rose-300 disabled:opacity-50 transition-colors shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Default
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-sm"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Settings
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6">
        {/* Salary Components Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div>
              <h3 className="font-bold text-slate-800 text-base">Salary Components</h3>
              <p className="text-xs text-slate-500 mt-0.5">Customize earning components. One component must act as the CTC balance remainder.</p>
            </div>
            <button
              onClick={addComponent}
              className="px-3 py-1.5 bg-white text-slate-700 hover:bg-slate-100 text-xs font-semibold rounded-md border border-slate-200 transition-colors"
            >
              + Add Component
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                <tr className="text-[11px] uppercase tracking-wider">
                  <th className="px-3 py-2">Component Name</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2 text-center">Include in CTC / Deduction Source</th>
                  <th className="px-3 py-2 text-center">Taxable</th>
                  <th className="px-3 py-2">Linked to</th>
                  <th className="px-3 py-2">Link Value</th>
                  <th className="px-3 py-2">Frequency</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {form.salaryComponents?.map((c, index) => (
                  <tr key={index} className="hover:bg-slate-50/50 text-[13px] border-b border-slate-50 last:border-0 transition-colors">
                    <td className="px-3 py-2 min-w-[200px]">
                      <input
                        type="text"
                        value={c.name}
                        disabled={c.id === 'basic' || c.id === 'hra'}
                        onChange={(e) => updateComponent(index, 'name', e.target.value)}
                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-slate-50 disabled:text-slate-500"
                        placeholder="Component name"
                      />
                    </td>
                    <td className="px-3 py-2 min-w-[120px]">
                      <select
                        value={c.type}
                        disabled={c.id === 'basic' || c.id === 'hra'}
                        onChange={(e) => updateComponent(index, 'type', e.target.value)}
                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                      >
                        <option value="earning">Earning</option>
                        <option value="deduction">Deduction</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-center min-w-[155px]">
                      {c.type === 'deduction' ? (
                        <select
                          value={c.deductFromFlexi || c.includeInCTC ? 'flexi' : 'gross'}
                          onChange={(e) => {
                            const isFlexi = e.target.value === 'flexi';
                            updateComponent(index, 'deductFromFlexi', isFlexi);
                            updateComponent(index, 'includeInCTC', isFlexi);
                          }}
                          className={`border rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer ${
                            c.deductFromFlexi || c.includeInCTC
                              ? 'bg-blue-50 text-blue-700 border-blue-300'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          <option value="flexi">Deduct from Flexi</option>
                          <option value="gross">Deduct from Gross</option>
                        </select>
                      ) : (
                        <input
                          type="checkbox"
                          checked={c.includeInCTC !== false}
                          disabled={c.id === 'basic' || c.id === 'hra' || c.linkedTo === 'remainder'}
                          onChange={(e) => updateComponent(index, 'includeInCTC', e.target.checked)}
                          className="h-4.5 w-4.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50 cursor-pointer"
                          title={c.id === 'basic' || c.id === 'hra' || c.linkedTo === 'remainder' ? "Core CTC component must be included in CTC" : "Toggle whether this component is included in CTC"}
                        />
                      )}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={!!c.taxable}
                        disabled={c.id === 'basic' || c.id === 'hra'}
                        onChange={(e) => updateComponent(index, 'taxable', e.target.checked)}
                        className="h-4.5 w-4.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-50"
                      />
                    </td>
                    <td className="px-3 py-2 min-w-[140px]">
                      <select
                        value={c.linkedTo}
                        disabled={c.id === 'basic' || c.id === 'hra'}
                        onChange={(e) => updateComponent(index, 'linkedTo', e.target.value)}
                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                      >
                        <option value="ctc_percent">CTC %</option>
                        <option value="basic_percent">Basic %</option>
                        <option value="fixed">Fixed Amount</option>
                        <option value="remainder">Remainder Balance</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 min-w-[150px]">
                      {c.linkedTo !== 'remainder' ? (
                        <div className="relative rounded-md shadow-sm w-full">
                          {c.linkedTo === 'fixed' && (
                            <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400 text-xs font-semibold">
                              ₹
                            </div>
                          )}
                          <input
                            type="number"
                            step={['ctc_percent', 'basic_percent'].includes(c.linkedTo) ? '1' : '0.01'}
                            min="0"
                            value={
                              ['ctc_percent', 'basic_percent'].includes(c.linkedTo)
                                ? (c.linkValue !== undefined && c.linkValue !== null ? Math.round(Number(c.linkValue) * 10000) / 100 : '')
                                : c.linkValue
                            }
                            onChange={(e) => {
                              const val = e.target.value === '' ? '' : Number(e.target.value);
                              const finalVal = ['ctc_percent', 'basic_percent'].includes(c.linkedTo)
                                ? (val === '' ? 0 : val / 100)
                                : val;
                              updateComponent(index, 'linkValue', finalVal);
                            }}
                            className={`border border-slate-300 rounded-lg py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white ${
                              c.linkedTo === 'fixed' ? 'pl-7 pr-2.5' : (['ctc_percent', 'basic_percent'].includes(c.linkedTo) ? 'pl-2.5 pr-7' : 'px-2.5')
                            }`}
                            placeholder="0.00"
                          />
                          {['ctc_percent', 'basic_percent'].includes(c.linkedTo) && (
                            <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400 text-xs font-semibold">
                              %
                            </div>
                          )}
                        </div>
                      ) : (
                        <input
                          type="text"
                          disabled
                          value="Auto Calculated Remainder"
                          className="border border-slate-200 bg-slate-50 text-slate-400 rounded-lg px-3 py-1.5 text-xs w-full cursor-not-allowed"
                        />
                      )}
                    </td>
                    <td className="px-3 py-2 min-w-[130px]">
                      <select
                        value={c.frequency || 'monthly'}
                        disabled={c.id === 'basic' || c.id === 'hra'}
                        onChange={(e) => updateComponent(index, 'frequency', e.target.value)}
                        className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50 disabled:text-slate-500"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="semi_annually">Semi-Annually</option>
                        <option value="annually">Annually</option>
                      </select>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {isStatutoryOrSpecial(c.id) ? (
                        <span className="text-slate-300 cursor-not-allowed p-1 inline-block" title="Core components cannot be deleted">
                          -
                        </span>
                      ) : (
                        <button
                          onClick={() => deleteComponent(index)}
                          className="text-rose-600 hover:text-rose-800 font-semibold text-xs"
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Statutory Configurations Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-6">
          <div>
            <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-600" />
              Statutory Contributions & Compliance
            </h3>
            <p className="text-xs text-slate-500 mt-1">Configure contribution slabs, ceilings, and flat rates for PF, ESI, LWF, and Gratuity.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* PF Slab */}
            <div className="bg-slate-50/50 rounded-xl border border-slate-200 p-4 space-y-3.5">
              <h4 className="text-xs font-bold text-slate-800 border-b border-slate-200 pb-2 uppercase tracking-wide">Provident Fund (PF)</h4>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Calculation Type</label>
                <select
                  value={form.pfCalculationType || 'percent'}
                  onChange={(e) => handleFieldChange('pfCalculationType', e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="percent">Percentage of Salary</option>
                  <option value="fixed">Fixed Ceiling Limit</option>
                </select>
              </div>

              {form.pfCalculationType === 'fixed' ? (
                <>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employee PF Amount (₹)</label>
                    <input
                      type="number"
                      value={form.pfAmountEmployee ?? 1800}
                      onChange={(e) => handleFieldChange('pfAmountEmployee', Number(e.target.value))}
                      className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employer PF Amount (₹)</label>
                    <input
                      type="number"
                      value={form.pfAmountEmployer ?? 1800}
                      onChange={(e) => handleFieldChange('pfAmountEmployer', Number(e.target.value))}
                      className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employee PF Rate (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.pfRate ? Math.round(form.pfRate * 10000) / 100 : 12}
                      onChange={(e) => handleFieldChange('pfRate', Number(e.target.value) / 100)}
                      className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employer PF Rate (%)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={form.pfEmployerRate ? Math.round(form.pfEmployerRate * 10000) / 100 : 12}
                      onChange={(e) => handleFieldChange('pfEmployerRate', Number(e.target.value) / 100)}
                      className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">PF Salary Cap (₹)</label>
                    <input
                      type="number"
                      value={form.pfCap ?? 15000}
                      onChange={(e) => handleFieldChange('pfCap', Number(e.target.value))}
                      className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    />
                  </div>
                </>
              )}
            </div>

            {/* ESI Slab */}
            <div className="bg-slate-50/50 rounded-xl border border-slate-200 p-4 space-y-3.5">
              <h4 className="text-xs font-bold text-slate-800 border-b border-slate-200 pb-2 uppercase tracking-wide">State Insurance (ESI)</h4>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employee ESI Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.esiEmployeeRate ? Math.round(form.esiEmployeeRate * 10000) / 100 : 0.75}
                  onChange={(e) => handleFieldChange('esiEmployeeRate', Number(e.target.value) / 100)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employer ESI Rate (%)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.esiEmployerRate ? Math.round(form.esiEmployerRate * 10000) / 100 : 3.25}
                  onChange={(e) => handleFieldChange('esiEmployerRate', Number(e.target.value) / 100)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">ESI Salary Limit (₹)</label>
                <input
                  type="number"
                  value={form.esiBasicThreshold ?? 21000}
                  onChange={(e) => handleFieldChange('esiBasicThreshold', Number(e.target.value))}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>

            {/* LWF & Gratuity Slab */}
            <div className="bg-slate-50/50 rounded-xl border border-slate-200 p-4 space-y-3.5">
              <h4 className="text-xs font-bold text-slate-800 border-b border-slate-200 pb-2 uppercase tracking-wide">LWF & Gratuity</h4>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employee LWF Share (₹)</label>
                <input
                  type="number"
                  value={form.lwfEmployee ?? 15}
                  onChange={(e) => handleFieldChange('lwfEmployee', Number(e.target.value))}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Employer LWF Share (₹)</label>
                <input
                  type="number"
                  value={form.lwfEmployer ?? 35}
                  onChange={(e) => handleFieldChange('lwfEmployer', Number(e.target.value))}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Gratuity Rate (%)</label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.gratuityRate ? Math.round(form.gratuityRate * 1000000) / 10000 : 4.81}
                  onChange={(e) => handleFieldChange('gratuityRate', Number(e.target.value) / 100)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>

            {/* General policies Slab */}
            <div className="bg-slate-50/50 rounded-xl border border-slate-200 p-4 space-y-3.5">
              <h4 className="text-xs font-bold text-slate-800 border-b border-slate-200 pb-2 uppercase tracking-wide">General Policy Defaults</h4>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Default Working Days</label>
                <input
                  type="number"
                  value={form.defaultWorkingDays ?? 30}
                  onChange={(e) => handleFieldChange('defaultWorkingDays', Number(e.target.value))}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  LTA Max Allowance (%) <span className="font-normal text-slate-400 normal-case">(0 = No Cap)</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.ltaMaxPercent !== undefined && form.ltaMaxPercent !== null ? Math.round(Number(form.ltaMaxPercent) * 10000) / 100 : 0}
                  onChange={(e) => handleFieldChange('ltaMaxPercent', e.target.value === '' ? 0 : Number(e.target.value) / 100)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Default Insurance (₹)</label>
                <input
                  type="number"
                  value={form.defaultInsurance ?? 0}
                  onChange={(e) => handleFieldChange('defaultInsurance', Number(e.target.value))}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Standard Monthly Hours</label>
                <input
                  type="number"
                  value={form.standardMonthlyHours ?? 160}
                  onChange={(e) => handleFieldChange('standardMonthlyHours', Number(e.target.value))}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs w-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                />
              </div>
            </div>
          </div>

          {/* Compensation Type Defaults & Overrides Section */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-1">Compensation Type Statutory Defaults Overrides</h4>
            <p className="text-xs text-slate-500 mb-4">
              Configure statutory defaults for each compensation type. Regular salaried types are eligible for statutory contributions by default, while freelance or contractual types are exempt. Use this table to override defaults.
            </p>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                    <th className="px-3 py-2">Compensation Type</th>
                    {STATUTORY_FLAGS.map((flag) => (
                      <th key={flag.key} className="px-3 py-2 text-center">{flag.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {COMPENSATION_TYPES.map((type) => {
                    const overrides = (form.compensationTypeDefaults || {})[type.id] || {};
                    const baseDefaults = STRATEGY_DEFAULTS[type.id] || { pfEligible: false, esiEligible: false, ptApplicable: false, gratuityEligible: false, lwfApplicable: false, ltaEligible: false };
                    
                    return (
                      <tr key={type.id} className="hover:bg-slate-50/50">
                        <td className="px-3 py-2 font-medium text-slate-700">{type.name}</td>
                        {STATUTORY_FLAGS.map((flag) => {
                          const val = overrides[flag.key];
                          const baseVal = baseDefaults[flag.key];
                          let selectValue = 'default_eligible';
                          if (val === undefined || val === 'default') {
                            selectValue = baseVal ? 'default_eligible' : 'default_exempt';
                          } else if (val === 'default_eligible' || val === 'default_exempt' || val === 'force_eligible' || val === 'force_exempt') {
                            selectValue = val;
                          } else if (val === true || val === 'true') {
                            selectValue = 'force_eligible';
                          } else if (val === false || val === 'false') {
                            selectValue = 'force_exempt';
                          }
                          
                          return (
                            <td key={flag.key} className="px-3 py-1.5 text-center">
                              <select
                                value={selectValue}
                                onChange={(e) => handleOverrideChange(type.id, flag.key, e.target.value)}
                                className="border border-slate-300 rounded px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white text-slate-700"
                              >
                                <option value="default_eligible">Default (Eligible)</option>
                                <option value="default_exempt">Default (Exempt)</option>
                                <option value="force_eligible">Force Eligible</option>
                                <option value="force_exempt">Force Exempt</option>
                              </select>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Template & Live Preview Display Preferences Section */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                  <SlidersHorizontal size={14} className="text-blue-600" />
                  Salary Preview & Template Display Options
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Choose which metrics, statutory costs, and breakdown items appear in the <strong>Salary Structure Preview (Live Estimate)</strong>, <strong>CTC Components</strong> card, and generated offer / revision letter templates.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const allTrue = {};
                    Object.keys(DEFAULT_DISPLAY_PREFERENCES).forEach(k => allTrue[k] = true);
                    setForm(prev => ({ ...prev, displayPreferences: allTrue }));
                  }}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                >
                  Select All
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => {
                    setForm(prev => ({ ...prev, displayPreferences: { ...DEFAULT_DISPLAY_PREFERENCES } }));
                  }}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 hover:underline cursor-pointer"
                >
                  Reset Defaults
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
              {/* Group 1: CTC & Summary Totals */}
              <div className="bg-slate-50/60 rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="border-b border-slate-200/80 pb-2">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                    CTC & Summary Totals
                  </h5>
                  <span className="text-[10px] text-slate-400">Controls headline compensation and take-home figures</span>
                </div>
                <div className="space-y-2.5">
                  {[
                    { key: 'showAnnualCTC', label: 'Annual CTC', desc: 'Displays Annual CTC (e.g. ₹6,00,000) in preview & CTC cards' },
                    { key: 'showMonthlyCTC', label: 'Monthly CTC', desc: 'Displays Monthly CTC (e.g. ₹50,000) in live preview header' },
                    { key: 'showGrossSalary', label: 'Gross Salary', desc: 'Displays Monthly Gross Salary before statutory deductions' },
                    { key: 'showNetTakeHome', label: 'Est. Net Take-Home', desc: 'Displays estimated employee take-home pay after deductions' },
                    { key: 'showCtcComponentsCard', label: 'CTC Components Card', desc: 'Shows the "CTC Components (Synced with payroll settings)" box' },
                  ].map(item => {
                    const isChecked = (form.displayPreferences || DEFAULT_DISPLAY_PREFERENCES)[item.key] !== false;
                    return (
                      <label key={item.key} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-slate-200/70">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleDisplayPrefToggle(item.key)}
                          className="mt-0.5 w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="flex-1">
                          <span className="text-xs font-semibold text-slate-700 block">{item.label}</span>
                          <span className="text-[10px] text-slate-400">{item.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Group 2: Earnings Component Breakdown */}
              <div className="bg-slate-50/60 rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="border-b border-slate-200/80 pb-2">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                    Earnings Breakdown
                  </h5>
                  <span className="text-[10px] text-slate-400">Controls basic salary, HRA, flexi, and custom allowances</span>
                </div>
                <div className="space-y-2.5">
                  {[
                    { key: 'showEarningsBreakdown', label: 'Earnings Component Breakdown Section', desc: 'Displays Basic Salary, HRA, Flexi/Special, and Custom Allowances' },
                  ].map(item => {
                    const isChecked = (form.displayPreferences || DEFAULT_DISPLAY_PREFERENCES)[item.key] !== false;
                    return (
                      <label key={item.key} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-slate-200/70">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleDisplayPrefToggle(item.key)}
                          className="mt-0.5 w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="flex-1">
                          <span className="text-xs font-semibold text-slate-700 block">{item.label}</span>
                          <span className="text-[10px] text-slate-400">{item.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Group 3: Employer Statutory & Benefits */}
              <div className="bg-slate-50/60 rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="border-b border-slate-200/80 pb-2">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                    Employer Statutory & Benefits (Company Cost)
                  </h5>
                  <span className="text-[10px] text-slate-400">Controls employer contributions in previews, CTC box & letter tables</span>
                </div>
                <div className="space-y-2.5">
                  {[
                    { key: 'showEmployerStatutory', label: 'Employer Statutory Section Header', desc: 'Master toggle for the Employer Statutory & Benefits block' },
                    { key: 'showPFEmployer', label: 'PF Employer Cost', desc: 'Employer Provident Fund (12% up to ceiling or fixed amount)' },
                    { key: 'showGratuity', label: 'Gratuity Provision', desc: 'Statutory gratuity provision (4.81% of Basic Salary)' },
                    { key: 'showLWFEmployer', label: 'LWF Employer Share', desc: 'Labour Welfare Fund employer contribution' },
                    { key: 'showInsurance', label: 'Corporate Health Insurance', desc: 'Default corporate health insurance amount' },
                  ].map(item => {
                    const isChecked = (form.displayPreferences || DEFAULT_DISPLAY_PREFERENCES)[item.key] !== false;
                    return (
                      <label key={item.key} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-slate-200/70">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleDisplayPrefToggle(item.key)}
                          className="mt-0.5 w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="flex-1">
                          <span className="text-xs font-semibold text-slate-700 block">{item.label}</span>
                          <span className="text-[10px] text-slate-400">{item.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Group 4: Employee Statutory & Deductions */}
              <div className="bg-slate-50/60 rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="border-b border-slate-200/80 pb-2">
                  <h5 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider">
                    Employee Statutory & Deductions
                  </h5>
                  <span className="text-[10px] text-slate-400">Controls employee deductions in previews & letter tables</span>
                </div>
                <div className="space-y-2.5">
                  {[
                    { key: 'showEmployeeDeductions', label: 'Employee Deductions Section Header', desc: 'Master toggle for the Employee Statutory & Deductions block' },
                    { key: 'showPFEmployee', label: 'Employee PF (12%)', desc: 'Employee Provident Fund statutory deduction' },
                    { key: 'showESIEmployee', label: 'Employee ESI (0.75%)', desc: 'Employee State Insurance deduction below threshold' },
                    { key: 'showProfessionalTax', label: 'Professional Tax (PT)', desc: 'State-wise Professional Tax deduction (e.g. ₹200/mo)' },
                    { key: 'showLWFEmployee', label: 'Employee LWF', desc: 'Labour Welfare Fund employee contribution' },
                    { key: 'showTDS', label: 'Income Tax (TDS)', desc: 'TDS tax projection in letter tables & preview' },
                  ].map(item => {
                    const isChecked = (form.displayPreferences || DEFAULT_DISPLAY_PREFERENCES)[item.key] !== false;
                    return (
                      <label key={item.key} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-white transition-colors cursor-pointer border border-transparent hover:border-slate-200/70">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleDisplayPrefToggle(item.key)}
                          className="mt-0.5 w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="flex-1">
                          <span className="text-xs font-semibold text-slate-700 block">{item.label}</span>
                          <span className="text-[10px] text-slate-400">{item.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex gap-3 text-xs text-blue-700">
            <Info className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <div>
              <span className="font-semibold block mb-0.5">Note on Custom Configs</span>
              Customizing rates or component breakups affects the calculations in the interactive Salary Calculator simulator and newly generated payroll snapshots.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PayrollSettings;
