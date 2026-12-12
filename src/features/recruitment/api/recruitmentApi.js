import axios from 'axios';
import api from '@/lib/apiClient';

const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const resolveBaseApiUrl = () => {
  if (typeof window === 'undefined') return `${DEFAULT_API_URL}/api`;
  const browserHost = String(window.location.hostname || '').toLowerCase();
  if (browserHost === 'localhost' || browserHost === '127.0.0.1') {
    try {
      const parsed = new URL(DEFAULT_API_URL);
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        parsed.hostname = browserHost;
      }
      return `${parsed.toString().replace(/\/$/, '')}/api`;
    } catch {
      return `${DEFAULT_API_URL}/api`;
    }
  }
  return `${DEFAULT_API_URL}/api`;
};

const VENDOR_TOKEN_KEY = 'ats_vendor_token';
const VENDOR_ACTOR_KEY = 'ats_vendor_actor';

export const getVendorToken = () => (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(VENDOR_TOKEN_KEY) : null);
export const getVendorActor = () => {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(VENDOR_ACTOR_KEY) : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
export const setVendorSession = (token, actor) => {
  if (typeof sessionStorage === 'undefined') return;
  if (token) sessionStorage.setItem(VENDOR_TOKEN_KEY, token);
  if (actor) sessionStorage.setItem(VENDOR_ACTOR_KEY, JSON.stringify(actor));
};
export const clearVendorSession = () => {
  if (typeof sessionStorage === 'undefined') return;
  sessionStorage.removeItem(VENDOR_TOKEN_KEY);
  sessionStorage.removeItem(VENDOR_ACTOR_KEY);
};

// Dedicated Axios instance for external vendors & temporary recruiters (keeps main TalentCIO auth untouched)
const vendorAxios = axios.create({
  baseURL: resolveBaseApiUrl(),
  timeout: 40000,
  withCredentials: true,
});

vendorAxios.interceptors.request.use((config) => {
  const token = getVendorToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    config.headers['x-ats-vendor-token'] = token;
  }
  const tenant = typeof localStorage !== 'undefined' ? localStorage.getItem('tenant') : '';
  if (tenant) {
    config.headers['x-tenant-id'] = tenant;
  }
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }
  return config;
});

// Public Axios instance for Client Review links & public jobs
const publicAxios = axios.create({
  baseURL: resolveBaseApiUrl(),
  timeout: 30000,
});

const getClient = (useVendorClient = false) => (useVendorClient || (!localStorage.getItem('talentcio_access_token') && !sessionStorage.getItem('talentcio_access_token') && getVendorToken())
  ? vendorAxios
  : api);

