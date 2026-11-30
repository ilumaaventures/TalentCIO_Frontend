export const DEFAULT_VISIBILITY_CONFIG = {
  enabled: true,
  visibleFromPhaseIndex: 0,
  candidateFilter: 'all', // 'all' | 'shortlistedOnly' | 'interviewScheduled' | 'explicitOnly'
  onlyShortlisted: false,
  hideRejected: false,
  hideOnHold: false,
  requireClientInterview: false,
  maskCandidateContact: true,
  maskCompensation: true,
  allowResumeDownload: false,
  allowClientDecision: true,
  allowClientFeedback: true,
  allowClientScheduling: false,
  showInternalNotes: false,
};

export const DEFAULT_INVITE_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  role: 'ClientViewer',
  isPrimaryContact: false,
};

export const DEFAULT_SUMMARY = {
  totalRequisitions: 0,
  totalSharedCandidates: 0,
  totalResumesAvailable: 0,
  contactsMaskedCount: 0,
  contactsVisibleCount: 0,
  resumesDownloadableCount: 0,
  resumesRestrictedCount: 0,
};

export const DEFAULT_POLICY = {
  maskCandidateContact: true,
  maskCompensation: true,
  allowResumeDownload: false,
  allowClientDecision: true,
};

export const buildInitialVisibilityConfig = (req) => {
  const vis = req?.clientVisibility || {};
  return {
    enabled: vis.enabled !== false,
    visibleFromPhaseIndex: Number(vis.visibleFromPhaseIndex ?? 0),
    candidateFilter: vis.candidateFilter || (vis.onlyShortlisted ? 'shortlistedOnly' : 'all'),
    onlyShortlisted: Boolean(vis.onlyShortlisted || vis.candidateFilter === 'shortlistedOnly'),
    hideRejected: Boolean(vis.hideRejected),
    hideOnHold: Boolean(vis.hideOnHold),
    requireClientInterview: Boolean(vis.requireClientInterview),
    maskCandidateContact: vis.maskCandidateContact !== false,
    maskCompensation: vis.maskCompensation !== false,
    allowResumeDownload: Boolean(vis.allowResumeDownload),
    allowClientDecision: vis.allowClientDecision !== false,
    allowClientFeedback: vis.allowClientFeedback !== false,
    allowClientScheduling: Boolean(vis.allowClientScheduling),
    showInternalNotes: Boolean(vis.showInternalNotes),
  };
};

export const groupCandidatesByRequisition = (requisitions = [], sharedCandidates = []) => {
  const map = new Map();
  requisitions.forEach((r) => {
    map.set(String(r._id), {
      ...r,
      candidates: [],
    });
  });

  const unmappedCandidates = [];

  sharedCandidates.forEach((c) => {
    const reqId = String(c.requisition?._id || '');
    if (map.has(reqId)) {
      map.get(reqId).candidates.push(c);
    } else {
      unmappedCandidates.push(c);
    }
  });

  const result = Array.from(map.values());

  if (unmappedCandidates.length > 0) {
    result.push({
      _id: 'other',
      requestId: 'GENERAL',
      title: 'Other / Direct Client Shares',
      department: 'General',
      status: 'Active',
      clientVisibility: {},
      candidates: unmappedCandidates,
    });
  }

  return result;
};

export const filterRequisitions = (groupedRequisitions = [], reqSearchQuery = '') => {
  if (!reqSearchQuery.trim()) return groupedRequisitions;
  const q = reqSearchQuery.toLowerCase().trim();
  return groupedRequisitions.filter(
    (r) =>
      r.title?.toLowerCase().includes(q) ||
      r.requestId?.toLowerCase().includes(q) ||
      r.department?.toLowerCase().includes(q),
  );
};

export const filterRequisitionCandidates = (
  candidates = [],
  { searchQuery = '', stageFilter = 'all', contactFilter = 'all', resumeFilter = 'all' },
) => {
  return candidates.filter((c) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchesName = c.candidateName?.toLowerCase().includes(q);
      const matchesEmail = c.email?.toLowerCase().includes(q);
      const matchesPhone = c.mobile?.toLowerCase().includes(q);
      const matchesCompany = c.currentCompany?.toLowerCase().includes(q);
      if (!matchesName && !matchesEmail && !matchesPhone && !matchesCompany) return false;
    }

    if (stageFilter !== 'all' && c.status !== stageFilter) {
      return false;
    }

    if (contactFilter === 'masked' && !c.isContactMasked) return false;
    if (contactFilter === 'shared' && c.isContactMasked) return false;

    if (resumeFilter === 'hasResume' && !c.hasResume) return false;
    if (resumeFilter === 'downloadAllowed' && (!c.hasResume || !c.isResumeDownloadAllowed)) return false;
    if (resumeFilter === 'gated' && (!c.hasResume || c.isResumeDownloadAllowed)) return false;

    return true;
  });
};
