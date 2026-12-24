import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Eye, Mail, Paperclip, Send, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatCandidateStatusLabel } from '@/features/talent-acquisition/utils/candidateHelpers';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import {
    getSupportedPlaceholderTokens,
    renderTemplateBody,
    TEMPLATE_PLACEHOLDERS,
    resolveTemplate,
    validateTemplateSyntax
} from '@/features/email/utils/templatePlaceholders';

const SUPPORTED_PLACEHOLDER_HELPER = getSupportedPlaceholderTokens().join(', ');

const buildPreviewData = (candidate, requestMeta, customNote = '') => {
    const fullName = candidate?.candidateName || '';
    const [firstName = '', ...lastNameParts] = fullName.trim().split(/\s+/).filter(Boolean);
    const lastName = lastNameParts.join(' ');
    const hiringManagerName = requestMeta?.ownership?.hiringManager
        ? `${requestMeta.ownership.hiringManager.firstName || ''} ${requestMeta.ownership.hiringManager.lastName || ''}`.trim()
        : '';
    const taContactName = candidate?.profilePulledBy || hiringManagerName || 'Talent Acquisition Team';

    return {
        candidateName: fullName,
        firstName,
        lastName,
        fullName,
        email: candidate?.email || '',
        workEmail: candidate?.email || '',
        mobile: candidate?.mobile || '',
        phoneNumber: candidate?.mobile || '',
        jobTitle: requestMeta?.roleDetails?.title || requestMeta?.positionName || '',
        designation: requestMeta?.roleDetails?.title || requestMeta?.positionName || '',
        client: requestMeta?.client || '',
        clientName: requestMeta?.client || '',
        department: requestMeta?.roleDetails?.department || '',
        location: requestMeta?.location || '',
        managerName: '',
        managerEmail: '',
        recruiterName: taContactName,
        companyName: requestMeta?.client || candidate?.companyName || requestMeta?.companyName || 'TalentCIO',
        requestId: requestMeta?.requestId || '',
        currentStatus: candidate?.status || '',
        interviewDate: '',
        interviewLink: '',
        customNote,
        additionalDetails: '',
        JD: requestMeta?.jobDescription || requestMeta?.publicJobDescription || ''
    };
};

const applyCandidateFilters = (candidates, filters) => (
    (Array.isArray(candidates) ? candidates : []).filter((candidate) => {
        if (filters.status.length) {
            const matchesNotRelevant = filters.status.includes('Not Relevant') && ['Not Relevant', 'Not Interested'].includes(candidate.status);
            if (!matchesNotRelevant && !filters.status.includes(candidate.status)) return false;
        }
        if (filters.decision.length && !filters.decision.includes(candidate.decision || 'None')) return false;
        if (filters.phase2Decision.length && !filters.phase2Decision.includes(candidate.phase2Decision || 'None')) return false;
        if (filters.phase3Decision.length && !filters.phase3Decision.includes(candidate.phase3Decision || 'None')) return false;
        return true;
    })
);

const normalizeFiltersForRequest = (filters) => ({
    status: filters.status.length ? filters.status : undefined,
    decision: filters.decision.length ? filters.decision : undefined,
    phase2Decision: filters.phase2Decision.length ? filters.phase2Decision : undefined,
    phase3Decision: filters.phase3Decision.length ? filters.phase3Decision : undefined
});

