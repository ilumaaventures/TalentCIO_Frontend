import React, { useState, useRef } from 'react';
import { loadExcelJS } from '@/lib/dynamicLibs';
import { X, Upload, FileText, CheckCircle, XCircle, AlertCircle, Loader, ArrowRight, Download } from 'lucide-react';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import { saveAs } from 'file-saver';
import { format } from 'date-fns';
import { useAuth } from '@/features/auth/context/AuthContext';
import { toIsoFromLocalDatetime } from '@/features/talent-acquisition/utils/candidateHelpers';

const normalizeSkillLabel = (value) => String(value || '').trim();
const normalizeSkillKey = (value) => normalizeSkillLabel(value).toLowerCase();
const normalizeHeaderValue = (value) => String(value || '').trim().toLowerCase();
const ROUND_INTERVIEW_STATUS_OPTIONS = ['Shortlisted', 'Rejected', 'Scheduled', 'Did not Turn up'];
const PHASE2_INTERVIEW_STATUS_OPTIONS = ['Scheduled', 'Did not Turn up'];
const ALL_PHASE2_INTERVIEW_STATUS_OPTIONS = ['Scheduled', 'Did not Turn up', 'Shortlisted', 'Rejected'];
const PROFILE_SHORTLISTED_OPTIONS = ['Yes', 'No', 'Did Not Turn Up', 'On Hold'];
const PROFILE_SHORTLISTED_HEADER = 'Profile Shortlisted';
const LEGACY_CANDIDATE_STATUS_OPTIONS = ['Interested', 'Not Interested', 'Not Relevant', 'Not Picking', 'High expectation', 'Long Notice period', 'Location Not suitable'];

const getCandidateStatusOptionsForImport = (request) => {
    if (request?.useDynamicPhases && Array.isArray(request?.phases) && request.phases.length > 0) {
        const firstPhase = [...request.phases].sort((left, right) => (left.order || 0) - (right.order || 0))[0];
        const dynamicOptions = (firstPhase?.statusOptions || [])
            .map((option) => String(option?.value || option?.label || '').trim())
            .filter(Boolean);

        if (dynamicOptions.length > 0) {
            return [...new Set(dynamicOptions)];
        }
    }

    return LEGACY_CANDIDATE_STATUS_OPTIONS;
};

const normalizeCandidateImportStatus = (value, allowedStatuses = LEGACY_CANDIDATE_STATUS_OPTIONS) => {
    const rawStatus = String(value || '').trim();
    if (!rawStatus) {
        return { value: '', isValid: true };
    }

    if (rawStatus.toLowerCase() === 'relevant') {
        const interestedOption = allowedStatuses.find((statusOption) => (
            String(statusOption || '').trim().toLowerCase() === 'interested'
        ));
        if (interestedOption) {
            return { value: interestedOption, isValid: true };
        }
    }

    if (rawStatus.toLowerCase() === 'not interested') {
        const notRelevantOption = allowedStatuses.find((statusOption) => (
            String(statusOption || '').trim().toLowerCase() === 'not relevant'
        ));
        if (notRelevantOption) {
            return { value: notRelevantOption, isValid: true };
        }
    }

    const matchedStatus = allowedStatuses.find((statusOption) => (
        String(statusOption || '').trim().toLowerCase() === rawStatus.toLowerCase()
    ));

    return matchedStatus
        ? { value: matchedStatus, isValid: true }
        : { value: rawStatus, isValid: false };
};

const normalizeRoundImportStatus = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) {
        return { excelValue: '', systemValue: null, isValid: true };
    }

    if (normalized === 'shortlisted') {
        return { excelValue: 'Shortlisted', systemValue: 'Passed', isValid: true };
    }

    if (normalized === 'rejected') {
        return { excelValue: 'Rejected', systemValue: 'Failed', isValid: true };
    }

    if (normalized === 'scheduled') {
        return { excelValue: 'Scheduled', systemValue: 'Scheduled', isValid: true };
    }

    if (normalized === 'did not turn up') {
        return { excelValue: 'Did not Turn up', systemValue: 'Skipped', isValid: true };
    }

    return { excelValue: String(value || '').trim(), systemValue: null, isValid: false };
};

const normalizePhase2InterviewStatus = (value) => {
    const normalized = String(value || '').trim().toLowerCase();
    if (!normalized) {
        return { value: 'None', isValid: true };
    }

    if (normalized === 'scheduled') {
        return { value: 'Scheduled', isValid: true };
    }

    if (normalized === 'rejected') {
        return { value: 'Rejected', isValid: true };
    }

    if (normalized === 'shortlisted') {
        return { value: 'Shortlisted', isValid: true };
    }

    if (normalized === 'did not turn up') {
        return { value: 'Did not Turn up', isValid: true };
    }

    return { value: String(value || '').trim(), isValid: false };
};

const hasInvalidYesNoValue = (rawValue, parsedValue) => {
    const normalized = String(rawValue || '').trim();
    return normalized !== '' && parsedValue === null;
};

const normalizeProfileShortlistedValue = (value) => {
    const rawValue = String(value || '').trim();
    const normalized = rawValue.toLowerCase();

    if (!normalized) {
        return { value: '', decision: '', isValid: true };
    }

    if (normalized === 'yes') {
        return { value: 'Yes', decision: 'Shortlisted', isValid: true };
    }

    if (normalized === 'no') {
        return { value: 'No', decision: 'Rejected', isValid: true };
    }

    if (normalized === 'did not turn up') {
        return { value: 'Did Not Turn Up', decision: 'Did Not Turn Up', isValid: true };
    }

    if (normalized === 'on hold') {
        return { value: 'On Hold', decision: 'On Hold', isValid: true };
    }

    return { value: rawValue, decision: '', isValid: false };
};

