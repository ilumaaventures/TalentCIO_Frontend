import axios from 'axios';
import toast from 'react-hot-toast';
import { clearAuthSession, getStoredAccessToken, clearScopedCaches } from '@/features/auth/utils/authStorage';

const API_TIMEOUT_MS = 40000;
const MUTATION_METHODS = new Set(['post', 'put', 'patch', 'delete']);
const DEFAULT_API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const resolveApiUrl = (rawUrl) => {
  if (typeof window === 'undefined' || !rawUrl) {
    return rawUrl;
  }

  const browserHost = String(window.location.hostname || '').trim().toLowerCase();
  const isLocalBrowserHost = browserHost === 'localhost' || browserHost === '127.0.0.1';

  if (!isLocalBrowserHost) {
    return rawUrl;
  }

  try {
    const parsedUrl = new URL(rawUrl);
    const apiHost = parsedUrl.hostname.toLowerCase();
    const isLocalApiHost = apiHost === 'localhost' || apiHost === '127.0.0.1';

    if (!isLocalApiHost || apiHost === browserHost) {
      return parsedUrl.toString().replace(/\/$/, '');
    }

    parsedUrl.hostname = browserHost;
    return parsedUrl.toString().replace(/\/$/, '');
  } catch {
    return rawUrl;
  }
};

const api = axios.create({
  baseURL: `${resolveApiUrl(DEFAULT_API_URL)}/api`,
  timeout: API_TIMEOUT_MS,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Prevent redundant parallel requests (both identical in-flight GETs and duplicate mutations)
// by sharing the first in-flight result with any concurrent identical follow-up request.
const pendingRequests = new Map();

const createSharedRequestRecord = (timeoutMs = 45000) => {
  let resolveShared;
  let rejectShared;

  const sharedPromise = new Promise((resolve, reject) => {
    resolveShared = resolve;
    rejectShared = reject;
  });

  const timer = setTimeout(() => {
    rejectShared(new Error('Request deduplication timeout'));
  }, timeoutMs);

  return {
    sharedPromise,
    resolve: (val) => {
      clearTimeout(timer);
      resolveShared(val);
    },
    reject: (err) => {
      clearTimeout(timer);
      rejectShared(err);
    },
  };
};

const normalizeSerializableValue = (value) => {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(normalizeSerializableValue);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof File !== 'undefined' && value instanceof File) {
    return {
      __type: 'file',
      name: value.name,
      size: value.size,
      type: value.type,
      lastModified: value.lastModified,
    };
  }

  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return {
      __type: 'blob',
      size: value.size,
      type: value.type,
    };
  }

  if (typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((accumulator, key) => {
        accumulator[key] = normalizeSerializableValue(value[key]);
        return accumulator;
      }, {});
  }

  return value;
};

const serializeRequestPart = (value) => {
  try {
    if (value instanceof FormData) {
      // Avoid serializing binary files/FormData which crashes on mobile Chrome/Android sandbox.
      // Returning a unique key bypasses deduplication for file uploads.
      return `FormData-${Math.random()}-${Date.now()}`;
    }
    return JSON.stringify(normalizeSerializableValue(value));
  } catch (e) {
    console.warn('Request serialization failed, using fallback key:', e);
    return `Fallback-${Math.random()}-${Date.now()}`;
  }
};

const getRequestKey = (config) => [
  String(config.method || 'get').toLowerCase(),
  config.baseURL || '',
  config.url || '',
  serializeRequestPart(config.params || null),
  serializeRequestPart(config.data || null),
].join(':');

const isAuthFailure = (error) => {
  const status = error.response?.status;
  const errorCode = error.response?.data?.code;

  return status === 401 || (status === 403 && errorCode === 'TENANT_MISMATCH');
};

const isLoginRequest = (url = '') => String(url).includes('/auth/login') || String(url).includes('/client-portal/auth/login');
const isClientPublicAuthPath = (pathname = '') => (
  pathname === '/client-portal/login'
  || pathname === '/client-portal/accept-invite'
  || pathname === '/client-portal/forgot-password'
  || pathname === '/client-portal/reset-password'
);
const isPublicAuthFlowPath = (pathname = '') => (
  String(pathname || '').startsWith('/pre-onboarding')
  || isClientPublicAuthPath(pathname)
  || pathname === '/reset-password'
  || pathname === '/auth/handoff'
);

