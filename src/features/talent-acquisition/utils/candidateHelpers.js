import { createdDatePresetOptions } from './CandidateListConstants.js';

export const hasReviewableApplicantProfile = (item) => Boolean(
    item &&
    (
        (item.applicantId && typeof item.applicantId === 'object') ||
        item.profileSnapshot ||
        item.publicApplicationId
    )
);

export const hasUploadedResumeFile = (resumeUrl) => (
    typeof resumeUrl === 'string' &&
    /^https?:\/\//i.test(resumeUrl.trim())
);

export const getCandidateUploadType = (candidate) => (
    hasUploadedResumeFile(candidate?.resumeUrl) ? 'CV' : 'Excel'
);

export const getCandidateUploadedByName = (candidate) => (
    `${candidate?.uploadedBy?.firstName || ''} ${candidate?.uploadedBy?.lastName || ''}`.trim()
);

export const formatCandidateStatusLabel = (status) => {
    if (typeof status !== 'string') return status;
    const trimmed = status.trim().toLowerCase();
    if (trimmed === 'interested') return 'Relevant';
    if (trimmed === 'not interested') return 'Not Relevant';
    return status;
};

export const hasCandidateCtcDetails = (candidate) => (
    (candidate?.currentCTC !== undefined && candidate?.currentCTC !== null && candidate?.currentCTC !== '')
    || (candidate?.expectedCTC !== undefined && candidate?.expectedCTC !== null && candidate?.expectedCTC !== '')
    || (candidate?.noticePeriod !== undefined && candidate?.noticePeriod !== null && candidate?.noticePeriod !== '')
);

export const getRoundsForPhase = (candidate, phase) => (
    Array.isArray(candidate?.interviewRounds)
        ? candidate.interviewRounds.filter((round) => Number(round.phase || 1) === Number(phase))
        : []
);

export const getPhase2InterviewStatusValue = (candidate = {}) => {
    const normalized = String(candidate?.phase2InterviewStatus || '').trim();
    if (['Scheduled', 'Rejected', 'Shortlisted', 'Did not Turn up'].includes(normalized)) {
        return normalized;
    }

    if (candidate?.phase2Decision === 'Rejected') {
        return 'Rejected';
    }

    if (candidate?.phase2Decision === 'Selected') {
        return 'Shortlisted';
    }

    if (candidate?.phase2Decision === 'Did Not Turn Up' || candidate?.phase2Decision === 'Did not Turn up') {
        return 'Did not Turn up';
    }

    if (candidate?.phase2Decision === 'Left in between') {
        return 'Left in between';
    }

    return '';
};

export const getDisplayInterviewRoundsForPhase = (candidate, phase) => {
    const rounds = getRoundsForPhase(candidate, phase);
    if (phase !== 2 || rounds.length > 0) {
        return rounds;
    }

    const phase2InterviewStatus = getPhase2InterviewStatusValue(candidate);
    const phase2Feedback = String(candidate?.phase2InterviewerFeedback || '').trim();
    if (!phase2InterviewStatus && !phase2Feedback) {
        return [];
    }

    return [{
        _id: 'phase2-imported-interview-summary',
        phase: 2,
        status: phase2InterviewStatus === 'Rejected'
            ? 'Failed'
            : phase2InterviewStatus === 'Shortlisted'
                ? 'Passed'
                : phase2InterviewStatus === 'Did not Turn up'
                    ? 'Skipped'
                    : 'Scheduled',
        displayStatusLabel: phase2InterviewStatus || 'Scheduled',
        feedback: candidate?.phase2InterviewerFeedback || '',
        rating: null,
        skillRatings: []
    }];
};

export const hasPhase2InterviewActivity = (candidate = {}) => {
    return getDisplayInterviewRoundsForPhase(candidate, 2).length > 0;
};

export const getInterviewFilterValue = (rounds = []) => {
    if (!Array.isArray(rounds) || rounds.length === 0) {
        return null;
    }

    const hasFailed = rounds.some((round) => round.status === 'Failed');
    if (hasFailed) {
        return 'Failed';
    }

    const hasScheduled = rounds.some((round) => ['Pending', 'Scheduled'].includes(round.status));
    if (hasScheduled) {
        return 'Scheduled';
    }

    const allClosed = rounds.every((round) => ['Passed', 'Skipped'].includes(round.status));
    if (allClosed) {
        return 'Shortlisted';
    }

    return 'Scheduled';
};

