import React from 'react';
import { useClientPortal } from '@/features/clients/hooks/useClientPortal';
import PortalHeaderBanner from '@/features/clients/components/portal/PortalHeaderBanner';
import PortalKpiCards from '@/features/clients/components/portal/PortalKpiCards';
import PortalSubTabs from '@/features/clients/components/portal/PortalSubTabs';
import RequisitionCandidatesView from '@/features/clients/components/portal/RequisitionCandidatesView';
import RequisitionsListView from '@/features/clients/components/portal/RequisitionsListView';
import PortalPoliciesView from '@/features/clients/components/portal/PortalPoliciesView';
import PortalUsersTable from '@/features/clients/components/portal/PortalUsersTable';
import InviteUserModal from '@/features/clients/components/portal/InviteUserModal';
import InviteLinkModal from '@/features/clients/components/portal/InviteLinkModal';
import RequisitionVisibilityModal from '@/features/clients/components/portal/RequisitionVisibilityModal';

const ClientPortalUsersTab = ({ clientId, clientName }) => {
  const {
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
  } = useClientPortal(clientId);

  const handleSelectTab = (tab) => {
    setActiveSubTab(tab);
    handleBackToRequisitions();
  };

  return (
    <div className="space-y-6">
      <PortalHeaderBanner
        clientName={clientName}
        usersCount={users.length}
        summary={summary}
        portalLoginUrl={portalLoginUrl}
        refreshing={refreshing}
        loading={loading}
        onCopyLink={handleCopyLink}
        onRefresh={() => fetchAllData(true)}
        onOpenInvite={() => setIsInviteOpen(true)}
      />

      <PortalKpiCards summary={summary} users={users} />

      <PortalSubTabs
        activeSubTab={activeSubTab}
        totalRequisitions={summary.totalRequisitions}
        usersCount={users.length}
        onSelectTab={handleSelectTab}
      />

      {activeSubTab === 'requisitions' && (
        activeRequisition ? (
          <RequisitionCandidatesView
            clientName={clientName}
            activeRequisition={activeRequisition}
            activeReqCandidates={activeReqCandidates}
            paginatedCandidates={paginatedCandidates}
            candidateSearchQuery={candidateSearchQuery}
            onCandidateSearchChange={setCandidateSearchQuery}
            candidateStageFilter={candidateStageFilter}
            onCandidateStageFilterChange={setCandidateStageFilter}
            candidateResumeFilter={candidateResumeFilter}
            onCandidateResumeFilterChange={setCandidateResumeFilter}
            candidatePage={candidatePage}
            candidateTotalPages={candidateTotalPages}
            candidatePageSize={candidatePageSize}
            onCandidatePageChange={setCandidatePage}
            onCandidatePageSizeChange={setCandidatePageSize}
            onBackToRequisitions={handleBackToRequisitions}
            onOpenConfigModal={handleOpenConfigModal}
            onOpenInPipeline={handleOpenInPipeline}
            onToggleRequisitionAccess={handleToggleRequisitionAccess}
            onHideCandidateFromClient={handleHideCandidateFromClient}
          />
        ) : (
          <RequisitionsListView
            clientName={clientName}
            loading={loading}
            reqSearchQuery={reqSearchQuery}
            onReqSearchChange={setReqSearchQuery}
            showSharingGuide={showSharingGuide}
            onToggleSharingGuide={() => setShowSharingGuide((prev) => !prev)}
            onCreateRequisition={() => navigate('/ta/create-request')}
            filteredRequisitions={filteredRequisitions}
            onOpenRequisition={handleOpenRequisition}
            onOpenConfigModal={handleOpenConfigModal}
            onToggleRequisitionAccess={handleToggleRequisitionAccess}
            onOpenInPipeline={handleOpenInPipeline}
          />
        )
      )}

      {activeSubTab === 'policy' && (
        <PortalPoliciesView
          clientName={clientName}
          policy={policy}
          requisitions={requisitions}
        />
      )}

      {activeSubTab === 'users' && (
        <PortalUsersTable
          clientName={clientName}
          users={users}
          loading={loading}
          refreshing={refreshing}
          onRefresh={() => fetchAllData(true)}
          onResendInvite={handleResendInvite}
          onToggleStatus={handleToggleStatus}
          onDeleteUser={handleDeleteUser}
        />
      )}

      <InviteUserModal
        isOpen={isInviteOpen}
        clientName={clientName}
        formData={formData}
        setFormData={setFormData}
        submitting={submitting}
        onClose={() => setIsInviteOpen(false)}
        onSubmit={handleInviteSubmit}
      />

      <InviteLinkModal
        inviteLink={createdInvite}
        copied={copied}
        onCopy={handleCopyLink}
        onClose={() => setCreatedInvite(null)}
      />

      <RequisitionVisibilityModal
        clientName={clientName}
        configModalReq={configModalReq}
        configVisibility={configVisibility}
        setConfigVisibility={setConfigVisibility}
        savingVisibility={savingVisibility}
        onClose={() => setConfigModalReq(null)}
        onSave={handleSaveVisibilitySettings}
      />
    </div>
  );
};

export default ClientPortalUsersTab;
