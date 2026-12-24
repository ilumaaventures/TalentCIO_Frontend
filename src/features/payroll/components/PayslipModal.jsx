import React, { useState, useEffect } from 'react';
import { FileText, X, Printer } from 'lucide-react';
import Button from '@/components/ui/Button';
import api from '@/lib/apiClient';
import { useAuth } from '@/features/auth/context/AuthContext';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// Indian currency number formatter
const fmtVal = (val, showDash = true) => {
  if (val === null || val === undefined || val === '' || Number(val) === 0) {
    return showDash ? '-' : '';
  }
  const n = Number(val);
  if (isNaN(n)) return val;
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
};

const fmtDate = (d) => {
  if (!d) return '-';
  try {
    const dt = new Date(d);
    return isNaN(dt.getTime())
      ? String(d)
      : dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  } catch {
    return String(d);
  }
};

export const PayslipModal = ({ viewingPayslip, setViewingPayslip, profile, getPayslipComponents }) => {
  const { user } = useAuth();
  const [companyConfig, setCompanyConfig] = useState(null);
  const [brandingInfo, setBrandingInfo] = useState(null);

  useEffect(() => {
    let isMounted = true;
    api.get('/payroll/config')
      .then(res => {
        if (isMounted && res.data) {
          setCompanyConfig(res.data);
        }
      })
      .catch(() => {});

    api.get('/admin/company-settings/branding')
      .then(res => {
        if (isMounted && res.data) {
          setBrandingInfo(res.data);
        }
      })
      .catch(() => {});

    return () => { isMounted = false; };
  }, []);

  if (!viewingPayslip) return null;

  // Normalize slip object (can be { success: true, payslip: { ... } }, direct payslip, or legacy record)
  const slip = viewingPayslip.payslip || viewingPayslip;
  const comps = getPayslipComponents ? getPayslipComponents(viewingPayslip) : null;

  // Guard: if no comps and no slip data, exit
  if (!comps && !slip.netSalary && !slip.earningsLineItems && !slip.breakdown && !slip.earnings) {
    return null;
  }

  // 1. Employee Details from Profile / User / Synced Payslip
  const emp = slip.employee || profile || {};
  const employeeName = emp.fullName
    || emp.name
    || emp.personal?.fullName
    || [emp.firstName, emp.lastName].filter(Boolean).join(' ')
    || [emp.user?.firstName, emp.user?.lastName].filter(Boolean).join(' ')
    || slip.employeeName
    || 'Employee';

  const employeeCode = slip.employeeCode
    || emp.employeeCode
    || emp.employeeId
    || emp.employment?.employeeCode
    || emp.user?.employeeCode
    || (emp._id ? 'EMP-' + String(emp._id).slice(-4).toUpperCase() : 'EMP-001');

  const designation = (typeof emp.designation === 'string' ? emp.designation : emp.designation?.name)
    || emp.employment?.designation
    || emp.user?.designation
    || slip.designation
    || 'Software Developer';

  const department = (typeof emp.department === 'string' ? emp.department : emp.department?.name)
    || emp.employment?.department
    || emp.user?.department
    || slip.department
    || '';

  const costCentre = emp.costCentre
    || emp.employment?.costCentre
    || emp.user?.costCentre
    || slip.costCentre
    || 'TaaS';

  const joiningDate = emp.joiningDate
    || emp.employment?.joiningDate
    || emp.user?.joiningDate
    || slip.joiningDate;

  const uanNumber = emp.uanNumber
    || emp.compensation?.uanNumber
    || emp.identity?.uanNumber
    || slip.uanNumber
    || 'NA';

  const panNumber = emp.panNumber
    || emp.identity?.panNumber
    || slip.panNumber
    || '';

  const location = emp.location
    || emp.employment?.workLocation
    || emp.user?.workLocation
    || slip.location
    || 'Office';

  const bankAccount = emp.bankDetails?.accountNumber
    || emp.compensation?.bankDetails?.accountNumber
    || emp.bankAccount
    || slip.bankAccount
    || '';

  const pfNumber = emp.pfNumber || emp.compensation?.pfNumber || slip.pfNumber || 'NA';
  const esiNumber = emp.esiNumber || emp.compensation?.esiNumber || slip.esiNumber || 'NA';
  const gender = emp.gender || emp.personal?.gender || slip.gender || 'Male';

  // 2. Settings & Feature Flags
  const comp = emp.compensation || profile?.compensation || {};
  const rawBreakup = comp.salaryBreakup instanceof Map
    ? Object.fromEntries(comp.salaryBreakup)
    : (comp.salaryBreakup || {});

  const ec = slip.employerContributions || {};
  const isPfEnabled = slip.isPfEnabled !== undefined
    ? slip.isPfEnabled
    : (comp.pfEnabled !== undefined
        ? comp.pfEnabled
        : (rawBreakup.pfEnabled !== false && (
            Boolean(pfNumber && pfNumber !== 'NA') ||
            Number(ec.pfEmployer || rawBreakup.pfEmployer || 0) > 0 ||
            Number(slip.deductions?.pfEmployee || slip.deductions?.pf || rawBreakup.pfEmployee || 0) > 0
          )));
  const isEsiEnabled = slip.isEsiEnabled !== undefined
    ? slip.isEsiEnabled
    : (comp.esiEnabled !== undefined
        ? comp.esiEnabled
        : (rawBreakup.esiEnabled !== false && (
            Boolean(esiNumber && esiNumber !== 'NA') ||
            Number(ec.esiEmployer || rawBreakup.esiEmployer || 0) > 0 ||
            Number(slip.deductions?.esiEmployee || slip.deductions?.esi || rawBreakup.esiEmployee || 0) > 0
          )));
  const isPtEnabled = slip.isPtEnabled !== undefined
    ? slip.isPtEnabled
    : (comp.ptEnabled !== undefined ? comp.ptEnabled : (rawBreakup.ptEnabled !== false));
  const isTdsEnabled = slip.isTdsEnabled !== undefined
    ? slip.isTdsEnabled
    : (comp.tdsEnabled !== undefined ? comp.tdsEnabled : (rawBreakup.tdsEnabled !== false));

  const taxRegime = String(slip.taxRegime || emp.taxRegime || comp.taxRegime || rawBreakup.taxRegime || 'new').toUpperCase();

  const workingDays = Number(slip.workingDays !== undefined ? slip.workingDays : 31).toFixed(2);
  let paidDaysNum = slip.paidDays !== undefined ? Number(slip.paidDays) : 31;
  if (comps?.scale && comps.scale < 0.95 && (slip.paidDays === undefined || slip.paidDays === 31)) {
    paidDaysNum = Math.round(comps.scale * Number(workingDays));
  }
  const paidDays = paidDaysNum.toFixed(2);

  // Pay Period String
  let payPeriod = '';
  if (slip.period) {
    if (typeof slip.period === 'string') {
      payPeriod = slip.period;
    } else if (slip.period.label) {
      payPeriod = slip.period.label;
    } else if (slip.period.month && slip.period.year) {
      payPeriod = `${MONTH_NAMES[slip.period.month - 1]} ${slip.period.year}`;
    }
  } else if (slip.month && slip.year) {
    payPeriod = `${MONTH_NAMES[slip.month - 1]} ${slip.year}`;
  } else {
    payPeriod = 'JULY 2026';
  }
  payPeriod = payPeriod.toUpperCase();

  // 3. Company details & Logo
  const compObj = slip.company || {};
  const companyName = compObj.companyName
    || compObj.name
    || brandingInfo?.name
    || companyConfig?.company?.name
    || user?.company?.name
    || profile?.company?.name
    || slip.companyName
    || 'Company';

  const rawAddress = compObj.address
    || brandingInfo?.address
    || companyConfig?.company?.address
    || user?.company?.address
    || profile?.company?.address
    || slip.companyAddress
    || '';

  const companyAddress = typeof rawAddress === 'string'
    ? rawAddress
    : (rawAddress?.line1
        ? [rawAddress.line1, rawAddress.city, rawAddress.state, rawAddress.zip].filter(Boolean).join(', ')
        : '');

  const companyLogo = compObj.logoUrl
    || compObj.logo
    || brandingInfo?.companyLogoUrl
    || companyConfig?.company?.logo
    || user?.company?.settings?.logo
    || user?.company?.logo
    || profile?.company?.logoUrl
    || slip.companyLogo
    || '';

  const effectiveSalaryComponents = (Array.isArray(slip.salaryComponents) && slip.salaryComponents.length > 0)
    ? slip.salaryComponents
    : (companyConfig?.salaryComponents || []);

  const isLtaCompDef = (c) =>
    c?.id === 'lta' ||
    (c?.id && String(c.id).toLowerCase() === 'lta') ||
    (c?.name && String(c.name).toLowerCase() === 'lta') ||
    (c?.name && String(c.name).toLowerCase().includes('leave travel'));

  const isInsCompDef = (c) =>
    c?.id === 'medical_insurance' ||
    c?.id === 'insurance' ||
    c?.id === 'insuranceAmount' ||
    (c?.name && String(c.name).toLowerCase().includes('insurance'));

  const formatCompLabel = (key) => {
    const def = effectiveSalaryComponents.find((c) => c.id === key);
    if (def?.name) return def.name;
    return String(key || '')
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  };

  // 4. Resolve Dynamic Earnings List
  let earningsList = [];

  if (Array.isArray(slip.earningsLineItems) && slip.earningsLineItems.length > 0) {
    earningsList = slip.earningsLineItems.map(item => ({
      id: item.id || item.name,
      name: item.name,
      rate: (item.rate !== undefined && item.rate !== null) ? (Number(item.rate) || 0) : (Number(item.amount) || 0),
      monthly: (item.monthly !== undefined && item.monthly !== null) ? (Number(item.monthly) || 0) : (Number(item.amount) || 0),
      arrear: item.arrear || item.details || '-',
      total: (item.total !== undefined && item.total !== null)
        ? (Number(item.total) || 0)
        : ((item.monthly !== undefined && item.monthly !== null) ? (Number(item.monthly) || 0) : (Number(item.amount) || 0)),
      isHeader: !!item.isHeader,
      rightLabel: item.rightLabel || ''
    }));
  } else if (slip.earnings && typeof slip.earnings === 'object' && !comps) {
    const e = slip.earnings;
    const me = slip.masterEarnings || {};
    const meMap = me.earningsMap || {};
    const rateOf = (id, fallbackVal, aliasVal) => {
      const candidate = meMap[id] ?? me[id] ?? aliasVal;
      return (candidate !== undefined && candidate !== null) ? (Number(candidate) || 0) : (Number(fallbackVal) || 0);
    };
    const ltaComp = effectiveSalaryComponents.find(isLtaCompDef);
    if (e.basic > 0 || rateOf('basic', 0) > 0) earningsList.push({ id: 'basic', name: 'Basic Salary', rate: rateOf('basic', e.basic), monthly: e.basic || 0, arrear: '-', total: e.basic || 0 });
    if (e.hra > 0 || rateOf('hra', 0) > 0) earningsList.push({ id: 'hra', name: 'House Rent Allowance (HRA)', rate: rateOf('hra', e.hra), monthly: e.hra || 0, arrear: '-', total: e.hra || 0 });
    if (e.specialAllowance > 0 || rateOf('special', 0, me.specialAllowance) > 0) earningsList.push({ id: 'special', name: 'Special Allowance', rate: rateOf('special', e.specialAllowance, me.specialAllowance), monthly: e.specialAllowance || 0, arrear: '-', total: e.specialAllowance || 0 });
    if (e.flexiAmount > 0 || rateOf('flexi', 0, me.flexiAmount ?? me.flexi) > 0) earningsList.push({ id: 'flexi', name: 'Flexi Allowance', rate: rateOf('flexi', e.flexiAmount, me.flexiAmount ?? me.flexi), monthly: e.flexiAmount || 0, arrear: '-', total: e.flexiAmount || 0 });
    if (e.broadband > 0 || rateOf('broadband', 0) > 0) earningsList.push({ id: 'broadband', name: 'Broadband Allowance', rate: rateOf('broadband', e.broadband), monthly: e.broadband || 0, arrear: '-', total: e.broadband || 0 });
    if (e.petrol > 0 || rateOf('petrol', 0) > 0) earningsList.push({ id: 'petrol', name: 'Petrol / Fuel Allowance', rate: rateOf('petrol', e.petrol), monthly: e.petrol || 0, arrear: '-', total: e.petrol || 0 });
    if ((e.lta > 0 || rateOf('lta', 0) > 0) && (!ltaComp || ltaComp.type !== 'deduction')) earningsList.push({ id: 'lta', name: ltaComp?.name || 'Leave Travel Allowance (LTA)', rate: rateOf('lta', e.lta), monthly: e.lta || 0, arrear: '-', total: e.lta || 0 });
    if (e.conveyance > 0 || rateOf('conveyance', 0) > 0) earningsList.push({ id: 'conveyance', name: 'Conveyance Allowance', rate: rateOf('conveyance', e.conveyance), monthly: e.conveyance || 0, arrear: '-', total: e.conveyance || 0 });
    if (e.medicalAllowance > 0 || rateOf('medical', 0, me.medicalAllowance) > 0) earningsList.push({ id: 'medical', name: 'Medical Allowance', rate: rateOf('medical', e.medicalAllowance, me.medicalAllowance), monthly: e.medicalAllowance || 0, arrear: '-', total: e.medicalAllowance || 0 });
    if (e.allowances > 0) earningsList.push({ id: 'allowances', name: 'Special / Flexi Allowance', rate: rateOf('allowances', e.allowances), monthly: e.allowances, arrear: '-', total: e.allowances });
    if (e.overtime > 0) earningsList.push({ id: 'overtime', name: 'Overtime Pay', rate: 0, monthly: e.overtime, arrear: '-', total: e.overtime });
    if (e.bonus > 0) earningsList.push({ id: 'bonus', name: 'Performance Bonus', rate: 0, monthly: e.bonus, arrear: '-', total: e.bonus });
    if (e.incentives > 0) earningsList.push({ id: 'incentives', name: 'Incentives / Commission', rate: 0, monthly: e.incentives, arrear: '-', total: e.incentives });
    if (e.reimbursements > 0) earningsList.push({ id: 'reimbursements', name: 'Tax-Free Reimbursements', rate: 0, monthly: e.reimbursements, arrear: '-', total: e.reimbursements });
    if (e.earningsMap && typeof e.earningsMap === 'object') {
      const standardEarnKeys = new Set(['basic', 'hra', 'special', 'specialAllowance', 'flexi', 'flexiAmount', 'broadband', 'petrol', 'lta', 'conveyance', 'medical', 'medicalAllowance', 'overtime']);
      Object.entries(e.earningsMap).forEach(([key, val]) => {
        const amt = Number(val) || 0;
        const rateAmt = rateOf(key, amt);
        if ((amt > 0 || rateAmt > 0) && !standardEarnKeys.has(key) && !earningsList.some(item => item.id === key)) {
          earningsList.push({ id: key, name: formatCompLabel(key), rate: rateAmt, monthly: amt, arrear: '-', total: amt });
        }
      });
    }
    if (Array.isArray(e.customAllowances)) {
      e.customAllowances.forEach((ca, idx) => {
        if (ca.amount > 0) earningsList.push({ id: `custom-allowance-${idx}`, name: ca.name || 'Custom Allowance', rate: ca.amount, monthly: ca.amount, arrear: '-', total: ca.amount });
      });
    }
    if (Array.isArray(e.otherEarnings)) {
      e.otherEarnings.forEach((oe, idx) => {
        if (oe.amount > 0) earningsList.push({ id: `other-earning-${idx}`, name: oe.name || 'Custom Allowance', rate: oe.amount, monthly: oe.amount, arrear: '-', total: oe.amount });
      });
    }
    if (Array.isArray(e.customEarnings)) {
      e.customEarnings.forEach(ce => {
        if (ce.amount > 0) earningsList.push({ id: ce.name, name: ce.name, rate: ce.amount, monthly: ce.amount, arrear: '-', total: ce.amount });
      });
    }
  } else if (slip.breakdown && Object.keys(slip.breakdown).length > 0) {
    const bd = slip.breakdown;
    if (bd.basic > 0) earningsList.push({ id: 'basic', name: 'Basic Salary', rate: bd.basic, monthly: bd.basic, arrear: '-', total: bd.basic });
    if (bd.hra > 0) earningsList.push({ id: 'hra', name: 'House Rent Allowance (HRA)', rate: bd.hra, monthly: bd.hra, arrear: '-', total: bd.hra });
    if (bd.flexiAmount > 0) earningsList.push({ id: 'flexi', name: 'Flexi Allowance', rate: bd.flexiAmount, monthly: bd.flexiAmount, arrear: '-', total: bd.flexiAmount });
    if (bd.specialAllowance > 0) earningsList.push({ id: 'special', name: 'Special Allowance', rate: bd.specialAllowance, monthly: bd.specialAllowance, arrear: '-', total: bd.specialAllowance });
    if (bd.broadband > 0) earningsList.push({ id: 'broadband', name: 'Broadband', rate: bd.broadband, monthly: bd.broadband, arrear: '-', total: bd.broadband });
  } else {
    // Fallback to official company components from settings
    const officialComponents = (effectiveSalaryComponents.length > 0)
      ? effectiveSalaryComponents
      : [
          { id: 'basic', name: 'Basic Salary', type: 'earning' },
          { id: 'hra', name: 'House Rent Allowance (HRA)', type: 'earning' },
          { id: 'flexi', name: 'Flexi Allowance', type: 'earning' },
        ];

    officialComponents
      .filter(c => c.type === 'earning' || !c.type)
      .forEach(c => {
        let amount = 0;
        let masterRate = 0;
        if (c.id === 'basic') {
          masterRate = Number(rawBreakup.basic || rawBreakup.basicMaster || 0) || (comps?.basic || 0);
          amount = comps?.basic !== undefined ? comps.basic : masterRate;
        } else if (c.id === 'hra') {
          masterRate = Number(rawBreakup.hra || rawBreakup.hraMaster || 0) || (comps?.hra || 0);
          amount = comps?.hra !== undefined ? comps.hra : masterRate;
        } else if (c.id === 'flexi' || c.id === 'special') {
          masterRate = Number(rawBreakup.flexi || rawBreakup.specialAllowance || 0) || (comps?.flexi || 0);
          amount = comps?.flexi !== undefined ? comps.flexi : masterRate;
        } else {
          const val = rawBreakup[c.id] !== undefined
            ? rawBreakup[c.id]
            : (rawBreakup[c.name] !== undefined ? rawBreakup[c.name] : (rawBreakup[c.id + 'Allowance'] !== undefined ? rawBreakup[c.id + 'Allowance'] : 0));
          masterRate = Number(val) || 0;
          amount = masterRate;
          if (comps?.scale !== undefined && comps.scale < 0.95 && amount > 0) {
            amount = Math.round(amount * comps.scale * 100) / 100;
          }
        }

        if (amount > 0 || masterRate > 0) {
          earningsList.push({
            id: c.id,
            name: c.name || (c.id === 'flexi' ? 'Flexi Allowance' : c.id),
            rate: masterRate > 0 ? masterRate : amount,
            monthly: amount,
            arrear: '-',
            total: amount
          });
        }
      });
  }

  // Employer PF / Retirals & Dynamic Flexi Benefits (matching exact 1-page Flance PDF spec)
  const employerPFVal = isPfEnabled ? Number(ec.pfEmployer || rawBreakup.employerPF || rawBreakup.pfEmployer || 0) : 0;
  const employerLwfVal = Number(ec.lwfEmployer || rawBreakup.lwfEmployer || 0);
  const employerGratuityVal = Number(ec.gratuity || rawBreakup.gratuity || 0);
  const employerInsuranceVal = Number(ec.insuranceEmployer || ec.insurance || rawBreakup.insuranceAmount || 0);
  const employerNpsVal = Number(ec.nps || rawBreakup.employerNPS || 0);

  // Resolve all Flexi Benefits dynamically (e.g. LTA, Medical insurance, or any deductFromFlexi component)
  let flexiBenefitsList = [];
  if (Array.isArray(slip.flexiBenefitsLineItems) && slip.flexiBenefitsLineItems.length > 0) {
    flexiBenefitsList = slip.flexiBenefitsLineItems.map(fb => ({
      id: fb.id || fb.name,
      name: fb.name,
      rate: (fb.rate !== undefined && fb.rate !== null) ? (Number(fb.rate) || 0) : (Number(fb.amount) || 0),
      amount: Number(fb.amount) || 0
    })).filter(fb => fb.amount > 0 || fb.rate > 0);
  } else {
    const scaleFactor = (comps?.scale && comps.scale < 0.95) ? comps.scale : 1;
    effectiveSalaryComponents
      .filter(c => c.type === 'deduction' && (c.deductFromFlexi || c.includeInCTC))
      .forEach(c => {
        if (isLtaCompDef(c) && rawBreakup.ltaEnabled === false) return;
        let amt = Number(slip.deductions?.deductionsMap?.[c.id] ?? slip.deductions?.[c.id]) || 0;
        let rawMasterAmt = Number(slip.masterDeductions?.deductionsMap?.[c.id] ?? slip.masterDeductions?.[c.id] ?? rawBreakup[c.id]) || 0;
        if (amt <= 0 && isLtaCompDef(c)) {
          amt = Number(slip.deductions?.deductionsMap?.lta ?? slip.deductions?.lta ?? slip.earnings?.lta ?? slip.lta) || 0;
        }
        if (rawMasterAmt <= 0 && isLtaCompDef(c)) {
          rawMasterAmt = Number(slip.masterDeductions?.deductionsMap?.lta ?? slip.masterDeductions?.lta ?? rawBreakup.lta) || 0;
        }
        if (amt <= 0 && isInsCompDef(c)) {
          amt = employerInsuranceVal;
        }
        if (rawMasterAmt <= 0 && isInsCompDef(c)) {
          rawMasterAmt = Number(slip.masterEmployerContributions?.insuranceEmployer ?? rawBreakup.insuranceAmount ?? employerInsuranceVal) || 0;
        }
        if (amt <= 0 && rawBreakup[c.id] !== undefined) {
          amt = Math.round((Number(rawBreakup[c.id]) || 0) * scaleFactor * 100) / 100;
        }
        if (amt <= 0 && isLtaCompDef(c) && rawBreakup.lta !== undefined) {
          amt = Math.round((Number(rawBreakup.lta) || 0) * scaleFactor * 100) / 100;
        }
        const rateAmt = rawMasterAmt > 0 ? rawMasterAmt : amt;
        if ((amt > 0 || rateAmt > 0) && !flexiBenefitsList.some(f => f.id === c.id)) {
          flexiBenefitsList.push({ id: c.id, name: c.name || formatCompLabel(c.id), rate: rateAmt, amount: amt });
        }
      });

    if (employerInsuranceVal > 0 && !flexiBenefitsList.some(f => isInsCompDef(f))) {
      const insMaster = Number(slip.masterEmployerContributions?.insuranceEmployer ?? rawBreakup.insuranceAmount ?? employerInsuranceVal) || employerInsuranceVal;
      flexiBenefitsList.push({ id: 'insurance', name: 'Insurance', rate: insMaster, amount: employerInsuranceVal });
    }
  }

  // Pair each Flexi Benefit onto Earnings (benefit allocation) & Deductions (From Flexi) so CTC & Net Take-Home balance
  flexiBenefitsList.forEach(fb => {
    if (!earningsList.some(e => e.id === fb.id || (isInsCompDef(fb) && (e.id === 'insurance' || e.id === 'insuranceEmployer')))) {
      earningsList.push({
        id: fb.id,
        name: `${fb.name} (Flexi Benefit)`,
        rate: (fb.rate !== undefined && fb.rate !== null) ? fb.rate : fb.amount,
        monthly: fb.amount,
        arrear: '-',
        total: fb.amount,
        isFlexiBenefit: true
      });
    }
  });

  // 5. Deductions List
  let deductionsList = [];

  if (Array.isArray(slip.deductionsLineItems) && slip.deductionsLineItems.length > 0) {
    deductionsList = slip.deductionsLineItems.map(item => ({
      id: item.id,
      name: item.name + (item.details && !item.details.includes('Statutory') && !item.details.includes('Employees') ? ` (${item.details})` : ''),
      amount: Number(item.amount) || 0,
      isHeader: !!item.isHeader
    }));
  } else if (slip.deductions && typeof slip.deductions === 'object' && !comps) {
    const d = slip.deductions;
    if (d.pfEmployee > 0 || d.pf > 0) deductionsList.push({ id: 'pfEmployee', name: 'PF -Employees', amount: d.pfEmployee || d.pf });
    if (d.esiEmployee > 0 || d.esi > 0) deductionsList.push({ id: 'esiEmployee', name: 'ESIC Deduction', amount: d.esiEmployee || d.esi });
    if (d.professionalTax > 0 || d.pt > 0) deductionsList.push({ id: 'pt', name: 'Prof Tax Deduction', amount: d.professionalTax || d.pt });
    if (d.tds > 0) deductionsList.push({ id: 'tds', name: 'Income Tax', amount: d.tds });
    if (d.advanceDeduction > 0) deductionsList.push({ id: 'advance', name: 'Advance Deduction', amount: d.advanceDeduction });
    if (d.loanDeduction > 0) deductionsList.push({ id: 'loan', name: 'Loan Recovery', amount: d.loanDeduction });
    if (d.insuranceEmployee > 0 || d.insurance > 0) deductionsList.push({ id: 'insuranceEmployee', name: 'Insurance Deduction', amount: d.insuranceEmployee || d.insurance });
    if (d.lwfEmployee > 0 || d.lwf > 0) deductionsList.push({ id: 'lwf', name: 'LWF Deduction', amount: d.lwfEmployee || d.lwf });
    if (d.deductionsMap && typeof d.deductionsMap === 'object') {
      const standardDedKeys = new Set(['pf', 'pfEmployee', 'esi', 'esiEmployee', 'pt', 'professionalTax', 'tds', 'lwf', 'lwfEmployee', 'loan', 'loanDeduction', 'advance', 'advanceDeduction']);
      Object.entries(d.deductionsMap).forEach(([key, val]) => {
        const amt = Number(val) || 0;
        const compDef = effectiveSalaryComponents.find(c => c.id === key);
        const isFlexi = Boolean(compDef && (compDef.deductFromFlexi || compDef.includeInCTC));
        if (amt > 0 && !isFlexi && !standardDedKeys.has(key) && !deductionsList.some(item => item.id === key)) {
          deductionsList.push({ id: key, name: formatCompLabel(key), amount: amt });
        }
      });
    }
    if (Array.isArray(d.customDeductions)) {
      d.customDeductions.forEach(cd => {
        if (cd.amount > 0) deductionsList.push({ name: cd.name, amount: cd.amount });
      });
    }
    if (Array.isArray(d.otherDeductions)) {
      d.otherDeductions.forEach(od => {
        if (od.amount > 0) deductionsList.push({ name: od.name, amount: od.amount });
      });
    }
  } else if (slip.breakdown && Object.keys(slip.breakdown).length > 0) {
    const bd = slip.breakdown;
    deductionsList.push({ name: 'PF -Employees', amount: bd.pf || 0 });
    deductionsList.push({ name: 'ESIC Deduction', amount: bd.esi || 0 });
    deductionsList.push({ name: 'Prof Tax Deduction', amount: bd.pt || 0 });
    deductionsList.push({ name: 'Income Tax', amount: bd.tds || 0 });
    deductionsList.push({ name: 'LWF Deduction', amount: bd.lwfEmployee || bd.lwf || 0 });
    deductionsList.push({ name: 'Advance Deduction', amount: bd.advanceDeduction || 0 });
    deductionsList.push({ name: 'Insurance Deduction', amount: bd.insuranceDeduction || 0 });
  } else {
    const pfEmployeeVal = isPfEnabled ? Number(rawBreakup.pfEmployee || comps?.pfEmployee || 0) : 0;
    deductionsList.push({ name: 'PF -Employees', amount: pfEmployeeVal });

    const esiEmployeeVal = isEsiEnabled ? Number(rawBreakup.esiEmployee || comps?.esiEmployee || 0) : 0;
    deductionsList.push({ name: 'ESIC Deduction', amount: esiEmployeeVal });

    const ptVal = isPtEnabled ? Number(rawBreakup.professionalTax || comps?.pt || 0) : 0;
    deductionsList.push({ name: 'Prof Tax Deduction', amount: ptVal });

    const tdsVal = isTdsEnabled ? Number(rawBreakup.tds || comps?.tds || 0) : 0;
    deductionsList.push({ name: 'Income Tax', amount: tdsVal });

    const lwfEmpVal = Number(rawBreakup.lwfEmployee || comps?.lwfEmployee || comps?.lwf || 0);
    if (lwfEmpVal > 0) deductionsList.push({ name: 'LWF Deduction', amount: lwfEmpVal });

    const advanceVal = Number(rawBreakup.advanceDeduction || 0);
    deductionsList.push({ name: 'Advance Deduction', amount: advanceVal });

    const insuranceDedVal = Number(rawBreakup.insuranceDeduction || 0);
    if (insuranceDedVal > 0) deductionsList.push({ name: 'Insurance Deduction', amount: insuranceDedVal });
  }

  flexiBenefitsList.forEach(fb => {
    const fbLabel = String(fb.name || '').toLowerCase();
    const alreadyExists = deductionsList.some(d =>
      (d.id && d.id === fb.id) ||
      (isInsCompDef(fb) && String(d.name || '').toLowerCase().includes('insurance')) ||
      String(d.name || '').toLowerCase() === fbLabel ||
      String(d.name || '').toLowerCase() === `${fbLabel} (from flexi)`
    );
    if (fb.amount > 0 && !alreadyExists) {
      deductionsList.push({
        id: `flexi-ded-${fb.id}`,
        name: `${fb.name} (From Flexi)`,
        amount: fb.amount,
        isFlexiBenefit: true
      });
    }
  });

  // Retirals rows (paired under RETIRALS / Retirals Benefit so CTC and Net Take-Home match exact PDF layout)
  const masterEc = slip.masterEmployerContributions || {};
  const ecLineItems = Array.isArray(slip.employerContributionsLineItems) ? slip.employerContributionsLineItems : [];
  const resolveRetiralRate = (id, ecKey, fallbackVal) => {
    const lineItem = ecLineItems.find(item => item.id === id);
    if (lineItem && lineItem.rate !== undefined && lineItem.rate !== null) return Number(lineItem.rate) || 0;
    if (masterEc[ecKey] !== undefined && masterEc[ecKey] !== null) return Number(masterEc[ecKey]) || 0;
    return Number(fallbackVal) || 0;
  };

  const retiralEarnings = [];
  const retiralDeductions = [];
  const employerPFRate = isPfEnabled ? resolveRetiralRate('pfEmployer', 'pfEmployer', employerPFVal) : 0;
  if (employerPFVal > 0 || employerPFRate > 0) {
    retiralEarnings.push({ id: 'employerPF', name: 'Employer PF', rate: employerPFRate, monthly: employerPFVal, arrear: '-', total: employerPFVal });
    retiralDeductions.push({ name: 'Employer PF', amount: employerPFVal });
  }
  const employerLwfRate = resolveRetiralRate('lwfEmployer', 'lwfEmployer', employerLwfVal);
  if (employerLwfVal > 0 || employerLwfRate > 0) {
    retiralEarnings.push({ id: 'employerLWF', name: 'Employer LWF', rate: employerLwfRate, monthly: employerLwfVal, arrear: '-', total: employerLwfVal });
    retiralDeductions.push({ name: 'Employer LWF', amount: employerLwfVal });
  }
  const employerGratuityRate = resolveRetiralRate('gratuity', 'gratuity', employerGratuityVal);
  if (employerGratuityVal > 0 || employerGratuityRate > 0) {
    retiralEarnings.push({ id: 'gratuity', name: 'Gratuity', rate: employerGratuityRate, monthly: employerGratuityVal, arrear: '-', total: employerGratuityVal });
    retiralDeductions.push({ name: 'Gratuity', amount: employerGratuityVal });
  }
  const employerNpsRate = resolveRetiralRate('nps', 'nps', employerNpsVal);
  if (employerNpsVal > 0 || employerNpsRate > 0) {
    retiralEarnings.push({ id: 'nps', name: 'Employer NPS', rate: employerNpsRate, monthly: employerNpsVal, arrear: '-', total: employerNpsVal });
    retiralDeductions.push({ name: 'Employer NPS', amount: employerNpsVal });
  }

  const totalFlexiBenefits = flexiBenefitsList.reduce((acc, fb) => acc + (Number(fb.amount) || 0), 0);
  const totalFlexiBenefitsRate = flexiBenefitsList.reduce((acc, fb) => acc + (Number(fb.rate !== undefined ? fb.rate : fb.amount) || 0), 0);
  const totalRetirals = retiralEarnings.reduce((acc, r) => acc + (Number(r.monthly) || 0), 0);
  const totalRetiralsRate = retiralEarnings.reduce((acc, r) => acc + (Number(r.rate !== undefined ? r.rate : r.monthly) || 0), 0);
  const tableEarningsMonthlySum = earningsList.filter(e => !e.isHeader && !e.isFlexiBenefit).reduce((acc, curr) => acc + (Number(curr.monthly) || 0), 0);
  const tableEarningsTotalSum = earningsList.filter(e => !e.isHeader && !e.isFlexiBenefit).reduce((acc, curr) => acc + (Number(curr.total !== undefined ? curr.total : curr.monthly) || 0), 0);
  const tableEarningsRateSum = earningsList.filter(e => !e.isHeader && !e.isFlexiBenefit).reduce((acc, curr) => acc + (Number(curr.rate) || 0), 0);

  const employeeEarningsMonthly = (slip.grossSalary !== undefined && slip.grossSalary !== null && slip.grossSalary !== '')
    ? Number(slip.grossSalary)
    : ((slip.earnings?.totalEarnings !== undefined && slip.earnings?.totalEarnings !== null)
        ? Number(slip.earnings.totalEarnings)
        : tableEarningsMonthlySum);
  const employeeDeductionsTotal = (slip.totalDeductions !== undefined && slip.totalDeductions !== null)
    ? Number(slip.totalDeductions)
    : ((slip.deductions?.totalDeductions !== undefined && slip.deductions?.totalDeductions !== null)
        ? Number(slip.deductions.totalDeductions)
        : deductionsList.filter(d => !d.isHeader && !d.isFlexiBenefit).reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0));

  const computedRateTotal = Math.round((tableEarningsRateSum + totalRetiralsRate + totalFlexiBenefitsRate) * 100) / 100;
  const ctcRateTotal = computedRateTotal > 0 ? computedRateTotal : Number(slip.monthlyCTC || slip.compensation?.ctcMonthly || 0);
  const ctcMonthlyTotal = Math.round((tableEarningsMonthlySum + totalRetirals + totalFlexiBenefits) * 100) / 100;
  const ctcGrandTotal = Math.round((tableEarningsTotalSum + totalRetirals + totalFlexiBenefits) * 100) / 100;
  const totalDeductionsWithRetirals = Math.round((employeeDeductionsTotal + totalRetirals + totalFlexiBenefits) * 100) / 100;
  const totalEarningsMonthly = employeeEarningsMonthly;
  const totalDeductions = totalDeductionsWithRetirals;
  const netTakeHome = (slip.netSalary !== undefined && slip.netSalary !== null && slip.netSalary !== '')
    ? Number(slip.netSalary)
    : Math.max(0, ctcMonthlyTotal - totalDeductionsWithRetirals);

  // 7. Dynamic Financial Year Calculation for Tax Worksheet
  const periodParts = payPeriod.split(' ');
  const pYear = parseInt(periodParts[1]) || slip.year || new Date().getFullYear();
  const pMonthStr = (periodParts[0] || '').toUpperCase();
  const pMonthIdx = MONTH_NAMES.findIndex(m => m.toUpperCase() === pMonthStr);
  const pMonth = pMonthIdx !== -1 ? (pMonthIdx + 1) : (slip.month || 7);

  const fyStart = pMonth >= 4 ? pYear : pYear - 1;
  const fyEnd = fyStart + 1;
  const fyLabel = `April ${fyStart} - March ${fyEnd}`;

  // 8. Income Tax Worksheet Calculations (Matching Flance exactly)
  const tw = slip.taxWorksheet || {};
  const annualGross = tw.grossSalary || (totalEarningsMonthly * 12);
  const standardDeduction = tw.standardDeduction || (taxRegime.includes('NEW') ? 75000 : 50000);
  const pfDeduction = deductionsList.find(d => d.name.toLowerCase().includes('pf'))?.amount || 0;
  const ptDeduction = deductionsList.find(d => d.name.toLowerCase().includes('prof tax') || d.name.toLowerCase().includes('pt'))?.amount || 0;
  const annualPF = isPfEnabled ? (pfDeduction * 12) : 0;
  const annualPT = isPtEnabled ? (ptDeduction * 12) : 0;

  const decl = emp.declarations || slip.employeeSnapshot?.declarations || {};
  const epfVal = decl.epf || annualPF;
  const ppfVal = decl.ppf || 0;
  const homeLoanVal = decl.homeLoanPrincipal || 0;
  const licVal = decl.lic || 0;
  const elssVal = decl.elss || 0;
  const sec80CVal = decl.section80C || (epfVal + ppfVal + homeLoanVal + licVal + elssVal);
  const sec80CCapped = Math.min(150000, sec80CVal);
  const sec80DVal = decl.section80D || 0;
  const sec80CCDVal = decl.section80CCD1B || 0;
  const sec24bVal = decl.section24b || 0;
  const totalVIA = sec80CCapped + sec80DVal + sec80CCDVal;

  const chapterVIA = tw.chapterVIA !== undefined
    ? tw.chapterVIA
    : (totalVIA > 0 ? totalVIA : (taxRegime.includes('OLD') ? Math.min(150000, annualPF) : 0));
  const taxableIncome = tw.taxableIncome !== undefined ? tw.taxableIncome : Math.max(0, annualGross - standardDeduction - annualPT - chapterVIA);

  // Month-by-month TDS list (April to March)
  const monthsList = [
    { key: 4, name: 'April' },
    { key: 5, name: 'May' },
    { key: 6, name: 'June' },
    { key: 7, name: 'July' },
    { key: 8, name: 'August' },
    { key: 9, name: 'September' },
    { key: 10, name: 'October' },
    { key: 11, name: 'November' },
    { key: 12, name: 'December' },
    { key: 1, name: 'January' },
    { key: 2, name: 'February' },
    { key: 3, name: 'March' }
  ];
  const tdsMonths = tw.tdsMonths || {};
  const leaveBalance = Number(slip.leaveBalance || emp.leaveBalance || profile?.leaveBalance || 0).toFixed(2);

  // Dynamic earnings rows for worksheet (ensure Other, Bonus, Arrear rows exist like the exact PDF spec)
  const baseWorksheetEarnings = (tw.componentBreakdown && tw.componentBreakdown.length > 0)
    ? tw.componentBreakdown
    : earningsList.filter(e => !e.isHeader && !e.isFlexiBenefit).map(e => ({
        name: e.name,
        gross: (Number(e.monthly) || Number(e.rate) || 0) * 12,
        exempt: 0,
        taxable: (Number(e.monthly) || Number(e.rate) || 0) * 12
      }));

  const worksheetEarnings = [...baseWorksheetEarnings];
  ['Other', 'Bonus', 'Arrear'].forEach((label) => {
    if (!worksheetEarnings.some(w => String(w.name || '').toLowerCase().includes(label.toLowerCase()))) {
      worksheetEarnings.push({ name: label, gross: 0, exempt: 0, taxable: 0 });
    }
  });

  const handleDownloadPdf = () => {
    const previousTitle = document.title;
    const safeEmployeeName = String(employeeName || 'Employee').replace(/[\\/:*?"<>|]/g, ' ').trim();
    document.title = `${safeEmployeeName} payslip`;
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };
    window.addEventListener('afterprint', restoreTitle);
    window.print();
    setTimeout(restoreTitle, 1000);
  };

  const basicEarn = worksheetEarnings.find(e => e.name.toLowerCase().includes('basic'));
  const hraEarn = worksheetEarnings.find(e => e.name.toLowerCase().includes('hra') || e.name.toLowerCase().includes('house rent'));
  const basicAnnual = basicEarn ? (basicEarn.gross || (basicEarn.monthly * 12) || 0) : 0;
  const hraAnnual = hraEarn ? (hraEarn.gross || (hraEarn.monthly * 12) || 0) : 0;
  const hraCalc = tw.hra || {};

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-start justify-center z-50 p-2 sm:p-6 overflow-y-auto print:p-0 print:bg-white">
      <style type="text/css" media="print">
        {`
        @page {
          size: A4 portrait;
          margin: 0 !important;
        }
        @media print {
          html, body {
            width: 210mm !important;
            height: 297mm !important;
            max-height: 297mm !important;
            overflow: hidden !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #payslip-print-area, #payslip-print-area * {
            visibility: visible !important;
          }
          #payslip-print-area {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 210mm !important;
            height: 297mm !important;
            max-height: 297mm !important;
            overflow: hidden !important;
            padding: 5mm 7mm !important;
            margin: 0 !important;
            background: white !important;
          }
          #payslip-print-area .payslip-container {
            max-width: 100% !important;
            width: 100% !important;
            padding: 5px !important;
            font-size: 7.5px !important;
            line-height: 1.12 !important;
            box-shadow: none !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          #payslip-print-area .py-0\\.5 {
            padding-top: 1px !important;
            padding-bottom: 1px !important;
          }
          #payslip-print-area .py-1, #payslip-print-area .py-1\\.5 {
            padding-top: 2px !important;
            padding-bottom: 2px !important;
          }
        }
        `}
      </style>

      <div className="bg-white rounded-lg shadow-2xl border border-slate-300 w-full max-w-4xl my-auto sm:my-6 overflow-hidden flex flex-col print:shadow-none print:border-none print:my-0">
        
        {/* Modal Top Control Bar */}
        <div className="sticky top-0 z-20 bg-slate-900 text-white px-5 py-2.5 flex items-center justify-between shadow-md print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="text-blue-400" size={17} />
            <h3 className="text-xs sm:text-sm font-bold text-white tracking-wide">
              Official Compensation Statement — {payPeriod}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <Button
              onClick={handleDownloadPdf}
              className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3 py-1.5 flex items-center gap-1.5 cursor-pointer shadow-xs border border-blue-400/40"
            >
              <Printer size={13} />
              <span>Print / Download PDF</span>
            </Button>
            <button
              type="button"
              onClick={() => setViewingPayslip(null)}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ================= EXACT PIXEL-PERFECT EXCEL SPREADSHEET PAYSLIP (FLANCE SPEC) ================= */}
        <div className="p-3 sm:p-6 bg-slate-100/60 print:p-0 print:bg-white" id="payslip-print-area">
          <div className="payslip-container mx-auto max-w-4xl bg-white border-2 border-black p-4 sm:p-5 shadow-xs print:shadow-none print:border-2 print:border-black print:p-4 text-black font-sans text-[10px] leading-tight">
            
            {/* Header: Company Name & Address centered + Company Logo on Right Top */}
            <div className="flex items-center justify-between border-b-2 border-black pb-2">
              <div className="w-1/5" />
              <div className="w-3/5 text-center">
                <h1 className="text-sm sm:text-base font-bold tracking-tight uppercase text-black">{companyName}</h1>
                {companyAddress && (
                  <p className="text-[10px] font-medium text-black mt-0.5 leading-snug">{companyAddress}</p>
                )}
              </div>
              <div className="w-1/5 flex items-center justify-end">
                {companyLogo ? (
                  <img
                    src={companyLogo}
                    alt={companyName || 'Company Logo'}
                    className="max-h-12 max-w-[150px] object-contain"
                  />
                ) : (
                  <div className="flex items-center gap-1.5 font-bold tracking-tight text-xs text-slate-900">
                    <span className="text-blue-600 text-lg font-black leading-none">■</span>
                    <span className="font-extrabold text-slate-900">{companyName.split(' ')[0] || 'Company'}</span>
                    <span className="text-slate-600 font-semibold">{companyName.split(' ').slice(1, 3).join(' ') || ''}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Pay Slip Period Subheader */}
            <div className="text-center font-bold uppercase text-[11px] py-1.5 border-b border-black tracking-wide">
              PAY SLIP FOR THE MONTH OF {payPeriod}
            </div>

            {/* Employee Details 4-Column Box */}
            <div className="grid grid-cols-12 border-b border-black">
              {/* Col 1: Emp. Code, Name, Designation, Department, Cost Centre, DOJ */}
              <div className="col-span-4 border-r border-black p-1.5 space-y-1">
                <div className="flex"><span className="w-24 text-gray-700">Emp. Code</span><span className="font-bold">{employeeCode}</span></div>
                <div className="flex"><span className="w-24 text-gray-700">Name</span><span className="font-bold">{employeeName}</span></div>
                <div className="flex"><span className="w-24 text-gray-700">Designation</span><span className="font-bold">{designation}</span></div>
                <div className="flex"><span className="w-24 text-gray-700">Department</span><span className="font-bold">{department || '-'}</span></div>
                <div className="flex"><span className="w-24 text-gray-700">Cost Centre</span><span className="font-bold">{costCentre}</span></div>
                <div className="flex"><span className="w-24 text-gray-700">DOJ</span><span className="font-bold">{fmtDate(joiningDate)}</span></div>
              </div>

              {/* Col 2: PF UAN No., Month Days, Gender, Payable Days */}
              <div className="col-span-3 border-r border-black p-1.5 space-y-1">
                <div className="flex justify-between"><span className="text-gray-700">PF UAN No.</span><span className="font-bold">{isPfEnabled ? uanNumber : 'NA'}</span></div>
                <div className="flex justify-between mt-6"><span className="text-gray-700">Month Days</span><span className="font-bold">{Number(workingDays || 0).toFixed(2)}</span></div>
                <div className="flex justify-between"><span className="text-gray-700">Gender</span><span className="font-bold">{gender}</span></div>
                <div className="flex justify-between"><span className="text-gray-700">Payable Days</span><span className="font-bold">{Number(paidDays || 0).toFixed(2)}</span></div>
              </div>

              {/* Col 3: Location, Payment, Bank A/c, PAN, PF No., ESI No. */}
              <div className="col-span-3 border-r border-black p-1.5 space-y-1">
                <div className="flex justify-between"><span className="text-gray-700">Location</span><span className="font-bold">{location}</span></div>
                <div className="flex justify-between"><span className="text-gray-700">Payment</span><span className="font-bold">Bank Transfer</span></div>
                <div className="flex justify-between"><span className="text-gray-700">Bank A/c</span><span className="font-bold">{bankAccount || '-'}</span></div>
                <div className="flex justify-between"><span className="text-gray-700">PAN</span><span className="font-bold">{panNumber || '-'}</span></div>
                <div className="flex justify-between"><span className="text-gray-700">PF No.</span><span className="font-bold">{isPfEnabled ? pfNumber : 'NA'}</span></div>
                <div className="flex justify-between"><span className="text-gray-700">ESI No.</span><span className="font-bold">{isEsiEnabled ? esiNumber : 'NA'}</span></div>
              </div>

              {/* Col 4: Tax Regime */}
              <div className="col-span-2 p-1.5 flex items-start justify-center">
                <span className="font-bold text-[9px] uppercase tracking-wide border border-black px-1.5 py-0.5">
                  {taxRegime.includes('OLD') ? 'OLD TAX REGIME' : 'NEW TAX REGIME'}
                </span>
              </div>
            </div>

            {/* Earnings & Deductions Section Header */}
            <div className="grid grid-cols-12 border-b border-black text-center font-bold">
              <div className="col-span-7 border-r border-black py-0.5">Earnings</div>
              <div className="col-span-5 py-0.5">Deductions</div>
            </div>

            {/* Table Column Headers */}
            <div className="grid grid-cols-12 border-b border-black font-bold text-center">
              {/* Earnings Headers */}
              <div className="col-span-2 border-r border-black py-0.5 text-left px-1.5">Description</div>
              <div className="col-span-1 border-r border-black py-0.5 text-right px-1">Rate</div>
              <div className="col-span-1 border-r border-black py-0.5 text-right px-1">Monthly</div>
              <div className="col-span-1 border-r border-black py-0.5">Arrear</div>
              <div className="col-span-2 border-r border-black py-0.5 text-right px-1.5 leading-tight text-[8px] sm:text-[9px] flex items-center justify-end">
                Total Earning (Monthly)
              </div>
              {/* Deductions Headers */}
              <div className="col-span-3 border-r border-black py-0.5 text-left px-1.5">Description</div>
              <div className="col-span-2 py-0.5 text-right px-1.5">Amount</div>
            </div>

            {/* Table Rows (Aligned Line by Line) */}
            <div className="border-b border-black divide-y divide-black">
              {Array.from({ length: Math.max(earningsList.length, deductionsList.length, 3) }).map((_, idx) => {
                const earn = earningsList[idx] || null;
                const ded = deductionsList[idx] || null;

                return (
                  <div key={idx} className="grid grid-cols-12 py-0.5 items-center">
                    {/* Earnings Cells */}
                    <div className="col-span-2 border-r border-black text-left px-1.5 font-medium">{earn?.name || ''}</div>
                    <div className="col-span-1 border-r border-black text-right px-1">{earn ? fmtVal(earn.rate) : ''}</div>
                    <div className="col-span-1 border-r border-black text-right px-1">{earn ? fmtVal(earn.monthly) : ''}</div>
                    <div className="col-span-1 border-r border-black text-center">{earn?.arrear || ''}</div>
                    <div className="col-span-2 border-r border-black text-right px-1.5 font-semibold">{earn ? fmtVal(earn.total !== undefined ? earn.total : earn.monthly) : ''}</div>

                    {/* Deductions Cells */}
                    <div className="col-span-3 border-r border-black text-left px-1.5 font-medium">{ded?.name || ''}</div>
                    <div className="col-span-2 text-right px-1.5 font-semibold">{ded ? fmtVal(ded.amount) : ''}</div>
                  </div>
                );
              })}

              {/* RETIRALS / Retirals Benefit section */}
              {retiralEarnings.length > 0 && (
                <>
                  <div className="grid grid-cols-12 font-bold bg-gray-50 py-0.5">
                    <div className="col-span-7 border-r border-black px-1.5 uppercase tracking-wider">RETIRALS</div>
                    <div className="col-span-5 px-1.5">Retirals Benefit</div>
                  </div>
                  {retiralEarnings.map((re, rIdx) => {
                    const rd = retiralDeductions[rIdx] || null;
                    return (
                      <div key={`ret-${rIdx}`} className="grid grid-cols-12 py-0.5 items-center">
                        <div className="col-span-2 border-r border-black text-left px-1.5 font-medium">{re.name}</div>
                        <div className="col-span-1 border-r border-black text-right px-1">{fmtVal(re.rate)}</div>
                        <div className="col-span-1 border-r border-black text-right px-1">{fmtVal(re.monthly)}</div>
                        <div className="col-span-1 border-r border-black text-center">{re.arrear}</div>
                        <div className="col-span-2 border-r border-black text-right px-1.5 font-semibold">{fmtVal(re.total)}</div>
                        <div className="col-span-3 border-r border-black text-left px-1.5 font-medium">{rd?.name || ''}</div>
                        <div className="col-span-2 text-right px-1.5 font-semibold">{rd ? fmtVal(rd.amount) : ''}</div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            {/* CTC / Total Deduction Row */}
            <div className="grid grid-cols-12 border-b border-black font-bold py-0.5 bg-gray-50 items-center">
              <div className="col-span-2 border-r border-black text-left px-1.5">CTC</div>
              <div className="col-span-1 border-r border-black text-right px-1">{fmtVal(ctcRateTotal)}</div>
              <div className="col-span-1 border-r border-black text-right px-1">{fmtVal(ctcMonthlyTotal)}</div>
              <div className="col-span-1 border-r border-black text-center">-</div>
              <div className="col-span-2 border-r border-black text-right px-1.5 font-black">{fmtVal(ctcGrandTotal)}</div>
              <div className="col-span-3 border-r border-black text-left px-1.5">Total Deduction</div>
              <div className="col-span-2 text-right px-1.5 font-black">{fmtVal(totalDeductions)}</div>
            </div>

            {/* Net Take Home Bar */}
            <div className="grid grid-cols-12 font-bold border-b border-black py-1 bg-white">
              <div className="col-span-7" />
              <div className="col-span-3 text-left px-1.5 uppercase tracking-wider">NET TAKE HOME FOR THE MONTH</div>
              <div className="col-span-2 text-right px-1.5 text-xs font-black">{fmtVal(netTakeHome)}</div>
            </div>

            {/* ----------------- INCOME TAX WORKSHEET (DARK BLUE BAR #0f2d59) ----------------- */}
            <div className="border-b border-black text-center font-bold py-1 bg-[#0f2d59] text-white uppercase tracking-wider text-[10px]">
              Income Tax Worksheet for the period {fyLabel}
            </div>

            {/* 3-Section Tax Grid */}
            <div className="grid grid-cols-12 border-b border-black text-[9px] leading-tight">
              
              {/* Section 1: Income Breakdown & Deductions Table (Col 1 to 5) */}
              <div className="col-span-5 border-r border-black">
                <div className="grid grid-cols-12 border-b border-black font-bold text-center bg-gray-50 py-0.5">
                  <div className="col-span-5 border-r border-black text-left px-1">Description</div>
                  <div className="col-span-2 border-r border-black text-right px-1">Gross</div>
                  <div className="col-span-2 border-r border-black text-center">Exempt</div>
                  <div className="col-span-3 text-right px-1">Taxable</div>
                </div>
                <div className="divide-y divide-gray-200">
                  {worksheetEarnings.map((row, i) => (
                    <div key={i} className="grid grid-cols-12 py-0.5">
                      <div className="col-span-5 border-r border-black px-1 font-medium">{row.name}</div>
                      <div className="col-span-2 border-r border-black text-right px-1">{fmtVal(row.gross)}</div>
                      <div className="col-span-2 border-r border-black text-center text-gray-500">{row.exempt ? fmtVal(row.exempt) : '-'}</div>
                      <div className="col-span-3 text-right px-1">{fmtVal(row.taxable || row.gross)}</div>
                    </div>
                  ))}
                  <div className="grid grid-cols-12 py-0.5 border-t border-black font-bold bg-gray-50">
                    <div className="col-span-5 border-r border-black px-1">Gross Salary</div>
                    <div className="col-span-2 border-r border-black text-right px-1">{fmtVal(annualGross)}</div>
                    <div className="col-span-2 border-r border-black text-center">-</div>
                    <div className="col-span-3 text-right px-1 font-bold">{fmtVal(annualGross)}</div>
                  </div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Deduction - Income from House Property (Intt)</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1 font-medium">Standard Deduction</div><div className="col-span-3 text-right px-1">{fmtVal(standardDeduction)}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Previous Employer Professional Tax</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Professional Tax</div><div className="col-span-3 text-right px-1">{isPtEnabled ? fmtVal(annualPT) : '-'}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Under Chapter VI-A</div><div className="col-span-3 text-right px-1">{fmtVal(chapterVIA)}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Any Other Income</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5 font-bold bg-gray-50 border-t border-black"><div className="col-span-9 border-r border-black px-1">Taxable Income</div><div className="col-span-3 text-right px-1">{fmtVal(taxableIncome)}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Total Tax</div><div className="col-span-3 text-center">{tw.totalTax ? fmtVal(tw.totalTax) : '-'}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Tax Rebate</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Surcharge</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Tax Due</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Educational Cess</div><div className="col-span-3 text-right px-1">{tw.cess ? fmtVal(tw.cess) : '-'}</div></div>
                  <div className="grid grid-cols-12 py-0.5 font-bold"><div className="col-span-9 border-r border-black px-1">Net Tax</div><div className="col-span-3 text-center">{tw.netTax ? fmtVal(tw.netTax) : '-'}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Tax deducted (Previous Employer)</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Tax Deducted Till date</div><div className="col-span-3 text-center">{tw.taxDeductedTillDate ? fmtVal(tw.taxDeductedTillDate) : '-'}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Tax to be Deducted</div><div className="col-span-3 text-center">{tw.taxToDeducted ? fmtVal(tw.taxToDeducted) : '-'}</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Tax/ Month</div><div className="col-span-3 text-right px-1">-</div></div>
                  <div className="grid grid-cols-12 py-0.5"><div className="col-span-9 border-r border-black px-1">Tax on Non-Recurring Earnings</div><div className="col-span-3 text-center">-</div></div>
                  <div className="grid grid-cols-12 py-0.5 font-bold"><div className="col-span-9 border-r border-black px-1">Tax Deduction for this month</div><div className="col-span-3 text-right px-1 text-amber-900">{tw.taxDeductionThisMonth ? fmtVal(tw.taxDeductionThisMonth) : '-'}</div></div>
                </div>
              </div>

              {/* Section 2: Deduction Under Chapter VI-A (Col 6 to 9) */}
              <div className="col-span-4 border-r border-black flex flex-col justify-between">
                <div>
                  <div className="border-b border-black font-bold text-center py-0.5 bg-gray-50">
                    Deduction Under Chapter VI-A
                  </div>
                  <div className="border-b border-black font-bold px-1.5 py-0.5 bg-gray-100">
                    Investments u/s 80C
                  </div>
                  <div className="divide-y divide-gray-200">
                    <div className="flex justify-between px-1.5 py-0.5"><span>Provident Fund</span><span>{fmtVal(epfVal, false) || '0.00'}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>Public Provident Fund</span><span>{fmtVal(ppfVal)}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>Principal - Housing Loan</span><span>{fmtVal(homeLoanVal)}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>Life Insurance Premium</span><span>{fmtVal(licVal)}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>Mutual Fund</span><span>{fmtVal(elssVal)}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>Atal Pension Yojna</span><span>-</span></div>
                    <div className="flex justify-between px-1.5 py-0.5 font-bold border-t border-black bg-gray-50"><span>Total of Investment u/s 80C</span><span>{fmtVal(sec80CVal, false) || '0.00'}</span></div>
                  </div>

                  <div className="border-t border-black divide-y divide-gray-200">
                    <div className="flex justify-between px-1.5 py-0.5"><span>U/S 80C</span><span>{fmtVal(sec80CCapped || annualPF)}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>U/S 80D</span><span>{fmtVal(sec80DVal)}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>U/S 80CCD</span><span>{fmtVal(sec80CCDVal)}</span></div>
                    <div className="flex justify-between px-1.5 py-0.5"><span>U/S 80 G</span><span>-</span></div>
                  </div>
                </div>

                <div className="border-t border-black divide-y divide-gray-200 bg-gray-50">
                  <div className="flex justify-between px-1.5 py-0.5 font-bold"><span>Total of Ded Under Chapter</span><span>{fmtVal(totalVIA || annualPF)}</span></div>
                  <div className="flex justify-between px-1.5 py-0.5"><span>Interest on Housing Loan</span><span>{fmtVal(sec24bVal)}</span></div>
                  <div className="flex justify-between px-1.5 py-0.5"><span>Max Allowed</span><span>-</span></div>
                </div>
              </div>

              {/* Section 3: Tax Deducted Details & Leave Balance (Col 10 to 12) */}
              <div className="col-span-3 flex flex-col justify-between">
                <div>
                  <div className="border-b border-black font-bold text-center py-0.5 bg-gray-50">
                    Tax Deducted Details
                  </div>
                  <div className="grid grid-cols-12 border-b border-black font-bold px-1.5 py-0.5 bg-gray-100 text-center">
                    <div className="col-span-6 text-left">Month</div>
                    <div className="col-span-6 text-right">Amount</div>
                  </div>
                  <div className="divide-y divide-gray-200">
                    {monthsList.map((m, i) => (
                      <div key={i} className="grid grid-cols-12 px-1.5 py-0.5">
                        <div className="col-span-6 text-left">{m.name}</div>
                        <div className="col-span-6 text-right font-medium">{fmtVal(tdsMonths[m.key] || 0)}</div>
                      </div>
                    ))}
                    <div className="grid grid-cols-12 px-1.5 py-0.5 font-bold border-t border-black bg-gray-50">
                      <div className="col-span-6 text-left">Total</div>
                      <div className="col-span-6 text-right">{fmtVal(Object.values(tdsMonths).reduce((a, b) => a + (Number(b) || 0), 0))}</div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-black p-1.5 bg-gray-50">
                  <div className="flex justify-between font-bold text-[9px]">
                    <span>LEAVE BALANCE AS ON MONTH END</span>
                    <span>{leaveBalance}</span>
                  </div>
                </div>
              </div>

            </div>

            {/* HRA Calculation Table */}
            <div className="border-b border-black">
              <div className="font-bold px-1.5 py-0.5 bg-gray-100 border-b border-black">
                HRA Calculation
              </div>
              <div className="grid grid-cols-12 text-center font-bold border-b border-black text-[9px] py-0.5 bg-gray-50">
                <div className="col-span-1 border-r border-black">From</div>
                <div className="col-span-1 border-r border-black">To</div>
                <div className="col-span-2 border-r border-black">Rent Paid</div>
                <div className="col-span-2 border-r border-black">Actual HRA</div>
                <div className="col-span-2 border-r border-black">40/50% of Basic</div>
                <div className="col-span-2 border-r border-black">Rent - 10% of Basic</div>
                <div className="col-span-2">Exempt HRA</div>
              </div>
              <div className="grid grid-cols-12 text-center text-[9px] py-0.5 border-b border-black">
                <div className="col-span-1 border-r border-black">April</div>
                <div className="col-span-1 border-r border-black">March</div>
                <div className="col-span-2 border-r border-black">{fmtVal(hraCalc.rentPaid)}</div>
                <div className="col-span-2 border-r border-black">{fmtVal(hraCalc.actualHRA || hraAnnual)}</div>
                <div className="col-span-2 border-r border-black">{fmtVal(hraCalc.basicPercent || (basicAnnual * 0.4))}</div>
                <div className="col-span-2 border-r border-black">{fmtVal(hraCalc.rentMinusBasic10)}</div>
                <div className="col-span-2 font-bold bg-gray-50">{fmtVal(hraCalc.exemptHRA !== undefined && hraCalc.exemptHRA !== null ? hraCalc.exemptHRA : hraAnnual)}</div>
              </div>
              <div className="grid grid-cols-12 text-center text-[9px] py-0.5 font-bold bg-gray-50">
                <div className="col-span-2 border-r border-black text-center font-bold">Total</div>
                <div className="col-span-10 text-center">{fmtVal(hraCalc.exemptHRA !== undefined && hraCalc.exemptHRA !== null ? hraCalc.exemptHRA : hraAnnual)}</div>
              </div>
            </div>

            {/* Computer Generated Footer Banner */}
            <div className="bg-[#0f2d59] text-white text-center font-bold text-[9px] py-1 mt-1 tracking-wider uppercase">
              THIS IS COMPUTER GENERATED PAY SLIP - SIGNATURE NOT REQUIRED.
            </div>

          </div>
        </div>

        {/* Modal Bottom Actions */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-2.5 flex justify-end space-x-3 print:hidden">
          <Button variant="ghost" onClick={() => setViewingPayslip(null)} className="text-xs">
            Close
          </Button>
          <Button
            onClick={handleDownloadPdf}
            className="bg-blue-600 hover:bg-blue-700 text-white text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={14} />
            <span>Print Official Payslip</span>
          </Button>
        </div>

      </div>
    </div>
  );
};

export default PayslipModal;
