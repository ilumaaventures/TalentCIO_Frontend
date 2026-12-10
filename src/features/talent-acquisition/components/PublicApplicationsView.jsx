import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import {
    AlertTriangle,
    ArrowRight,
    Award,
    Briefcase,
    Check,
    CheckCircle,
    Clock,
    Eye,
    FileText,
    Globe,
    GraduationCap,
    History,
    Languages,
    Link as LinkIcon,
    Loader,
    Mail,
    MoreVertical,
    MapPin,
    Phone,
    RefreshCw,
    Search,
    UserRound,
    X,
    XCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import { useAuth } from '@/features/auth/context/AuthContext';
import Skeleton from '@/components/ui/Skeleton';

const statusColor = (status) => {
    switch (status) {
        case 'Shortlisted':
            return 'bg-sky-100 text-sky-700 border-sky-200';
        case 'Rejected':
            return 'bg-red-100 text-red-700 border-red-200';
        case 'Transferred':
            return 'bg-blue-100 text-blue-700 border-blue-200';
        case 'Pending Review':
            return 'bg-amber-100 text-amber-700 border-amber-200';
        default:
            return 'bg-slate-100 text-slate-500 border-slate-200';
    }
};

const metricStyles = {
    blue: { border: 'border-b-blue-500', icon: 'text-blue-600' },
    amber: { border: 'border-b-amber-500', icon: 'text-amber-600' },
    sky: { border: 'border-b-sky-500', icon: 'text-sky-600' },
    rose: { border: 'border-b-rose-500', icon: 'text-rose-600' }
};

const MetricCard = ({ label, val, icon, color, onClick }) => {
    const styles = metricStyles[color] || metricStyles.blue;

    return (
        <div
            onClick={onClick}
            className={`bg-white border border-slate-200 border-b-4 ${styles.border} shadow-sm p-4 relative overflow-hidden group hover:bg-slate-50 transition-all cursor-pointer active:scale-95 rounded-xl`}
        >
            <div className="relative z-10">
                <span className="block text-[28px] font-light text-slate-800 leading-none mb-1.5 tracking-tight">{val}</span>
                <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-[1px]">{label}</span>
            </div>
            <div className={`absolute -right-2 top-1/2 -translate-y-1/2 ${styles.icon} opacity-[0.06] transition-all group-hover:scale-110 group-hover:opacity-10 group-hover:-rotate-12`}>
                {React.cloneElement(icon, { size: 64 })}
            </div>
        </div>
    );
};

export const resolveApplicationPosition = (application, fallbackRequisition = null) => {
    const desired = String(application?.desiredPosition || '').trim();
    if (desired && desired.toLowerCase() !== 'unlisted position' && desired.toLowerCase() !== 'unlisted') {
        return desired;
    }

    const reqTitle = String(
        application?.hiringRequestId?.roleDetails?.title ||
        application?.hiringRequestId?.roleDetails?.jobTitle ||
        ''
    ).trim();
    if (reqTitle) {
        return reqTitle;
    }

    const publicJobTitle = String(application?.hiringRequestId?.publicJobTitle || '').trim();
    if (publicJobTitle) {
        return publicJobTitle;
    }

    const fallbackTitle = String(
        fallbackRequisition?.roleDetails?.title ||
        fallbackRequisition?.positionName ||
        fallbackRequisition?.roleDetails?.jobTitle ||
        ''
    ).trim();
    if (fallbackTitle) {
        return fallbackTitle;
    }

    const headline = String(
        application?.profileSnapshot?.headline ||
        application?.applicantId?.headline ||
        ''
    ).trim();
    if (headline) {
        return headline.replace(/\s+Candidate$/i, '').trim();
    }

    const expJobTitle = String(
        application?.profileSnapshot?.workExperience?.[0]?.jobTitle ||
        application?.applicantId?.workExperience?.[0]?.jobTitle ||
        ''
    ).trim();
    if (expJobTitle) {
        return expJobTitle;
    }

    if (desired) {
        return desired;
    }

    return 'General Application';
};

const getTransferredRequisition = (application, activeRequests = []) => {
    const hr = application?.transferredHiringRequest || application?.transferredHiringRequestId;
    if (hr && typeof hr === 'object' && (hr.roleDetails || hr.requestId || hr.title)) {
        return hr;
    }
    const candHr = application?.transferredCandidateId?.hiringRequestId;
    if (candHr && typeof candHr === 'object' && (candHr.roleDetails || candHr.requestId || candHr.title)) {
        return candHr;
    }
    const hrId = (typeof hr === 'string' ? hr : hr?._id) || (typeof candHr === 'string' ? candHr : candHr?._id);
    if (hrId && Array.isArray(activeRequests)) {
        const found = activeRequests.find((r) => String(r._id) === String(hrId));
        if (found) return found;
    }
    return null;
};

const getRequisitionTitle = (req) => {
    if (!req) return '';
    return (
        req.roleDetails?.title ||
        req.roleDetails?.jobTitle ||
        req.positionName ||
        req.title ||
        req.requestId ||
        'Requisition'
    );
};

const getApplicantProfile = (application, fallbackRequisition = null) => {
    const rawProfile = (application?.profileSnapshot && typeof application.profileSnapshot === 'object' && Object.keys(application.profileSnapshot).length > 0)
        ? application.profileSnapshot
        : (application?.applicantId && typeof application.applicantId === 'object')
            ? application.applicantId
            : {};

    const nameParts = (application?.candidateName || '').trim().split(' ');
    const firstName = rawProfile.firstName || nameParts[0] || '';
    const lastName = rawProfile.lastName || nameParts.slice(1).join(' ') || '';

    const workExperienceFromApp = Array.isArray(application?.workExperience) && application.workExperience.length > 0
        ? application.workExperience
        : null;
    const experienceGaps = Array.isArray(application?.experienceGaps) && application.experienceGaps.length > 0
        ? application.experienceGaps
        : (Array.isArray(rawProfile.experienceGaps) ? rawProfile.experienceGaps : []);

    return {
        ...rawProfile,
        firstName,
        lastName,
        email: rawProfile.email || application?.email,
        mobile: rawProfile.mobile || application?.mobile,
        currentCompany: rawProfile.currentCompany || application?.currentCompany || 'Not added',
        totalExperienceYears: rawProfile.totalExperienceYears !== undefined ? rawProfile.totalExperienceYears : (application?.totalExperienceYears !== undefined ? application.totalExperienceYears : 'Not added'),
        currentCTC: rawProfile.currentCTC !== undefined ? rawProfile.currentCTC : (application?.currentCTC !== undefined ? application.currentCTC : 'Not added'),
        expectedCTC: rawProfile.expectedCTC !== undefined ? rawProfile.expectedCTC : (application?.expectedCTC !== undefined ? application.expectedCTC : 'Not added'),
        noticePeriod: rawProfile.noticePeriod !== undefined ? rawProfile.noticePeriod : (application?.noticePeriod !== undefined ? application.noticePeriod : 'Not added'),
        summary: rawProfile.summary || application?.coverNote,
        jobSearchStatus: rawProfile.jobSearchStatus || 'Actively Looking',
        willingToRelocate: rawProfile.willingToRelocate !== undefined ? rawProfile.willingToRelocate : true,
        profileCompletionScore: rawProfile.profileCompletionScore !== undefined ? rawProfile.profileCompletionScore : 83,
        location: application?.location?.trim() || rawProfile.location?.trim() || '',
        nationality: application?.nationality?.trim() || rawProfile.nationality?.trim() || '',
        currentCity: rawProfile.currentCity || (application?.coverNote?.includes('Preferred Location:') ? application.coverNote.split('Preferred Location:')[1]?.trim() : ''),
        workExperience: workExperienceFromApp
            || ((rawProfile.workExperience && rawProfile.workExperience.length > 0)
                ? rawProfile.workExperience
                : (application?.currentCompany ? [{
                    jobTitle: resolveApplicationPosition(application, fallbackRequisition),
                    companyName: application?.currentCompany,
                    isCurrent: true,
                    description: application?.coverNote || `Applied for position: ${resolveApplicationPosition(application, fallbackRequisition)}`
                }] : [])),
        experienceGaps,
        hasExperienceGap: Boolean(application?.hasExperienceGap || rawProfile.hasExperienceGap || experienceGaps.length > 0)
    };
};

const formatValue = (value, fallback = 'Not added') => {
    if (value === undefined || value === null || value === '') {
        return fallback;
    }

    return value;
};

const formatMonthYear = (month, year) => {
    if (!year) return '';

    if (!month) return String(year);

    const date = new Date(Number(year), Number(month) - 1, 1);
    return format(date, 'MMM yyyy');
};

const formatExperienceDate = (dateStr, month, year) => {
    if (dateStr) {
        const ymd = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (ymd) {
            const dt = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
            if (!Number.isNaN(dt.getTime())) {
                return format(dt, 'dd MMM yyyy');
            }
        }
        const parsed = new Date(dateStr);
        if (!Number.isNaN(parsed.getTime())) {
            return format(parsed, 'dd MMM yyyy');
        }
    }
    return formatMonthYear(month, year);
};

const joinLocation = (profile) => (
    profile.location?.trim()
    || [profile.currentCity, profile.currentState, profile.currentCountry].filter(Boolean).join(', ')
    || 'Not added'
);

const ChipList = ({ items = [], renderItem = (item) => item }) => {
    const values = Array.isArray(items) ? items.filter(Boolean) : [];

    if (!values.length) {
        return <p className="text-sm text-slate-400">Not added</p>;
    }

    return (
        <div className="flex flex-wrap gap-2">
            {values.map((item, index) => (
                <span key={`${renderItem(item)}-${index}`} className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                    {renderItem(item)}
                </span>
            ))}
        </div>
    );
};

const InfoItem = ({ label, value, icon: Icon }) => (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-slate-400">
            {Icon && <Icon size={13} />}
            {label}
        </div>
        <p className="mt-2 text-sm font-semibold text-slate-800">{formatValue(value)}</p>
    </div>
);

const ProfileSection = ({ title, icon: Icon, children }) => (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
            {Icon && <Icon size={18} className="text-blue-600" />}
            <h4 className="text-sm font-black uppercase tracking-widest text-slate-700">{title}</h4>
        </div>
        {children}
    </section>
);

export const ProfileReviewModal = ({ application, onClose, hiringRequest = null, activeRequests = [] }) => {
    if (!application) return null;
    const navigate = useNavigate();

    const targetReq = (application.reviewStatus === 'Transferred' || application.publicApplicationReviewStatus === 'Transferred' || application.status === 'Transferred')
        ? getTransferredRequisition(application, activeRequests)
        : null;
    const targetReqTitle = getRequisitionTitle(targetReq);
    const targetReqId = targetReq?._id || targetReq;

    const profile = getApplicantProfile(application, hiringRequest);
    const fullName = `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || application.candidateName;
    const skills = Array.isArray(profile.skills)
        ? profile.skills.map((skill) => (typeof skill === 'string' ? { name: skill } : skill)).filter((skill) => skill?.name)
        : [];
    const workExperience = Array.isArray(profile.workExperience) ? profile.workExperience : [];
    const experienceGaps = Array.isArray(profile.experienceGaps) ? profile.experienceGaps : [];
    const education = Array.isArray(profile.education) ? profile.education : [];
    const certifications = Array.isArray(profile.certifications) ? profile.certifications : [];
    const languages = Array.isArray(profile.languages) ? profile.languages : [];
    const otherLinks = Array.isArray(profile.otherLinks) ? profile.otherLinks : [];
    const resumeUrl = profile.resumeUrl || application.resumeUrl;
    const submittedAt = application.createdAt || application.publicApplicationAppliedAt || application.uploadedAt;
    const reviewStatus = application.reviewStatus || application.publicApplicationReviewStatus || application.status || application.decision;
    const coverNote = application.coverNote || application.remark;
    return createPortal(
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm">
            <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-slate-50 shadow-2xl border border-white/40">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5">
                    <div className="flex items-center gap-4">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blue-50 text-xl font-black text-blue-700">
                            {profile.profilePhotoUrl ? (
                                <img src={profile.profilePhotoUrl} alt={fullName} className="h-full w-full object-cover" />
                            ) : (
                                fullName?.charAt(0)?.toUpperCase() || 'A'
                            )}
                        </div>
                        <div>
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-blue-600">Public Application Profile Review</p>
                            <h3 className="mt-1 text-2xl font-black text-slate-900">{fullName}</h3>
                            <p className="mt-1 text-sm text-slate-500">{profile.headline || coverNote || 'Applicant profile details'}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="overflow-y-auto px-6 py-6 space-y-6">
                    {application.lastApplicationData && (
                        <div className="rounded-3xl border border-purple-200 bg-purple-50/60 p-5 shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-200/80 pb-3 mb-4">
                                <div className="flex items-center gap-2">
                                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-600 text-white shadow-sm">
                                        <History size={16} />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-black uppercase tracking-wider text-purple-950">
                                            Application History: Last Data vs Updated Data
                                        </h4>
                                        <p className="text-xs font-medium text-purple-700">
                                            This applicant updated their application details after 3+ months. Compare their previous and current data below.
                                        </p>
                                    </div>
                                </div>
                                <span className="rounded-full bg-purple-200/80 px-3 py-1 text-xs font-bold text-purple-900 border border-purple-300">
                                    Last Applied: {format(new Date(application.lastApplicationData.submittedAt), 'MMM dd, yyyy')}
                                </span>
                            </div>

                            <div className="overflow-x-auto rounded-2xl border border-purple-200 bg-white">
                                <table className="w-full text-xs text-left">
                                    <thead>
                                        <tr className="border-b border-purple-100 bg-purple-100/70 text-purple-900 font-extrabold uppercase tracking-wider">
                                            <th className="p-3">Field</th>
                                            <th className="p-3">Last Data (Previous Submission)</th>
                                            <th className="p-3">Updated Data (Current Submission)</th>
                                            <th className="p-3 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-purple-100 font-medium text-slate-700">
                                        <tr className="hover:bg-purple-50/40">
                                            <td className="p-3 font-bold text-slate-900">Position Requested</td>
                                            <td className="p-3 text-slate-600">{application.lastApplicationData.desiredPosition || 'Not specified'}</td>
                                            <td className="p-3 font-bold text-purple-900">{resolveApplicationPosition(application, hiringRequest) || 'Not specified'}</td>
                                            <td className="p-3 text-center">
                                                {application.lastApplicationData.desiredPosition !== resolveApplicationPosition(application, hiringRequest) ? (
                                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">CHANGED</span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400">SAME</span>
                                                )}
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-purple-50/40">
                                            <td className="p-3 font-bold text-slate-900">Current Company</td>
                                            <td className="p-3 text-slate-600">{application.lastApplicationData.currentCompany || 'Not added'}</td>
                                            <td className="p-3 font-bold text-purple-900">{application.currentCompany || profile.currentCompany || 'Not added'}</td>
                                            <td className="p-3 text-center">
                                                {application.lastApplicationData.currentCompany !== (application.currentCompany || profile.currentCompany) ? (
                                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">CHANGED</span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400">SAME</span>
                                                )}
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-purple-50/40">
                                            <td className="p-3 font-bold text-slate-900">Total Experience</td>
                                            <td className="p-3 text-slate-600">{application.lastApplicationData.totalExperienceYears !== undefined ? `${application.lastApplicationData.totalExperienceYears} Yrs` : 'Not added'}</td>
                                            <td className="p-3 font-bold text-purple-900">{application.totalExperienceYears !== undefined ? `${application.totalExperienceYears} Yrs` : profile.totalExperienceYears !== undefined ? `${profile.totalExperienceYears} Yrs` : 'Not added'}</td>
                                            <td className="p-3 text-center">
                                                {application.lastApplicationData.totalExperienceYears !== application.totalExperienceYears ? (
                                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">UPDATED</span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400">SAME</span>
                                                )}
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-purple-50/40">
                                            <td className="p-3 font-bold text-slate-900">Current CTC</td>
                                            <td className="p-3 text-slate-600">{application.lastApplicationData.currentCTC ? `₹${application.lastApplicationData.currentCTC} LPA` : 'Not added'}</td>
                                            <td className="p-3 font-bold text-purple-900">{application.currentCTC ? `₹${application.currentCTC} LPA` : profile.currentCTC ? `₹${profile.currentCTC} LPA` : 'Not added'}</td>
                                            <td className="p-3 text-center">
                                                {application.lastApplicationData.currentCTC !== application.currentCTC ? (
                                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">UPDATED</span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400">SAME</span>
                                                )}
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-purple-50/40">
                                            <td className="p-3 font-bold text-slate-900">Expected CTC</td>
                                            <td className="p-3 text-slate-600">{application.lastApplicationData.expectedCTC ? `₹${application.lastApplicationData.expectedCTC} LPA` : 'Not added'}</td>
                                            <td className="p-3 font-bold text-purple-900">{application.expectedCTC ? `₹${application.expectedCTC} LPA` : profile.expectedCTC ? `₹${profile.expectedCTC} LPA` : 'Not added'}</td>
                                            <td className="p-3 text-center">
                                                {application.lastApplicationData.expectedCTC !== application.expectedCTC ? (
                                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">UPDATED</span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400">SAME</span>
                                                )}
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-purple-50/40">
                                            <td className="p-3 font-bold text-slate-900">Notice Period</td>
                                            <td className="p-3 text-slate-600">{application.lastApplicationData.noticePeriod !== undefined ? `${application.lastApplicationData.noticePeriod} Days` : 'Not added'}</td>
                                            <td className="p-3 font-bold text-purple-900">{application.noticePeriod !== undefined ? `${application.noticePeriod} Days` : profile.noticePeriod !== undefined ? `${profile.noticePeriod} Days` : 'Not added'}</td>
                                            <td className="p-3 text-center">
                                                {application.lastApplicationData.noticePeriod !== application.noticePeriod ? (
                                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">CHANGED</span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400">SAME</span>
                                                )}
                                            </td>
                                        </tr>
                                        <tr className="hover:bg-purple-50/40">
                                            <td className="p-3 font-bold text-slate-900">Resume Document</td>
                                            <td className="p-3">
                                                {application.lastApplicationData.resumeUrl ? (
                                                    <a href={application.lastApplicationData.resumeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-blue-600 hover:underline">
                                                        <FileText size={13} /> View Last Resume
                                                    </a>
                                                ) : <span className="text-slate-400">Not available</span>}
                                            </td>
                                            <td className="p-3">
                                                {application.resumeUrl ? (
                                                    <a href={application.resumeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-purple-700 hover:underline">
                                                        <FileText size={13} /> View Updated Resume
                                                    </a>
                                                ) : <span className="text-slate-400">Not available</span>}
                                            </td>
                                            <td className="p-3 text-center">
                                                {application.lastApplicationData.resumeUrl !== application.resumeUrl ? (
                                                    <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-800 border border-purple-200">NEW RESUME</span>
                                                ) : (
                                                    <span className="text-[10px] text-slate-400">SAME</span>
                                                )}
                                            </td>
                                        </tr>
                                        {application.lastApplicationData.coverNote && (
                                            <tr className="hover:bg-purple-50/40">
                                                <td className="p-3 font-bold text-slate-900">Cover Note</td>
                                                <td className="p-3 text-slate-600">{application.lastApplicationData.coverNote}</td>
                                                <td className="p-3 font-bold text-purple-900">{application.coverNote || '-'}</td>
                                                <td className="p-3 text-center">
                                                    <span className="text-[10px] text-slate-400">NOTE</span>
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                        <div className="space-y-6">
                            <ProfileSection title="Basic Profile" icon={UserRound}>
                                <div className="grid gap-4 md:grid-cols-2">
                                    <InfoItem label="Email" value={profile.email || application.email} icon={Mail} />
                                    <InfoItem label="Mobile" value={profile.mobile || application.mobile} icon={Phone} />
                                    <InfoItem label="Location" value={joinLocation(profile)} icon={MapPin} />
                                    <InfoItem label="Nationality" value={profile.nationality} />
                                    <InfoItem label="Job Search" value={profile.jobSearchStatus} />
                                    <InfoItem label="Willing To Relocate" value={profile.willingToRelocate ? 'Yes' : 'No'} />
                                    <InfoItem label="Profile Completion" value={profile.profileCompletionScore !== undefined ? `${profile.profileCompletionScore}%` : undefined} />
                                </div>
                                {profile.summary && (
                                    <div className="mt-4 rounded-2xl border border-slate-100 bg-white p-4">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Summary</p>
                                        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">{profile.summary}</p>
                                    </div>
                                )}
                            </ProfileSection>

                            <ProfileSection title="Experience" icon={Briefcase}>
                                {workExperience.length ? (
                                    <div className="space-y-3">
                                        {workExperience.map((item, index) => (
                                            <div key={item._id || `${item.companyName}-${index}`} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                                                <div className="flex flex-wrap items-start justify-between gap-3">
                                                    <div>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <h5 className="font-bold text-slate-900">{item.role || item.jobTitle}</h5>
                                                            {item.isCurrent && (
                                                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                                                                    Currently Working
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-sm font-semibold text-blue-700">{item.companyName}</p>
                                                        {(item.employmentType || item.locationType || item.location) && (
                                                            <p className="mt-1 text-xs text-slate-500">
                                                                {[item.employmentType, item.locationType, item.location].filter(Boolean).join(' - ')}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-500 ring-1 ring-slate-200">
                                                        {formatExperienceDate(item.fromDate, item.startMonth, item.startYear) || 'Start'} - {item.isCurrent ? 'Present' : (formatExperienceDate(item.toDate, item.endMonth, item.endYear) || 'End')}
                                                    </span>
                                                </div>
                                                {item.description && <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">{item.description}</p>}
                                                {Array.isArray(item.skills) && item.skills.length > 0 && (
                                                    <div className="mt-3">
                                                        <ChipList items={item.skills} />
                                                    </div>
                                                )}
                                            </div>
                                        ))}

                                        {experienceGaps.length > 0 ? (
                                            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                                                <div className="flex items-center gap-2">
                                                    <AlertTriangle size={16} className="text-amber-600 shrink-0" />
                                                    <h5 className="text-xs font-black uppercase tracking-wider text-amber-900">
                                                        Experience Gaps Explained ({experienceGaps.length})
                                                    </h5>
                                                </div>
                                                <div className="space-y-2.5">
                                                    {experienceGaps.map((gap, idx) => (
                                                        <div key={`${gap.fromDate}-${gap.toDate}-${idx}`} className="rounded-xl border border-amber-200 bg-white p-3.5 space-y-1.5">
                                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                                <span className="text-xs font-bold text-slate-900">
                                                                    {formatExperienceDate(gap.fromDate)} – {formatExperienceDate(gap.toDate)}
                                                                </span>
                                                                {gap.durationLabel && (
                                                                    <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                                                                        {gap.durationLabel}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {(gap.previousCompany || gap.nextCompany) && (
                                                                <p className="text-[11px] text-slate-500">
                                                                    Between <span className="font-semibold text-slate-700">{gap.previousCompany || 'Previous Role'}</span> and{' '}
                                                                    <span className="font-semibold text-slate-700">{gap.nextCompany || 'Next Role'}</span>
                                                                </p>
                                                            )}
                                                            <div className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 text-xs text-slate-700 whitespace-pre-line">
                                                                <span className="font-bold text-slate-800">Candidate Explanation: </span>
                                                                {gap.explanation || 'No explanation provided.'}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ) : workExperience.length >= 2 ? (
                                            <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700">
                                                <CheckCircle size={14} className="shrink-0" />
                                                No career gaps detected between listed experiences.
                                            </div>
                                        ) : null}
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-400">No work experience added.</p>
                                )}
                            </ProfileSection>

                            <ProfileSection title="Education" icon={GraduationCap}>
                                {education.length ? (
                                    <div className="grid gap-3 md:grid-cols-2">
                                        {education.map((item, index) => (
                                            <div key={item._id || `${item.institution}-${index}`} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                                                <h5 className="font-bold text-slate-900">{item.degree}</h5>
                                                <p className="text-sm text-slate-600">{item.fieldOfStudy}</p>
                                                <p className="mt-1 text-sm font-semibold text-blue-700">{item.institution}</p>
                                                <p className="mt-2 text-xs text-slate-500">
                                                    {[item.startYear, item.isCurrent ? 'Present' : item.endYear].filter(Boolean).join(' - ')}
                                                    {item.grade ? ` - ${item.grade}` : ''}
                                                </p>
                                                {item.description && <p className="mt-2 text-sm text-slate-600">{item.description}</p>}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-400">No education added.</p>
                                )}
                            </ProfileSection>
                        </div>

                        <div className="space-y-6">
                            <ProfileSection title="Application" icon={FileText}>
                                <div className="space-y-3">
                                    <InfoItem label="Position Requested" value={resolveApplicationPosition(application, hiringRequest)} icon={Briefcase} />
                                    <InfoItem label="Applied On" value={submittedAt ? format(new Date(submittedAt), 'MMM dd, yyyy') : undefined} />
                                    <InfoItem label="Review Status" value={reviewStatus} />
                                    {targetReq && (
                                        <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-4 shadow-xs">
                                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-blue-600">
                                                <ArrowRight size={13} />
                                                Transferred Requisition
                                            </div>
                                            <div className="mt-1.5">
                                                <p className="text-sm font-bold text-slate-900">{targetReqTitle}</p>
                                                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                                    {targetReq.requestId && (
                                                        <span className="rounded bg-blue-100 px-1.5 py-0.5 font-bold text-blue-800 border border-blue-200 text-[11px]">
                                                            {targetReq.requestId}
                                                        </span>
                                                    )}
                                                    {targetReq.client && <span>Client: {targetReq.client}</span>}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onClose();
                                                    navigate(`/ta/view/${targetReqId}?tab=applications`);
                                                }}
                                                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700 shadow-xs"
                                            >
                                                Go to Requisition <ArrowRight size={12} />
                                            </button>
                                        </div>
                                    )}
                                    <InfoItem label="Current Company" value={application.currentCompany || profile.currentCompany || undefined} />
                                    <InfoItem label="Total Experience" value={application.totalExperienceYears !== undefined ? `${application.totalExperienceYears} Years` : profile.totalExperienceYears !== undefined ? `${profile.totalExperienceYears} Years` : undefined} />
                                    <InfoItem label="Current CTC" value={application.currentCTC ? `${application.currentCTC} LPA` : profile.currentCTC ? `${profile.currentCTC} LPA` : undefined} />
                                    <InfoItem label="Expected CTC" value={application.expectedCTC ? `${application.expectedCTC} LPA` : profile.expectedCTC ? `${profile.expectedCTC} LPA` : undefined} />
                                    <InfoItem label="Notice Period" value={application.noticePeriod !== undefined ? `${application.noticePeriod}` : profile.noticePeriod !== undefined ? `${profile.noticePeriod}` : undefined} />
                                </div>
                                {coverNote && (
                                    <div className="mt-3 rounded-2xl border border-amber-100 bg-amber-50 p-4">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Cover Note</p>
                                        <p className="mt-2 text-sm leading-6 text-amber-900">{coverNote}</p>
                                    </div>
                                )}
                                {resumeUrl && (
                                    <a
                                        href={resumeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-700"
                                    >
                                        <FileText size={16} />
                                        View Resume
                                    </a>
                                )}
                            </ProfileSection>

                            <ProfileSection title="Skills" icon={CheckCircle}>
                                {Array.isArray(application.mustHaveSkills) && application.mustHaveSkills.length > 0 && (
                                    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-800 mb-2.5">
                                            Must-Have Skills Experience (Candidate Input)
                                        </p>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            {application.mustHaveSkills.map((mSkill, idx) => (
                                                <div key={idx} className="flex items-center justify-between rounded-xl bg-white border border-amber-200/80 px-3 py-2 text-xs shadow-2xs">
                                                    <span className="font-bold text-slate-800">{mSkill.skill}</span>
                                                    <span className="font-extrabold text-[#ea7c00] bg-[#fff6ee] border border-[#ea7c00]/30 px-2 py-0.5 rounded-md">
                                                        {mSkill.experience !== undefined && mSkill.experience !== null ? `${mSkill.experience} Yrs` : '0 Yrs'}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                <ChipList items={skills} renderItem={(skill) => `${skill.name}${skill.level ? ` (${skill.level})` : ''}`} />
                            </ProfileSection>

                            <ProfileSection title="Preferences" icon={Search}>
                                <div className="space-y-4">
                                    <div>
                                        <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">Preferred Job Types</p>
                                        <ChipList items={profile.preferredJobTypes} />
                                    </div>
                                    <div>
                                        <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">Preferred Locations</p>
                                        <ChipList items={profile.preferredLocations} />
                                    </div>
                                    <div>
                                        <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400">Preferred Departments</p>
                                        <ChipList items={profile.preferredDepartments} />
                                    </div>
                                </div>
                            </ProfileSection>

                            <ProfileSection title="Languages" icon={Languages}>
                                <ChipList items={languages} renderItem={(item) => `${item.language}${item.proficiency ? ` - ${item.proficiency}` : ''}`} />
                            </ProfileSection>

                            <ProfileSection title="Certifications" icon={Award}>
                                {certifications.length ? (
                                    <div className="space-y-3">
                                        {certifications.map((item, index) => (
                                            <div key={item._id || `${item.name}-${index}`} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                                                <p className="font-bold text-slate-900">{item.name}</p>
                                                <p className="text-sm text-slate-500">{item.issuingOrganization || 'Organization not added'}</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    {formatMonthYear(item.issueMonth, item.issueYear) || 'Issue date not added'}
                                                    {item.doesNotExpire ? ' - No expiry' : item.expiryYear ? ` - Expires ${formatMonthYear(item.expiryMonth, item.expiryYear)}` : ''}
                                                </p>
                                                {item.credentialUrl && (
                                                    <a href={item.credentialUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline">
                                                        Open Credential <LinkIcon size={12} />
                                                    </a>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-sm text-slate-400">No certifications added.</p>
                                )}
                            </ProfileSection>

                            <ProfileSection title="Links" icon={LinkIcon}>
                                <div className="space-y-2">
                                    {[
                                        { label: 'LinkedIn', url: profile.linkedinUrl },
                                        { label: 'GitHub', url: profile.githubUrl },
                                        { label: 'Portfolio', url: profile.portfolioUrl },
                                        ...otherLinks
                                    ].filter((item) => item.url).map((item, index) => (
                                        <a
                                            key={`${item.label}-${index}`}
                                            href={item.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
                                        >
                                            {item.label || 'Link'}
                                            <LinkIcon size={14} />
                                        </a>
                                    ))}
                                    {!profile.linkedinUrl && !profile.githubUrl && !profile.portfolioUrl && !otherLinks.some((item) => item.url) && (
                                        <p className="text-sm text-slate-400">No links added.</p>
                                    )}
                                </div>
                            </ProfileSection>
                        </div>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

const PublicApplicationsView = ({ hiringRequestId, hiringRequest = null }) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [applications, setApplications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filterStatus, setFilterStatus] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [activeMenu, setActiveMenu] = useState(null);
    const [menuPosition, setMenuPosition] = useState({});
    const [actionLoading, setActionLoading] = useState(null);
    const [transferTarget, setTransferTarget] = useState(null);
    const [activeRequests, setActiveRequests] = useState([]);
    const [selectedTargetId, setSelectedTargetId] = useState(hiringRequestId);
    const [transferSearch, setTransferSearch] = useState('');
    const [profileTarget, setProfileTarget] = useState(null);

    const isAdmin = user?.roles?.includes('Admin');
    const canReview = isAdmin
        || user?.permissions?.includes('ta.candidate.manage.assigned')
        || user?.permissions?.includes('ta.candidate.manage.all')
        || user?.permissions?.includes('ta.edit')
        || user?.permissions?.includes('ta.candidate.edit')
        || user?.permissions?.includes('ta.candidate.make_decision');
    const canTransfer = isAdmin
        || user?.permissions?.includes('ta.candidate.manage.assigned')
        || user?.permissions?.includes('ta.candidate.manage.all')
        || user?.permissions?.includes('ta.edit')
        || user?.permissions?.includes('ta.bulk_transfer')
        || user?.permissions?.includes('ta.candidate.transfer');

    const fetchApplications = useCallback(async () => {
        try {
            setLoading(true);
            const endpoint = hiringRequestId
                ? `/ta/hiring-request/${hiringRequestId}/public-applications`
                : `/ta/public-applications?type=unlisted`;
            const res = await api.get(endpoint);
            setApplications(res.data || []);
        } catch (error) {
            console.error(error);
            toast.error('Failed to load applications');
        } finally {
            setLoading(false);
        }
    }, [hiringRequestId]);

    const fetchActiveRequests = useCallback(async () => {
        try {
            const res = await api.get('/ta/hiring-request?status=Approved&page=1&limit=500');
            const rawList = res.data?.requests || res.data || [];
            const activeOnly = rawList.filter((request) => {
                const status = String(request.status || '').trim().toLowerCase();
                return (status === 'approved' || status === 'active') && status !== 'closed';
            });
            setActiveRequests(activeOnly);
        } catch (error) {
            console.error('Failed to fetch active requests', error);
        }
    }, []);

    useEffect(() => {
        fetchApplications();
        fetchActiveRequests();
    }, [fetchApplications, fetchActiveRequests]);

    useEffect(() => {
        if (!selectedTargetId && activeRequests.length > 0) {
            setSelectedTargetId(activeRequests[0]._id);
        }
    }, [activeRequests, selectedTargetId]);

    const filteredActiveRequests = useMemo(() => {
        const query = transferSearch.trim().toLowerCase();
        if (!query) return activeRequests;
        return activeRequests.filter((request) => {
            const title = String(request.roleDetails?.title || request.positionName || '').toLowerCase();
            const client = String(request.client || '').toLowerCase();
            return title.includes(query) || client.includes(query);
        });
    }, [activeRequests, transferSearch]);

    const metrics = {
        total: applications.length,
        pending: applications.filter((application) => application.reviewStatus === 'Pending Review').length,
        shortlisted: applications.filter((application) => application.reviewStatus === 'Shortlisted').length,
        transferred: applications.filter((application) => application.reviewStatus === 'Transferred').length,
        rejected: applications.filter((application) => application.reviewStatus === 'Rejected').length,
    };

    const filtered = applications.filter((application) => {
        if (!hiringRequestId) {
            const isUnlistedApp = Boolean(
                application.desiredPosition ||
                !application.hiringRequestId ||
                String(application.source || '').toLowerCase().includes('general') ||
                String(application.source || '').toLowerCase().includes('unlisted')
            );
            if (!isUnlistedApp) {
                return false;
            }
        }

        if (filterStatus !== 'All' && application.reviewStatus !== filterStatus) {
            return false;
        }

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            const positionText = resolveApplicationPosition(application, hiringRequest).toLowerCase();
            return (
                application.candidateName?.toLowerCase().includes(query) ||
                positionText.includes(query) ||
                application.desiredPosition?.toLowerCase().includes(query) ||
                application.email?.toLowerCase().includes(query) ||
                application.mobile?.includes(query)
            );
        }

        return true;
    });

    const toggleMenu = (event, appId) => {
        event.stopPropagation();
        if (activeMenu === appId) {
            setActiveMenu(null);
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const menuHeight = 200;
        const position = { right: window.innerWidth - rect.right };

        if (spaceBelow < menuHeight && rect.top > menuHeight) {
            position.bottom = window.innerHeight - rect.top + 5;
        } else {
            position.top = rect.bottom + 5;
        }

        setMenuPosition(position);
        setActiveMenu(appId);
    };

    const handleReview = async (appId, reviewStatus) => {
        setActionLoading(appId);
        setActiveMenu(null);

        try {
            const endpoint = hiringRequestId
                ? `/ta/hiring-request/${hiringRequestId}/public-applications/${appId}/review`
                : `/ta/public-applications/${appId}/review`;
            const res = await api.patch(endpoint, { reviewStatus });
            setApplications((current) => current.map((application) => (
                application._id === appId ? { ...application, ...res.data } : application
            )));
            toast.success(`Marked as ${reviewStatus}`);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update status');
        } finally {
            setActionLoading(null);
        }
    };

    const openTransferModal = (application) => {
        setActiveMenu(null);
        setTransferSearch('');
        const initialTargetId = hiringRequestId || (typeof application.hiringRequestId === 'string' ? application.hiringRequestId : application.hiringRequestId?._id);
        const existsInActive = activeRequests.some((req) => String(req._id) === String(initialTargetId));
        setSelectedTargetId(existsInActive ? String(initialTargetId) : (activeRequests[0]?._id || ''));
        setTransferTarget({ appId: application._id, appName: application.candidateName });
    };

    const handleTransfer = async () => {
        if (!transferTarget || !selectedTargetId) {
            toast.error('Please select an active target requisition');
            return;
        }

        setActionLoading(transferTarget.appId);

        try {
            const endpoint = hiringRequestId
                ? `/ta/hiring-request/${hiringRequestId}/public-applications/${transferTarget.appId}/transfer`
                : `/ta/public-applications/${transferTarget.appId}/transfer`;
            await api.post(endpoint, { targetHiringRequestId: selectedTargetId });
            toast.success(`${transferTarget.appName} transferred to active request successfully.`);
            setTransferTarget(null);
            setTransferSearch('');
            fetchApplications();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Transfer failed');
        } finally {
            setActionLoading(null);
        }
    };

    if (loading) {
        return (
            <div className="space-y-4">
                {[1, 2, 3].map((item) => (
                    <Skeleton key={item} className="h-16 w-full rounded-2xl" />
                ))}
            </div>
        );
    }

    if (applications.length === 0) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
                <Globe className="mx-auto text-blue-500 mb-4" size={48} />
                <h3 className="text-lg font-bold text-slate-800 mb-1">
                    {hiringRequestId ? 'No Public Applications Yet' : 'No Unlisted Role Applications Yet'}
                </h3>
                <p className="text-slate-500 text-sm max-w-md mx-auto leading-relaxed">
                    {hiringRequestId
                        ? 'When candidates apply for this specific position on the public job board, they will appear here.'
                        : 'When candidates submit their details & resume via the "Unlisted Position / Can\'t find your desired role?" section on the Opportunity Board, their profiles will appear here.'
                    }
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Globe size={16} className="text-blue-600" />
                    <h3 className="text-[13px] font-bold text-slate-500 uppercase tracking-widest">
                        {hiringRequestId ? 'Public Requisition Applications' : 'Unlisted Role Applications ("Can\'t find your desired role?")'} - {applications.length} Total
                    </h3>
                </div>
                <button
                    onClick={fetchApplications}
                    className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
                >
                    <RefreshCw size={13} /> Refresh
                </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <MetricCard label="Total" val={metrics.total} icon={<Globe />} color="blue" onClick={() => setFilterStatus('All')} />
                <MetricCard label="Pending Review" val={metrics.pending} icon={<Clock />} color="amber" onClick={() => setFilterStatus('Pending Review')} />
                <MetricCard label="Shortlisted" val={metrics.shortlisted} icon={<CheckCircle />} color="sky" onClick={() => setFilterStatus('Shortlisted')} />
                <MetricCard label="Transferred" val={metrics.transferred} icon={<ArrowRight />} color="blue" onClick={() => setFilterStatus('Transferred')} />
                <MetricCard label="Rejected" val={metrics.rejected} icon={<XCircle />} color="rose" onClick={() => setFilterStatus('Rejected')} />
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-4 items-end">
                <div className="flex-1 min-w-[160px]">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 px-1">Status</label>
                    <select
                        value={filterStatus}
                        onChange={(event) => setFilterStatus(event.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all appearance-none"
                    >
                        {['All', 'Pending Review', 'Shortlisted', 'Rejected', 'Transferred'].map((status) => (
                            <option key={status} value={status}>{status}</option>
                        ))}
                    </select>
                </div>

                <div className="flex-[2] min-w-[200px]">
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 px-1">Search</label>
                    <div className="relative">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            placeholder="Name, position, email, or phone..."
                            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                        />
                    </div>
                </div>

                {(filterStatus !== 'All' || searchQuery) && (
                    <button
                        onClick={() => {
                            setFilterStatus('All');
                            setSearchQuery('');
                        }}
                        className="px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                    >
                        Clear
                    </button>
                )}
            </div>

            {filtered.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                    <Search className="mx-auto text-slate-300 mb-4" size={48} />
                    <h3 className="text-lg font-semibold text-slate-700 mb-2">No Matches Found</h3>
                    <p className="text-slate-500">Try adjusting your filters.</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                        <table className="w-full min-w-[900px]">
                            <thead className="bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Applicant</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Position Requested</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Contact</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">CTC Details</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Applied On</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                                    <th className="px-4 py-3 text-center text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtered.map((application) => {
                                    const targetReq = application.reviewStatus === 'Transferred'
                                        ? getTransferredRequisition(application, activeRequests)
                                        : null;
                                    const targetReqTitle = getRequisitionTitle(targetReq);
                                    const targetReqId = targetReq?._id || targetReq;

                                    return (
                                        <tr key={application._id} className="hover:bg-slate-50 transition-colors">
                                            <td className="px-4 py-3">
                                                <div>
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="text-[13px] font-bold text-slate-800">{application.candidateName}</span>
                                                        {application.reviewStatus === 'Transferred' && (
                                                            <span
                                                                className="text-[10px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200"
                                                                title={targetReqTitle ? `Transferred to ${targetReqTitle}` : 'Transferred to requisition'}
                                                            >
                                                                TRANSFERRED
                                                            </span>
                                                        )}
                                                        {application.lastApplicationData && (
                                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded border border-purple-200" title={`Previous application submitted on ${format(new Date(application.lastApplicationData.submittedAt), 'MMM dd, yyyy')}`}>
                                                                <History size={10} /> RE-APPLIED
                                                            </span>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setProfileTarget(application)}
                                                        className="mt-1 flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 hover:underline"
                                                    >
                                                        <Eye size={12} />
                                                        Review Complete Profile
                                                    </button>
                                                    {application.coverNote && (
                                                        <p className="mt-0.5 text-[11px] text-slate-400 truncate max-w-[200px]" title={application.coverNote}>
                                                            "{application.coverNote}"
                                                        </p>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-[12px] font-bold text-slate-800">
                                                    {resolveApplicationPosition(application, hiringRequest)}
                                                </div>
                                                {(application.hiringRequestId?.client || hiringRequest?.client) && (
                                                    <div className="text-[10px] text-slate-400">Client: {application.hiringRequestId?.client || hiringRequest?.client}</div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-[12px] text-slate-500">
                                                    <div>{application.email}</div>
                                                    <div>{application.mobile}</div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="text-[12px] text-slate-600 space-y-0.5">
                                                    {application.currentCompany && <div className="font-bold text-slate-800 truncate max-w-[140px]">{application.currentCompany}</div>}
                                                    {application.totalExperienceYears !== undefined && <div className="text-slate-500">{application.totalExperienceYears} Yrs Exp</div>}
                                                    {application.currentCTC && <div>Current: <span className="font-semibold">{application.currentCTC} LPA</span></div>}
                                                    {application.expectedCTC && <div>Expected: <span className="font-semibold">{application.expectedCTC} LPA</span></div>}
                                                    {application.noticePeriod !== undefined && <div>Notice: <span className="font-semibold">{application.noticePeriod}</span></div>}
                                                    {(application.hasExperienceGap || (Array.isArray(application.experienceGaps) && application.experienceGaps.length > 0)) && (
                                                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                                            <AlertTriangle size={10} />
                                                            {(application.experienceGaps || []).length || 1} Gap Explained
                                                        </span>
                                                    )}
                                                    {!application.currentCompany && !application.currentCTC && !application.expectedCTC && <span className="text-slate-400">-</span>}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="text-[12px] text-slate-500">
                                                    {format(new Date(application.createdAt), 'MMM dd, yyyy')}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="space-y-1.5">
                                                    <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border ${statusColor(application.reviewStatus)}`}>
                                                        {application.reviewStatus}
                                                    </span>
                                                    {targetReq && (
                                                        <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-2 text-left max-w-[210px] shadow-xs">
                                                            <div className="text-[9px] font-black uppercase tracking-wider text-blue-600 flex items-center gap-1">
                                                                <ArrowRight size={10} /> Transferred To:
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => navigate(`/ta/view/${targetReqId}?tab=applications`)}
                                                                className="mt-0.5 text-left text-[12px] font-bold text-slate-900 hover:text-blue-700 hover:underline line-clamp-1 block leading-snug"
                                                                title={targetReqTitle}
                                                            >
                                                                {targetReqTitle}
                                                            </button>
                                                            <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-slate-500 font-medium">
                                                                {targetReq.requestId && (
                                                                    <span className="font-semibold text-blue-700">{targetReq.requestId}</span>
                                                                )}
                                                                {targetReq.client && (
                                                                    <>
                                                                        {targetReq.requestId && <span>•</span>}
                                                                        <span className="truncate max-w-[130px]">{targetReq.client}</span>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        <td className="px-4 py-3 text-center">
                                            {actionLoading === application._id ? (
                                                <Loader size={16} className="animate-spin text-blue-500 mx-auto" />
                                            ) : (
                                                <button
                                                    onClick={(event) => toggleMenu(event, application._id)}
                                                    className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
                                                >
                                                    <MoreVertical size={16} />
                                                </button>
                                            )}

                                            {activeMenu === application._id && typeof document !== 'undefined' && createPortal(
                                                <div
                                                    className="fixed z-[9999] w-56 bg-white rounded-xl shadow-xl border border-slate-200 py-1"
                                                    style={menuPosition}
                                                    onClick={(event) => event.stopPropagation()}
                                                >
                                                    <button
                                                        onClick={() => {
                                                            setProfileTarget(application);
                                                            setActiveMenu(null);
                                                        }}
                                                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-700 hover:bg-blue-50 transition-colors text-left font-semibold"
                                                    >
                                                        <Eye size={15} className="text-blue-500" />
                                                        Review Complete Profile
                                                    </button>

                                                    {application.resumeUrl && (
                                                        <a
                                                            href={application.resumeUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors text-left"
                                                            onClick={() => setActiveMenu(null)}
                                                        >
                                                            <FileText size={15} className="text-slate-500" />
                                                            View Resume
                                                        </a>
                                                    )}

                                                    {targetReq && (
                                                        <button
                                                            onClick={() => {
                                                                navigate(`/ta/view/${targetReqId}?tab=applications`);
                                                                setActiveMenu(null);
                                                            }}
                                                            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-700 hover:bg-blue-50 transition-colors text-left font-semibold"
                                                        >
                                                            <ArrowRight size={15} className="text-blue-500" />
                                                            View Requisition
                                                        </button>
                                                    )}

                                                    {(canReview || canTransfer) && application.reviewStatus !== 'Transferred' && (
                                                        <>
                                                            <div className="border-t border-slate-100 my-1" />

                                                            {canReview && application.reviewStatus !== 'Shortlisted' && (
                                                                <button
                                                                    onClick={() => handleReview(application._id, 'Shortlisted')}
                                                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-sky-700 hover:bg-sky-50 transition-colors text-left font-semibold"
                                                                >
                                                                    <CheckCircle size={15} className="text-sky-500" />
                                                                    Mark Shortlisted
                                                                </button>
                                                            )}

                                                            {canReview && application.reviewStatus !== 'Rejected' && (
                                                                <button
                                                                    onClick={() => handleReview(application._id, 'Rejected')}
                                                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-700 hover:bg-red-50 transition-colors text-left font-semibold"
                                                                >
                                                                    <XCircle size={15} className="text-red-500" />
                                                                    Mark Rejected
                                                                </button>
                                                            )}

                                                            {canReview && application.reviewStatus !== 'Pending Review' && (
                                                                <button
                                                                    onClick={() => handleReview(application._id, 'Pending Review')}
                                                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 transition-colors text-left"
                                                                >
                                                                    <Clock size={15} className="text-amber-500" />
                                                                    Reset to Pending
                                                                </button>
                                                            )}

                                                            {canTransfer && (
                                                                <>
                                                                    <div className="border-t border-slate-100 my-1" />

                                                                    <button
                                                                        onClick={() => openTransferModal(application)}
                                                                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-700 hover:bg-blue-50 transition-colors text-left font-semibold"
                                                                    >
                                                                        <ArrowRight size={15} className="text-blue-500" />
                                                                        Transfer to Active Req.
                                                                    </button>
                                                                </>
                                                            )}
                                                        </>
                                                    )}
                                                </div>,
                                                document.body
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {transferTarget && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 border border-slate-200">
                        <div className="flex items-start justify-between gap-3 mb-1">
                            <h3 className="text-lg font-bold text-slate-800">Transfer Applicant</h3>
                            <button
                                type="button"
                                onClick={() => {
                                    setTransferTarget(null);
                                    setTransferSearch('');
                                }}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <p className="text-sm text-slate-500 mb-4">
                            Transfer <strong>{transferTarget.appName}</strong> to an active hiring request as a new candidate.
                        </p>

                        <div className="mb-5">
                            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                                Select Target Request
                            </label>

                            {/* Search bar */}
                            <div className="relative mb-2">
                                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={transferSearch}
                                    onChange={(e) => setTransferSearch(e.target.value)}
                                    placeholder="Search by requisition name or client name..."
                                    className="w-full pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                    autoFocus
                                />
                                {transferSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setTransferSearch('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
                                    >
                                        <X size={13} />
                                    </button>
                                )}
                            </div>

                            {/* Active Requisitions list - only requisition name and client name */}
                            <div className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/50 p-1.5">
                                {filteredActiveRequests.length === 0 ? (
                                    <div className="py-6 text-center text-xs text-slate-400 font-medium">
                                        {activeRequests.length === 0
                                            ? 'No active requisitions available.'
                                            : `No active requisitions match "${transferSearch}"`}
                                    </div>
                                ) : (
                                    filteredActiveRequests.map((request) => {
                                        const isSelected = selectedTargetId === request._id;
                                        const reqTitle = request.roleDetails?.title || request.positionName || 'Untitled Requisition';
                                        const clientName = request.client || 'Direct Client';
                                        return (
                                            <div
                                                key={request._id}
                                                onClick={() => setSelectedTargetId(request._id)}
                                                className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all border text-left ${
                                                    isSelected
                                                        ? 'bg-blue-50/90 border-blue-400/80 shadow-xs'
                                                        : 'bg-white border-slate-200/80 hover:bg-slate-100/70 hover:border-slate-300'
                                                }`}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className={`text-xs font-bold truncate ${isSelected ? 'text-blue-950' : 'text-slate-800'}`}>
                                                        {reqTitle}
                                                    </div>
                                                    <div className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-blue-700 font-medium' : 'text-slate-500'}`}>
                                                        {clientName}
                                                    </div>
                                                </div>
                                                <div className="shrink-0 flex items-center">
                                                    <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                                                        isSelected ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white'
                                                    }`}>
                                                        {isSelected && <Check size={10} strokeWidth={3} />}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={handleTransfer}
                                disabled={!selectedTargetId || actionLoading === transferTarget.appId}
                                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white rounded-xl text-sm font-bold transition-all shadow-md"
                            >
                                {actionLoading === transferTarget.appId
                                    ? <><Loader size={14} className="animate-spin" /> Transferring...</>
                                    : <><ArrowRight size={14} /> Transfer</>
                                }
                            </button>
                            <button
                                onClick={() => {
                                    setTransferTarget(null);
                                    setTransferSearch('');
                                }}
                                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-bold transition-all"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {profileTarget && (
                <ProfileReviewModal
                    application={profileTarget}
                    hiringRequest={hiringRequest}
                    activeRequests={activeRequests}
                    onClose={() => setProfileTarget(null)}
                />
            )}
        </div>
    );
};

export default PublicApplicationsView;