const CheckboxGroup = ({ label, options, values, onToggle }) => (
    <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
        <div className="flex flex-wrap gap-2">
            {options.map((option) => {
                const active = values.includes(option);
                return (
                    <button
                        key={option}
                        type="button"
                        onClick={() => onToggle(option)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${active ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
                    >
                        {formatCandidateStatusLabel(option)}
                    </button>
                );
            })}
        </div>
    </div>
);

const MassMailModal = ({
    isOpen,
    onClose,
    hiringRequestId,
    requestMeta,
    candidates = [],
    initialSelectedIds = [],
    onSent
}) => {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [templates, setTemplates] = useState([]);
    const [loadingTemplates, setLoadingTemplates] = useState(false);
    const [sending, setSending] = useState(false);
    const [templateMode, setTemplateMode] = useState('saved');
    const [templateId, setTemplateId] = useState('');
    const [customSubject, setCustomSubject] = useState('');
    const [customHtmlBody, setCustomHtmlBody] = useState('');
    const [customNote, setCustomNote] = useState('');
    const [sendToAllMatching, setSendToAllMatching] = useState(initialSelectedIds.length === 0);
    const [selectedIds, setSelectedIds] = useState(initialSelectedIds);
    const [senderOptions, setSenderOptions] = useState([]);
    const [selectedEmailAccountId, setSelectedEmailAccountId] = useState('platform');
    const [cc, setCc] = useState('');
    const [bcc, setBcc] = useState('');
    const [attachments, setAttachments] = useState([]);
    const [sendError, setSendError] = useState('');
    const [filters, setFilters] = useState({
        status: [],
        decision: [],
        phase2Decision: [],
        phase3Decision: []
    });

    useEffect(() => {
        if (!isOpen) return;
        setStep(1);
        setTemplateMode('saved');
        setTemplateId('');
        setCustomSubject('');
        setCustomHtmlBody('');
        setCustomNote('');
        setCc('');
        setBcc('');
        setAttachments([]);
        setSenderOptions([]);
        setSelectedEmailAccountId('platform');
        setSelectedIds(initialSelectedIds);
        setSendToAllMatching(initialSelectedIds.length === 0);
        setFilters({ status: [], decision: [], phase2Decision: [], phase3Decision: [] });
        setSendError('');
    }, [isOpen, initialSelectedIds]);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        const loadTemplatesAndSenders = async () => {
            try {
                setLoadingTemplates(true);
                const [templateResponse, senderResponse] = await Promise.all([
                    api.get('/ta/email-templates?active=true'),
                    api.get('/company/email-settings/senders')
                ]);
                if (!active) return;
                setTemplates(Array.isArray(templateResponse.data) ? templateResponse.data : []);

                const senderData = senderResponse.data || {};
                const readyAccounts = (senderData.accounts || []).filter((account) => account.ready);
                const nextSenderOptions = (readyAccounts.length > 0 ? readyAccounts : [senderData.platformOption]).filter(Boolean);
                setSenderOptions(nextSenderOptions);
                setSelectedEmailAccountId(
                    nextSenderOptions.some((option) => option._id === senderData.defaultAccountId)
                        ? senderData.defaultAccountId
                        : (nextSenderOptions[0]?._id || 'platform')
                );
            } catch (error) {
                console.error('Failed to load templates', error);
                toast.error(error.response?.data?.message || 'Failed to load mass mail setup');
            } finally {
                if (active) setLoadingTemplates(false);
            }
        };
        loadTemplatesAndSenders();
        return () => {
            active = false;
        };
    }, [isOpen]);

    const filteredCandidates = useMemo(() => applyCandidateFilters(candidates, filters), [candidates, filters]);

    const selectedCandidates = useMemo(() => {
        if (sendToAllMatching) return filteredCandidates;
        const selectedSet = new Set(selectedIds);
        return filteredCandidates.filter((candidate) => selectedSet.has(candidate._id));
    }, [filteredCandidates, sendToAllMatching, selectedIds]);

    const activeTemplate = useMemo(
        () => templates.find((template) => template._id === templateId),
        [templates, templateId]
    );

    useEffect(() => {
        if (templateMode !== 'saved' || !activeTemplate) return;
        setCustomSubject(activeTemplate.subject || '');
        setCustomHtmlBody(activeTemplate.htmlBody || '');
    }, [activeTemplate, templateMode]);

    const previewCandidate = selectedCandidates[0] || filteredCandidates[0] || candidates[0];
    const previewData = buildPreviewData(previewCandidate, requestMeta, customNote);
    const previewSubject = resolveTemplate(customSubject, previewData);
    const previewHtml = renderTemplateBody(customHtmlBody, previewData);

    const toggleFilter = (key, value) => {
        setFilters((prev) => ({
            ...prev,
            [key]: prev[key].includes(value)
                ? prev[key].filter((item) => item !== value)
                : [...prev[key], value]
        }));
    };

    const toggleCandidate = (candidateId) => {
        setSendToAllMatching(false);
        setSelectedIds((prev) => (
            prev.includes(candidateId)
                ? prev.filter((id) => id !== candidateId)
                : [...prev, candidateId]
        ));
    };

    const selectAllFiltered = () => {
        setSendToAllMatching(false);
        setSelectedIds(filteredCandidates.map((candidate) => candidate._id));
    };

    const handleInsertPlaceholder = (placeholder) => {
        const token = `{{${placeholder}}}`;
        setCustomHtmlBody((prev) => `${prev}${prev ? '\n' : ''}${token}`);
    };

    const handleSubmit = async () => {
        const targetCandidateIds = sendToAllMatching
            ? filteredCandidates.map((c) => c._id)
            : selectedIds;

        if (targetCandidateIds.length === 0) {
            const noRecipMsg = 'Select at least one candidate or choose all matching recipients.';
            setSendError(noRecipMsg);
            toast.error(noRecipMsg);
            setStep(1);
            return;
        }

        if (!customSubject.trim() || !customHtmlBody.trim()) {
            const emptyMsg = 'Subject and email body are required.';
            setSendError(emptyMsg);
            toast.error(emptyMsg);
            setStep(2);
            return;
        }

        const subjectValidation = validateTemplateSyntax(customSubject, TEMPLATE_PLACEHOLDERS);
        if (!subjectValidation.valid) {
            const subjMsg = `Subject error: ${subjectValidation.message}`;
            setSendError(subjMsg);
            toast.error(subjMsg);
            setStep(2);
            return;
        }

        const bodyValidation = validateTemplateSyntax(customHtmlBody, TEMPLATE_PLACEHOLDERS);
        if (!bodyValidation.valid) {
            const bodyMsg = `HTML body error: ${bodyValidation.message}`;
            setSendError(bodyMsg);
            toast.error(bodyMsg);
            setStep(2);
            return;
        }

        try {
            setSending(true);
            setSendError('');
            let response;

            if (attachments.length > 0) {
                const formData = new FormData();
                if (templateMode === 'saved' && templateId) {
                    formData.append('templateId', templateId);
                    if (activeTemplate?.name) formData.append('templateName', activeTemplate.name);
                } else {
                    formData.append('templateName', 'Custom Email');
                }
                formData.append('emailAccountId', selectedEmailAccountId);
                formData.append('customSubject', customSubject);
                formData.append('customHtmlBody', customHtmlBody);
                if (customNote) formData.append('customNote', customNote);
                if (cc.trim()) formData.append('cc', cc.trim());
                if (bcc.trim()) formData.append('bcc', bcc.trim());

                formData.append('candidateIds', JSON.stringify(targetCandidateIds));
                if (sendToAllMatching && (filters.status.length || filters.decision.length || filters.phase2Decision.length || filters.phase3Decision.length)) {
                    formData.append('filters', JSON.stringify(normalizeFiltersForRequest(filters)));
                }

                attachments.forEach((file) => {
                    formData.append('attachments', file);
                });

                response = await api.post(`/ta/hiring-request/${hiringRequestId}/send-mass-mail`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            } else {
                const payload = {
                    templateId: templateMode === 'saved' ? templateId : undefined,
                    templateName: (templateMode === 'saved' && activeTemplate?.name) ? activeTemplate.name : 'Custom Email',
                    emailAccountId: selectedEmailAccountId,
                    customSubject,
                    customHtmlBody,
                    candidateIds: targetCandidateIds,
                    filters: sendToAllMatching && (filters.status.length || filters.decision.length || filters.phase2Decision.length || filters.phase3Decision.length) ? normalizeFiltersForRequest(filters) : undefined,
                    customNote,
                    cc: cc.trim() || undefined,
                    bcc: bcc.trim() || undefined
                };

                response = await api.post(`/ta/hiring-request/${hiringRequestId}/send-mass-mail`, payload);
            }

            toast.success(response.data?.message || `Mail queued for ${response.data?.sent ?? 'all'} candidates`);
            onSent?.(response.data);
            onClose();
        } catch (error) {
            console.error('Mass mail failed', error);
            const errData = error.response?.data;
            const fullError = [
                errData?.message,
                errData?.error && errData.error !== errData.message ? errData.error : null
            ].filter(Boolean).join(': ') || error.message || 'Failed to send mass email';

            setSendError(fullError);
            toast.error(fullError);
        } finally {
            setSending(false);
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm">
            <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/30 bg-slate-50 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">Mass Mailing</p>
                        <h3 className="mt-1 text-xl font-bold text-slate-900">Send email to candidates</h3>
                    </div>
                    <button type="button" onClick={onClose} className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-100">
                        <X size={18} />
                    </button>
                </div>

                {sendError && (
                    <div className="mx-6 mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm animate-in fade-in duration-200">
                        <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-rose-600" />
                        <div className="flex-1">
                            <p className="font-bold text-rose-900">Failed to send mass mail</p>
                            <p className="mt-1 text-xs text-rose-700 whitespace-pre-wrap">{sendError}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSendError('')}
                            className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-700 transition"
                            title="Dismiss"
                        >
                            <X size={16} />
                        </button>
                    </div>
                )}

                <div className="border-b border-slate-200 bg-slate-50 px-6 py-3">
                    <div className="flex flex-wrap gap-2">
                        {[1, 2, 3].map((value) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => setStep(value)}
                                className={`rounded-full px-3 py-1 text-xs font-bold ${step === value ? 'bg-blue-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}
                            >
                                Step {value}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="overflow-y-auto px-6 py-6">
                    {step === 1 && (
                        <div className="space-y-5">
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <div className="flex flex-wrap items-center gap-3">
                                    <button type="button" onClick={() => setSendToAllMatching(true)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${sendToAllMatching ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                                        Use all matching
                                    </button>
                                    <button type="button" onClick={selectAllFiltered} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                                        Select all filtered
                                    </button>
                                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                                        {sendToAllMatching ? `${filteredCandidates.length} matching recipients` : `${selectedIds.length} selected`}
                                    </span>
                                </div>
                            </div>

                            <div className="grid gap-4 lg:grid-cols-2">
                                <CheckboxGroup label="Status" options={['Interested', 'Not Relevant', 'Not Picking', 'High expectation', 'Long Notice period', 'Location Not suitable', 'Shortlisted']} values={filters.status} onToggle={(value) => toggleFilter('status', value)} />
                                <CheckboxGroup label="Decision" options={['None', 'Shortlisted', 'Rejected', 'Did Not Turn Up', 'On Hold']} values={filters.decision} onToggle={(value) => toggleFilter('decision', value)} />
                                <CheckboxGroup label="Phase 2" options={['None', 'Shortlisted', 'Selected', 'Rejected', 'On Hold', 'Did Not Turn Up', 'Left in between']} values={filters.phase2Decision} onToggle={(value) => toggleFilter('phase2Decision', value)} />
                                <CheckboxGroup label="Phase 3" options={['None', 'Offer Sent', 'Offer Accepted', 'Joined', 'No Show', 'Offer Declined']} values={filters.phase3Decision} onToggle={(value) => toggleFilter('phase3Decision', value)} />
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-white">
                                <div className="border-b border-slate-100 px-4 py-3">
                                    <h4 className="text-sm font-bold text-slate-800">Recipients</h4>
                                </div>
                                <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-100">
                                    {filteredCandidates.map((candidate) => {
                                        const checked = sendToAllMatching || selectedIds.includes(candidate._id);
                                        return (
                                            <label key={candidate._id} className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-slate-50">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    disabled={sendToAllMatching}
                                                    onChange={() => toggleCandidate(candidate._id)}
                                                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800">{candidate.candidateName}</p>
                                                    <p className="text-xs text-slate-500">{candidate.email} · {formatCandidateStatusLabel(candidate.status)}</p>
                                                </div>
                                            </label>
                                        );
                                    })}
                                    {!filteredCandidates.length && (
                                        <p className="px-4 py-6 text-sm text-slate-500">No candidates match the selected filters.</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                            <div className="space-y-4">
                                <div className="flex flex-wrap gap-2">
                                    <button type="button" onClick={() => setTemplateMode('saved')} className={`rounded-lg px-3 py-2 text-xs font-semibold ${templateMode === 'saved' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>
                                        Saved Template
                                    </button>
                                    <button type="button" onClick={() => setTemplateMode('custom')} className={`rounded-lg px-3 py-2 text-xs font-semibold ${templateMode === 'custom' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}>
                                        Custom
                                    </button>
                                    <button type="button" onClick={() => navigate('/ta/email-templates')} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                                        Manage Templates
                                    </button>
                                </div>

                                {templateMode === 'saved' && (
                                    <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                        <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Template</label>
                                        <select
                                            value={templateId}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setTemplateId(val);
                                                if (!val) {
                                                    setTemplateMode('custom');
                                                } else {
                                                    setTemplateMode('saved');
                                                }
                                            }}
                                            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value="">{loadingTemplates ? 'Loading templates...' : 'Custom Email (Write your own)'}</option>
                                            {templates.map((template) => (
                                                <option key={template._id} value={template._id}>
                                                    {template.name} · {template.category}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Sender Account</label>
                                    <select
                                        value={selectedEmailAccountId}
                                        onChange={(e) => setSelectedEmailAccountId(e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        {senderOptions.map((option) => (
                                            <option key={option._id} value={option._id}>
                                                {option.name} - {option.fromAddress}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Subject</label>
                                    <input
                                        type="text"
                                        value={customSubject}
                                        onChange={(e) => setCustomSubject(e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="Enter email subject"
                                    />
                                </div>

                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                        <div>
                                            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">CC Emails (Optional)</label>
                                            <input
                                                type="text"
                                                value={cc}
                                                onChange={(e) => setCc(e.target.value)}
                                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                                                placeholder="e.g. hr@company.com, manager@company.com"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">BCC Emails (Optional)</label>
                                            <input
                                                type="text"
                                                value={bcc}
                                                onChange={(e) => setBcc(e.target.value)}
                                                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                                                placeholder="e.g. audit@company.com"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <div className="flex items-center justify-between mb-2">
                                        <label className="text-xs font-bold uppercase tracking-wide text-slate-500">Attachments (Optional)</label>
                                        <span className="text-[11px] text-slate-400">Max 10 files (15MB total)</span>
                                    </div>
                                    
                                    <div className="flex flex-wrap items-center gap-3">
                                        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100">
                                            <Paperclip size={15} />
                                            <span>Attach Files</span>
                                            <input
                                                type="file"
                                                multiple
                                                className="hidden"
                                                onChange={(e) => {
                                                    const newFiles = Array.from(e.target.files || []);
                                                    if (newFiles.length + attachments.length > 10) {
                                                        toast.error('Maximum 10 attachments allowed.');
                                                        return;
                                                    }
                                                    setAttachments((prev) => [...prev, ...newFiles]);
                                                    e.target.value = '';
                                                }}
                                            />
                                        </label>
                                        {attachments.length > 0 && (
                                            <span className="text-xs font-semibold text-slate-600">
                                                {attachments.length} file(s) attached
                                            </span>
                                        )}
                                    </div>

                                    {attachments.length > 0 && (
                                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 max-h-40 overflow-y-auto">
                                            {attachments.map((file, idx) => (
                                                <div key={idx} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                                                    <div className="flex items-center gap-2 truncate">
                                                        <Paperclip size={14} className="text-slate-400 shrink-0" />
                                                        <span className="truncate font-medium text-slate-700">{file.name}</span>
                                                        <span className="text-[10px] text-slate-400">({(file.size / 1024).toFixed(1)} KB)</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                                                        className="rounded-full p-1 text-slate-400 transition hover:bg-slate-200 hover:text-rose-600"
                                                        title="Remove attachment"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <div className="mb-3 flex flex-wrap gap-2">
                                            {TEMPLATE_PLACEHOLDERS.map((placeholder) => (
                                                <button
                                                    key={placeholder}
                                                    type="button"
                                                onClick={() => handleInsertPlaceholder(placeholder)}
                                                className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700"
                                            >
                                                {`{{${placeholder}}}`}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="mb-2 text-[11px] text-slate-500">Supported placeholders: {SUPPORTED_PLACEHOLDER_HELPER}</p>
                                    <textarea
                                        value={customHtmlBody}
                                        onChange={(e) => setCustomHtmlBody(e.target.value)}
                                        rows={14}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="Write your mail exactly as it should appear. Spaces and blank lines will be preserved."
                                    />
                                    <p className="mt-2 text-xs text-slate-500">Edits made here are sent exactly from this screen, even when you started from a saved template.</p>
                                </div>

                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                    <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Custom Note</label>
                                    <textarea
                                        value={customNote}
                                        onChange={(e) => setCustomNote(e.target.value)}
                                        rows={4}
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="Optional note for {{customNote}}"
                                    />
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <div className="mb-3 flex items-center gap-2">
                                    <Eye size={16} className="text-blue-600" />
                                    <h4 className="text-sm font-bold text-slate-800">Preview</h4>
                                </div>
                                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Sample Subject</p>
                                <p className="mt-1 text-sm font-semibold text-slate-800">{previewSubject || 'Preview subject will appear here'}</p>
                                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                                    <div className="prose prose-sm max-w-none text-slate-700" dangerouslySetInnerHTML={{ __html: previewHtml || '<p>Preview content will appear here.</p>' }} />
                                </div>
                                <p className="mt-3 text-xs text-slate-500">Manual spaces and skipped lines stay preserved for plain text-style bodies.</p>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="space-y-4">
                            {sendError && (
                                <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm">
                                    <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-rose-600" />
                                    <div className="flex-1">
                                        <p className="font-bold text-rose-900">Delivery Error</p>
                                        <p className="mt-1 text-xs text-rose-700 whitespace-pre-wrap">{sendError}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setSendError('')}
                                        className="rounded-lg p-1 text-rose-400 hover:bg-rose-100 hover:text-rose-700 transition"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            )}
                            <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
                            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                                <h4 className="text-sm font-bold text-slate-800">Confirm recipients</h4>
                                <div className="space-y-2 text-sm text-slate-600">
                                    <p>Total recipients: <span className="font-bold text-slate-900">{sendToAllMatching ? filteredCandidates.length : selectedIds.length}</span></p>
                                    <p>Template mode: <span className="font-bold text-slate-900">{templateMode === 'saved' ? 'Saved template' : 'Custom'}</span></p>
                                    <p>Template: <span className="font-bold text-slate-900">{activeTemplate?.name || 'Custom email'}</span></p>
                                    <p>Sender: <span className="font-bold text-slate-900">{senderOptions.find((option) => option._id === selectedEmailAccountId)?.name || 'TalentCIO Platform'}</span></p>
                                    {cc && <p>CC: <span className="font-semibold text-slate-800">{cc}</span></p>}
                                    {bcc && <p>BCC: <span className="font-semibold text-slate-800">{bcc}</span></p>}
                                    {attachments.length > 0 && <p>Attachments: <span className="font-bold text-blue-700">{attachments.length} file(s) attached</span></p>}
                                </div>
                                <div className="rounded-xl bg-slate-50 p-4">
                                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Subject</p>
                                    <p className="mt-1 text-sm font-semibold text-slate-800">{previewSubject}</p>
                                </div>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-5">
                                <div className="mb-3 flex items-center gap-2">
                                    <Mail size={16} className="text-blue-600" />
                                    <h4 className="text-sm font-bold text-slate-800">Sample render</h4>
                                </div>
                                <div className="prose prose-sm max-w-none text-slate-700" dangerouslySetInnerHTML={{ __html: previewHtml || '<p>No preview available.</p>' }} />
                            </div>
                        </div>
                        </div>
                    )}
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-4">
                    <button
                        type="button"
                        onClick={() => setStep((prev) => Math.max(1, prev - 1))}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Back
                    </button>
                    <div className="flex items-center gap-3">
                        {step < 3 ? (
                            <button
                                type="button"
                                onClick={() => setStep((prev) => Math.min(3, prev + 1))}
                                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                            >
                                Next
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={sending}
                                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                <Send size={16} />
                                {sending ? 'Sending...' : 'Send Mail'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default MassMailModal;