export const recruitmentApi = {
  // Vendor Auth
  vendorLogin: (payload) => vendorAxios.post('/recruitment/auth/login', payload).then((r) => r.data),
  getMe: (useVendor = false) => getClient(useVendor).get('/recruitment/auth/me').then((r) => r.data),
  changeVendorPassword: (payload) => vendorAxios.post('/recruitment/auth/change-password', payload).then((r) => r.data),

  // Lookups & Integrations
  getLookups: () => getClient().get('/recruitment/lookups').then((r) => r.data),
  getIntegrationSettings: () => getClient().get('/recruitment/integrations/settings').then((r) => r.data),
  updateIntegrationSettings: (payload) => getClient().put('/recruitment/integrations/settings', payload).then((r) => r.data),

  // Positions & JD Parsing / Publishing
  getCurrentRequisitions: () => getClient().get('/recruitment/current-requisitions').then((r) => r.data),
  importRequisition: (hiringRequestId) => getClient().post(`/recruitment/import-requisition/${hiringRequestId}`).then((r) => r.data),
  parseJdFile: (file) => {
    const fd = new FormData();
    fd.append('jdFile', file);
    return getClient().post('/recruitment/positions/parse-jd', fd).then((r) => r.data);
  },
  listPositions: (params = {}, useVendor = false) => getClient(useVendor).get('/recruitment/positions', { params }).then((r) => r.data),
  createPosition: (payload) => getClient().post('/recruitment/positions', payload).then((r) => r.data),
  getPosition: (id, useVendor = false) => getClient(useVendor).get(`/recruitment/positions/${id}`).then((r) => r.data),
  updatePosition: (id, payload) => getClient().put(`/recruitment/positions/${id}`, payload).then((r) => r.data),
  publishPosition: (id, payload) => getClient().patch(`/recruitment/positions/${id}/publish`, payload).then((r) => r.data),
  deletePosition: (id) => getClient().delete(`/recruitment/positions/${id}`).then((r) => r.data),

  // Recruiters, Vendors & Position Assignments
  listVendors: () => getClient().get('/recruitment/vendors').then((r) => r.data),
  createVendor: (payload) => getClient().post('/recruitment/vendors', payload).then((r) => r.data),
  updateVendor: (id, payload) => getClient().put(`/recruitment/vendors/${id}`, payload).then((r) => r.data),
  regenerateVendorCredentials: (id) => getClient().post(`/recruitment/vendors/${id}/regenerate-credentials`).then((r) => r.data),
  listAssignments: (positionId) => getClient().get(`/recruitment/positions/${positionId}/assignments`).then((r) => r.data),
  assignToPosition: (positionId, payload) => getClient().post(`/recruitment/positions/${positionId}/assignments`, payload).then((r) => r.data),
  removeAssignment: (positionId, assignmentId) => getClient().delete(`/recruitment/positions/${positionId}/assignments/${assignmentId}`).then((r) => r.data),

  // Resumes & Duplicate Detection
  checkDuplicate: (payload, useVendor = false) => getClient(useVendor).post('/recruitment/resumes/duplicate-check', payload).then((r) => r.data),
  listResumes: (params = {}, useVendor = false) => getClient(useVendor).get('/recruitment/resumes', { params }).then((r) => r.data),
  uploadResumes: (positionId, formData, useVendor = false) => getClient(useVendor).post(`/recruitment/positions/${positionId}/resumes`, formData).then((r) => r.data),

  // Review Dashboard & AI Screening
  getReviewQueue: (positionId, params = {}, useVendor = false) => getClient(useVendor).get(`/recruitment/positions/${positionId}/review-queue`, { params }).then((r) => r.data),
  runAiScreening: (positionId, candidateIds = []) => getClient().post(`/recruitment/positions/${positionId}/ai-screen`, { candidateIds }).then((r) => r.data),
  bulkReviewAction: (positionId, payload) => getClient().post(`/recruitment/positions/${positionId}/bulk-review-action`, payload).then((r) => r.data),
  applyReviewAction: (candidateId, payload) => getClient().patch(`/recruitment/candidates/${candidateId}/review-action`, payload).then((r) => r.data),
  addComment: (candidateId, payload) => getClient().post(`/recruitment/candidates/${candidateId}/comments`, payload).then((r) => r.data),
  updateCandidate: (candidateId, payload) => getClient().put(`/recruitment/candidates/${candidateId}`, payload).then((r) => r.data),
  updatePipelineStatus: (candidateId, payload) => getClient().patch(`/recruitment/candidates/${candidateId}/pipeline-status`, payload).then((r) => r.data),
  fetchResumePreviewBlob: (candidateId, useVendor = false) => getClient(useVendor).get(`/recruitment/candidates/${candidateId}/resume-preview`, { responseType: 'arraybuffer' }),

  // Approved Buckets
  listBuckets: () => getClient().get('/recruitment/buckets').then((r) => r.data),
  getPositionBucket: (positionId) => getClient().get(`/recruitment/positions/${positionId}/bucket`).then((r) => r.data),
  bulkBucketAction: (positionId, payload) => getClient().post(`/recruitment/positions/${positionId}/bucket/bulk-action`, payload).then((r) => r.data),

  // Send to Client & Submissions
  prepareClientSubmission: (positionId, candidateIds = []) => getClient().post(`/recruitment/positions/${positionId}/send-to-client/prepare`, { candidateIds }).then((r) => r.data),
  sendToClient: (positionId, payload) => getClient().post(`/recruitment/positions/${positionId}/send-to-client`, payload, { timeout: 180000 }).then((r) => r.data),
  listClientSubmissions: (params = {}) => getClient().get('/recruitment/client-submissions', { params }).then((r) => r.data),
  downloadSubmissionBundle: (submissionId, bundleType) => getClient().get(`/recruitment/client-submissions/${submissionId}/bundle/${bundleType}`, { responseType: 'blob' }),

  // Analytics
  getAnalytics: () => getClient().get('/recruitment/analytics').then((r) => r.data),

  // Public Client Review Link
  getClientSubmissionByToken: (token) => publicAxios.get(`/public/recruitment/client-submissions/${token}`).then((r) => r.data),
  submitClientFeedback: (token, candidateId, payload) => publicAxios.post(`/public/recruitment/client-submissions/${token}/candidates/${candidateId}/feedback`, payload).then((r) => r.data),
  fetchPublicClientResumeBlob: (token, candidateId) => publicAxios.get(`/public/recruitment/client-submissions/${token}/candidates/${candidateId}/resume`, { responseType: 'arraybuffer' }),
};