export const getInterviewSummaryValue = (rounds = []) => {
    if (!Array.isArray(rounds) || rounds.length === 0) {
        return null;
    }

    if (rounds.some((round) => round.status === 'Failed')) {
        return 'Failed';
    }

    if (rounds.some((round) => ['Left in between', 'Left In Between', 'LIB'].includes(round.status))) {
        return 'Left in between';
    }

    if (rounds.some((round) => ['Did Not Turn Up', 'Did not turn up', 'Did Not Turnup', 'DNTU'].includes(round.status))) {
        return 'Did Not Turn Up';
    }

    if (rounds.some((round) => round.status === 'Pending')) {
        return 'Pending';
    }

    if (rounds.some((round) => round.status === 'Scheduled')) {
        return 'Scheduled';
    }

    if (rounds.every((round) => round.status === 'Skipped')) {
        return 'Skipped';
    }

    const allClosed = rounds.every((round) => ['Passed', 'Skipped'].includes(round.status));
    if (allClosed) {
        return 'Shortlisted';
    }

    return 'Pending';
};

export const getRoundExportInterviewStatus = (round = {}) => {
    if (round.status === 'Failed') return 'Rejected';
    if (round.status === 'Passed') return 'Shortlisted';
    if (round.status === 'Skipped') return 'Did not Turn up';
    return 'Scheduled';
};

export const getPhase2InterviewStatusExportValue = (candidate = {}) => getPhase2InterviewStatusValue(candidate);

export const isRoundScheduledStatus = (status = '') => {
    const s = String(status || '').trim();
    if (!s || s === 'Pending' || s === 'Scheduled') return true;
    const closedStatuses = [
        'passed', 'pass', 'shortlisted',
        'failed', 'fail', 'rejected',
        'did not turn up', 'did not turnup', 'dntu', 'skipped', 'no show',
        'left in between', 'lib'
    ];
    return !closedStatuses.includes(s.toLowerCase());
};

export const isRoundPassedStatus = (status = '') => {
    const s = String(status || '').trim().toLowerCase();
    return s === 'passed' || s === 'pass' || s === 'shortlisted';
};

export const matchesInterviewFilter = (rounds = [], filterValue = 'All', targetRoundName = '') => {
    if (filterValue === 'All') {
        return true;
    }

    if (!Array.isArray(rounds) || rounds.length === 0) {
        return false;
    }

    if (filterValue === 'Scheduled') {
        return rounds.length > 0;
    }

    const targetRound = String(targetRoundName || '').trim().toLowerCase();
    const targetRounds = targetRound
        ? rounds.filter(r => String(r.levelName || '').trim().toLowerCase() === targetRound)
        : rounds;

    if (targetRounds.length === 0) {
        return false;
    }

    const normFilter = String(filterValue || '').trim().toLowerCase();

    if (normFilter === 'passed' || normFilter === 'shortlisted') {
        return targetRounds.some(r => ['passed', 'pass', 'shortlisted'].includes(String(r.status || '').trim().toLowerCase()));
    }

    if (normFilter === 'failed' || normFilter === 'rejected') {
        return targetRounds.some(r => ['failed', 'fail', 'rejected'].includes(String(r.status || '').trim().toLowerCase()));
    }

    if (normFilter === 'did not turn up' || normFilter === 'did not turnup' || normFilter === 'dntu' || normFilter === 'skipped') {
        return targetRounds.some(r => ['did not turn up', 'did not turnup', 'skipped', 'no show', 'dntu'].includes(String(r.status || '').trim().toLowerCase()));
    }

    if (normFilter === 'left in between' || normFilter === 'lib') {
        return targetRounds.some(r => ['left in between', 'lib'].includes(String(r.status || '').trim().toLowerCase()));
    }

    if (normFilter === 'pending' || normFilter === 'in_process') {
        return targetRounds.some(r => isRoundScheduledStatus(r.status));
    }

    return getInterviewFilterValue(targetRounds) === filterValue;
};

export const normalizeMultiValueFilter = (values = []) => [...new Set(
    (Array.isArray(values) ? values : [values])
        .map((value) => String(value || '').trim())
        .filter(Boolean)
)];

