import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, ChevronDown, ChevronRight, Edit3, Eye, Info, Loader, Search, Send, Users, Video, X } from 'lucide-react';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import RichTextEditor from '@/components/common/RichTextEditor';
import { renderTemplateBody, resolveTemplate } from '@/features/email/utils/templatePlaceholders';
import { formatInterviewDate, toIsoFromLocalDatetime } from '@/features/talent-acquisition/utils/candidateHelpers';

const INTERVIEW_MODES = [
    'AI Screening',
    'Video Call',
    'Google Meet',
    'MS Teams',
    'Zoom',
    'Phone Call',
    'In-Person'
];

const MassInterviewScheduleModal = ({
    isOpen,
    onClose,
    candidates = [],
    initialSelectedIds = [],
    activePhase,
    onScheduled
}) => {
    const hasPreselectedCandidates = Array.isArray(initialSelectedIds) && initialSelectedIds.length > 0;
    const initialStep = hasPreselectedCandidates ? 2 : 1;

    const [step, setStep] = useState(initialStep);
    const [selectedIds, setSelectedIds] = useState(initialSelectedIds);
    const [search, setSearch] = useState('');

    // Round & Interviewer settings
    const defaultAssignAfterStage = Number(activePhase) === 2 ? 'Shortlisted' : Number(activePhase) === 3 ? 'Offer Sent' : 'Interested';
    const [levelName, setLevelName] = useState('Round 1');
    const [assignAfterStage, setAssignAfterStage] = useState(defaultAssignAfterStage);
    const [assignedTo, setAssignedTo] = useState([]);
    const [interviewers, setInterviewers] = useState([]);
    const [loadingInterviewers, setLoadingInterviewers] = useState(false);
    const [interviewerSearch, setInterviewerSearch] = useState('');
    const [showInterviewerDropdown, setShowInterviewerDropdown] = useState(false);
    const interviewerDropdownRef = useRef(null);

    // Per-candidate schedule rows: { [candidateId]: { date, time, interviewMode, meetingLink } }
    const [candidateSchedules, setCandidateSchedules] = useState({});

    // Email options (visible by default) & Preview
    const [sendCandidateEmail, setSendCandidateEmail] = useState(false);
    const [sendInterviewerEmail, setSendInterviewerEmail] = useState(false);
    const [emailTemplates, setEmailTemplates] = useState([]);
    const [emailTemplateId, setEmailTemplateId] = useState('');
    const [senderOptions, setSenderOptions] = useState([]);
    const [selectedEmailAccountId, setSelectedEmailAccountId] = useState('');
    const [showPreview, setShowPreview] = useState(false);
    const [previewTarget, setPreviewTarget] = useState('candidate');
    const [previewCandidateId, setPreviewCandidateId] = useState('');
    const [isEditingPreview, setIsEditingPreview] = useState(false);
    const [draftSubject, setDraftSubject] = useState('');
    const [draftHtmlBody, setDraftHtmlBody] = useState('');
    const [customSubject, setCustomSubject] = useState('');
    const [customHtmlBody, setCustomHtmlBody] = useState('');
    const [interviewerSubject, setInterviewerSubject] = useState('');
    const [interviewerHtmlBody, setInterviewerHtmlBody] = useState('');
    const [scheduling, setScheduling] = useState(false);

    useEffect(() => {
        if (!showInterviewerDropdown) return;
        const handleOutside = (e) => {
            if (interviewerDropdownRef.current && !interviewerDropdownRef.current.contains(e.target)) {
                setShowInterviewerDropdown(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [showInterviewerDropdown]);

    useEffect(() => {
        if (!isOpen) return;
        setStep(initialStep);
        setSelectedIds(initialSelectedIds);
        setSearch('');
        setLevelName('Round 1');
        setAssignAfterStage(defaultAssignAfterStage);
        setAssignedTo([]);
        setInterviewerSearch('');
        setShowInterviewerDropdown(false);
        setSendCandidateEmail(false);
        setSendInterviewerEmail(false);
        setEmailTemplateId('');
        setShowPreview(false);
        setPreviewTarget('candidate');
        setPreviewCandidateId(initialSelectedIds[0] || '');
        setIsEditingPreview(false);
        setDraftSubject('');
        setDraftHtmlBody('');
        setCustomSubject('');
        setCustomHtmlBody('');
        setInterviewerSubject('');
        setInterviewerHtmlBody('');
        setCandidateSchedules({});
    }, [isOpen, initialSelectedIds, initialStep, defaultAssignAfterStage]);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;

        const fetchInterviewersAndEmail = async () => {
            try {
                setLoadingInterviewers(true);
                const [interviewersRes, tmplRes, senderRes] = await Promise.all([
                    api.get('/ta/interviewers').catch(async () => {
                        const res = await api.get('/admin/users');
                        const allUsers = res.data?.success ? (res.data.data || []) : (Array.isArray(res.data) ? res.data : []);
                        return { data: allUsers.filter((u) => u.isInterviewer === true && u.isActive !== false) };
                    }),
                    api.get('/ta/email-templates').catch(() => ({ data: [] })),
                    api.get('/company/email-settings/senders').catch(() => ({ data: {} }))
                ]);
                const loadedInterviewers = Array.isArray(interviewersRes.data)
                    ? interviewersRes.data
                    : (interviewersRes.data?.data || []);
                const tmpls = tmplRes.data?.data || (Array.isArray(tmplRes.data) ? tmplRes.data : []);
                const senderData = senderRes.data || {};
                const readyAccounts = (senderData.accounts || []).filter((a) => a.ready);
                const nextSenderOptions = (readyAccounts.length > 0 ? readyAccounts : [senderData.platformOption]).filter(Boolean);

                if (active) {
                    setInterviewers(loadedInterviewers.filter((u) => u.isActive !== false));
                    setEmailTemplates(tmpls);
                    setSenderOptions(nextSenderOptions);
                    const defaultAccId = nextSenderOptions.some((o) => o._id === senderData.defaultAccountId)
                        ? senderData.defaultAccountId
                        : (nextSenderOptions[0]?._id || '');
                    setSelectedEmailAccountId(defaultAccId);
                }
            } catch (error) {
                console.error('Failed to load interviewers/templates:', error);
            } finally {
                if (active) setLoadingInterviewers(false);
            }
        };

        fetchInterviewersAndEmail();
        return () => { active = false; };
    }, [isOpen]);

    const filteredCandidates = useMemo(() => {
        const normalizedSearch = search.trim().toLowerCase();
        if (!normalizedSearch) return candidates;
        return candidates.filter((c) => {
            const haystack = `${c.candidateName || ''} ${c.email || ''}`.toLowerCase();
            return haystack.includes(normalizedSearch);
        });
    }, [candidates, search]);

    const selectedCandidates = useMemo(
        () => candidates.filter((c) => selectedIds.includes(c._id)),
        [candidates, selectedIds]
    );

    const jobMeta = useMemo(() => {
        const hr = selectedCandidates[0]?.hiringRequestId || candidates[0]?.hiringRequestId;
        if (!hr || typeof hr !== 'object') return { jobTitle: '', clientName: '' };
        return {
            jobTitle: hr.roleDetails?.title || hr.roleDetails?.jobTitle || '',
            clientName: hr.client || ''
        };
    }, [selectedCandidates, candidates]);

    const filteredInterviewers = useMemo(() => {
        const normalizedSearch = interviewerSearch.trim().toLowerCase();
        if (!normalizedSearch) return interviewers;
        return interviewers.filter((u) => {
            const name = `${u.firstName || ''} ${u.lastName || ''} ${u.email || ''}`.toLowerCase();
            return name.includes(normalizedSearch);
        });
    }, [interviewers, interviewerSearch]);

    const getCandidateSchedule = useCallback((candId) => (
        candidateSchedules[candId] || {
            date: '',
            time: '',
            interviewMode: 'AI Screening',
            meetingLink: ''
        }
    ), [candidateSchedules]);

    const updateCandidateSchedule = useCallback((candId, field, value) => {
        setCandidateSchedules((prev) => {
            const existing = prev[candId] || {
                date: '',
                time: '',
                interviewMode: 'AI Screening',
                meetingLink: ''
            };
            return {
                ...prev,
                [candId]: { ...existing, [field]: value }
            };
        });
    }, []);

    const toggleCandidate = useCallback((candidateId) => {
        setSelectedIds((prev) =>
            prev.includes(candidateId)
                ? prev.filter((id) => id !== candidateId)
                : [...prev, candidateId]
        );
    }, []);

    const toggleInterviewer = useCallback((userId) => {
        setAssignedTo((prev) =>
            prev.includes(userId)
                ? prev.filter((id) => id !== userId)
                : [...prev, userId]
        );
    }, []);

    const handleSubmit = async () => {
        if (selectedIds.length === 0) {
            toast.error('Select at least one candidate.');
            return;
        }
        if (!levelName.trim()) {
            toast.error('Round name is required.');
            return;
        }

        const perCandidatePayload = {};
        for (const cand of selectedCandidates) {
            const row = getCandidateSchedule(cand._id);
            const hasDate = Boolean(row.date);
            const scheduledDateIso = hasDate
                ? toIsoFromLocalDatetime(`${row.date}T${row.time || '11:00'}`)
                : undefined;

            perCandidatePayload[String(cand._id)] = {
                ...(scheduledDateIso ? { scheduledDate: scheduledDateIso } : {}),
                ...(row.interviewMode ? { interviewMode: row.interviewMode } : {}),
                ...(String(row.meetingLink || '').trim() ? { meetingLink: String(row.meetingLink).trim() } : {})
            };
        }

        try {
            setScheduling(true);
            const anyEmail = sendCandidateEmail || sendInterviewerEmail;
            const payload = {
                candidateIds: selectedIds,
                rounds: [{
                    levelName: levelName.trim(),
                    assignAfterStage: assignAfterStage || defaultAssignAfterStage,
                    assignedTo,
                    phase: activePhase || 1,
                    sendEmail: anyEmail,
                    sendCandidateEmail,
                    sendInterviewerEmail,
                    emailCandidateIds: sendCandidateEmail ? selectedIds : [],
                    emailTemplateId: anyEmail && emailTemplateId ? emailTemplateId : undefined,
                    emailAccountId: anyEmail && selectedEmailAccountId ? selectedEmailAccountId : undefined,
                    customSubject: anyEmail && customSubject.trim() ? customSubject.trim() : undefined,
                    customHtmlBody: anyEmail && customHtmlBody.trim() ? customHtmlBody.trim() : undefined,
                    candidateSchedules: perCandidatePayload
                }]
            };

            const response = await api.post('/ta/candidates/bulk-schedule-interview', payload);
            const { scheduled, failed, errors } = response.data;

            if (scheduled > 0) {
                toast.success(`Interview invites sent for ${scheduled} candidate(s)`);
            }
            if (failed > 0) {
                const firstReason = Array.isArray(errors) && errors[0]?.reason ? ` (${errors[0].reason})` : '';
                toast.error(`Failed for ${failed} candidate(s)${firstReason}`);
                console.warn('Bulk schedule failures:', errors);
            }

            if (scheduled > 0) {
                onScheduled?.();
                onClose();
            }
        } catch (error) {
            console.error('Bulk schedule failed:', error);
            toast.error(error.response?.data?.message || 'Failed to schedule interviews');
        } finally {
            setScheduling(false);
        }
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/55 px-3 sm:px-4 py-4 backdrop-blur-xs">
            <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                {/* Header */}
                <div className="flex items-start justify-between border-b border-slate-200 px-5 py-3.5">
                    <div>
                        <h3 className="text-base font-bold text-slate-900">
                            {step === 1 ? 'Select Candidates' : 'Setup Interview'}
                        </h3>
                        <p className="mt-0.5 text-xs font-semibold text-slate-700">
                            {step === 1
                                ? 'Choose candidates to schedule interviews for'
                                : `Schedule interview for ${selectedCandidates.length} selected candidate${selectedCandidates.length === 1 ? '' : 's'}`}
                        </p>
                        {(jobMeta.jobTitle || jobMeta.clientName) && (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                                {jobMeta.jobTitle ? `Job: ${jobMeta.jobTitle}` : ''}
                                {jobMeta.jobTitle && jobMeta.clientName ? '  |  ' : ''}
                                {jobMeta.clientName ? `Client: ${jobMeta.clientName}` : ''}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                        aria-label="Close modal"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
                    {step === 1 ? (
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative flex-1 min-w-52">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Search candidates..."
                                        className="w-full rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-indigo-500"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds(filteredCandidates.map((c) => c._id))}
                                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                                >
                                    Select All
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedIds([])}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                    Deselect All
                                </button>
                                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                                    {selectedIds.length} selected
                                </span>
                            </div>
                            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
                                {filteredCandidates.map((cand) => {
                                    const checked = selectedIds.includes(cand._id);
                                    return (
                                        <label
                                            key={cand._id}
                                            className={`flex cursor-pointer items-center justify-between px-3.5 py-2.5 transition ${checked ? 'bg-indigo-50/50' : 'hover:bg-slate-50'}`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => toggleCandidate(cand._id)}
                                                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-slate-900 truncate">{cand.candidateName}</p>
                                                    <p className="text-[11px] text-slate-500 truncate">{cand.email || 'No email'}</p>
                                                </div>
                                            </div>
                                            <span className="text-[11px] text-slate-400 shrink-0">{cand.mobile || ''}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Compact Round / Interviewer / Email Controls */}
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="flex items-center gap-1.5">
                                        <label className="text-[11px] font-semibold text-slate-600">Round:</label>
                                        <input
                                            type="text"
                                            value={levelName}
                                            onChange={(e) => setLevelName(e.target.value)}
                                            placeholder="Round 1"
                                            className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
                                        />
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        <label className="text-[11px] font-semibold text-slate-600">Assign After:</label>
                                        <select
                                            value={assignAfterStage}
                                            onChange={(e) => setAssignAfterStage(e.target.value)}
                                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
                                        >
                                            {Number(activePhase) === 2 ? (
                                                <>
                                                    <option value="Profile Shared">Profile Shared</option>
                                                    <option value="Shortlisted">Shortlisted</option>
                                                    <option value="Selected">Selected</option>
                                                    <option value="Rejected">Rejected</option>
                                                </>
                                            ) : Number(activePhase) === 3 ? (
                                                <>
                                                    <option value="Offer Sent">Offer Sent</option>
                                                    <option value="Offer Accepted">Offer Accepted</option>
                                                    <option value="Joined">Joined</option>
                                                </>
                                            ) : (
                                                <>
                                                    <option value="Total Sourced">Total Sourced</option>
                                                    <option value="Interested">Relevant</option>
                                                    <option value="Shortlisted">Shortlisted</option>
                                                    <option value="Profile Shared">Profile Shared</option>
                                                </>
                                            )}
                                        </select>
                                    </div>

                                    <div className="relative" ref={interviewerDropdownRef}>
                                        <button
                                            type="button"
                                            onClick={() => setShowInterviewerDropdown((prev) => !prev)}
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                        >
                                            <Users size={12} className="text-indigo-600" />
                                            <span>
                                                {assignedTo.length > 0
                                                    ? `${assignedTo.length} Interviewer${assignedTo.length > 1 ? 's' : ''}`
                                                    : 'Assign Interviewers'}
                                            </span>
                                            <ChevronDown size={12} className="text-slate-400" />
                                        </button>
                                        {showInterviewerDropdown && (
                                            <div className="absolute left-0 top-9 z-30 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                                                <div className="relative mb-2">
                                                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                                    <input
                                                        type="text"
                                                        value={interviewerSearch}
                                                        onChange={(e) => setInterviewerSearch(e.target.value)}
                                                        placeholder="Search interviewers..."
                                                        className="w-full rounded-lg border border-slate-200 py-1 pl-7 pr-2 text-xs outline-none focus:border-indigo-500"
                                                    />
                                                </div>
                                                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
                                                    {loadingInterviewers ? (
                                                        <p className="py-3 text-center text-[11px] text-slate-400">Loading...</p>
                                                    ) : filteredInterviewers.length === 0 ? (
                                                        <p className="py-3 text-center text-[11px] text-slate-400">No interviewers found</p>
                                                    ) : (
                                                        filteredInterviewers.map((user) => (
                                                            <label
                                                                key={user._id}
                                                                className="flex cursor-pointer items-center gap-2 px-2 py-1.5 hover:bg-slate-50"
                                                            >
                                                                <input
                                                                    type="checkbox"
                                                                    checked={assignedTo.includes(user._id)}
                                                                    onChange={() => toggleInterviewer(user._id)}
                                                                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                                                                />
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-semibold text-slate-800 truncate">
                                                                        {[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}
                                                                    </p>
                                                                    <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                                                                </div>
                                                            </label>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Email Options Bar (Shown by default) */}
                            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 px-3 py-2 text-xs">
                                <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={sendCandidateEmail}
                                        onChange={(e) => setSendCandidateEmail(e.target.checked)}
                                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                                    />
                                    Email Candidate(s)
                                </label>
                                <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={sendInterviewerEmail}
                                        onChange={(e) => setSendInterviewerEmail(e.target.checked)}
                                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                                    />
                                    Email Interviewer(s)
                                </label>
                                {emailTemplates.length > 0 && (
                                    <select
                                        value={emailTemplateId}
                                        onChange={(e) => setEmailTemplateId(e.target.value)}
                                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-indigo-500"
                                    >
                                        <option value="">Default Invite Template</option>
                                        {emailTemplates.map((t) => (
                                            <option key={t._id} value={t._id}>{t.name}</option>
                                        ))}
                                    </select>
                                )}
                                {senderOptions.length > 1 && (
                                    <select
                                        value={selectedEmailAccountId}
                                        onChange={(e) => setSelectedEmailAccountId(e.target.value)}
                                        className="max-w-56 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-indigo-500"
                                    >
                                        {senderOptions.map((s) => {
                                            const labelText = s.name && s.fromAddress
                                                ? `${s.name} - ${s.fromAddress}`
                                                : (s.name || s.fromAddress || s.label || s.email || 'Default Sender');
                                            return (
                                                <option key={s._id} value={s._id}>{labelText}</option>
                                            );
                                        })}
                                    </select>
                                )}
                            </div>

                            {showPreview ? (
                                (() => {
                                    const previewCand = selectedCandidates.find((c) => String(c._id) === String(previewCandidateId)) || selectedCandidates[0];
                                    const previewRow = previewCand ? getCandidateSchedule(previewCand._id) : {};
                                    const activeTmpl = emailTemplates.find((t) => t._id === emailTemplateId);
                                    const scheduledDisplay = previewRow.date
                                        ? formatInterviewDate(`${previewRow.date}T${previewRow.time || '11:00'}`)
                                        : 'To be confirmed';
                                    const assignedInterviewerObjs = interviewers.filter((u) => assignedTo.includes(u._id));
                                    const interviewerNames = assignedInterviewerObjs
                                        .map((u) => [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email)
                                        .join(', ') || 'Assigned Interviewer';
                                    const interviewerEmails = assignedInterviewerObjs
                                        .map((u) => u.email)
                                        .filter(Boolean)
                                        .join(', ') || 'No interviewers assigned yet';
                                    const contextData = {
                                        candidateName: previewCand?.candidateName || 'Candidate',
                                        firstName: (previewCand?.candidateName || 'Candidate').split(' ')[0],
                                        roundName: levelName || 'Round 1',
                                        interviewDate: scheduledDisplay,
                                        interviewerName: interviewerNames,
                                        jobTitle: jobMeta.jobTitle || 'Position',
                                        companyName: jobMeta.clientName || 'Company',
                                        additionalDetails: [
                                            previewRow.interviewMode ? `Mode: ${previewRow.interviewMode}` : '',
                                            previewRow.meetingLink ? `Meeting Link: ${previewRow.meetingLink}` : ''
                                        ].filter(Boolean).join(' | ')
                                    };
                                    const resolvedSubj = previewTarget === 'interviewer'
                                        ? (interviewerSubject || `Interview Assignment: ${contextData.roundName} - ${contextData.candidateName}${jobMeta.jobTitle ? ` (${jobMeta.jobTitle})` : ''}`)
                                        : (customSubject
                                            ? resolveTemplate(customSubject, contextData)
                                            : activeTmpl
                                                ? resolveTemplate(activeTmpl.subject || '', contextData)
                                                : `Interview Invitation: ${levelName || 'Round 1'}${jobMeta.jobTitle ? ` - ${jobMeta.jobTitle}` : ''}`);
                                    const resolvedHtml = previewTarget === 'interviewer'
                                        ? (interviewerHtmlBody || `<p>Hi ${interviewerNames},</p><p>You have been assigned to evaluate <strong>${contextData.candidateName}</strong> for <strong>${contextData.roundName}</strong>${jobMeta.jobTitle ? ` (${jobMeta.jobTitle})` : ''}.</p><p><strong>Date &amp; Time:</strong> ${scheduledDisplay}</p>${previewRow.interviewMode ? `<p><strong>Mode:</strong> ${previewRow.interviewMode}</p>` : ''}${previewRow.meetingLink ? `<p><strong>Meeting Link:</strong> ${previewRow.meetingLink}</p>` : ''}<p>Please review the candidate profile and submit your evaluation feedback after the interview.</p>`)
                                        : (customHtmlBody
                                            ? renderTemplateBody(customHtmlBody, contextData)
                                            : activeTmpl
                                                ? renderTemplateBody(activeTmpl.htmlBody || '', contextData)
                                                : `<p>Hi ${contextData.firstName},</p><p>You have been invited for <strong>${contextData.roundName}</strong>${jobMeta.jobTitle ? ` for <strong>${jobMeta.jobTitle}</strong>` : ''}.</p><p><strong>Date &amp; Time:</strong> ${scheduledDisplay}</p>${previewRow.interviewMode ? `<p><strong>Mode:</strong> ${previewRow.interviewMode}</p>` : ''}${previewRow.meetingLink ? `<p><strong>Meeting Link:</strong> ${previewRow.meetingLink}</p>` : ''}`);

                                    return (
                                        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="text-xs font-bold text-slate-800">Invite Preview</span>
                                                    <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setPreviewTarget('candidate');
                                                                setIsEditingPreview(false);
                                                            }}
                                                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                                                previewTarget === 'candidate'
                                                                    ? 'bg-indigo-600 text-white'
                                                                    : 'text-slate-600 hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            Candidate
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setPreviewTarget('interviewer');
                                                                setIsEditingPreview(false);
                                                            }}
                                                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                                                previewTarget === 'interviewer'
                                                                    ? 'bg-indigo-600 text-white'
                                                                    : 'text-slate-600 hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            Interviewer
                                                        </button>
                                                    </div>
                                                    {selectedCandidates.length > 1 && (
                                                        <select
                                                            value={previewCand?._id || ''}
                                                            onChange={(e) => setPreviewCandidateId(e.target.value)}
                                                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                                                        >
                                                            {selectedCandidates.map((c) => (
                                                                <option key={c._id} value={c._id}>{c.candidateName}</option>
                                                            ))}
                                                        </select>
                                                    )}
                                                </div>
                                                <span className="text-[11px] text-slate-500">
                                                    Round: <strong>{levelName || 'Round 1'}</strong> • Assign After: <strong>{assignAfterStage}</strong>
                                                </span>
                                            </div>
                                            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="text-xs text-slate-500">
                                                        <span className="font-semibold text-slate-700">To:</span>{' '}
                                                        {previewTarget === 'interviewer'
                                                            ? interviewerEmails
                                                            : (previewCand?.email || 'No email')}
                                                    </div>
                                                    {!isEditingPreview ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDraftSubject(resolvedSubj);
                                                                setDraftHtmlBody(resolvedHtml);
                                                                setIsEditingPreview(true);
                                                            }}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
                                                        >
                                                            <Edit3 size={11} />
                                                            <span>Edit</span>
                                                        </button>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 shrink-0">
                                                            <button
                                                                type="button"
                                                                onClick={() => setIsEditingPreview(false)}
                                                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                                            >
                                                                Cancel
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (previewTarget === 'interviewer') {
                                                                        setInterviewerSubject(draftSubject);
                                                                        setInterviewerHtmlBody(draftHtmlBody);
                                                                    } else {
                                                                        setCustomSubject(draftSubject);
                                                                        setCustomHtmlBody(draftHtmlBody);
                                                                    }
                                                                    setIsEditingPreview(false);
                                                                    toast.success('Email content saved');
                                                                }}
                                                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                                                            >
                                                                <Check size={11} />
                                                                <span>Save</span>
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                                {isEditingPreview ? (
                                                    <div className="space-y-2.5 pt-1">
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Subject</label>
                                                            <input
                                                                type="text"
                                                                value={draftSubject}
                                                                onChange={(e) => setDraftSubject(e.target.value)}
                                                                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-indigo-500"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Email Body</label>
                                                            <RichTextEditor
                                                                value={draftHtmlBody}
                                                                onChange={(html) => setDraftHtmlBody(html)}
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <>
                                                        <div className="text-xs text-slate-500">
                                                            <span className="font-semibold text-slate-700">Subject:</span> {resolvedSubj}
                                                        </div>
                                                        <div
                                                            className="border-t border-slate-100 pt-2.5 text-xs text-slate-700 leading-relaxed prose prose-sm max-w-none"
                                                            dangerouslySetInnerHTML={{ __html: resolvedHtml }}
                                                        />
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })()
                            ) : (
                                /* Bulk Schedule Table */
                                <div className="overflow-x-auto rounded-xl border border-slate-200">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-700">
                                            <tr>
                                                <th className="px-3.5 py-2.5">Candidate</th>
                                                <th className="px-3.5 py-2.5">Date &amp; Time</th>
                                                <th className="px-3.5 py-2.5">Mode of Interview</th>
                                                <th className="px-3.5 py-2.5">Meeting Link</th>
                                            </tr>
                                        </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {selectedCandidates.map((cand) => {
                                            const row = getCandidateSchedule(cand._id);
                                            return (
                                                <tr key={cand._id} className="hover:bg-slate-50/60">
                                                    <td className="px-3.5 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                                                        {cand.candidateName}
                                                    </td>
                                                    <td className="px-3.5 py-2.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="relative">
                                                                <Calendar size={12} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
                                                                <input
                                                                    type="date"
                                                                    value={row.date}
                                                                    onChange={(e) => updateCandidateSchedule(cand._id, 'date', e.target.value)}
                                                                    className="rounded-lg border border-slate-300 bg-white py-1 pl-6 pr-2 text-xs text-slate-700 outline-none focus:border-indigo-500"
                                                                />
                                                            </div>
                                                            <input
                                                                type="time"
                                                                value={row.time}
                                                                onChange={(e) => updateCandidateSchedule(cand._id, 'time', e.target.value)}
                                                                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-indigo-500"
                                                            />
                                                        </div>
                                                    </td>
                                                    <td className="px-3.5 py-2.5">
                                                        <div className="relative inline-flex items-center">
                                                            <Video size={12} className="pointer-events-none absolute left-2.5 text-indigo-600" />
                                                            <select
                                                                value={row.interviewMode}
                                                                onChange={(e) => updateCandidateSchedule(cand._id, 'interviewMode', e.target.value)}
                                                                className="rounded-lg border border-slate-300 bg-white py-1 pl-7 pr-6 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
                                                            >
                                                                {INTERVIEW_MODES.map((mode) => (
                                                                    <option key={mode} value={mode}>{mode}</option>
                                                                ))}
                                                            </select>
                                                        </div>
                                                    </td>
                                                    <td className="px-3.5 py-2.5">
                                                        <input
                                                            type="text"
                                                            value={row.meetingLink}
                                                            onChange={(e) => updateCandidateSchedule(cand._id, 'meetingLink', e.target.value)}
                                                            placeholder="https://meet.google.com/..."
                                                            className="w-full min-w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-indigo-500"
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            )}
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-3">
                    <div className="flex items-start gap-2 text-[11px] text-slate-500 max-w-md">
                        <Info size={14} className="text-slate-400 shrink-0 mt-0.5" />
                        <span>
                            The system will send interview invites to the selected candidates with options to Accept, Decline, or Propose a New Time.
                        </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => (step <= initialStep ? onClose() : setStep(1))}
                            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                        >
                            {step <= initialStep ? 'Cancel' : 'Back'}
                        </button>
                        {step === 1 ? (
                            <button
                                type="button"
                                onClick={() => {
                                    if (selectedIds.length === 0) {
                                        toast.error('Select at least one candidate.');
                                        return;
                                    }
                                    setStep(2);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 cursor-pointer"
                            >
                                Next <ChevronRight size={14} />
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowPreview((prev) => {
                                            const next = !prev;
                                            if (next && !sendCandidateEmail && sendInterviewerEmail) {
                                                setPreviewTarget('interviewer');
                                            }
                                            return next;
                                        });
                                    }}
                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                        showPreview
                                            ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                    }`}
                                >
                                    <Eye size={13} />
                                    {showPreview ? 'Back to Edit' : 'Preview'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSubmit}
                                    disabled={scheduling}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                                >
                                    {scheduling ? <Loader size={13} className="animate-spin" /> : <Send size={13} />}
                                    {scheduling ? 'Sending...' : 'Send Interview Invites'}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default MassInterviewScheduleModal;
