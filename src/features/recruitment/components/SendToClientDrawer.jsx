import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X, Send, Loader2, Paperclip, Eye, Edit3, GripVertical,
  Plus, Trash2, RotateCcw, Table, UploadCloud, FileText,
  FileSpreadsheet, CheckSquare, Square
} from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB
const COLUMNS_STORAGE_KEY = 'ats_client_submission_columns_v1';

const loadSavedColumnConfig = () => {
  const defaultMap = {};
  AVAILABLE_COLUMNS.forEach((c) => { defaultMap[c.key] = Boolean(c.isDefault); });
  try {
    const raw = localStorage.getItem(COLUMNS_STORAGE_KEY);
    if (!raw) return { columns: AVAILABLE_COLUMNS, selectedColumnsMap: defaultMap };
    const parsed = JSON.parse(raw);
    const savedCols = Array.isArray(parsed?.columns) ? parsed.columns : [];
    const baseKeys = new Set(AVAILABLE_COLUMNS.map((c) => c.key));
    const mergedCols = savedCols.filter((c) => c?.key && (baseKeys.has(c.key) || c.isCustom));
    AVAILABLE_COLUMNS.forEach((c) => {
      if (!mergedCols.some((m) => m.key === c.key)) mergedCols.push(c);
    });
    const mergedMap = { ...defaultMap, ...(parsed?.selectedColumnsMap || {}) };
    return { columns: mergedCols.length ? mergedCols : AVAILABLE_COLUMNS, selectedColumnsMap: mergedMap };
  } catch {
    return { columns: AVAILABLE_COLUMNS, selectedColumnsMap: defaultMap };
  }
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EmailChipInput = ({ value = '', onChange, placeholder = 'Type email and press Enter' }) => {
  const [draft, setDraft] = useState('');
  const emails = useMemo(
    () => String(value || '').split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean),
    [value]
  );

  const commitDraft = (rawText = draft, warnInvalid = false) => {
    const tokens = String(rawText || '').split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
    if (!tokens.length) return;
    const valid = tokens.filter((t) => EMAIL_RE.test(t));
    if (warnInvalid && valid.length < tokens.length) {
      toast.error('Please enter a valid email address');
      if (!valid.length) return;
    }
    const next = [...emails];
    valid.forEach((email) => {
      if (!next.some((e) => e.toLowerCase() === email.toLowerCase())) next.push(email);
    });
    onChange(next.join(', '));
    setDraft('');
  };

  const removeEmail = (idx) => {
    onChange(emails.filter((_, i) => i !== idx).join(', '));
  };

  return (
    <div className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 bg-white flex flex-wrap items-center gap-1.5 focus-within:ring-2 focus-within:ring-indigo-100 focus-within:border-indigo-400">
      {emails.map((email, idx) => (
        <span key={email} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-medium">
          {email}
          <button type="button" onClick={() => removeEmail(idx)} className="text-indigo-500 hover:text-rose-600">
            <X size={11} />
          </button>
        </span>
      ))}
      <input
        type="text"
        value={draft}
        onChange={(e) => {
          const val = e.target.value;
          if (/[,;\s]$/.test(val) && val.trim()) {
            commitDraft(val, false);
          } else {
            setDraft(val);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            commitDraft(draft, true);
          } else if (e.key === 'Backspace' && !draft && emails.length) {
            removeEmail(emails.length - 1);
          }
        }}
        onBlur={() => { if (draft.trim()) commitDraft(draft, false); }}
        placeholder={emails.length ? 'Add another email...' : placeholder}
        className="flex-1 min-w-[160px] bg-transparent outline-none text-xs py-0.5 text-slate-800 placeholder:text-slate-400"
      />
    </div>
  );
};

const AVAILABLE_COLUMNS = [
  { key: 'candidateName', label: 'Candidate Name', isDefault: true },
  { key: 'totalExperience', label: 'Total Experience', isDefault: true },
  { key: 'currentCTC', label: 'Current CTC', isDefault: true },
  { key: 'expectedCTC', label: 'Expected CTC', isDefault: true },
  { key: 'noticePeriod', label: 'Notice Period', isDefault: true },
  { key: 'currentLocation', label: 'Current Location', isDefault: true },
  { key: 'preferredLocation', label: 'Preferred Location', isDefault: true },
  { key: 'relevantExperience', label: 'Relevant Experience', isDefault: false },
  { key: 'currentCompany', label: 'Current Employer', isDefault: false },
  { key: 'primarySkills', label: 'Primary Skills', isDefault: false },
  { key: 'email', label: 'Candidate Email', isDefault: false },
  { key: 'phone', label: 'Candidate Phone', isDefault: false },
  { key: 'billingRate', label: 'Rate Card / Billing Rate', isDefault: false },
  { key: 'proposedCTC', label: 'Proposed CTC', isDefault: false },
  { key: 'candidateAvailability', label: 'Availability', isDefault: false },
  { key: 'additionalClientInfo', label: 'Client Info / Notes', isDefault: false },
  { key: 'submissionComment', label: 'Submission Comments', isDefault: false }
];