// Add a request interceptor to attach workspace context and dedupe sensitive mutations and identical in-flight GETs.
api.interceptors.request.use(
  (config) => {
    // Deduplicate identical in-flight requests (both GET and mutations) sharing the same URL and payload,
    // except requests with an AbortSignal so aborting one caller never cancels another caller's request.
    const method = String(config.method || 'get').toLowerCase();
    const shouldDedupe = (method === 'get' || MUTATION_METHODS.has(method)) && !config.signal;

    if (shouldDedupe) {
      const requestKey = getRequestKey(config);
      const pendingRecord = pendingRequests.get(requestKey);
      if (pendingRecord) {
        config.adapter = () => pendingRecord.sharedPromise;
        return config;
      }

      const dedupeTimeoutMs = Math.max(Number(config.timeout) || API_TIMEOUT_MS, 45000) + 5000;
      const sharedRecord = createSharedRequestRecord(dedupeTimeoutMs);
      pendingRequests.set(requestKey, sharedRecord);
      config.__requestKey = requestKey;
    }
    // Automatically remove any Content-Type header for FormData so Axios/browser can infer the correct boundary with the boundary token.
    if (config.data instanceof FormData && config.headers) {
      Object.keys(config.headers).forEach((key) => {
        if (key.toLowerCase() === 'content-type') {
          delete config.headers[key];
        }
      });
    }
    const isClientPortalReq = String(config.url || '').includes('/client-portal');
    const clientToken = typeof localStorage !== 'undefined' ? localStorage.getItem('talentcio_client_token') : null;
    const accessToken = (isClientPortalReq && clientToken) ? clientToken : getStoredAccessToken();
    if (accessToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    // ── Tenant Detection ──────────────────────────────────────────────────────
    // Priority: ?tenant= query param > subdomain from hostname
    // Supported:
    //   localhost                 → no tenant
    //   ilumaa.localhost          → tenant: ilumaa
    //   telentcio.vercel.app      → tenant: telentcio
    //   telentcio-demo.vercel.app → tenant: telentcio-demo
    //   ilumaa.talentcio.com      → tenant: ilumaa
    //   talentcio.com             → no tenant (root domain)
    const hostname = window.location.hostname;
    const urlParams = new URLSearchParams(window.location.search);
    const parts = hostname.split('.');
    const storedTenant = localStorage.getItem('tenant') || '';

    // Infra identifiers that are never tenant slugs
    const NON_TENANT_IDS = new Set(['www', 'api', 'talentcio', 'talentcio-be']);
    // Root domains we own — their subdomains are tenants
    const OWN_ROOTS = ['talentcio.in', 'telentcio.in', 'talentcio.com', 'telentcio.com'];

    let detectedSubdomain = '';

    if (hostname === 'localhost' || hostname === '') {
      // Plain localhost — no tenant
    } else if (hostname.endsWith('localhost')) {
      // e.g. ilumaa.localhost:3000
      if (parts.length > 1 && parts[0] !== 'localhost') {
        detectedSubdomain = parts[0];
      }
    } else if (hostname.endsWith('vercel.app')) {
      // Full Vercel slug is the tenant slug
      // telentcio.vercel.app → 'telentcio'
      // telentcio-demo.vercel.app → 'telentcio-demo'
      detectedSubdomain = hostname.replace(/\.vercel\.app$/, '');
    } else {
      // Custom domain
      const isOwnRoot = OWN_ROOTS.some(r => hostname === r);
      const isOwnSubdomain = OWN_ROOTS.some(r => hostname.endsWith('.' + r));

      if (isOwnSubdomain) {
        // ilumaa.talentcio.com → 'ilumaa'
        detectedSubdomain = parts[0];
      } else if (!isOwnRoot && parts.length > 2) {
        // Unknown custom subdomain
        detectedSubdomain = parts[0];
      }
      // If isOwnRoot (talentcio.com itself) → no tenant
    }

    // Query param overrides everything; on plain localhost we can also reuse the stored tenant.
    const isPlainLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '';
    let targetTenant = urlParams.get('tenant') || detectedSubdomain || (isPlainLocalhost ? storedTenant : '');

    // Strip non-tenant infra names
    if (targetTenant && NON_TENANT_IDS.has(targetTenant.toLowerCase())) {
      targetTenant = '';
    }

    if (targetTenant) {
      localStorage.setItem('tenant', targetTenant.toLowerCase());
      config.headers['x-tenant-id'] = targetTenant.toLowerCase();
    } else {
      localStorage.removeItem('tenant');
      delete config.headers['x-tenant-id'];
    }
    // ─────────────────────────────────────────────────────────────────────────

    return config;
  },
  (error) => Promise.reject(error)
);

// Add a response interceptor to handle errors and clean up tracking
api.interceptors.response.use(
  (response) => {
    const requestKey = response.config?.__requestKey || getRequestKey(response.config);
    const pendingRecord = pendingRequests.get(requestKey);
    if (pendingRecord) {
      pendingRequests.delete(requestKey);
      pendingRecord.resolve({
        ...response,
        data: (response.data && typeof response.data === 'object')
          ? (Array.isArray(response.data) ? [...response.data] : { ...response.data })
          : response.data
      });
    }
    return response;
  },
  (error) => {
    if (error.config) {
      const requestKey = error.config.__requestKey || getRequestKey(error.config);
      const pendingRecord = pendingRequests.get(requestKey);
      if (pendingRecord) {
        pendingRequests.delete(requestKey);
        pendingRecord.reject(error);
      }
    }

    if (error.code === 'ECONNABORTED' || error.message?.toLowerCase().includes('timeout')) {
      console.warn('API Request Timed Out:', error.config?.url);
    }

    // Handle 429 (Too Many Requests) specifically
    if (error.response && error.response.status === 429) {
      // You could import toast here, but since this is a utility, 
      // we mainly want to ensure the error is passed through with a clear message.
      console.warn('API Rate Limit Hit:', error.response.data?.message);
    }

    // Redirect only for true auth/session failures, and keep login errors in-place for the screen to handle.
    if (isAuthFailure(error) && !isLoginRequest(error.config?.url)) {
      const isImpersonationExpired = error.response?.data?.code === 'IMPERSONATION_EXPIRED';
      if (isImpersonationExpired) {
        clearScopedCaches();
        if (typeof window !== 'undefined') {
          toast.error('Your impersonation session has expired.', { id: 'impersonation-expired-toast' });
          setTimeout(() => {
            window.location.reload();
          }, 800);
        }
      } else if (typeof window !== 'undefined') {
        const currentPath = window.location.pathname;
        if (currentPath.startsWith('/client-portal')) {
          if (!isClientPublicAuthPath(currentPath)) {
            localStorage.removeItem('talentcio_client_token');
            localStorage.removeItem('talentcio_client_user');
            window.location.assign('/client-portal/login');
          }
        } else if (currentPath !== '/login' && !isPublicAuthFlowPath(currentPath)) {
          clearAuthSession();
          window.location.assign('/login');
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