export const matchesMultiValueFilter = (selectedValues = [], candidateValue = '') => {
    const normalizedSelections = normalizeMultiValueFilter(selectedValues);
    if (normalizedSelections.length === 0) {
        return true;
    }

    const normalizedCandidateValue = String(candidateValue || '').trim();
    return normalizedCandidateValue ? normalizedSelections.includes(normalizedCandidateValue) : false;
};

export const getMultiFilterLabel = (selectedValues = [], fallbackLabel) => {
    if (selectedValues.length === 0) {
        return fallbackLabel;
    }

    if (selectedValues.length === 1) {
        return selectedValues[0];
    }

    return `${selectedValues.length} selected`;
};

export const formatDateInputValue = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const getPresetDateRange = (preset) => {
    if (!preset) {
        return { startDate: '', endDate: '' };
    }

    const today = new Date();
    const startDate = new Date(today);

    switch (preset) {
        case 'today':
            break;
        case 'last2days':
            startDate.setDate(today.getDate() - 1);
            break;
        case 'last7days':
            startDate.setDate(today.getDate() - 6);
            break;
        case 'last2weeks':
            startDate.setDate(today.getDate() - 13);
            break;
        case 'thisMonth':
            startDate.setDate(1);
            break;
        default:
            return { startDate: '', endDate: '' };
    }

    return {
        startDate: formatDateInputValue(startDate),
        endDate: formatDateInputValue(today)
    };
};

export const getDefaultDateFilterState = () => {
    return {
        createdDatePreset: '',
        dateFilterField: '',
        dateFrom: '',
        dateTo: ''
    };
};

export const getCreatedDatePresetLabel = (preset) => (
    createdDatePresetOptions.find((option) => option.value === preset)?.label || 'Sort'
);

export const getDecisionColor = (decision) => {
    switch (decision) {
        case 'Selected': return 'text-purple-600 font-bold';
        case 'Shortlisted': return 'text-emerald-600 font-bold';
        case 'Profile Shared': return 'text-sky-600 font-bold';
        case 'Phase 3 Offer Stage': return 'text-purple-600 font-bold';
        case 'Offer Sent': return 'text-blue-600 font-bold';
        case 'Offer Accepted': return 'text-amber-600 font-bold';
        case 'Joined': return 'text-emerald-600 font-bold';
        case 'Did Not Turn Up':
        case 'Left in between': return 'text-rose-600 font-bold';
        case 'No Show':
        case 'Offer Declined': return 'text-rose-600 font-bold';
        case 'Rejected': return 'text-red-600 font-bold';
        case 'On Hold': return 'text-amber-600 font-bold';
        default: return 'text-slate-600';
    }
};

export const getInterviewStatusSummary = (rounds = []) => {
    if (!rounds || rounds.length === 0) return { label: '', color: 'text-slate-400 bg-slate-50 border-slate-200' };

    if (rounds.length === 1 && rounds[0]?.displayStatusLabel) {
        const displayStatus = rounds[0].displayStatusLabel;
        if (displayStatus === 'Rejected') {
            return { label: 'Rejected', color: 'text-red-700 bg-red-50 border-red-200' };
        }

        if (displayStatus === 'Left in between') {
            return { label: 'Left in between', color: 'text-rose-700 bg-rose-50 border-rose-200' };
        }

        if (displayStatus === 'Did Not Turn Up') {
            return { label: 'Did not turn up', color: 'text-slate-700 bg-slate-50 border-slate-200' };
        }

        if (displayStatus === 'Scheduled') {
            return { label: 'Scheduled', color: 'text-blue-700 bg-blue-50 border-blue-200' };
        }

        if (displayStatus === 'Shortlisted') {
            return { label: 'Shortlisted', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
        }
    }

    const interviewStatus = getInterviewSummaryValue(rounds);

    if (interviewStatus === 'Failed') {
        return { label: 'Rejected', color: 'text-red-700 bg-red-50 border-red-200' };
    }

    if (interviewStatus === 'Left in between') {
        return { label: 'Left in between', color: 'text-rose-700 bg-rose-50 border-rose-200' };
    }

    if (interviewStatus === 'Did Not Turn Up') {
        return { label: 'Did not turn up', color: 'text-slate-700 bg-slate-50 border-slate-200' };
    }

    if (interviewStatus === 'Pending') {
        return { label: 'Pending', color: 'text-amber-700 bg-amber-50 border-amber-200' };
    }

    if (interviewStatus === 'Scheduled') {
        return { label: 'Scheduled', color: 'text-blue-700 bg-blue-50 border-blue-200' };
    }

    if (interviewStatus === 'Skipped') {
        return { label: 'Did not turn up', color: 'text-slate-700 bg-slate-50 border-slate-200' };
    }

    if (interviewStatus === 'Shortlisted') {
        return { label: 'Shortlisted', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
    }

    return { label: '', color: 'text-slate-400 bg-slate-50 border-slate-200' };
};

/**
 * Safely converts an ISO date or Date object to local HTML datetime-local format (YYYY-MM-DDTHH:mm)
 * preserving the user's local timezone (preventing UTC shift).
 */
export const toLocalDatetimeInput = (dateVal, timeZone = 'Asia/Kolkata') => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: timeZone || 'Asia/Kolkata',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23'
        }).formatToParts(d);

        const getPart = (type) => parts.find((p) => p.type === type)?.value || '';
        const y = getPart('year');
        const m = getPart('month');
        const day = getPart('day');
        let h = getPart('hour');
        if (h === '24') h = '00';
        const min = getPart('minute');
        return `${y}-${m}-${day}T${h}:${min}`;
    } catch {
        const pad = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
};