const formatFileSize = (bytes = 0) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / (k ** i)).toFixed(2))} ${sizes[i]}`;
};

const formatCandidateCellValue = (cand, key) => {
  if (!cand) return '';
  switch (key) {
    case 'candidateName':
      return cand.candidateName || '';
    case 'totalExperience':
      return cand.totalExperience !== undefined && cand.totalExperience !== null && cand.totalExperience !== ''
        ? `${cand.totalExperience} Yrs`
        : '';
    case 'relevantExperience':
      return cand.relevantExperience !== undefined && cand.relevantExperience !== null && cand.relevantExperience !== ''
        ? `${cand.relevantExperience} Yrs`
        : '';
    case 'currentCTC':
      return cand.currentCTC || '';
    case 'expectedCTC':
      return cand.expectedCTC || '';
    case 'proposedCTC':
      return cand.proposedCTC || cand.expectedCTC || '';
    case 'billingRate':
      return cand.billingRate ? `${cand.billingRate} (${cand.rateCardType || 'Monthly'})` : '';
    case 'noticePeriod':
      return cand.noticePeriodConfirmed || cand.noticePeriod || '';
    case 'candidateAvailability':
      return cand.candidateAvailability || cand.noticePeriodConfirmed || cand.noticePeriod || '';
    case 'currentLocation':
      return cand.currentLocation || '';
    case 'preferredLocation':
      return cand.preferredLocation || '';
    case 'currentCompany':
      return cand.currentCompany || '';
    case 'primarySkills':
      return Array.isArray(cand.primarySkills) ? cand.primarySkills.join(', ') : (cand.primarySkills || '');
    case 'email':
      return cand.email || '';
    case 'phone':
      return cand.phone || '';
    case 'additionalClientInfo':
      return cand.additionalClientInfo || '';
    case 'submissionComment':
      return cand.submissionComment || '';
    default:
      return cand[key] !== undefined && cand[key] !== null ? String(cand[key]) : '';
  }
};

const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => {
    const result = String(reader.result || '');
    const idx = result.indexOf(',');
    resolve(idx >= 0 ? result.slice(idx + 1) : result);
  };
  reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
  reader.readAsDataURL(file);
});

export default function SendToClientDrawer({ isOpen, onClose, position, selectedCandidateIds = [], onSubmitted }) {
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [step, setStep] = useState('edit'); // edit | review
  const [bucketCode, setBucketCode] = useState('');
  const [clientName, setClientName] = useState('');
  const channel = 'both';
  const [toInput, setToInput] = useState('');
  const [ccInput, setCcInput] = useState('');
  const [bccInput, setBccInput] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [footerMessage, setFooterMessage] = useState('');
  const [submissionComments, setSubmissionComments] = useState('');
  const [templateKey, setTemplateKey] = useState('talentcio_standard');
  const [templates, setTemplates] = useState([]);
  const [includeZipBundle] = useState(false);
  const [includeExcelSummary, setIncludeExcelSummary] = useState(true);
  const [includePdfSummary] = useState(false);
  const [attachingResumes, setAttachingResumes] = useState(false);
  const [candidates, setCandidates] = useState([]);

  // Column configurator & inline editable table state (persisted across all requisitions)
  const [columns, setColumns] = useState(() => loadSavedColumnConfig().columns);
  const [selectedColumnsMap, setSelectedColumnsMap] = useState(() => loadSavedColumnConfig().selectedColumnsMap);

  useEffect(() => {
    try {
      localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify({ columns, selectedColumnsMap }));
    } catch {
      // ignore storage quota errors
    }
  }, [columns, selectedColumnsMap]);
  const [newColumnLabel, setNewColumnLabel] = useState('');
  const [draggedColumnKey, setDraggedColumnKey] = useState(null);
  const [dragOverColumnKey, setDragOverColumnKey] = useState(null);
  const [editedCellValues, setEditedCellValues] = useState({});

  // Multiple custom attachments
  const [customFiles, setCustomFiles] = useState([]);
  const fileInputRef = useRef(null);

  // Sender Email Account selector
  const [senderOptions, setSenderOptions] = useState([{ _id: 'platform', label: 'TalentCIO Platform (Default)' }]);
  const [selectedEmailAccountId, setSelectedEmailAccountId] = useState('platform');

  const selectedIdsKey = JSON.stringify(selectedCandidateIds);

  useEffect(() => {
    if (!isOpen || !position?._id) return;
    const loadPrep = async () => {
      setLoading(true);
      setStep('edit');
      setEditedCellValues({});
      setCustomFiles([]);
      setFooterMessage('');
      try {
        const res = await recruitmentApi.prepareClientSubmission(position._id, selectedCandidateIds);
        setBucketCode(res.bucketCode || '');
        setClientName(res.client?.companyName || res.client?.name || position.clientName || 'Client');
        setToInput('');
        setCcInput('');
        setBccInput('');
        setTemplates(res.templates || []);
        setCandidates(res.candidates || []);
        setEmailSubject(`Shortlisted Candidates – ${position.title} (${res.bucketCode || position.positionCode})`);
        setEmailMessage(
          `Dear Team,\n\nPlease find attached the profile details of ${(res.candidates || []).length} shortlisted candidate(s) for the ${position.title} position (${res.bucketCode || position.positionCode}).\n\nKindly review and let us know your feedback or interview availability.`
        );

        const options = Array.isArray(res.senderOptions) && res.senderOptions.length
          ? res.senderOptions
          : [{ _id: 'platform', label: 'TalentCIO Platform (Default)' }];
        setSenderOptions(options);
        const defaultId = options.some((o) => o._id === String(res.defaultEmailAccountId || ''))
          ? String(res.defaultEmailAccountId)
          : (options[0]?._id || 'platform');
        setSelectedEmailAccountId(defaultId);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load approved candidates for client submission');
      } finally {
        setLoading(false);
      }
    };
    loadPrep();
  }, [isOpen, position?._id, selectedIdsKey]);

  const selectedColumnsList = useMemo(
    () => columns.filter((col) => selectedColumnsMap[col.key]),
    [columns, selectedColumnsMap]
  );

  const hasEditedCells = useMemo(
    () => Object.values(editedCellValues).some((fields) => fields && Object.keys(fields).length > 0),
    [editedCellValues]
  );

  const totalCustomBytes = useMemo(
    () => customFiles.reduce((sum, f) => sum + (f.size || 0), 0),
    [customFiles]
  );

  if (!isOpen) return null;

  const getCandKey = (cand, idx) => String(cand.candidateId || cand._id || idx);

  const getCellInputValue = (cand, idx, colKey) => {
    const cid = getCandKey(cand, idx);
    const edits = editedCellValues[cid];
    if (edits && Object.prototype.hasOwnProperty.call(edits, colKey)) {
      return edits[colKey];
    }
    return formatCandidateCellValue(cand, colKey);
  };

  const getCellDisplayValue = (cand, idx, colKey) => {
    const val = String(getCellInputValue(cand, idx, colKey) ?? '').trim();
    return val || '—';
  };

  const handleCellChange = (cand, idx, colKey, value) => {
    const cid = getCandKey(cand, idx);
    setEditedCellValues((prev) => ({
      ...prev,
      [cid]: {
        ...(prev[cid] || {}),
        [colKey]: value
      }
    }));
  };

  const toggleColumn = (key) => {
    setSelectedColumnsMap((prev) => {
      if (prev[key] && selectedColumnsList.length <= 1) {
        toast.error('At least 1 column must remain visible in the table');
        return prev;
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const selectAllColumns = () => {
    const next = {};
    columns.forEach((c) => { next[c.key] = true; });
    setSelectedColumnsMap(next);
  };

  const resetColumnsToDefault = () => {
    const customCols = columns.filter((c) => c.isCustom);
    const resetOrder = [...AVAILABLE_COLUMNS, ...customCols];
    const next = {};
    resetOrder.forEach((c) => { next[c.key] = Boolean(c.isDefault); });
    setColumns(resetOrder);
    setSelectedColumnsMap(next);
  };

  const reorderColumn = (sourceKey, targetKey) => {
    if (!sourceKey || !targetKey || sourceKey === targetKey) return;
    setColumns((prev) => {
      const fromIndex = prev.findIndex((c) => c.key === sourceKey);
      const toIndex = prev.findIndex((c) => c.key === targetKey);
      if (fromIndex < 0 || toIndex < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const getColumnDragProps = (colKey) => ({
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', colKey);
      setDraggedColumnKey(colKey);
    },
    onDragOver: (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dragOverColumnKey !== colKey) setDragOverColumnKey(colKey);
    },
    onDragLeave: () => {
      if (dragOverColumnKey === colKey) setDragOverColumnKey(null);
    },
    onDrop: (e) => {
      e.preventDefault();
      const sourceKey = draggedColumnKey || e.dataTransfer.getData('text/plain');
      reorderColumn(sourceKey, colKey);
      setDraggedColumnKey(null);
      setDragOverColumnKey(null);
    },
    onDragEnd: () => {
      setDraggedColumnKey(null);
      setDragOverColumnKey(null);
    }
  });

  const handleAddCustomColumn = () => {
    const label = newColumnLabel.trim();
    if (!label) {
      toast.error('Please enter a column name');
      return;
    }
    const existing = columns.find((col) => col.label.trim().toLowerCase() === label.toLowerCase());
    if (existing) {
      setSelectedColumnsMap((prev) => ({ ...prev, [existing.key]: true }));
      setNewColumnLabel('');
      toast.success(`"${existing.label}" is already available and has been enabled`);
      return;
    }
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'column';
    const key = `custom_${slug}_${Date.now()}`;
    const newCol = { key, label, isDefault: false, isCustom: true };

    setColumns((prev) => {
      let insertAt = -1;
      prev.forEach((col, i) => {
        if (selectedColumnsMap[col.key]) insertAt = i;
      });
      const next = [...prev];
      next.splice(insertAt + 1, 0, newCol);
      return next;
    });
    setSelectedColumnsMap((prev) => ({ ...prev, [key]: true }));
    setNewColumnLabel('');
  };

  const handleRemoveCustomColumn = (key) => {
    setColumns((prev) => prev.filter((col) => col.key !== key));
    setSelectedColumnsMap((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const addFilesToCustomFiles = (picked = []) => {
    if (!picked.length) return;
    setCustomFiles((prev) => {
      const existingNames = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const unique = picked.filter((f) => !existingNames.has(`${f.name}-${f.size}`));
      const combined = [...prev, ...unique];
      const total = combined.reduce((sum, f) => sum + f.size, 0);
      if (total > MAX_ATTACHMENT_BYTES) {
        toast.error('Total custom attachments cannot exceed 25 MB');
        return prev;
      }
      return combined;
    });
  };

  const handleAttachFiles = (e) => {
    addFilesToCustomFiles(Array.from(e.target.files || []));
    e.target.value = '';
  };

  const fetchCandidateResumeFile = async (cand) => {
    const id = cand.candidateId || cand._id;
    const resp = await recruitmentApi.fetchResumePreviewBlob(id);
    const contentType = String(resp.headers?.['content-type'] || 'application/pdf').toLowerCase();
    const rawName = String(cand.resumeFileName || cand.resumeUrl || '').split('?')[0];
    const extMatch = rawName.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : (contentType.includes('wordprocessingml') ? 'docx' : 'pdf');
    const safeName = (cand.candidateName || 'Candidate').replace(/[^a-zA-Z0-9]/g, '_');
    return new File([resp.data], `${safeName}_Resume.${ext}`, { type: contentType });
  };

  const handleAttachAllCandidateResumes = async () => {
    const withResume = candidates.filter((c) => Boolean(c.resumeUrl));
    if (!withResume.length) {
      toast.error('None of the selected candidates have uploaded resumes.');
      return;
    }
    setAttachingResumes(true);
    try {
      const files = [];
      for (const cand of withResume) {
        try {
          files.push(await fetchCandidateResumeFile(cand));
        } catch (err) {
          console.warn(`Could not download resume for ${cand.candidateName}:`, err);
        }
      }
      if (files.length) {
        addFilesToCustomFiles(files);
        toast.success(`Attached ${files.length} candidate resume${files.length > 1 ? 's' : ''}`);
      } else {
        toast.error('Failed to download resumes from storage.');
      }
    } finally {
      setAttachingResumes(false);
    }
  };

  const handleAttachSingleResume = async (cand) => {
    if (!cand?.resumeUrl) {
      toast.error(`No resume uploaded for ${cand?.candidateName || 'candidate'}`);
      return;
    }
    try {
      const fileObj = await fetchCandidateResumeFile(cand);
      addFilesToCustomFiles([fileObj]);
      toast.success(`Attached resume: ${fileObj.name}`);
    } catch {
      toast.error(`Failed to download resume for ${cand.candidateName}`);
    }
  };

  const removeAttachedFile = (idx) => {
    setCustomFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const parseEmails = (raw) => String(raw || '')
    .split(/[,;\s]+/)
    .map((e) => e.trim())
    .filter((e) => e.includes('@'));

  const handleTemplateSelect = (key) => {
    setTemplateKey(key);
    const tpl = templates.find((t) => t.key === key);
    if (tpl) {
      if (tpl.subjectTemplate) setEmailSubject(tpl.subjectTemplate.replace('{{position}}', position.title));
      if (tpl.introText) setEmailMessage(tpl.introText);
    }
  };

  const handleSend = async () => {
    const toEmails = parseEmails(toInput);
    if ((channel === 'email' || channel === 'both') && toEmails.length === 0) {
      toast.error('Please enter at least one valid recipient email (To)');
      return;
    }
    if (!clientName.trim()) {
      toast.error('Client Name is required');
      return;
    }

    setSending(true);
    try {
      const encodedAttachments = await Promise.all(
        customFiles.map(async (file) => ({
          filename: file.name,
          contentType: file.type || 'application/octet-stream',
          contentBase64: await fileToBase64(file)
        }))
      );

      const enrichedCandidates = candidates.map((cand, idx) => {
        const tableValues = {};
        selectedColumnsList.forEach((col) => {
          tableValues[col.key] = getCellDisplayValue(cand, idx, col.key);
        });
        const cid = getCandKey(cand, idx);
        const edits = editedCellValues[cid] || {};
        return {
          ...cand,
          ...edits,
          tableValues
        };
      });

      const resolvedClientName = clientName.trim() || position?.clientName || 'Client';
      const res = await recruitmentApi.sendToClient(position._id, {
        clientId: position.clientId || null,
        clientName: resolvedClientName,
        channel,
        templateKey,
        emailAccountId: selectedEmailAccountId,
        toEmails,
        ccEmails: parseEmails(ccInput),
        bccEmails: parseEmails(bccInput),
        emailSubject,
        emailMessage,
        footerMessage,
        submissionComments,
        includeZipBundle,
        includeExcelSummary,
        includePdfSummary,
        selectedColumns: selectedColumnsList.map((c) => ({ key: c.key, label: c.label })),
        customAttachments: encodedAttachments,
        candidates: enrichedCandidates
      });

      toast.success(`Submitted ${candidates.length} candidate(s) to ${clientName}! Status updated to Submitted to Client.`);
      if (onSubmitted) onSubmitted(res);
      onClose();
    } catch (err) {
      console.error('[sendToClient]', err?.response?.status, err?.response?.data || err?.message);
      toast.error(err.response?.data?.message || err.message || 'Failed to send candidates to client');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-6xl bg-white h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-indigo-950 to-indigo-700 text-white shrink-0">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Send size={15} /> Share Candidates with Client
            </h2>
            <p className="text-[11px] text-indigo-100">
              {position?.title} ({bucketCode || position?.positionCode}) • {candidates.length} Approved Candidate(s) Pre-Populated from Database
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-indigo-100 hover:bg-white/10">
            <X size={17} />
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center text-slate-500 text-xs gap-2">
            <Loader2 size={16} className="animate-spin text-indigo-600" /> Loading pre-populated candidate profiles...
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/60">
            {/* Stepper */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep('edit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                  step === 'edit' ? 'bg-indigo-50 text-indigo-700 border-indigo-300' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <Edit3 size={12} /> 1. Configure Table, Columns & Email
              </button>
              <button
                type="button"
                onClick={() => setStep('review')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border ${
                  step === 'review' ? 'bg-indigo-50 text-indigo-700 border-indigo-300' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                <Eye size={12} /> 2. Review Complete Submission
              </button>
            </div>

            {step === 'edit' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* LEFT 4 COLS: Column Configurator, Position Reordering & Custom Column Adder */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="text-xs font-bold text-slate-900">Table Columns ({selectedColumnsList.length}/{columns.length})</h3>
                      <p className="text-[10px] text-slate-400">Toggle columns or drag to set order</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <button type="button" onClick={selectAllColumns} className="font-semibold text-indigo-600 hover:underline">All</button>
                      <span className="text-slate-300">|</span>
                      <button type="button" onClick={resetColumnsToDefault} className="font-semibold text-slate-500 hover:underline">Reset</button>
                    </div>
                  </div>

                  {/* Manual Add Custom Column */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newColumnLabel}
                      onChange={(e) => setNewColumnLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomColumn();
                        }
                      }}
                      placeholder="Add custom column (e.g. Remark)..."
                      className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomColumn}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold shrink-0"
                    >
                      <Plus size={12} /> Add
                    </button>
                  </div>

                  {/* Draggable Column Checklist */}
                  <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-0.5">
                    {columns.map((col) => {
                      const isChecked = Boolean(selectedColumnsMap[col.key]);
                      const isDragging = draggedColumnKey === col.key;
                      const isDragOver = dragOverColumnKey === col.key && draggedColumnKey !== col.key;
                      return (
                        <div
                          key={col.key}
                          {...getColumnDragProps(col.key)}
                          onClick={() => toggleColumn(col.key)}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border cursor-pointer select-none transition ${
                            isDragging
                              ? 'opacity-45 border-indigo-400 bg-indigo-50'
                              : isDragOver
                                ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-400'
                                : isChecked
                                  ? 'border-indigo-200 bg-indigo-50/30 hover:bg-indigo-50/60'
                                  : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-slate-300 hover:text-slate-600 cursor-grab active:cursor-grabbing shrink-0" title="Drag to reorder">
                              <GripVertical size={13} />
                            </span>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 shrink-0"
                            />
                            <span className="text-[11px] font-semibold text-slate-800 truncate">{col.label}</span>
                            {col.isCustom && (
                              <span className="text-[9px] font-bold uppercase px-1 py-0.2 rounded bg-indigo-100 text-indigo-700">Custom</span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${isChecked ? 'text-emerald-700 bg-emerald-50' : 'text-slate-400 bg-slate-100'}`}>
                              {isChecked ? 'On' : 'Off'}
                            </span>
                            {col.isCustom && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveCustomColumn(col.key);
                                }}
                                className="p-0.5 text-slate-400 hover:text-rose-600 rounded"
                                title="Remove custom column"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* RIGHT 8 COLS: Client/Email Form + Editable Table + Multiple Document Attachments */}
                <div className="lg:col-span-8 space-y-4">
                  {/* Client & Email Settings */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Send From Email Account *</label>
                      <select
                        value={selectedEmailAccountId}
                        onChange={(e) => setSelectedEmailAccountId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white"
                      >
                        {senderOptions.map((opt) => (
                          <option key={opt._id} value={opt._id}>{opt.label}</option>
                        ))}
                      </select>
                    </div>

                    {(channel === 'email' || channel === 'both') && (
                      <>
                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">To * (press Enter to add)</label>
                          <EmailChipInput
                            value={toInput}
                            onChange={setToInput}
                            placeholder="hiring@client.com (press Enter)"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">CC (press Enter to add)</label>
                          <EmailChipInput value={ccInput} onChange={setCcInput} placeholder="manager@client.com (press Enter)" />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">BCC (press Enter to add)</label>
                          <EmailChipInput value={bccInput} onChange={setBccInput} placeholder="Optional BCC (press Enter)" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Subject *</label>
                          <input type="text" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs bg-white" />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">Message</label>
                          <textarea rows={6} value={emailMessage} onChange={(e) => setEmailMessage(e.target.value)} className="w-full min-h-[140px] resize-y rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed bg-white" />
                        </div>
                      </>
                    )}
                  </div>

                  {/* Interactive Excel-Style Editable Table */}
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <Table size={14} className="text-indigo-600" />
                        <span>Candidate Summary Table ({candidates.length} candidates, {selectedColumnsList.length} columns)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {hasEditedCells && (
                          <button
                            type="button"
                            onClick={() => setEditedCellValues({})}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-semibold text-slate-600"
                          >
                            <RotateCcw size={10} /> Reset Edits
                          </button>
                        )}
                        <span className="text-[10px] text-slate-400">Click any cell to edit • Drag headers to reorder</span>
                      </div>
                    </div>

                    <div className="overflow-x-auto border border-slate-300 rounded-xl max-h-72">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-slate-100 border-b border-slate-300">
                            <th className="py-2 px-2.5 font-bold text-slate-700 border-r border-slate-300 text-center w-8">#</th>
                            {selectedColumnsList.map((col) => {
                              const isDragging = draggedColumnKey === col.key;
                              const isDragOver = dragOverColumnKey === col.key && draggedColumnKey !== col.key;
                              return (
                                <th
                                  key={col.key}
                                  {...getColumnDragProps(col.key)}
                                  className={`py-2 px-2.5 font-bold text-slate-800 border-r border-slate-300 last:border-r-0 whitespace-nowrap select-none cursor-grab active:cursor-grabbing ${
                                    isDragging
                                      ? 'opacity-45 bg-indigo-100'
                                      : isDragOver
                                        ? 'bg-indigo-100 ring-2 ring-inset ring-indigo-500'
                                        : 'bg-slate-100 hover:bg-slate-200/70'
                                  }`}
                                  title="Drag column header to change position"
                                >
                                  <span className="inline-flex items-center gap-1">
                                    <GripVertical size={11} className="text-slate-400 shrink-0" />
                                    <span>{col.label}</span>
                                  </span>
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {candidates.map((cand, idx) => (
                            <tr key={getCandKey(cand, idx)} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                              <td className="py-1.5 px-2.5 text-center font-bold text-slate-500 border-r border-slate-200">{idx + 1}</td>
                              {selectedColumnsList.map((col) => {
                                const cid = getCandKey(cand, idx);
                                const isEdited = Boolean(
                                  editedCellValues[cid] && Object.prototype.hasOwnProperty.call(editedCellValues[cid], col.key)
                                );
                                return (
                                  <td key={col.key} className={`p-0 border-r border-slate-200 last:border-r-0 min-w-[130px] ${isEdited ? 'bg-indigo-50/40' : ''}`}>
                                    <input
                                      type="text"
                                      value={getCellInputValue(cand, idx, col.key)}
                                      onChange={(e) => handleCellChange(cand, idx, col.key, e.target.value)}
                                      placeholder="—"
                                      className={`w-full px-2.5 py-1.5 bg-transparent text-[11px] outline-none focus:bg-white focus:ring-2 focus:ring-inset focus:ring-indigo-500 ${
                                        col.key === 'candidateName' ? 'font-bold text-slate-900' : 'text-slate-700'
                                      }`}
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {(channel === 'email' || channel === 'both') && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Closing Note / Message Below Table (Optional)</label>
                      <textarea
                        rows={3}
                        value={footerMessage}
                        onChange={(e) => setFooterMessage(e.target.value)}
                        placeholder="Write any closing note or signature to appear below the table..."
                        className="w-full resize-y rounded-xl border border-slate-300 px-3 py-2 text-xs leading-relaxed bg-white"
                      />
                    </div>
                  )}

                  {/* Bundles & Multiple Custom Document Attachments */}
                  {(channel === 'email' || channel === 'both') && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div>
                          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Paperclip size={13} className="text-indigo-600" />
                            <span>File Attachments (PDF, ZIP, Word)</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Attach candidate resumes, portfolios, or test reports
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-[11px] font-bold text-slate-800">
                            Total: {formatFileSize(totalCustomBytes)} / 25 MB
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Est. encoded: {formatFileSize(Math.ceil(totalCustomBytes * 1.37))}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            onChange={handleAttachFiles}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white rounded-xl text-[11px] font-bold hover:bg-slate-800 transition cursor-pointer"
                          >
                            <Paperclip size={13} />
                            Add Files (.pdf, .zip, .doc, .docx)
                          </button>

                          {candidates.some((c) => Boolean(c.resumeUrl)) && (
                            <button
                              type="button"
                              onClick={handleAttachAllCandidateResumes}
                              disabled={attachingResumes}
                              className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-xl text-[11px] font-bold transition disabled:opacity-50"
                            >
                              {attachingResumes ? (
                                <Loader2 size={13} className="animate-spin text-blue-600" />
                              ) : (
                                <FileText size={13} className="text-blue-600" />
                              )}
                              Attach All Resumes ({candidates.filter((c) => Boolean(c.resumeUrl)).length})
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setIncludeExcelSummary((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                              includeExcelSummary
                                ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-700'
                                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                            title="Attach an Excel (.xlsx) file containing all selected table columns for the candidates"
                          >
                            {includeExcelSummary ? (
                              <CheckSquare size={13} className="text-emerald-600" />
                            ) : (
                              <Square size={13} className="text-slate-400" />
                            )}
                            <FileSpreadsheet size={13} className={includeExcelSummary ? 'text-emerald-600' : 'text-slate-400'} />
                            <span>Attach Candidate Excel (.xlsx)</span>
                          </button>
                        </div>

                        {candidates.some((c) => Boolean(c.resumeUrl)) && (
                          <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-600">
                            <span className="text-[11px] text-slate-500 font-medium">Attach individually:</span>
                            {candidates.map((c) => (
                              c.resumeUrl ? (
                                <button
                                  key={c.candidateId || c._id}
                                  type="button"
                                  onClick={() => handleAttachSingleResume(c)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[11px] transition"
                                >
                                  <FileText size={12} className="text-blue-600" />
                                  {c.candidateName}
                                </button>
                              ) : null
                            ))}
                          </div>
                        )}

                        {includeExcelSummary && (
                          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/60 text-[11px]">
                            <div className="flex items-center gap-2 min-w-0">
                              <FileSpreadsheet size={14} className="text-emerald-700 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 truncate">
                                  Candidate_Details_{bucketCode || position?.positionCode || 'Summary'}.xlsx
                                </div>
                                <div className="text-[10px] text-emerald-700">
                                  Auto-generated Excel with {selectedColumnsList.length} table column{selectedColumnsList.length === 1 ? '' : 's'} for {candidates.length} candidate{candidates.length === 1 ? '' : 's'}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIncludeExcelSummary(false)}
                              className="p-0.5 text-slate-400 hover:text-rose-600 rounded shrink-0 cursor-pointer"
                              title="Remove Excel attachment"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        )}

                        {customFiles.length === 0 && !includeExcelSummary ? (
                          <div className="p-5 border-2 border-dashed border-slate-200 rounded-xl text-center text-[11px] text-slate-400 bg-slate-50/50">
                            No files attached yet. You can attach PDF resumes, Word documents, or ZIP archives up to 25 MB.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {customFiles.map((file, idx) => (
                              <div key={`${file.name}-${file.size}-${idx}`} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-[11px]">
                                <div className="flex items-center gap-2 min-w-0">
                                  <FileText size={13} className="text-indigo-600 shrink-0" />
                                  <span className="font-medium text-slate-800 truncate">{file.name}</span>
                                  <span className="text-[10px] text-slate-400 shrink-0">({formatFileSize(file.size)})</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeAttachedFile(idx)}
                                  className="p-0.5 text-slate-400 hover:text-rose-600 rounded shrink-0"
                                  title="Remove attachment"
                                >
                                  <X size={13} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* STEP 2: Review Complete Submission */
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2 text-xs">
                  <div className="font-bold text-indigo-950 text-sm">Submission Summary Review</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <div><span className="text-slate-500">Client:</span> <strong>{clientName}</strong></div>
                    <div><span className="text-slate-500">Channel:</span> <strong>{channel}</strong></div>
                    <div><span className="text-slate-500">To:</span> <strong>{toInput || 'Portal Only'}</strong></div>
                    <div><span className="text-slate-500">Subject:</span> <strong>{emailSubject}</strong></div>
                    {ccInput && <div><span className="text-slate-500">CC:</span> <strong>{ccInput}</strong></div>}
                    {bccInput && <div><span className="text-slate-500">BCC:</span> <strong>{bccInput}</strong></div>}
                  </div>
                  <div className="text-[11px] text-slate-700 pt-1">
                    <strong>Attachments:</strong>{' '}
                    {[
                      includeZipBundle && `Candidate_CVs_${bucketCode}.zip`,
                      includeExcelSummary && `Candidate_Details_${bucketCode}.xlsx`,
                      includePdfSummary && 'Summary PDF',
                      ...customFiles.map((f) => f.name)
                    ].filter(Boolean).join(', ') || 'None'}
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 text-xs font-bold text-slate-800">
                    Email Preview ({candidates.length} Candidates • {selectedColumnsList.length} Columns)
                  </div>
                  {emailMessage && (
                    <div className="px-4 py-3 border-b border-slate-100 text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-white">
                      {emailMessage}
                    </div>
                  )}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          {selectedColumnsList.map((col) => (
                            <th key={col.key} className="px-3 py-2 whitespace-nowrap">{col.label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {candidates.map((cand, idx) => (
                          <tr key={getCandKey(cand, idx)}>
                            <td className="px-3 py-2 text-slate-500">{idx + 1}</td>
                            {selectedColumnsList.map((col) => (
                              <td key={col.key} className={`px-3 py-2 whitespace-nowrap ${col.key === 'candidateName' ? 'font-bold text-slate-900' : 'text-slate-700'}`}>
                                {getCellDisplayValue(cand, idx, col.key)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {footerMessage.trim() && (
                    <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-white">
                      {footerMessage}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700">
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {step === 'edit' && (
              <button
                type="button"
                onClick={() => setStep('review')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold"
              >
                <Eye size={13} /> Review Complete Submission
              </button>
            )}
            <button
              type="button"
              disabled={sending || loading || !candidates.length}
              onClick={handleSend}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
              Send to Client ({candidates.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
