import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Briefcase, Folder, Send, Users, BarChart3, Plus, Search,
  Eye, UserPlus, Download, ExternalLink, Copy, KeyRound,
  Loader2, ShieldCheck, Clock
} from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';
import { useAuth } from '@/features/auth/context/AuthContext';
import { STATUS_BADGE_MAP } from '../constants/recruitmentConstants';
import SendToClientDrawer from '../components/SendToClientDrawer';
import InlineResumeWorkspace from '../components/InlineResumeWorkspace';
import RecruitmentAnalyticsPage from './RecruitmentAnalyticsPage';

export default function RecruitmentHubPage() {
  const { user } = useAuth();
  const isAdmin = Boolean(
    user?.hasAllPermissions
    || user?.permissions?.includes('*')
    || (user?.roles || []).some((r) => ['Admin', 'Super Admin', 'System Admin'].includes(String(r?.name || r || '').trim()))
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const rawTab = searchParams.get('tab') || 'positions';
  const initialTab = rawTab === 'resumes' || (rawTab === 'shared' && !isAdmin) ? 'positions' : rawTab;
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(true);

  // Positions & Current Active TA Requisitions
  const [positions, setPositions] = useState([]);
  const [currentRequisitions, setCurrentRequisitions] = useState([]);
  const [selectedWorkspacePosId, setSelectedWorkspacePosId] = useState('');
  const [importingHrId, setImportingHrId] = useState('');
  const [posSearch, setPosSearch] = useState('');
  const [clientFilter, setClientFilter] = useState('All');
  const candidateSectionRef = useRef(null);

  const scrollToCandidateSection = () => {
    setTimeout(() => {
      candidateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  // Buckets & Client Submissions
  const [buckets, setBuckets] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  // Vendors & Recruiters
  const [vendors, setVendors] = useState([]);
  const [newVendorOpen, setNewVendorOpen] = useState(false);
  const [newVendorForm, setNewVendorForm] = useState({
    roleType: 'external_vendor',
    name: '',
    organizationName: '',
    email: '',
    password: '',
    phone: '',
    accessType: 'permanent'
  });
  const [createdCreds, setCreatedCreds] = useState(null);

  // Drawers
  const [shareBucketData, setShareBucketData] = useState(null);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId });
  };

  const loadPositions = async () => {
    setLoading(true);
    try {
      const [posSettled, currSettled] = await Promise.allSettled([
        recruitmentApi.listPositions({ search: posSearch }),
        recruitmentApi.getCurrentRequisitions()
      ]);

      const posRes = posSettled.status === 'fulfilled' ? posSettled.value : { positions: [] };
      const currRes = currSettled.status === 'fulfilled' ? currSettled.value : { requisitions: [] };

      if (posSettled.status === 'rejected') {
        toast.error(posSettled.reason?.response?.data?.message || 'Failed to load positions');
      }
      if (currSettled.status === 'rejected') {
        toast.error(currSettled.reason?.response?.data?.message || 'Failed to load active requisitions');
      }

      const posList = posRes.positions || [];
      const reqList = currRes.requisitions || [];
      setPositions(posList);
      setCurrentRequisitions(reqList);

      // Auto-select the most recent active requisition that has candidates if none is selected yet
      if (!selectedWorkspacePosId) {
        if (reqList.length > 0) {
          const topReq = reqList.find((r) => (r.totalCandidates || 0) > 0) || reqList[0];
          if (topReq.atsPositionId) {
            setSelectedWorkspacePosId(topReq.atsPositionId);
          } else {
            try {
              const imported = await recruitmentApi.importRequisition(topReq.hiringRequestId);
              if (imported?.position?._id) {
                setSelectedWorkspacePosId(imported.position._id);
                setCurrentRequisitions((prev) => prev.map((r) => (
                  r.hiringRequestId === topReq.hiringRequestId
                    ? { ...r, atsPositionId: imported.position._id, atsPositionCode: imported.position.positionCode }
                    : r
                )));
              }
            } catch {
              // Keep selectable manually
            }
          }
        } else if (posList.length > 0) {
          const withCands = posList.find((p) => (p.stats?.totalResumes || 0) > 0) || posList[0];
          setSelectedWorkspacePosId(withCands._id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSelectRequisitionInline = async (reqItem) => {
    setImportingHrId(reqItem.hiringRequestId);
    try {
      // Always sync latest candidates from TA requisition into isolated ATS view
      const res = await recruitmentApi.importRequisition(reqItem.hiringRequestId);
      const targetPosId = res?.position?._id || reqItem.atsPositionId;
      if (targetPosId) {
        setSelectedWorkspacePosId(targetPosId);
        setCurrentRequisitions((prev) => prev.map((r) => (
          r.hiringRequestId === reqItem.hiringRequestId
            ? { ...r, atsPositionId: targetPosId, atsPositionCode: res.position?.positionCode || r.atsPositionCode }
            : r
        )));
        scrollToCandidateSection();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to open requisition');
    } finally {
      setImportingHrId('');
    }
  };


  const loadBuckets = async () => {
    setLoading(true);
    try {
      const res = await recruitmentApi.listBuckets();
      setBuckets(res.buckets || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load buckets');
    } finally {
      setLoading(false);
    }
  };

  const loadSubmissions = async () => {
    setLoading(true);
    try {
      const res = await recruitmentApi.listClientSubmissions();
      setSubmissions(res.submissions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load client submissions');
    } finally {
      setLoading(false);
    }
  };

  const loadVendors = async () => {
    setLoading(true);
    try {
      const res = await recruitmentApi.listVendors();
      setVendors(res.vendorAccesses || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load vendors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'positions') {
      loadPositions();
    } else {
      if (currentRequisitions.length === 0 && positions.length === 0) {
        Promise.allSettled([
          recruitmentApi.listPositions({ search: posSearch }),
          recruitmentApi.getCurrentRequisitions()
        ]).then(([posSettled, currSettled]) => {
          if (posSettled.status === 'fulfilled') setPositions(posSettled.value.positions || []);
          if (currSettled.status === 'fulfilled') setCurrentRequisitions(currSettled.value.requisitions || []);
        });
      }
      if (activeTab === 'buckets') loadBuckets();
      else if (activeTab === 'shared') {
        if (isAdmin) loadSubmissions();
        else switchTab('positions');
      }
      else if (activeTab === 'vendors') loadVendors();
    }
  }, [activeTab]);

  const handleCreateVendor = async (e) => {
    e.preventDefault();
    try {
      const res = await recruitmentApi.createVendor(newVendorForm);
      setCreatedCreds(res.generatedCredentials);
      toast.success(`Provisioned ${res.generatedCredentials.accessCode} and emailed credentials`);
      setNewVendorOpen(false);
      setNewVendorForm((p) => ({ ...p, name: '', organizationName: '', email: '', password: '' }));
      await loadVendors();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create access');
    }
  };

  const handleToggleVendorStatus = async (vendor) => {
    const nextStatus = vendor.status === 'active' ? 'deactivated' : 'active';
    try {
      await recruitmentApi.updateVendor(vendor._id, { status: nextStatus });
      toast.success(`Access marked as ${nextStatus}`);
      await loadVendors();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleDownloadBundle = async (submissionId, bundleType, fileName) => {
    try {
      const resp = await recruitmentApi.downloadSubmissionBundle(submissionId, bundleType);
      const url = URL.createObjectURL(new Blob([resp.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || `Bundle.${bundleType}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download bundle');
    }
  };

  // Combine active TA requisitions with recent candidates + standalone newly created ATS positions (no duplicates)
  const standaloneAtsPositions = positions
    .filter((p) => !p.sourceHiringRequestId)
    .map((p) => ({
      isStandaloneAts: true,
      atsPositionId: p._id,
      hiringRequestId: p._id,
      requestId: p.positionCode,
      title: p.title,
      clientName: p.clientName || 'Internal',
      location: p.location || '',
      experienceMin: p.experienceMin ?? 0,
      experienceMax: p.experienceMax ?? null,
      ownerName: p.positionOwnerId ? [p.positionOwnerId.firstName, p.positionOwnerId.lastName].filter(Boolean).join(' ') : 'Owner',
      recruitersWorking: [],
      totalCandidates: p.stats?.totalResumes || 0,
      lastActivityAt: p.lastActivityAt || p.updatedAt || p.createdAt
    }));

  const allRequisitions = [...currentRequisitions, ...standaloneAtsPositions];

  const clientOptions = [...new Set(
    allRequisitions
      .map((item) => String(item.clientName || '').trim())
      .filter(Boolean)
  )].sort((a, b) => a.localeCompare(b));

  const unifiedRequisitions = allRequisitions
    .filter((item) => {
      if (clientFilter !== 'All' && String(item.clientName || '').trim() !== clientFilter) {
        return false;
      }
      if (!posSearch.trim()) return true;
      const q = posSearch.toLowerCase();
      return `${item.requestId} ${item.title} ${item.clientName} ${item.location} ${(item.recruitersWorking || []).map((r) => r.name).join(' ')}`.toLowerCase().includes(q);
    })
    .sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));

  const formatReqExperience = (item) => {
    const min = item?.experienceMin;
    const max = item?.experienceMax;
    const hasMin = min !== undefined && min !== null && min !== '';
    const hasMax = max !== undefined && max !== null && max !== '';
    if ((!hasMin && !hasMax) || ((Number(min) || 0) === 0 && (Number(max) || 0) === 0)) {
      return '-';
    }
    if (hasMin && hasMax) {
      return `${min}–${max} Yrs`;
    }
    if (hasMin) {
      return `${min}+ Yrs`;
    }
    return `0–${max} Yrs`;
  };

  const tabs = [
    { id: 'positions', label: `Active Requisitions (${unifiedRequisitions.length})`, icon: Briefcase },
    { id: 'buckets', label: 'Buckets', icon: Folder },
    ...(isAdmin ? [{ id: 'shared', label: 'Shared with Client', icon: Send }] : []),
    { id: 'vendors', label: 'Recruiters & Vendors', icon: Users },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 }
  ];

  return (
    <div className="p-3.5 sm:p-4 max-w-7xl mx-auto space-y-3">
      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition border ${
                active
                  ? 'bg-white border-indigo-300 text-indigo-700 shadow-xs'
                  : 'bg-transparent border-transparent text-slate-600 hover:bg-white hover:border-slate-200'
              }`}
            >
              <Icon size={13} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ACTIVE REQUISITIONS + INLINE SPLIT-SCREEN REVIEW */}
      {activeTab === 'positions' && (
        <div className="space-y-3">
          {/* Active Requisitions Table (Recruiters Working Most Recent) */}
          {loading && allRequisitions.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs bg-white rounded-2xl border border-slate-200">Loading active requisitions...</div>
          ) : allRequisitions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-2">
              <Briefcase size={30} className="mx-auto text-slate-300" />
              <div className="text-xs font-semibold text-slate-800">No requisitions with candidates found</div>
              <p className="text-[11px] text-slate-500">Upload a Job Description (PDF/DOC/DOCX) or submit a candidate resume to see active requisitions here.</p>
              <button
                type="button"
                onClick={() => navigate('/recruitment/positions/new')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[11px] font-semibold"
              >
                <Plus size={13} /> Create Position / Upload JD
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-slate-200 bg-gradient-to-r from-indigo-50/70 via-white to-blue-50/50 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Clock size={13} className="text-indigo-600" />
                    Active Requisitions — Recent Candidate Submissions ({unifiedRequisitions.length})
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={clientFilter}
                    onChange={(e) => setClientFilter(e.target.value)}
                    aria-label="Filter requisitions by client"
                    className="rounded-xl border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white"
                  >
                    <option value="All">All Clients</option>
                    {clientOptions.map((clientName) => (
                      <option key={clientName} value={clientName}>{clientName}</option>
                    ))}
                  </select>

                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={posSearch}
                      onChange={(e) => setPosSearch(e.target.value)}
                      placeholder="Filter requisitions, client, recruiter..."
                      className="pl-8 pr-2.5 py-1 rounded-xl border border-slate-200 text-[11px] bg-white w-56"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Position Title</th>
                      <th className="px-3 py-2 font-semibold">Client</th>
                      <th className="px-3 py-2 font-semibold">Location</th>
                      <th className="px-3 py-2 font-semibold">Experience</th>
                      <th className="px-3 py-2 font-semibold">Recruiters Working</th>
                      <th className="px-3 py-2 font-semibold text-center">Candidates</th>
                      <th className="px-3 py-2 font-semibold">Last Activity</th>
                      <th className="px-3 py-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {unifiedRequisitions.map((reqItem) => {
                      const isActiveSelected = Boolean(reqItem.atsPositionId && selectedWorkspacePosId === reqItem.atsPositionId);
                      const isBusy = importingHrId === reqItem.hiringRequestId;
                      return (
                        <tr
                          key={reqItem.hiringRequestId}
                          onClick={() => {
                            if (isBusy) return;
                            if (reqItem.isStandaloneAts) {
                              setSelectedWorkspacePosId(reqItem.atsPositionId);
                              scrollToCandidateSection();
                            } else {
                              handleSelectRequisitionInline(reqItem);
                            }
                          }}
                          className={`cursor-pointer transition ${
                            isActiveSelected
                              ? 'bg-indigo-50/80 hover:bg-indigo-50'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-2 font-semibold text-slate-900 max-w-[240px] truncate">
                            {reqItem.title}
                          </td>
                          <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                            {reqItem.clientName}
                          </td>
                          <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                            {reqItem.location || '-'}
                          </td>
                          <td className="px-3 py-2 text-slate-700 font-medium whitespace-nowrap">
                            {formatReqExperience(reqItem)}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1 max-w-[260px]">
                              {reqItem.recruitersWorking?.length ? (
                                reqItem.recruitersWorking.slice(0, 2).map((rec) => (
                                  <span key={rec._id} className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-medium">
                                    {rec.name}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[10px] text-slate-400">Owner: {reqItem.ownerName}</span>
                              )}
                              {reqItem.recruitersWorking?.length > 2 && (
                                <span className="text-[10px] text-indigo-600 font-semibold">
                                  +{reqItem.recruitersWorking.length - 2}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              reqItem.totalCandidates > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                            }`}>
                              {reqItem.totalCandidates}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                            {new Date(reqItem.lastActivityAt).toLocaleDateString()}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-semibold ${
                              isActiveSelected
                                ? 'bg-indigo-600 text-white'
                                : 'bg-indigo-50 text-indigo-700'
                            }`}>
                              {isBusy ? (
                                <><Loader2 size={11} className="animate-spin" /> Loading...</>
                              ) : isActiveSelected ? (
                                <><Eye size={11} /> Viewing Below</>
                              ) : (
                                <><Eye size={11} /> Review</>
                              )}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* INLINE SPLIT-SCREEN PARTITION (LEFT: Candidate Names, RIGHT: Resume + Approve/Reject) */}
          <div ref={candidateSectionRef} className="scroll-mt-20">
            {selectedWorkspacePosId && (
              <InlineResumeWorkspace
                positionId={selectedWorkspacePosId}
                onCountsChanged={loadPositions}
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 3: APPROVED BUCKETS */}
      {activeTab === 'buckets' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {buckets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No approved candidate buckets yet. Approve candidates in a requisition to create its bucket.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Bucket ID</th>
                    <th className="px-3 py-2 font-semibold">Position / Bucket</th>
                    <th className="px-3 py-2 font-semibold text-center">Approved</th>
                    <th className="px-3 py-2 font-semibold">Experience</th>
                    <th className="px-3 py-2 font-semibold">Location</th>
                    <th className="px-3 py-2 font-semibold text-center">Sent</th>
                    <th className="px-3 py-2 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {buckets.map((b) => (
                    <tr
                      key={b.bucketCode || b.position?._id}
                      onClick={() => navigate(`/recruitment/positions/${b.position?._id}/bucket`)}
                      className="cursor-pointer transition hover:bg-indigo-50/40"
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                          {b.bucketCode}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {b.title}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          (b.summary?.candidateCount || 0) > 0
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500'
                        }`}>
                          {b.summary?.candidateCount || 0}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                        {b.summary?.experienceSummary || '-'}
                      </td>
                      <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                        {b.summary?.majorityLocation || '-'}
                      </td>
                      <td className="px-3 py-2 text-center font-semibold text-indigo-600">
                        {b.totalClientSubmissions || 0}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => navigate(`/recruitment/positions/${b.position?._id}/bucket`)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[10px] font-semibold text-slate-700"
                        >
                          Open Bucket
                        </button>
                        <button
                          type="button"
                          disabled={!b.candidates?.length}
                          onClick={() => setShareBucketData({ position: b.position, candidateIds: b.candidates.map((c) => c._id) })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold disabled:opacity-50"
                        >
                          <Send size={11} /> Share with Client
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SHARED WITH CLIENT (Admin Only) */}
      {isAdmin && activeTab === 'shared' && (
        <div className="space-y-3">
          {submissions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
              No client submissions sent yet. Approve candidates into a position bucket and click Share with Client.
            </div>
          ) : (
            submissions.map((sub) => (
              <div key={sub._id} className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">{sub.submissionCode}</span>
                      <span className="text-xs font-bold text-slate-900">{sub.clientName}</span>
                      <span className="text-[11px] text-slate-500">• {sub.positionId?.title} ({sub.positionId?.positionCode})</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Sent by <strong>{sub.submittedByName}</strong> on {new Date(sub.submittedAt).toLocaleString()} • {sub.candidates?.length || 0} candidate(s) • Channel: {sub.channel}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDownloadBundle(sub._id, 'zip', sub.generatedBundles?.zipFileName)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-medium hover:bg-slate-50"
                    >
                      <Download size={12} /> CVs ZIP
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBundle(sub._id, 'xlsx', sub.generatedBundles?.excelFileName)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-medium hover:bg-slate-50"
                    >
                      <Download size={12} /> Excel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadBundle(sub._id, 'pdf', sub.generatedBundles?.pdfFileName)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-medium hover:bg-slate-50"
                    >
                      <Download size={12} /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/recruitment/client-review/${sub.portalAccessToken}`;
                        navigator.clipboard.writeText(url);
                        toast.success('Client Review Portal link copied');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-semibold hover:bg-indigo-100"
                    >
                      <Copy size={12} /> Copy Client Link
                    </button>
                    <a
                      href={`/recruitment/client-review/${sub.portalAccessToken}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold"
                    >
                      <ExternalLink size={12} /> Open Portal
                    </a>
                  </div>
                </div>

                {(sub.toEmails?.length > 0 || sub.emailSubject || sub.emailMessage) && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-[11px] space-y-1">
                    {sub.toEmails?.length > 0 && (
                      <div><span className="font-semibold text-slate-600">To:</span> <span className="text-slate-800">{sub.toEmails.join(', ')}</span></div>
                    )}
                    {sub.ccEmails?.length > 0 && (
                      <div><span className="font-semibold text-slate-600">CC:</span> <span className="text-slate-800">{sub.ccEmails.join(', ')}</span></div>
                    )}
                    {sub.bccEmails?.length > 0 && (
                      <div><span className="font-semibold text-slate-600">BCC:</span> <span className="text-slate-800">{sub.bccEmails.join(', ')}</span></div>
                    )}
                    {sub.emailSubject && (
                      <div><span className="font-semibold text-slate-600">Subject:</span> <span className="text-slate-900 font-medium">{sub.emailSubject}</span></div>
                    )}
                    {sub.emailMessage && (
                      <div className="text-slate-600 whitespace-pre-line border-t border-slate-200/70 pt-1 mt-1">{sub.emailMessage}</div>
                    )}
                  </div>
                )}

                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="px-2.5 py-1.5">Candidate</th>
                        <th className="px-2.5 py-1.5">Rate Card / Proposed CTC</th>
                        <th className="px-2.5 py-1.5">Availability</th>
                        <th className="px-2.5 py-1.5">Client Status</th>
                        <th className="px-2.5 py-1.5">Client Feedback</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(sub.candidates || []).map((c) => (
                        <tr key={c.candidateId}>
                          <td className="px-2.5 py-1.5 font-semibold text-slate-900">{c.candidateName}</td>
                          <td className="px-2.5 py-1.5 text-slate-600">{c.billingRate ? `${c.billingRate} (${c.rateCardType})` : (c.proposedCTC || '-')}</td>
                          <td className="px-2.5 py-1.5 text-slate-600">{c.candidateAvailability}</td>
                          <td className="px-2.5 py-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE_MAP[c.clientStatus] || 'bg-slate-100'}`}>
                              {c.clientStatus}
                            </span>
                          </td>
                          <td className="px-2.5 py-1.5 text-slate-600">{c.clientFeedback || 'Awaiting feedback'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {sub.footerMessage && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-[11px] text-slate-700 whitespace-pre-line">
                    {sub.footerMessage}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: RECRUITERS & VENDORS */}
      {activeTab === 'vendors' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-slate-600">
              External Vendors & Temporary Recruiters sign in at{' '}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/recruitment/vendor-login`);
                  toast.success('Vendor Portal URL copied');
                }}
                className="text-indigo-600 font-semibold underline"
              >
                {window.location.origin}/recruitment/vendor-login
              </button>
            </div>
            <button
              type="button"
              onClick={() => setNewVendorOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold"
            >
              <UserPlus size={13} /> + Provision Recruiter / Vendor Access
            </button>
          </div>

          {createdCreds && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-[11px] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-emerald-900">Credentials Generated & Sent: {createdCreds.accessCode}</div>
                <div className="text-emerald-800">Email: <strong>{createdCreds.email}</strong> • Temp Password: <strong>{createdCreds.tempPassword}</strong></div>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`Portal: ${window.location.origin}/recruitment/vendor-login\nID: ${createdCreds.accessCode}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.tempPassword}`);
                  toast.success('Copied login instructions');
                }}
                className="px-2.5 py-1 rounded-xl bg-white border border-emerald-300 text-emerald-800 font-semibold inline-flex items-center gap-1"
              >
                <Copy size={11} /> Copy Credentials
              </button>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2">Access ID</th>
                  <th className="px-3 py-2">Name / Organization</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Access Duration</th>
                  <th className="px-3 py-2">Positions / Submitted</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors.map((v) => (
                  <tr key={v._id}>
                    <td className="px-3 py-2 font-mono font-bold text-indigo-700">{v.accessCode}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900">{v.name}</div>
                      <div className="text-[10px] text-slate-400">{v.email} {v.organizationName ? `• ${v.organizationName}` : ''}</div>
                    </td>
                    <td className="px-3 py-2">{v.roleType === 'external_vendor' ? 'External Vendor' : 'Internal Recruiter'}</td>
                    <td className="px-3 py-2">
                      {v.accessType === 'temporary' ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <Clock size={11} /> Temp until {v.expiresAt ? new Date(v.expiresAt).toLocaleDateString() : 'N/A'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <ShieldCheck size={11} /> Permanent
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">{v.activePositions || 0} pos • {v.totalSubmitted || 0} CVs ({v.approvedCount || 0} approved)</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        v.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}>
                        {v.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await recruitmentApi.regenerateVendorCredentials(v._id);
                          setCreatedCreds(r.generatedCredentials);
                          toast.success('New credentials generated & emailed');
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium"
                      >
                        <KeyRound size={11} /> Reset Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleVendorStatus(v)}
                        className="px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium"
                      >
                        {v.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: ANALYTICS */}
      {activeTab === 'analytics' && <RecruitmentAnalyticsPage embedded />}

      {/* Provision Vendor Modal */}
      {newVendorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateVendor} className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">Provision External Vendor Access</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Full Name *</label>
                <input type="text" required placeholder="Enter full name" value={newVendorForm.name} onChange={(e) => setNewVendorForm((p) => ({ ...p, name: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Agency / Organization</label>
                <input type="text" placeholder="Enter agency or organization" value={newVendorForm.organizationName} onChange={(e) => setNewVendorForm((p) => ({ ...p, organizationName: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Email Address *</label>
                <input type="email" required placeholder="Enter email address" value={newVendorForm.email} onChange={(e) => setNewVendorForm((p) => ({ ...p, email: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">Password *</label>
                <input type="password" required minLength={6} placeholder="Minimum 6 characters" value={newVendorForm.password} onChange={(e) => setNewVendorForm((p) => ({ ...p, password: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewVendorOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">Create & Send Credentials</button>
            </div>
          </form>
        </div>
      )}

      <SendToClientDrawer
        isOpen={Boolean(shareBucketData)}
        onClose={() => setShareBucketData(null)}
        position={shareBucketData?.position}
        selectedCandidateIds={shareBucketData?.candidateIds || []}
        onSubmitted={loadBuckets}
      />
    </div>
  );
}