/**
 * Converts a datetime-local value (e.g. "2026-09-22T14:30") into a full ISO string with timezone.
 * Defaults to IST (+05:30) so local client machine timezones (e.g. UTC/EDT) do not cause drift.
 */
export const toIsoFromLocalDatetime = (localString, timeZoneOffset = '+05:30') => {
    if (!localString) return undefined;
    const str = String(localString).trim();
    if (!str) return undefined;
    if (/Z$/i.test(str) || /[+-]\d{2}(:?\d{2})?$/.test(str)) {
        return str;
    }
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
    if (match) {
        const [_, y, m, d, h, min, s = '00'] = match;
        const isoWithOffset = `${y}-${m}-${d}T${h}:${min}:${s}${timeZoneOffset}`;
        const parsed = new Date(isoWithOffset);
        if (!isNaN(parsed.getTime())) return parsed.toISOString();
    }
    const fallback = new Date(str);
    return isNaN(fallback.getTime()) ? undefined : fallback.toISOString();
};

/**
 * Format interview date & time with timezone abbreviation (e.g. "22 Sep, 02:30 PM IST").
 * Always renders in IST (Asia/Kolkata) as requested.
 */
export const formatInterviewDate = (dateVal, includeTime = true, timeZone = 'Asia/Kolkata') => {
    if (!dateVal) return '';
    try {
        const d = new Date(dateVal);
        if (isNaN(d.getTime())) return '';

        const tz = timeZone || 'Asia/Kolkata';

        // Extract day and month in target timezone
        const dateParts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            day: '2-digit',
            month: 'short'
        }).formatToParts(d);

        const getPart = (parts, type) => parts.find((p) => p.type === type)?.value || '';
        const day = getPart(dateParts, 'day');
        let month = getPart(dateParts, 'month');
        if (month.length > 3) month = month.slice(0, 3);
        const datePart = `${day} ${month}`;

        if (!includeTime) return datePart;

        const timePart = d.toLocaleTimeString('en-US', {
            timeZone: tz,
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });

        const tzSuffix = (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') ? 'IST' : tz;
        return `${datePart}, ${timePart} ${tzSuffix}`.trim();
    } catch {
        return '';
    }
};

const toTitleCaseNameWord = (word) => {
    if (!word) return '';
    return word
        .toLocaleLowerCase()
        .replace(/(^|[-'’])(\p{L})/gu, (match, sep, char) => `${sep}${char.toLocaleUpperCase()}`);
};

export const normalizeCandidateName = (rawName = '') => {
    if (typeof rawName !== 'string') return '';

    const cleaned = rawName
        .normalize('NFKC')
        .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
        .replace(/\u00A0/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) return '';

    return cleaned
        .split(' ')
        .map(toTitleCaseNameWord)
        .join(' ');
};
