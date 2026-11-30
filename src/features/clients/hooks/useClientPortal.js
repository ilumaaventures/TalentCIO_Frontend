import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '@/lib/apiClient';
import toast from 'react-hot-toast';
import {
  DEFAULT_VISIBILITY_CONFIG,
  DEFAULT_INVITE_FORM,
  DEFAULT_SUMMARY,
  DEFAULT_POLICY,
  buildInitialVisibilityConfig,
  groupCandidatesByRequisition,
  filterRequisitions,
  filterRequisitionCandidates,
} from '@/features/clients/utils/clientPortalUtils';

export const useClientPortal = (clientId) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const reqIdParam = searchParams.get('reqId');

  // Navigation
  const [activeSubTab, setActiveSubTab] = useState('requisitions'); // 'requisitions' | 'policy' | 'users'

  // Data states
  const [users, setUsers] = useState([]);
  const [sharedData, setSharedData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search for requisitions list
  const [reqSearchQuery, setReqSearchQuery] = useState('');

  // Filters for candidate details page
  const [candidateSearchQuery, setCandidateSearchQuery] = useState('');
  const [candidateStageFilter, setCandidateStageFilter] = useState('all');
  const [candidateContactFilter] = useState('all'); // 'all' | 'masked' | 'shared'
  const [candidateResumeFilter, setCandidateResumeFilter] = useState('all'); // 'all' | 'hasResume' | 'downloadAllowed' | 'gated'
  const [candidatePage, setCandidatePage] = useState(1);
  const [candidatePageSize, setCandidatePageSize] = useState(10);

  // Requisition Phase & Privacy Configuration Modal state
  const [configModalReq, setConfigModalReq] = useState(null);
  const [configVisibility, setConfigVisibility] = useState(DEFAULT_VISIBILITY_CONFIG);
  const [savingVisibility, setSavingVisibility] = useState(false);
  const [showSharingGuide, setShowSharingGuide] = useState(false);

  // Invite Modal state
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState(DEFAULT_INVITE_FORM);

  // Share link modal after invite
  const [createdInvite, setCreatedInvite] = useState(null);
  const [copied, setCopied] = useState(false);

  const fetchAllData = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const [usersRes, sharedRes] = await Promise.all([
        api.get(`/ta/clients/${clientId}/users`),
        api.get(`/ta/clients/${clientId}/shared-summary`).catch((err) => {
          console.warn('Could not fetch shared summary:', err);
          return { data: null };
        }),
      ]);

      setUsers(usersRes.data || []);
      if (sharedRes?.data) {
        setSharedData(sharedRes.data);
      }
    } catch (err) {
      console.error('Failed to load client portal data:', err);
      toast.error('Failed to load client portal data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clientId]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    if (!formData.firstName || !formData.email) {
      toast.error('First name and email are required');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post(`/ta/clients/${clientId}/users/invite`, formData);
      toast.success('Invitation sent successfully');
      setCreatedInvite(res.data.inviteLink);
      setIsInviteOpen(false);
      setFormData(DEFAULT_INVITE_FORM);
      fetchAllData(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to invite client user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendInvite = async (userId) => {
    try {
      const res = await api.post(`/ta/clients/${clientId}/users/${userId}/resend-invite`);
      toast.success('Invitation reminder sent');
      if (res.data.inviteLink) {
        setCreatedInvite(res.data.inviteLink);
      }
      fetchAllData(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to resend invite');
    }
  };

  const handleToggleStatus = async (user) => {
    const nextStatus = user.status === 'Active' ? 'Suspended' : 'Active';
    try {
      await api.patch(`/ta/clients/${clientId}/users/${user._id}`, { status: nextStatus });
      toast.success(`User set to ${nextStatus}`);
      setUsers((prev) => prev.map((u) => (u._id === user._id ? { ...u, status: nextStatus } : u)));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user status');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to remove this client portal user?')) return;

    try {
      await api.delete(`/ta/clients/${clientId}/users/${userId}`);
      toast.success('Client portal user removed');
      setUsers((prev) => prev.filter((u) => u._id !== userId));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete user');
    }
  };

  const handleCopyLink = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Invite link copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const portalLoginUrl = typeof window !== 'undefined' ? `${window.location.origin}/client-portal/login` : '';

  const sharedCandidates = useMemo(() => sharedData?.sharedCandidates || [], [sharedData]);
  const requisitions = useMemo(() => sharedData?.requisitions || [], [sharedData]);
  const summary = sharedData?.summary || DEFAULT_SUMMARY;
  const policy = sharedData?.policy || DEFAULT_POLICY;

  const groupedRequisitions = useMemo(
    () => groupCandidatesByRequisition(requisitions, sharedCandidates),
    [requisitions, sharedCandidates],
  );

  const filteredRequisitions = useMemo(
    () => filterRequisitions(groupedRequisitions, reqSearchQuery),
    [groupedRequisitions, reqSearchQuery],
  );

  const handleOpenRequisition = (reqId) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('reqId', String(reqId));
      return next;
    });
    setCandidateSearchQuery('');
    setCandidatePage(1);
  };

  const handleBackToRequisitions = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('reqId');
      return next;
    });
    setCandidateSearchQuery('');
    setCandidatePage(1);
  };

  const handleOpenConfigModal = (e, req) => {
    if (e) e.stopPropagation();
    setConfigModalReq(req);
    setConfigVisibility(buildInitialVisibilityConfig(req));
  };

  const handleSaveVisibilitySettings = async (e) => {
    if (e) e.preventDefault();
    if (!configModalReq || !configModalReq._id || configModalReq._id === 'other') {
      toast.error('Cannot configure visibility on direct unmapped shares');
      return;
    }
    try {
      setSavingVisibility(true);
      const payload = {
        ...configVisibility,
        onlyShortlisted: configVisibility.candidateFilter === 'shortlistedOnly' || Boolean(configVisibility.onlyShortlisted),
      };
      await api.put(`/ta/hiring-request/${configModalReq._id}`, {
        clientVisibility: payload,
      });
      toast.success('Requisition visibility & phase access rules saved');
      setConfigModalReq(null);
      fetchAllData(true);
    } catch (err) {
      console.error('Failed to update requisition visibility:', err);
      toast.error(err.response?.data?.message || 'Failed to update visibility settings');
    } finally {
      setSavingVisibility(false);
    }
  };

  const handleOpenInPipeline = (e, reqId) => {
    if (e) e.stopPropagation();
    window.open(`/ta/view/${reqId}?tab=applications`, '_blank');
  };

  const handleToggleRequisitionAccess = async (e, req, newStatus) => {
    if (e) e.stopPropagation();
    if (!req?._id || req._id === 'other') return;
    try {
      const currentVis = req.clientVisibility || {};
      await api.put(`/ta/hiring-request/${req._id}`, {
        clientVisibility: {
          ...currentVis,
          enabled: newStatus,
        },
      });
      toast.success(newStatus ? 'Client portal access enabled' : 'Requisition unshared from client portal');
      if (!newStatus && reqIdParam && String(reqIdParam) === String(req._id)) {
        handleBackToRequisitions();
      }
      fetchAllData(true);
    } catch (err) {
      console.error('Failed to toggle requisition client access:', err);
      toast.error(err.response?.data?.message || 'Failed to update access');
    }
  };

  const handleHideCandidateFromClient = async (candidateId, targetCandidateName) => {
    try {
      await api.put(`/ta/candidates/${candidateId}`, {
        hiddenFromClient: true,
        profileShared: false,
      });
      toast.success(`${targetCandidateName || 'Candidate'} unshared from client portal`);
      fetchAllData(true);
    } catch (err) {
      console.error('Failed to hide candidate:', err);
      toast.error(err.response?.data?.message || 'Failed to remove candidate from client');
    }
  };

  const activeRequisition = useMemo(() => {
    if (!reqIdParam) return null;
    return groupedRequisitions.find((r) => String(r._id) === String(reqIdParam)) || null;
  }, [groupedRequisitions, reqIdParam]);

  const activeReqCandidates = useMemo(() => {
    if (!activeRequisition) return [];
    return filterRequisitionCandidates(activeRequisition.candidates || [], {
      searchQuery: candidateSearchQuery,
      stageFilter: candidateStageFilter,
      contactFilter: candidateContactFilter,
      resumeFilter: candidateResumeFilter,
    });
  }, [activeRequisition, candidateSearchQuery, candidateStageFilter, candidateContactFilter, candidateResumeFilter]);

  const paginatedCandidates = useMemo(() => {
    const startIndex = (candidatePage - 1) * candidatePageSize;
    return activeReqCandidates.slice(startIndex, startIndex + candidatePageSize);
  }, [activeReqCandidates, candidatePage, candidatePageSize]);

  const candidateTotalPages = Math.ceil(activeReqCandidates.length / candidatePageSize) || 1;

  return {
    navigate,
    activeSubTab,
    setActiveSubTab,
    users,
    loading,
    refreshing,
    reqSearchQuery,
    setReqSearchQuery,
    candidateSearchQuery,
    setCandidateSearchQuery,
    candidateStageFilter,
    setCandidateStageFilter,
    candidateResumeFilter,
    setCandidateResumeFilter,
    candidatePage,
    setCandidatePage,
    candidatePageSize,
    setCandidatePageSize,
    configModalReq,
    setConfigModalReq,
    configVisibility,
    setConfigVisibility,
    savingVisibility,
    showSharingGuide,
    setShowSharingGuide,
    isInviteOpen,
    setIsInviteOpen,
    submitting,
    formData,
    setFormData,
    createdInvite,
    setCreatedInvite,
    copied,
    portalLoginUrl,
    requisitions,
    summary,
    policy,
    filteredRequisitions,
    activeRequisition,
    activeReqCandidates,
    paginatedCandidates,
    candidateTotalPages,
    fetchAllData,
    handleInviteSubmit,
    handleResendInvite,
    handleToggleStatus,
    handleDeleteUser,
    handleCopyLink,
    handleOpenRequisition,
    handleBackToRequisitions,
    handleOpenConfigModal,
    handleSaveVisibilitySettings,
    handleOpenInPipeline,
    handleToggleRequisitionAccess,
    handleHideCandidateFromClient,
  };
};