const BulkCandidateImport = ({ hiringRequestId, isOpen, onClose, onImportSuccess }) => {
    const { user } = useAuth();
    const [, setFile] = useState(null);
    const [previewData, setPreviewData] = useState([]);
    const [isParsing, setIsParsing] = useState(false);
    const [importing, setImporting] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0, success: 0, failed: 0 });
    const [importResults, setImportResults] = useState(null);
    const [activeTab, setActiveTab] = useState('upload'); // 'upload', 'preview', 'summary'
    const [users, setUsers] = useState([]);
    const [existingCandidates, setExistingCandidates] = useState([]);
    const [request, setRequest] = useState(null);
    const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
    const canOverrideExistingDuplicateImport = user?.permissions?.includes('ta.requisition.manage.assigned');

    const fileInputRef = useRef(null);
    const normalizeStatusKey = (value) => String(value || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '_');
    const normalizeEntityId = (value) => String(value?._id || value || '');
    const getUploaderName = (candidate) => {
        const uploadedBy = candidate?.uploadedBy;
        if (!uploadedBy) return '';

        const fullName = [uploadedBy.firstName, uploadedBy.lastName]
            .map((part) => String(part || '').trim())
            .filter(Boolean)
            .join(' ');

        return fullName || String(uploadedBy.email || '').trim();
    };

    const getImportErrorReason = (error) => {
        const payload = error?.response?.data;

        if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
            return payload.errors.join(', ');
        }

        if (typeof payload?.error === 'string' && payload.error.trim()) {
            return payload.error.trim();
        }

        if (typeof payload?.message === 'string' && payload.message.trim() && payload.message.trim() !== 'Server error') {
            return payload.message.trim();
        }

        if (typeof error?.message === 'string' && error.message.trim() && !error.message.includes('status code')) {
            return error.message.trim();
        }

        return 'Server error';
    };

    const normalizeDynamicImportStatus = (rawStatus) => {
        if (!request?.useDynamicPhases || !Array.isArray(request?.phases) || request.phases.length === 0) {
            return rawStatus;
        }

        const firstPhase = [...request.phases].sort((left, right) => (left.order || 0) - (right.order || 0))[0];
        const normalizedTarget = normalizeStatusKey(rawStatus);
        if (!firstPhase || !normalizedTarget) {
            return rawStatus;
        }

        const matchedStatusOption = (firstPhase.statusOptions || []).find((option) => (
            normalizeStatusKey(option?.value) === normalizedTarget ||
            normalizeStatusKey(option?.label) === normalizedTarget
        ));

        return matchedStatusOption?.value || rawStatus;
    };

    const normalizeUsers = (payload) => {
        const list = (payload?.success && Array.isArray(payload.data))
            ? payload.data
            : (Array.isArray(payload) ? payload : []);
        return list.filter((u) => u?.isActive !== false);
    };

    const normalizeCandidates = (payload) => {
        if (Array.isArray(payload?.candidates)) return payload.candidates;
        if (Array.isArray(payload?.data)) return payload.data;
        if (Array.isArray(payload)) return payload;
        return [];
    };

    React.useEffect(() => {
        if (isOpen) {
            const fetchData = async () => {
                try {
                    const [usersRes, candidatesRes, requestRes] = await Promise.all([
                        api.get('/admin/users', { params: { active: true } }),
                        api.get(`/ta/candidates/${hiringRequestId}`),
                        api.get(`/ta/hiring-request/${hiringRequestId}`)
                    ]);
                    setUsers(normalizeUsers(usersRes.data));
                    setExistingCandidates(normalizeCandidates(candidatesRes.data));
                    setRequest(requestRes.data);
                } catch (error) {
                    console.error('Error fetching import data:', error);
                }
            };
            fetchData();
        }
    }, [isOpen, hiringRequestId]);

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile && (droppedFile.name.endsWith('.xlsx') || droppedFile.name.endsWith('.xls'))) {
            processFile(droppedFile);
        } else {
            toast.error('Please upload a valid Excel file (.xlsx or .xls)');
        }
    };

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            processFile(selectedFile);
        }
    };

    const extractNumeric = (val) => {
        if (typeof val === 'number') return val;
        if (typeof val !== 'string') return 0;
        const matches = val.match(/(\d+(\.\d+)?)/);
        return matches ? parseFloat(matches[1]) : 0;
    };

    const hasMeaningfulCellValue = (val) => {
        if (val === null || val === undefined) return false;
        if (typeof val === 'string') {
            const normalized = val.trim().toLowerCase();
            return normalized !== '' && normalized !== '-' && normalized !== 'na' && normalized !== 'n/a';
        }
        return true;
    };

    const parseExcelDate = (dateVal) => {
        if (!dateVal || dateVal === '-') return null;
        try {
            let finalDate = null;
            if (dateVal instanceof Date) {
                finalDate = dateVal;
            } else if (typeof dateVal === 'string') {
                const str = dateVal.trim();
                const parsed = new Date(str);
                if (!isNaN(parsed.getTime())) {
                    finalDate = parsed;
                } else {
                    const parts = str.split(/[-/]/);
                    if (parts.length === 3) {
                        const [p1, p2, p3] = parts.map(Number);
                        if (p3 > 1000) {
                            finalDate = new Date(p3, p2 - 1, p1);
                        } else if (p1 > 1000) {
                            finalDate = new Date(p1, p2 - 1, p3);
                        }
                    }
                }
            } else if (typeof dateVal === 'number') {
                const excelEpoch = new Date(1899, 11, 30);
                finalDate = new Date(excelEpoch.getTime() + dateVal * 86400000);
            }

            if (finalDate && !isNaN(finalDate.getTime())) {
                return finalDate;
            }
        } catch (e) {
            console.error('Error parsing date:', e);
        }
        return null;
    };

    const mapSource = (source) => {
        if (!source) return 'Other';
        const s = String(source).toLowerCase().trim();
        if (s.includes('naukri')) return 'Job Portal';
        if (s.includes('referral')) return 'Referral';
        if (s.includes('linkedin')) return 'LinkedIn';
        if (s.includes('consultancy')) return 'Consultancy';
        if (s.includes('internal')) return 'Internal Database';
        return 'Other';
    };

    const parseYesNo = (value) => {
        const normalized = String(value || '').trim().toLowerCase();
        if (['yes', 'true', '1', 'shortlisted', 'passed', 'pass', 'selected'].includes(normalized)) return true;
        if (['no', 'false', '0', 'rejected', 'failed', 'fail'].includes(normalized)) return false;
        return null;
    };

    const detectTwoTierHeader = (row1, row2) => {
        const row1Values = [];
        const row2Values = [];

        row1.eachCell({ includeEmpty: true }, (cell) => {
            row1Values.push(normalizeHeaderValue(cell.value));
        });

        row2.eachCell({ includeEmpty: true }, (cell) => {
            row2Values.push(normalizeHeaderValue(cell.value));
        });

        const row1HasMainSection = row1Values.some((value) => (
            value === 'technical skills (experience)' ||
            value === 'basic info' ||
            value.startsWith('round ')
        ));

        const row2HasCandidateHeaders = row2Values.some((value) => (
            value === 's.no' ||
            value === 'sl no' ||
            value === 'serial no' ||
            value === 'name of candidate' ||
            value === 'email' ||
            value === 'mobile no.'
        ));

        return row1HasMainSection && row2HasCandidateHeaders;
    };



    const processFile = async (file) => {
        if (!file) return;

        // Verify if file has content and is readable (prevents 0-byte virtual/cloud file errors)
        if (file.size === 0) {
            toast.error('The selected file is empty or unreadable. If this is a cloud file (e.g. Google Drive), please download it to your device first.');
            return;
        }

        setIsParsing(true);
        setFile(file);
        try {
            // Load users immediately if they haven't yet
            let currentUsers = users;
            if (currentUsers.length === 0) {
                try {
                    const res = await api.get('/admin/users', { params: { active: true } });
                    currentUsers = normalizeUsers(res.data);
                    setUsers(currentUsers);
                } catch (e) {
                    console.error('Failed to load users for import', e);
                }
            }

            const ExcelJS = await loadExcelJS();
            const workbook = new ExcelJS.Workbook();
            const arrayBuffer = await file.arrayBuffer();
            await workbook.xlsx.load(arrayBuffer);
            const worksheet = workbook.worksheets[0];
            if (!worksheet) {
                throw new Error('No worksheets found in the Excel file');
            }

            const rows = [];
            const row1 = worksheet.getRow(1);
            const row2 = worksheet.getRow(2);

            const headers = {};
            const tier1Headers = {}; // Main categories (Basic Info, Round 1, etc.)
            const headerLabels = {}; // Preserve original header casing for skill names

            // Check if it's a two-tier header format (standard in our new template)
            const isTwoTier = detectTwoTierHeader(row1, row2);

            if (isTwoTier) {
                // Tier 1 (Main Headings)
                row1.eachCell({ includeEmpty: true }, (cell, colNumber) => {
                    const val = cell.value?.toString().trim();
                    if (val) {
                        tier1Headers[colNumber] = val;
                    } else if (tier1Headers[colNumber - 1]) {
                        // Support merged cells if ExcelJS doesn't explode them
                        tier1Headers[colNumber] = tier1Headers[colNumber - 1];
                    }
                });

                // Tier 2 (Sub-Headers)
                row2.eachCell((cell, colNumber) => {
                    const rawVal = cell.value?.toString().trim();
                    const val = rawVal?.toLowerCase();
                    if (val) {
                        headers[val] = colNumber;
                        headerLabels[colNumber] = rawVal;
                    }
                });
            } else {
                // Legacy Single Row Header
                row1.eachCell((cell, colNumber) => {
                    const rawVal = cell.value?.toString().trim();
                    const val = rawVal?.toLowerCase();
                    if (val) {
                        headers[val] = colNumber;
                        headerLabels[colNumber] = rawVal;
                    }
                });
            }

            // Improved Column Mapping (Case-insensitive)
            const columnMapping = {
                candidateName: ['name of candidate', 'candidate name', 'name', 'full name', 'candidate'],
                email: ['email', 'email id', 'email address'],
                mobile: ['mobile no.', 'mobile', 'phone', 'contact', 'mobile number'],
                qualification: ['qualification', 'degree', 'education'],
                currentLocation: ['location', 'current location', 'city'],
                preferredLocation: ['preferred location', 'pref location'],
                source: ['source', 'recruitment source'],
                profilePulledBy: ['profile pulled by', 'sourcing recruiter', 'pulled by'],
                calledBy: ['calling by', 'called by'],
                rate: ['rate', 'billing rate'],
                totalExperience: ['total experience', 'total exp', 'total expe', 'total experience (years)', 'experience', 'exp'],
                relevantExperience: ['relevant experience', 'rel exp', 'rel. exp', 'relevant exp', 'rel experience', 'relevant experience (years)'],
                currentCompany: ['company', 'current company', 'organization'],
                currentCTC: ['ctc', 'current ctc', 'cctc'],
                expectedCTC: ['expected ctc', 'exp ctc', 'ectc'],
                noticePeriod: ['notice period(days)', 'notice period (days)', 'notice period days', 'notice period', 'np'],
                tatToJoin: ['tat', 'tat to join'],
                inHandOffer: ['any offer in hand', 'offer in hand', 'counter offer'],
                status: ['status', 'round 1', 'initial status'],
                remark: ['remark', 'remarks', 'comments'],
                customRemark: ['custom remark', 'custom remarks'],
                offerCompany: ['offer company', 'company offered'],
                offerJoiningDate: ['date of joining new company', 'date of joining new company', 'joining date new company', 'new company doj'],
                lastWorkingDay: ['last working day', 'lwd', 'date of exit', 'last working date'],
                interviewDetails: ['interview details', 'interviews'],
                interviewRemark: ['interview remark', 'evaluator feedback', 'interview summary'],
                compSkillAssessment: ['comprehensive skill assessment', 'skill assessment', 'detailed ratings'],
                interviewerName: ['interviewer name', 'panel name', 'evaluated by'],
                isShortlisted: ['profile shortlisted (yes/no)', 'profile shortlisted', 'is shortlisted', 'phase 1 shortlisted'],
                profileShared: ['profile shared', 'profile shared (yes/no)', 'shared profile', 'shared with client'],
                phase2Shortlisted: ['shortlisted (phase 2)', 'phase 2 shortlisted', 'shortlisted phase 2', 'phase 2 shortlisted (yes/no)'],
                phase2Selected: ['selected (phase 2)', 'phase 2 selected', 'selected phase 2'],
                phase2Decision: ['phase 2 decision', 'phase2 decision', 'decision (phase 2)', 'phase 2 decision status', 'phase 2 final decision'],
                phase2InterviewerFeedback: ['interviewer feedback (phase 2)', 'phase 2 interviewer feedback', 'phase 2 feedback'],
                phase2InterviewStatus: ['interview status (phase2)', 'phase 2 interview status', 'interview status phase 2']
            };

            const reqMustHave = request?.requirements?.mustHaveSkills;
            let techSkills = [];
            let softSkills = [];
                if (reqMustHave && typeof reqMustHave === 'object' && !Array.isArray(reqMustHave)) {
                    techSkills = (reqMustHave.technical || []).map(s => typeof s === 'string' ? s : (s?.skill || ''));
                    softSkills = (reqMustHave.softSkills || []).map(s => typeof s === 'string' ? s : (s?.skill || ''));
                } else if (Array.isArray(reqMustHave)) {
                    techSkills = reqMustHave.map(s => typeof s === 'string' ? s : (s?.skill || ''));
                }

                const canonicalTechSkillMap = new Map(
                    techSkills
                        .map(skill => normalizeSkillLabel(skill))
                        .filter(Boolean)
                        .map(skill => [normalizeSkillKey(skill), skill])
                );

            const candidateStatusOptions = getCandidateStatusOptionsForImport(request);

            worksheet.eachRow((row, rowNumber) => {
                if (rowNumber === 1 || (isTwoTier && rowNumber === 2)) return; // Skip headers

                // Helper to safely extract a primitive from any ExcelJS cell value
                const sanitizeCellValue = (val) => {
                    if (val === null || val === undefined) return null;
                    if (val instanceof Date) return val;
                    if (typeof val !== 'object') return val;
                    // ExcelJS rich-text object: { richText: [{ text: '...' }, ...] }
                    if (Array.isArray(val.richText)) {
                        return val.richText.map(r => r.text || '').join('') || null;
                    }
                    // Formula result or hyperlink
                    if (val.result !== undefined) return val.result;
                    if (val.text !== undefined) return val.text;
                    // Last resort – stringify so React never receives a raw object
                    try { return JSON.stringify(val); } catch { return String(val); }
                };

                const getCellValue = (keys) => {
                    if (!keys || !Array.isArray(keys)) return null;
                    // 1. Try exact matches first
                    for (const key of keys) {
                        const colIndex = headers[key];
                        if (colIndex) {
                            const cell = row.getCell(colIndex);
                            const val = cell.value;
                            if (val === null || val === undefined) continue;
                            return sanitizeCellValue(val);
                        }
                    }

                    // 1.5 Fuzzy matching for shortlist/decision fields (ensuring profile is present so it never matches Phase 2)
                    if (keys.includes('profile shortlisted (yes/no)')) {
                        const fuzzyKey = Object.keys(headers).find(h => 
                            (h.includes('profile') && h.includes('shortlisted')) || (h.includes('profile') && h.includes('yes/no'))
                        );
                        if (fuzzyKey) {
                            return sanitizeCellValue(row.getCell(headers[fuzzyKey]).value);
                        }
                    }

                    // 2. Fallback for Name: look for any header containing 'name' but not other specific things
                    if (keys.includes('name')) {
                        const nameHeader = Object.keys(headers).find(h =>
                            (h.includes('name') && !h.includes('company') && !h.includes('referral') && !h.includes('profile'))
                        );
                        if (nameHeader) {
                            const colIndex = headers[nameHeader];
                            const cell = row.getCell(colIndex);
                            return sanitizeCellValue(cell.value);
                        }
                    }
                    return null;
                };

                // Ensure text fields are always strings (Excel can return numbers, booleans, etc.)
                const toStr = (v) => (v != null ? String(v) : null);
                const rawShortlistedValue = getCellValue(columnMapping.isShortlisted);
                const rawProfileSharedValue = getCellValue(columnMapping.profileShared);
                const rawPhase2ShortlistedValue = getCellValue(columnMapping.phase2Shortlisted);
                const rawPhase2SelectedValue = getCellValue(columnMapping.phase2Selected);
                const rawPhase2DecisionValue = toStr(getCellValue(columnMapping.phase2Decision));
                const normalizedProfileShortlisted = normalizeProfileShortlistedValue(rawShortlistedValue);
                const profileSharedFlag = parseYesNo(rawProfileSharedValue);
                const phase2ShortlistedFlag = parseYesNo(rawPhase2ShortlistedValue);
                const phase2SelectedFlag = parseYesNo(rawPhase2SelectedValue);
                const phase2InterviewerFeedback = toStr(getCellValue(columnMapping.phase2InterviewerFeedback));
                const rawPhase2InterviewStatus = toStr(getCellValue(columnMapping.phase2InterviewStatus));
                const normalizedPhase2InterviewStatus = normalizePhase2InterviewStatus(rawPhase2InterviewStatus);
                const derivedPhase2Decision = (() => {
                    // Explicit phase2Decision column takes highest priority
                    if (rawPhase2DecisionValue) {
                        const norm = rawPhase2DecisionValue.trim().toLowerCase();
                        if (norm === 'shortlisted') return 'Shortlisted';
                        if (norm === 'selected') return 'Selected';
                        if (norm === 'rejected') return 'Rejected';
                        if (norm === 'on hold') return 'On Hold';
                        if (norm === 'did not turn up') return 'Did Not Turn Up';
                        if (norm === 'left in between') return 'Left in between';
                    }
                    // "Selected (Phase 2)" = Yes → Selected
                    if (phase2SelectedFlag === true) return 'Selected';
                    // "Shortlisted (Phase 2)" = Yes → Shortlisted, = No → Rejected
                    if (phase2ShortlistedFlag === true) return 'Shortlisted';
                    if (phase2ShortlistedFlag === false) return 'Rejected';
                    // Interview status fallbacks
                    if (normalizedPhase2InterviewStatus.value === 'Rejected') return 'Rejected';
                    if (normalizedPhase2InterviewStatus.value === 'Shortlisted') return 'Shortlisted';
                    // No phase2 data at all — return undefined so backend doesn't overwrite existing value
                    return undefined;
                })();
                // phase2InterviewStatus only comes from the explicit "Interview Status (Phase2)" column.
                // "Shortlisted (Phase 2)" / "Selected (Phase 2)" columns drive phase2Decision, NOT phase2InterviewStatus.
                const derivedPhase2InterviewStatus = (() => {
                    if (normalizedPhase2InterviewStatus.value && normalizedPhase2InterviewStatus.value !== 'None') {
                        return normalizedPhase2InterviewStatus.value;
                    }
                    return 'None';
                })();

                const normalizedCandidateStatus = normalizeCandidateImportStatus(
                    getCellValue(columnMapping.status),
                    candidateStatusOptions
                );

                const mappedRow = {
                    candidateName: toStr(getCellValue(columnMapping.candidateName)),
                    email: toStr(getCellValue(columnMapping.email)),
                    mobile: toStr(getCellValue(columnMapping.mobile)),
                    qualification: toStr(getCellValue(columnMapping.qualification)),
                    currentLocation: toStr(getCellValue(columnMapping.currentLocation)),
                    preferredLocation: toStr(getCellValue(columnMapping.preferredLocation)),
                    source: mapSource(getCellValue(columnMapping.source)),
                    profilePulledBy: toStr(getCellValue(columnMapping.profilePulledBy)),
                    calledBy: toStr(getCellValue(columnMapping.calledBy)),
                    rate: extractNumeric(getCellValue(columnMapping.rate)),
                    totalExperience: extractNumeric(getCellValue(columnMapping.totalExperience)),
                    relevantExperience: extractNumeric(getCellValue(columnMapping.relevantExperience)),
                    currentCompany: toStr(getCellValue(columnMapping.currentCompany)),
                    currentCTC: extractNumeric(getCellValue(columnMapping.currentCTC)),
                    expectedCTC: extractNumeric(getCellValue(columnMapping.expectedCTC)),
                    noticePeriod: extractNumeric(getCellValue(columnMapping.noticePeriod)),
                    tatToJoin: extractNumeric(getCellValue(columnMapping.tatToJoin)),
                    inHandOffer: toStr(getCellValue(columnMapping.inHandOffer))?.toLowerCase() === 'yes',
                    status: normalizedCandidateStatus.value || '',

                    remark: toStr(getCellValue(columnMapping.remark)),
                    customRemark: toStr(getCellValue(columnMapping.customRemark)),
                    offerCompany: toStr(getCellValue(columnMapping.offerCompany)),
                    offerJoiningDate: getCellValue(columnMapping.offerJoiningDate),
                    lastWorkingDay: getCellValue(columnMapping.lastWorkingDay),
                    hiringRequestId: hiringRequestId,
                    resumeUrl: 'bulk-imported-placeholder',
                    resumePublicId: 'bulk-imported-placeholder',
                    // profileShared: explicit Yes/No from column wins; blank = auto-detect from phase2 data
                    profileShared: profileSharedFlag === true
                        ? true
                        : profileSharedFlag === false
                            ? false
                            : (phase2ShortlistedFlag === true || phase2SelectedFlag === true || derivedPhase2Decision === 'Shortlisted' || derivedPhase2Decision === 'Selected' || Boolean((phase2InterviewerFeedback || '').trim()) || ['Scheduled', 'Did not Turn up'].includes(derivedPhase2InterviewStatus)),
                    // undefined = no phase2 data in Excel - backend will skip force-update (preserve existing)
                    phase2Decision: derivedPhase2Decision,
                    phase2InterviewerFeedback: phase2InterviewerFeedback || '',
                    phase2InterviewStatus: derivedPhase2InterviewStatus,
                    decision: normalizedProfileShortlisted.decision,
                    mustHaveSkills: [],
                    interviewRounds: [],
                    invalidStatusValue: !normalizedCandidateStatus.isValid ? normalizedCandidateStatus.value : '',
                    invalidPhase2InterviewStatus: !normalizedPhase2InterviewStatus.isValid ? normalizedPhase2InterviewStatus.value : '',
                    invalidProfileShortlistedValue: !normalizedProfileShortlisted.isValid ? normalizedProfileShortlisted.value : '',
                    invalidProfileSharedValue: hasInvalidYesNoValue(rawProfileSharedValue, profileSharedFlag),
                    // phase2ShortlistedFlag can be true/false/null - false ('No') is valid, only null with non-empty raw is invalid
                    invalidPhase2ShortlistedValue: rawPhase2ShortlistedValue !== null && rawPhase2ShortlistedValue !== undefined && String(rawPhase2ShortlistedValue).trim() !== '' && phase2ShortlistedFlag === null,
                    invalidPhase2SelectedValue: hasInvalidYesNoValue(rawPhase2SelectedValue, phase2SelectedFlag),
                    // True when Profile Shared column had an explicit Yes or No (not blank) - backend uses this to decide whether to downgrade
                    _explicitProfileShared: profileSharedFlag !== null
                };

                // Parse date fields
                mappedRow.offerJoiningDate = parseExcelDate(mappedRow.offerJoiningDate);
                mappedRow.lastWorkingDay = parseExcelDate(mappedRow.lastWorkingDay);
                mappedRow.inHandOffer = Boolean(mappedRow.inHandOffer) || Boolean(
                    (mappedRow.offerCompany && String(mappedRow.offerCompany).trim()) ||
                    mappedRow.offerJoiningDate
                );

                // Identify and Parse Must-Have Skills
                const standardHeaders = [].concat(...Object.values(columnMapping), 'sl no', 's.no', 'serial no.', 'serial no', 'slno', 'submission date', 'date', 'relevant experience', 'custom remark', 'profile shortlisted (yes/no)', 'profile shortlisted', 'final scoring', 'profile shared', 'shortlisted (phase 2)', 'selected (phase 2)', 'interviewer feedback (phase 2)', 'interview status (phase2)', 'phase 2 interview status', 'performance rating', 'interview status', 'reason', 'decision status (auto-calculated)');

                if (isTwoTier) {
                    // In two-tier, technical skills are specifically under "Technical Skills (Experience)"
                    Object.keys(headerLabels).forEach(colIdxStr => {
                        const colIdx = Number(colIdxStr);
                        const tier1 = tier1Headers[colIdx];
                        if (normalizeSkillKey(tier1) === 'technical skills (experience)') {
                            const val = sanitizeCellValue(row.getCell(colIdx).value);
                            if (hasMeaningfulCellValue(val)) {
                                const originalHeader = headerLabels[colIdx];
                                const canonicalSkill = canonicalTechSkillMap.get(normalizeSkillKey(originalHeader)) || originalHeader;
                                mappedRow.mustHaveSkills.push({
                                    skill: canonicalSkill,
                                    experience: extractNumeric(val)
                                });
                            }
                        }
                    });
                } else {
                    // Legacy Fallback
                    Object.keys(headers).forEach(header => {
                        const h = header.toLowerCase();
                        if (!standardHeaders.includes(h)) {
                            const colIdx = headers[header];
                            const val = sanitizeCellValue(row.getCell(colIdx).value);
                            if (hasMeaningfulCellValue(val)) {
                                mappedRow.mustHaveSkills.push({
                                    skill: headerLabels[colIdx] || header,
                                    experience: extractNumeric(val)
                                });
                            }
                        }
                    });
                }

                // Parse Interview Rounds (Enhanced for two-tier)
                if (isTwoTier) {
                    const roundsMap = {}; // { "Round 1": { feedback: ..., date: ... } }

                    Object.keys(tier1Headers).forEach(colIdxStr => {
                        const colIdx = Number(colIdxStr);
                        const mainHeader = tier1Headers[colIdx];
                        // Only "Round X" headers are treated as formal timeline rounds
                        if (mainHeader && mainHeader.startsWith('Round ')) {
                            const roundName = mainHeader;
                            if (!roundsMap[roundName]) {
                                roundsMap[roundName] = {
                                    levelName: roundName,
                                    status: 'Scheduled',
                                    phase: 1,
                                    skillRatings: [],
                                    importedInterviewStatus: ''
                                };
                            }

                            const subHeader = sanitizeCellValue(row2.getCell(colIdx).value)?.toString().trim();
                            const val = sanitizeCellValue(row.getCell(colIdx).value);
                            const lowerSub = subHeader?.toLowerCase();

                            if (lowerSub === 'interviewer feedback' || lowerSub === 'remarks') {
                                roundsMap[roundName].feedback = val || '';
                            } else if (lowerSub === 'interview date') {
                                roundsMap[roundName].scheduledDate = parseExcelDate(val);
                            } else if (lowerSub === 'interviewer name') {
                                roundsMap[roundName].rawInterviewer = val;
                            } else if (lowerSub === 'performance rating') {
                                if (hasMeaningfulCellValue(val)) {
                                    const numericRating = extractNumeric(val);
                                    if (numericRating >= 1 && numericRating <= 10) {
                                        roundsMap[roundName].rating = numericRating;
                                    } else {
                                        roundsMap[roundName].rating = null;
                                        roundsMap[roundName].invalidPerformanceRating = val;
                                    }
                                }
                            } else if (lowerSub === 'interview status') {
                                const normalizedRoundStatus = normalizeRoundImportStatus(val);
                                if (!normalizedRoundStatus.isValid) {
                                    roundsMap[roundName].invalidInterviewStatus = normalizedRoundStatus.excelValue;
                                } else if (normalizedRoundStatus.systemValue) {
                                    roundsMap[roundName].status = normalizedRoundStatus.systemValue;
                                    roundsMap[roundName].importedInterviewStatus = normalizedRoundStatus.excelValue;
                                }
                            } else if (subHeader && val !== null && val !== undefined && val !== '') {
                                const lowerSubHeader = subHeader.toLowerCase();
                                if (lowerSubHeader !== 'tat' && lowerSubHeader !== 'rate' && lowerSubHeader !== 'billing rate') {
                                    // Soft skills and requisition skills should ideally be 'Must-Have'
                                    const isMustHave = softSkills.some(s => s.toLowerCase() === lowerSubHeader) ||
                                        techSkills.some(s => s.toLowerCase() === lowerSubHeader);

                                    roundsMap[roundName].skillRatings.push({
                                        skill: subHeader,
                                        rating: extractNumeric(val),
                                        category: isMustHave ? 'Must-Have' : 'Additional'
                                    });
                                }
                            }
                        }
                    });

                    mappedRow.interviewRounds = Object.values(roundsMap).filter(r => {
                        const hasFeedback = r.feedback && r.feedback.toString().trim() !== '';
                        const hasDate = !!r.scheduledDate;
                        const hasInterviewer = r.rawInterviewer && r.rawInterviewer.toString().trim() !== '';
                        const hasValidRatings = r.skillRatings.some(sr => sr.rating > 0);
                        const hasPerformanceRating = Number(r.rating) > 0;
                        const hasInterviewStatus = Boolean(String(r.importedInterviewStatus || '').trim());

                        // Calculate overall round rating from constituent skills if they exist
                        if (hasValidRatings && !hasPerformanceRating) {
                            const ratedSkills = r.skillRatings.filter(sr => sr.rating > 0);
                            if (!r.rating) {
                                r.rating = ratedSkills.reduce((acc, curr) => acc + curr.rating, 0) / ratedSkills.length;
                            }
                        }

                        // Round must have at least one substantial piece of data to be included
                        return hasFeedback || hasDate || hasInterviewer || hasValidRatings || hasPerformanceRating || hasInterviewStatus;
                    });
                } else {
                    // Legacy Split Logic
                    const rawDetails = getCellValue(columnMapping.interviewDetails)?.toString() || '';
                    const rawRemarks = getCellValue(columnMapping.interviewRemark)?.toString() || '';
                    const rawAssessment = getCellValue(columnMapping.compSkillAssessment)?.toString() || '';
                    const rawInterviewers = getCellValue(columnMapping.interviewerName)?.toString() || '';

                    if (rawDetails || rawRemarks || rawAssessment || rawInterviewers) {
                        const splitRegex = /\r?\n|R\d+[:\s]+|Round\s*\d+[:\s]*/i;
                        const roundLines = rawDetails.split(splitRegex).map(l => l.trim()).filter(l => l.length > 3);
                        const remarkLines = rawRemarks.split(splitRegex).map(l => l.trim()).filter(l => l.length > 0);
                        const assessmentLines = rawAssessment.split(splitRegex).map(l => l.trim()).filter(l => l.length > 0);
                        const interviewerLines = rawInterviewers.split(splitRegex).map(l => l.trim()).filter(l => l.length > 0);

                        const maxRoundsCount = Math.max(roundLines.length, remarkLines.length, assessmentLines.length, interviewerLines.length);

                        for (let i = 0; i < maxRoundsCount; i++) {
                            const roundObj = {
                                levelName: `Round ${i + 1}`,
                                status: 'Scheduled',
                                phase: 1,
                                feedback: remarkLines[i]?.trim() || '',
                                rating: null,
                                skillRatings: [],
                                importedInterviewStatus: ''
                            };

                            if (roundLines[i]) {
                                const line = roundLines[i];
                                const levelMatch = line.match(/\(([^)]+)\)/);
                                if (levelMatch) roundObj.levelName = levelMatch[1];

                                const statusMatch = line.match(/:\s*([^-:\n]+)/);
                                if (statusMatch) {
                                    const s = statusMatch[1].trim();
                                    if (['Passed', 'Failed', 'Scheduled', 'Pending'].includes(s)) roundObj.status = s;
                                }

                                const ratingMatch = line.match(/(\d+)\/10/);
                                if (ratingMatch) roundObj.rating = parseInt(ratingMatch[1]);
                            }

                            if (assessmentLines[i]) {
                                const line = assessmentLines[i];
                                const overallMatch = line.match(/(\d+)\/10/);
                                if (overallMatch && !roundObj.rating) roundObj.rating = parseInt(overallMatch[1]);

                                const skillMatch = line.match(/\(([^)]+)\)/);
                                if (skillMatch) {
                                    const skills = skillMatch[1].split(',');
                                    skills.forEach(s => {
                                        const parts = s.split(':');
                                        if (parts.length === 2) {
                                            const rMatch = parts[1].match(/(\d+)\/10/);
                                            roundObj.skillRatings.push({
                                                skill: parts[0].trim(),
                                                rating: rMatch ? parseInt(rMatch[1]) : extractNumeric(parts[1]),
                                                category: 'Must-Have'
                                            });
                                        }
                                    });
                                }
                            }

                            if (interviewerLines[i]) {
                                roundObj.rawInterviewer = interviewerLines[i].replace(/^R\d+:\s*/i, '').trim();
                            }

                            mappedRow.interviewRounds.push(roundObj);
                        }
                    }
                }

                // Basic Validation
                const matchedCandidate = existingCandidates.find(c =>
                    (mappedRow.email && String(c.email || '').toLowerCase() === String(mappedRow.email || '').toLowerCase()) ||
                    (mappedRow.mobile && String(c.mobile || '') === String(mappedRow.mobile || ''))
                );
                const isExisting = Boolean(matchedCandidate);
                const ownedByCurrentUser = matchedCandidate
                    ? normalizeEntityId(matchedCandidate.uploadedBy) === normalizeEntityId(user?._id)
                    : false;
                const isInterviewerForMatchedCandidate = matchedCandidate
                    ? Array.isArray(matchedCandidate.interviewRounds) && matchedCandidate.interviewRounds.some(round =>
                        Array.isArray(round.assignedTo) && round.assignedTo.some(u => String(u?._id || u) === String(user?._id))
                      )
                    : false;
                const canAutoUpdateExisting = isExisting && (ownedByCurrentUser || canOverrideExistingDuplicateImport || isInterviewerForMatchedCandidate);
                const uploaderName = getUploaderName(matchedCandidate);
                const errors = [];
                if (!mappedRow.candidateName) errors.push('Name missing');
                if (!mappedRow.email) errors.push('Email missing');
                else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mappedRow.email)) errors.push('Invalid Email Format');
                if (!mappedRow.mobile) errors.push('Mobile missing');
                if (mappedRow.invalidStatusValue) {
                    errors.push(`Status must be one of ${candidateStatusOptions.join(', ')}`);
                }
                if (mappedRow.invalidProfileShortlistedValue) errors.push(`Profile Shortlisted must be one of ${PROFILE_SHORTLISTED_OPTIONS.join(', ')}`);
                if (mappedRow.invalidProfileSharedValue) errors.push('Profile Shared must be Yes or No');
                if (mappedRow.invalidPhase2ShortlistedValue) errors.push('Shortlisted (Phase 2) must be Yes or No');
                if (mappedRow.invalidPhase2SelectedValue) errors.push('Selected (Phase 2) must be Yes or No');
                if (mappedRow.invalidPhase2InterviewStatus) {
                    errors.push(`Phase 2 Interview Status must be one of ${ALL_PHASE2_INTERVIEW_STATUS_OPTIONS.join(', ')}`);
                }
                (mappedRow.interviewRounds || []).forEach((round) => {
                    if (round.invalidInterviewStatus) {
                        errors.push(`${round.levelName}: Interview Status must be one of ${ROUND_INTERVIEW_STATUS_OPTIONS.join(', ')}`);
                    }

                    if (round.invalidPerformanceRating || (round.rating !== null && round.rating !== undefined && (Number(round.rating) < 1 || Number(round.rating) > 10))) {
                        errors.push(`${round.levelName}: Performance Rating must be between 1 and 10`);
                    }
                });
                // Removed Experience check - defaults to 0 if missing
                if (isExisting && !canAutoUpdateExisting) {
                    errors.push(
                        uploaderName
                            ? `Candidate already exists and was uploaded by ${uploaderName}`
                            : 'Candidate already exists and was uploaded by another user'
                    );
                }

                rows.push({
                    data: mappedRow,
                    isValid: errors.length === 0,
                    isExisting,
                    ownedByCurrentUser,
                    canAutoUpdateExisting,
                    matchedCandidate,
                    errors: errors,
                    rowNumber: rowNumber
                });
            });

            setPreviewData(rows);
            setActiveTab('preview');
        } catch (error) {
            console.error('Error parsing Excel:', error);
            toast.error('Failed to parse Excel file. Please ensure it is a valid .xlsx file.');
        } finally {
            setIsParsing(false);
        }
    };

    const handleImportAll = async () => {
        const validRows = previewData.filter(row => row.isValid);
        if (validRows.length === 0) {
            toast.error('No valid rows to import');
            return;
        }

        setImporting(true);
        setProgress({ current: 0, total: validRows.length, success: 0, failed: 0 });

        const results = { imported: [], failed: [] };

        for (let i = 0; i < validRows.length; i++) {
            const row = validRows[i];
            try {
                // Resolve interviewers right before import using latest users list
                const processedRounds = (row.data.interviewRounds || []).map(round => {
                    let preparedRound = {
                        levelName: round.levelName,
                        phase: round.phase,
                        status: round.status,
                        scheduledDate: round.scheduledDate ? (round.scheduledDate instanceof Date ? round.scheduledDate.toISOString() : (toIsoFromLocalDatetime(round.scheduledDate) || round.scheduledDate)) : undefined,
                        feedback: round.feedback,
                        rating: round.rating,
                        skillRatings: round.skillRatings
                    };

                    if (round.rawInterviewer && users.length > 0) {
                        const normalize = (s) => (s ? String(s) : '').toLowerCase().replace(/[^a-z0-9]/g, '');
                        const searchName = normalize(round.rawInterviewer);

                        const foundUser = users.find(u => {
                            const f = normalize(u.firstName);
                            const l = normalize(u.lastName);
                            const full = f + l;
                            const email = normalize(u.email);

                            // Try matching full name, first name, last name, or email (alphanumeric only)
                            return full === searchName || f === searchName || l === searchName || email === searchName;
                        });

                        if (foundUser) {
                            preparedRound = { ...preparedRound, evaluatedBy: foundUser._id, assignedTo: [foundUser._id] };
                        }
                    }
                    return preparedRound;
                });

                const importPayload = {
                    ...row.data,
                    _id: row.matchedCandidate?._id,
                    allowOwnedDuplicateUpdate: true,
                    status: normalizeDynamicImportStatus(row.data.status),
                    interviewRounds: processedRounds,
                    // Signal to backend that profileShared was explicitly set from the column (not auto-derived)
                    _explicitProfileShared: row.data._explicitProfileShared,
                    suppressNotification: true
                };

                const response = await api.post('/ta/candidates', importPayload);
                results.imported.push({
                    ...row,
                    isUpdate: response.data.isUpdate,
                    updatedFields: response.data.updatedFields || []
                });
                setProgress(prev => ({ ...prev, current: i + 1, success: prev.success + 1 }));
            } catch (error) {
                console.error(`Failed to import row ${row.rowNumber}:`, error);
                results.failed.push({
                    ...row,
                    apiError: getImportErrorReason(error)
                });
                setProgress(prev => ({ ...prev, current: i + 1, failed: prev.failed + 1 }));
            }
        }

        setImportResults(results);
        if (results.imported.length > 0 && hiringRequestId) {
            api.post(`/ta/hiring-request/${hiringRequestId}/notify-candidates-added`, {
                count: results.imported.length
            }).catch(() => {});
        }
        setImporting(false);
        setActiveTab('summary');
    };

    const handleDone = () => {
        if (importResults?.imported?.length > 0) {
            onImportSuccess();
        }
        onClose();
    };

    const handleDownloadTemplate = async () => {
        try {
            setIsDownloadingTemplate(true);
            const ExcelJS = await loadExcelJS();
            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet('Candidate Import Template');
            const candidateStatusOptions = getCandidateStatusOptionsForImport(request);
            const validationSheet = workbook.addWorksheet('_ValidationLists');
            const yesNoOptions = ['Yes', 'No'];

            const buildValidationRangeFormula = (columnLetter, itemCount) => (
                `'${validationSheet.name}'!$${columnLetter}$1:$${columnLetter}$${Math.max(itemCount, 1)}`
            );

            candidateStatusOptions.forEach((option, index) => {
                validationSheet.getCell(`A${index + 1}`).value = option;
            });
            ROUND_INTERVIEW_STATUS_OPTIONS.forEach((option, index) => {
                validationSheet.getCell(`B${index + 1}`).value = option;
            });
            yesNoOptions.forEach((option, index) => {
                validationSheet.getCell(`C${index + 1}`).value = option;
            });
            PROFILE_SHORTLISTED_OPTIONS.forEach((option, index) => {
                validationSheet.getCell(`D${index + 1}`).value = option;
            });
            PHASE2_INTERVIEW_STATUS_OPTIONS.forEach((option, index) => {
                validationSheet.getCell(`E${index + 1}`).value = option;
            });

            validationSheet.state = 'hidden';

            const candidateStatusValidationFormula = buildValidationRangeFormula('A', candidateStatusOptions.length);
            const interviewStatusValidationFormula = buildValidationRangeFormula('B', ROUND_INTERVIEW_STATUS_OPTIONS.length);
            const yesNoValidationFormula = buildValidationRangeFormula('C', yesNoOptions.length);
            const profileShortlistedValidationFormula = buildValidationRangeFormula('D', PROFILE_SHORTLISTED_OPTIONS.length);
            const phase2InterviewStatusValidationFormula = buildValidationRangeFormula('E', PHASE2_INTERVIEW_STATUS_OPTIONS.length);

            // Skills from Hiring Request
            const techSkills = (Array.isArray(request?.requirements?.mustHaveSkills)
                ? request.requirements.mustHaveSkills
                : request?.requirements?.mustHaveSkills?.technical) || [];

            const softSkills = ['Communication Skills', 'Behavioral Skills'];
            // Build unique list of round names from existing candidates or default template
            const templateRounds = Array.isArray(request?.interviewWorkflowId?.rounds)
                ? request.interviewWorkflowId.rounds.map(r => r.levelName)
                : [];
            const candidateRounds = existingCandidates.flatMap(c => (c.interviewRounds || []).map(r => r.levelName));
            const uniqueRoundNames = [...new Set([...templateRounds, ...candidateRounds])].filter(Boolean);

            const roundSectionsList = uniqueRoundNames.length > 0 ? uniqueRoundNames : ['Round 1'];

            const roundSectionsMapped = roundSectionsList.map((roundName, index) => {
                const roundNum = index + 1;
                const title = roundName.toLowerCase().startsWith('round')
                    ? roundName
                    : `Round ${roundNum} – ${roundName}`;

                return {
                    title,
                    subHeaders: ['Interviewer Feedback', 'Interview date', 'Interviewer Name', ...softSkills, ...techSkills, 'Performance Rating', 'Interview Status'],
                    width: 5 + softSkills.length + techSkills.length
                };
            });

            // Define Sections (Matches Export)
            const sections = [
                { title: 'Basic Info', subHeaders: ['S.no', 'Submission Date', 'Source', 'Profile pulled by', 'Calling by', 'Name of Candidate', 'Total Experience'], width: 7 },
                { title: 'Internal Round', subHeaders: ['TAT', 'Rate', 'Remarks'], width: 3 },
                { title: 'Experience', subHeaders: ['Relevant Experience'], width: 1 },
                { title: 'Technical Skills (Experience)', subHeaders: techSkills, width: techSkills.length },
                { title: 'Education & Employment', subHeaders: ['Qualification', 'Company'], width: 2 },
                { title: 'Compensation', subHeaders: ['CTC', 'Expected CTC'], width: 2 },
                { title: 'Availability & Location', subHeaders: ['Notice Period(Days)', 'Last Working Day', 'Location', 'Preferred Location'], width: 4 },
                { title: 'Contact Details', subHeaders: ['Email', 'Mobile No.'], width: 2 },
                { title: 'Offer Details', subHeaders: ['Offer Company', 'Date Of Joining new company'], width: 2 },
                { title: 'Status & Remarks', subHeaders: ['Status', 'Remark', 'Custom Remark'], width: 3 },
                ...roundSectionsMapped,
                { title: 'Final Status & Decision', subHeaders: [PROFILE_SHORTLISTED_HEADER, 'Final Scoring', 'Profile Shared', 'Shortlisted (Phase 2)', 'Selected (Phase 2)', 'Interviewer Feedback (Phase 2)', 'Interview Status (Phase2)', 'Reason', 'Decision Status (Auto-calculated)'], width: 9 }
            ].filter(s => s.width > 0);

            // Row 1: Main Headings
            const row1Data = [];
            sections.forEach(s => {
                row1Data.push(s.title);
                for (let i = 1; i < s.width; i++) row1Data.push('');
            });
            const row1 = sheet.addRow(row1Data);

            // Row 2: Sub-Headers
            const row2Data = [];
            sections.forEach(s => {
                s.subHeaders.forEach(sub => row2Data.push(sub));
            });
            const row2 = sheet.addRow(row2Data);

            // Merging Main Headings
            let currentCol = 1;
            sections.forEach(s => {
                if (s.width > 1) {
                    sheet.mergeCells(1, currentCol, 1, currentCol + s.width - 1);
                }
                currentCol += s.width;
            });

            const applyCandidateStatusValidation = (startRow, endRow) => {
                let sectionStartCol = 1;
                sections.forEach((section) => {
                    if (section.title === 'Status & Remarks') {
                        const statusOffset = section.subHeaders.indexOf('Status');
                        if (statusOffset >= 0) {
                            const statusCol = sectionStartCol + statusOffset;
                            for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
                                sheet.getCell(rowNumber, statusCol).dataValidation = {
                                    type: 'list',
                                    allowBlank: true,
                                    showErrorMessage: true,
                                    formulae: [candidateStatusValidationFormula],
                                    errorTitle: 'Invalid Status',
                                    error: `Status must be one of: ${candidateStatusOptions.join(', ')}.`
                                };
                            }
                        }
                    }
                    sectionStartCol += section.width;
                });
            };

            const applyRoundColumnValidation = (startRow, endRow) => {
                let sectionStartCol = 1;
                sections.forEach((section) => {
                    if (section.title.startsWith('Round ')) {
                        const performanceRatingOffset = section.subHeaders.indexOf('Performance Rating');
                        const interviewStatusOffset = section.subHeaders.indexOf('Interview Status');

                        if (performanceRatingOffset >= 0) {
                            const performanceRatingCol = sectionStartCol + performanceRatingOffset;
                            for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
                                sheet.getCell(rowNumber, performanceRatingCol).dataValidation = {
                                    type: 'whole',
                                    operator: 'between',
                                    allowBlank: true,
                                    showErrorMessage: true,
                                    formulae: [1, 10],
                                    errorTitle: 'Invalid Rating',
                                    error: 'Performance Rating must be a whole number between 1 and 10.'
                                };
                            }
                        }

                        if (interviewStatusOffset >= 0) {
                            const interviewStatusCol = sectionStartCol + interviewStatusOffset;
                            for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
                                sheet.getCell(rowNumber, interviewStatusCol).dataValidation = {
                                    type: 'list',
                                    allowBlank: true,
                                    showErrorMessage: true,
                                    formulae: [interviewStatusValidationFormula],
                                    errorTitle: 'Invalid Interview Status',
                                    error: `Interview Status must be one of: ${ROUND_INTERVIEW_STATUS_OPTIONS.join(', ')}.`
                                };
                            }
                        }
                    }

                    sectionStartCol += section.width;
                });
            };

            const applyPhase2InterviewStatusValidation = (startRow, endRow) => {
                let sectionStartCol = 1;
                sections.forEach((section) => {
                    if (section.title === 'Final Status & Decision') {
                        const phase2InterviewStatusOffset = section.subHeaders.indexOf('Interview Status (Phase2)');
                        if (phase2InterviewStatusOffset >= 0) {
                            const phase2InterviewStatusCol = sectionStartCol + phase2InterviewStatusOffset;
                            for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
                                sheet.getCell(rowNumber, phase2InterviewStatusCol).dataValidation = {
                                    type: 'list',
                                    allowBlank: true,
                                    showErrorMessage: true,
                                    formulae: [phase2InterviewStatusValidationFormula],
                                    errorTitle: 'Invalid Phase 2 Interview Status',
                                    error: `Interview Status (Phase2) must be one of: ${PHASE2_INTERVIEW_STATUS_OPTIONS.join(', ')}.`
                                };
                            }
                        }
                    }
                    sectionStartCol += section.width;
                });
            };

            const applyFinalDecisionValidation = (startRow, endRow) => {
                let sectionStartCol = 1;
                sections.forEach((section) => {
                    if (section.title === 'Final Status & Decision') {
                        const profileShortlistedOffset = section.subHeaders.indexOf(PROFILE_SHORTLISTED_HEADER);
                        if (profileShortlistedOffset >= 0) {
                            const targetCol = sectionStartCol + profileShortlistedOffset;
                            for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
                                sheet.getCell(rowNumber, targetCol).dataValidation = {
                                    type: 'list',
                                    allowBlank: true,
                                    showErrorMessage: true,
                                    formulae: [profileShortlistedValidationFormula],
                                    errorTitle: 'Invalid Value',
                                    error: `${PROFILE_SHORTLISTED_HEADER} must be one of: ${PROFILE_SHORTLISTED_OPTIONS.join(', ')}.`
                                };
                            }
                        }

                        ['Profile Shared', 'Shortlisted (Phase 2)', 'Selected (Phase 2)'].forEach((headerName) => {
                            const offset = section.subHeaders.indexOf(headerName);
                            if (offset >= 0) {
                                const targetCol = sectionStartCol + offset;
                                for (let rowNumber = startRow; rowNumber <= endRow; rowNumber++) {
                                    sheet.getCell(rowNumber, targetCol).dataValidation = {
                                        type: 'list',
                                        allowBlank: true,
                                        showErrorMessage: true,
                                        formulae: [yesNoValidationFormula],
                                        errorTitle: 'Invalid Value',
                                        error: `${headerName} must be either Yes or No.`
                                    };
                                }
                            }
                        });
                    }
                    sectionStartCol += section.width;
                });
            };

            // Formatting
            row2Data.forEach((_, i) => {
                const col = sheet.getColumn(i + 1);
                col.width = 20;
                col.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
            });

            [row1, row2].forEach((row, idx) => {
                row.font = { bold: true };
                row.eachCell(cell => {
                    cell.alignment = { horizontal: 'center', vertical: 'middle' };
                    cell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: idx === 0 ? 'FFD9EAD3' : 'FFE0E0E0' }
                    };
                    cell.border = {
                        top: { style: 'thin' },
                        left: { style: 'thin' },
                        bottom: { style: 'thin' },
                        right: { style: 'thin' }
                    };
                });
            });

            // Sample Row to show format
            const sampleRow = row2Data.map(h => {
                const lower = h.toLowerCase();
                if (lower === 's.no') return 1;
                if (lower === 'submission date') return format(new Date(), 'dd-MMM-yyyy');
                if (lower === 'name of candidate') return 'Sample Candidate';
                if (lower === 'email') return 'sample@example.com';
                if (lower === 'mobile no.') return '9876543210';
                if (lower === 'status') return '';
                if (lower === 'profile shortlisted') return 'No';
                if (lower === 'profile shared') return 'No';
                if (lower === 'performance rating') return 8;
                if (lower === 'interview status') return 'Scheduled';
                if (lower === 'interview status (phase2)') return 'Scheduled';
                if (h.includes('Skill') || techSkills.includes(h)) return '0';
                return '-';
            });
            sheet.addRow(sampleRow);

            sheet.views = [{ state: 'frozen', ySplit: 2 }];
            applyCandidateStatusValidation(3, 1000);
            applyRoundColumnValidation(3, 1000);
            applyPhase2InterviewStatusValidation(3, 1000);
            applyFinalDecisionValidation(3, 1000);

            const buffer = await workbook.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), `Bulk_Import_Template_${request?.roleDetails?.title || 'Candidates'}.xlsx`);
            toast.success('Template downloaded successfully');
        } catch (error) {
            console.error('Template error:', error);
            toast.error('Failed to generate template');
        } finally {
            setIsDownloadingTemplate(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800">Bulk Import Candidates</h2>
                        <p className="text-sm text-slate-500">Import multiple candidates from an Excel sheet</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                        <X size={20} className="text-slate-500" />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {activeTab === 'upload' && (
                        <div
                            onDragOver={handleDragOver}
                            onDrop={handleDrop}
                            className="h-full flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50 p-12 transition-all hover:border-blue-400 hover:bg-blue-50/30 group"
                        >
                            <div className="p-6 bg-white rounded-2xl shadow-sm mb-4 group-hover:scale-110 transition-transform duration-300">
                                <Upload size={48} className="text-blue-500" />
                            </div>
                            <h3 className="text-lg font-bold text-slate-800 mb-2">Drag and drop your Excel file here</h3>
                            <p className="text-slate-500 text-center mb-8 max-w-sm">
                                Support .xlsx and .xls files. Use the standard two-tier template for best results.
                            </p>

                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                                accept=".xlsx, .xls"
                                className="hidden"
                            />

                            <div className="flex flex-col sm:flex-row gap-3">
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isParsing}
                                    className="flex items-center justify-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-lg active:scale-95 disabled:opacity-50"
                                >
                                    {isParsing ? <Loader className="animate-spin" size={20} /> : <FileText size={20} />}
                                    {isParsing ? 'Parsing File...' : 'Browse Files'}
                                </button>

                                <button
                                    onClick={handleDownloadTemplate}
                                    disabled={isDownloadingTemplate || !request}
                                    className="flex items-center justify-center gap-2 px-8 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl font-bold transition-all shadow-sm active:scale-95 disabled:opacity-50"
                                >
                                    {isDownloadingTemplate ? <Loader className="animate-spin" size={20} /> : <Download size={20} className="text-blue-600" />}
                                    Download Template
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'preview' && (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center bg-blue-50 p-4 rounded-xl border border-blue-100">
                                <div className="flex gap-4">
                                    <div className="text-sm">
                                        <span className="text-slate-500">Total Rows:</span>
                                        <span className="ml-2 font-bold text-slate-800">{previewData.length}</span>
                                    </div>
                                    <div className="text-sm">
                                        <span className="text-slate-500">Valid:</span>
                                        <span className="ml-2 font-bold text-green-600">{previewData.filter(r => r.isValid).length}</span>
                                    </div>
                                    <div className="text-sm">
                                        <span className="text-slate-500">Invalid:</span>
                                        <span className="ml-2 font-bold text-red-600">{previewData.filter(r => !r.isValid).length}</span>
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => setActiveTab('upload')}
                                        className="px-4 py-2 text-slate-600 font-bold hover:bg-white rounded-lg transition-colors"
                                    >
                                        Change File
                                    </button>
                                    <button
                                        onClick={handleImportAll}
                                        disabled={importing || previewData.filter(r => r.isValid).length === 0}
                                        className="flex items-center gap-2 px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold transition-all shadow-md"
                                    >
                                        {importing ? <Loader className="animate-spin" size={18} /> : <CheckCircle size={18} />}
                                        Import Valid Rows
                                    </button>
                                </div>
                            </div>

                            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                                <div className="overflow-x-auto max-h-[50vh]">
                                    <table className="w-full text-left border-collapse">
                                        <thead className="sticky top-0 bg-slate-100 z-10">
                                            <tr>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Row</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Type</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Status</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Candidate Name</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Email</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Mobile</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Experience</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Skills</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Interviewer</th>
                                                <th className="px-4 py-3 text-xs font-bold text-slate-500 uppercase">Offer Co.</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {previewData.map((row, idx) => (
                                                <tr key={idx} className={row.isValid ? 'hover:bg-slate-50' : 'bg-red-50/50'}>
                                                    <td className="px-4 py-3 text-sm text-slate-600">{row.rowNumber}</td>
                                                    <td className="px-4 py-3">
                                                        {row.isExisting && row.canAutoUpdateExisting ? (
                                                            <span className="text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded text-[10px]">UPDATE</span>
                                                        ) : row.isExisting ? (
                                                            <span className="text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded text-[10px]">EXISTS</span>
                                                        ) : (
                                                            <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px]">NEW</span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {row.isValid ? (
                                                            <span className="flex items-center gap-1 text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded-full w-fit">
                                                                <CheckCircle size={12} /> Ready
                                                            </span>
                                                        ) : (
                                                            <div className="flex flex-col gap-1">
                                                                <span className="flex items-center gap-1 text-xs font-bold text-red-600 bg-red-100 px-2 py-1 rounded-full w-fit">
                                                                    <AlertCircle size={12} /> Invalid
                                                                </span>
                                                                <span className="text-[10px] text-red-500 leading-tight">{row.errors.join(', ')}</span>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm font-medium text-slate-800">{row.data.candidateName || <span className="text-red-400 italic">Missing</span>}</td>
                                                    <td className="px-4 py-3 text-sm text-slate-600">{row.data.email || <span className="text-red-400 italic">Missing</span>}</td>
                                                    <td className="px-4 py-3 text-sm text-slate-600">{row.data.mobile || <span className="text-red-400 italic">Missing</span>}</td>
                                                    <td className="px-4 py-3 text-sm text-slate-600">{row.data.totalExperience} yrs</td>
                                                    <td className="px-4 py-3 text-sm text-slate-600">
                                                        {row.data.mustHaveSkills.length > 0 ? (
                                                            <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded text-xs font-medium">
                                                                {row.data.mustHaveSkills.length} Skills
                                                            </span>
                                                        ) : '-'}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-slate-600">
                                                        {row.data.interviewRounds.some(r => r.evaluatedBy) ? (
                                                            <span className="bg-purple-50 text-purple-600 px-2 py-0.5 rounded text-xs font-medium">
                                                                {row.data.interviewRounds.filter(r => r.evaluatedBy).length} Linked
                                                            </span>
                                                        ) : '-'}
                                                    </td>
                                                    <td className="px-4 py-3 text-sm text-slate-600 truncate max-w-30">{row.data.offerCompany || '-'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'summary' && (
                        <div className="space-y-6 py-8 flex flex-col items-center">
                            <div className="p-6 bg-emerald-50 rounded-full mb-2">
                                <CheckCircle size={64} className="text-emerald-500" />
                            </div>
                            <h3 className="text-2xl font-bold text-slate-800">Import Completed!</h3>

                            <div className="grid grid-cols-3 gap-6 w-full max-w-2xl">
                                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-center">
                                    <div className="text-3xl font-black text-emerald-600 mb-1">
                                        {importResults.imported.filter(r => !r.isUpdate).length}
                                    </div>
                                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Newly Added</div>
                                </div>
                                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-center">
                                    <div className="text-3xl font-black text-blue-600 mb-1">
                                        {importResults.imported.filter(r => r.isUpdate).length}
                                    </div>
                                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Updated</div>
                                </div>
                                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 text-center">
                                    <div className="text-3xl font-black text-red-600 mb-1">{importResults.failed.length}</div>
                                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Failed</div>
                                </div>
                            </div>

                            {importResults.imported.length > 0 && (
                                <div className="w-full mt-4 max-h-40 overflow-y-auto">
                                    <h4 className="font-bold text-slate-700 mb-2">Imported Candidates Detail</h4>
                                    <div className="border border-emerald-100 rounded-xl overflow-hidden shadow-sm">
                                        <table className="w-full text-left">
                                            <thead className="bg-emerald-50 text-xs font-bold text-emerald-600 uppercase">
                                                <tr>
                                                    <th className="px-4 py-2">Row</th>
                                                    <th className="px-4 py-2">Candidate</th>
                                                    <th className="px-4 py-2">Action</th>
                                                    <th className="px-4 py-2">Specific Changes</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-emerald-50 text-sm">
                                                {importResults.imported.map((row, idx) => (
                                                    <tr key={idx}>
                                                        <td className="px-4 py-2 font-medium text-slate-600">{row.rowNumber}</td>
                                                        <td className="px-4 py-2 text-slate-600">{row.data.candidateName}</td>
                                                        <td className="px-4 py-2">
                                                            {row.isUpdate ? (
                                                                <span className="text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded text-[10px]">UPDATED</span>
                                                            ) : (
                                                                <span className="text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded text-[10px]">ADDED</span>
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-2 text-[11px] text-slate-500">
                                                            {!row.isUpdate ? (
                                                                <span className="italic font-medium text-slate-400 font-mono">Full Record Created</span>
                                                            ) : row.updatedFields.length > 0 ? (
                                                                <div className="flex flex-wrap gap-1">
                                                                    {row.updatedFields.map((f, i) => (
                                                                        <span key={i} className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                                                                            {f}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <span className="italic text-slate-400">Values matched exactly (No sub-field changes)</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {importResults.failed.length > 0 && (
                                <div className="w-full mt-4">
                                    <h4 className="font-bold text-slate-700 mb-2">Failed Rows Detail</h4>
                                    <div className="border border-red-100 rounded-xl overflow-hidden shadow-sm">
                                        <table className="w-full text-left">
                                            <thead className="bg-red-50">
                                                <tr>
                                                    <th className="px-4 py-2 text-xs font-bold text-red-600 uppercase">Row</th>
                                                    <th className="px-4 py-2 text-xs font-bold text-red-600 uppercase">Candidate</th>
                                                    <th className="px-4 py-2 text-xs font-bold text-red-600 uppercase">Error Reason</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-red-50">
                                                {importResults.failed.map((fail, idx) => (
                                                    <tr key={idx} className="text-sm">
                                                        <td className="px-4 py-2 font-medium text-slate-600">{fail.rowNumber}</td>
                                                        <td className="px-4 py-2 text-slate-600">{fail.data.candidateName}</td>
                                                        <td className="px-4 py-2 font-medium text-red-500 whitespace-normal wrap-break-word">{fail.apiError}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            <button
                                onClick={handleDone}
                                className="mt-8 flex items-center gap-2 px-10 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all shadow-lg hover:scale-105 active:scale-95"
                            >
                                <CheckCircle size={20} />
                                Done & Close
                            </button>
                        </div>
                    )}
                </div>

                {/* Progress Bar (Visible only when importing) */}
                {importing && (
                    <div className="px-6 py-4 bg-slate-100 border-t border-slate-200">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm font-bold text-slate-700">Importing Data...</span>
                            <span className="text-sm font-bold text-blue-600">{progress.current} / {progress.total}</span>
                        </div>
                        <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-blue-500 transition-all duration-300 ease-out"
                                style={{ width: `${(progress.current / progress.total) * 100}%` }}
                            />
                        </div>
                        <div className="flex gap-4 mt-2">
                            <span className="text-xs font-medium text-green-600 flex items-center gap-1">
                                <CheckCircle size={12} /> {progress.success} Successful
                            </span>
                            <span className="text-xs font-medium text-red-600 flex items-center gap-1">
                                <XCircle size={12} /> {progress.failed} Failed
                            </span>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default BulkCandidateImport;
