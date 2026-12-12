import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Sparkles, UploadCloud, BarChart3, Search, Download, FolderCheck, Eye,
  CheckCircle2, AlertTriangle, Loader2, ArrowLeft, Sliders
} from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';
import { getInitials, getMatchBadgeClasses } from '../constants/recruitmentConstants';
import ResumeUploadModal from '../components/ResumeUploadModal';

export default function AiScreeningDashboardPage() {
  const { positionId } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [screening, setScreening] = useState(false);
  const [movingBucket, setMovingBucket] = useState(false);
  const [position, setPosition] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [ratingSummary, setRatingSummary] = useState({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
  const [activeTab, setActiveTab] = useState('results'); // results | jd | settings
  const [search, setSearch] = useState('');
  const [starFilter, setStarFilter] = useState('All');
  const [selectedIds, setSelectedIds] = useState([]);
  const [uploadOpen, setUploadOpen] = useState(false);

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await recruitmentApi.getReviewQueue(positionId, { sort: 'match_desc' });
      setPosition(res.position);
      setCandidates(res.candidates || []);
      setRatingSummary(res.ratingSummary || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load AI screening results');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (positionId) loadQueue();
  }, [positionId]);

  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (starFilter !== 'All') {
        const stars = Math.round(Number(c.aiScreening?.starRating || 0));
        if (stars !== Number(starFilter)) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${c.candidateName} ${c.email} ${(c.primarySkills || []).join(' ')} ${c.aiScreening?.keyInsight || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [candidates, starFilter, search]);

  const handleRunAiScreen = async () => {
    setScreening(true);
    try {
      const res = await recruitmentApi.runAiScreening(positionId, selectedIds);
      toast.success(`AI Screening completed for ${res.screenedCount} resume(s)`);
      await loadQueue();
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI screening failed');
    } finally {
      setScreening(false);
    }
  };

  const handleBulkShortlist = async () => {
    if (!selectedIds.length) return;
    setMovingBucket(true);
    try {
      for (const cid of selectedIds) {
        await recruitmentApi.applyReviewAction(cid, {
          action: 'approve',
          comment: 'Shortlisted from AI Screening Dashboard'
        });
      }
      toast.success(`Moved ${selectedIds.length} candidate(s) to Approved Bucket`);
      setSelectedIds([]);
      await loadQueue();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to shortlist selected candidates');
    } finally {
      setMovingBucket(false);
    }
  };

  const exportCsv = () => {
    const headers = ['Candidate Name', 'Experience', 'AI Star Rating', 'Match %', 'Key Insights', 'Status'];
    const rows = filteredCandidates.map((c) => [
      `"${c.candidateName}"`,
      c.totalExperience || 0,
      c.aiScreening?.starRating || 0,
      `${c.aiScreening?.matchScore || 0}%`,
      `"${String(c.aiScreening?.keyInsight || '').replace(/"/g, '""')}"`,
      `"${c.atsStatus}"`
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AI_Screening_${position?.positionCode || 'Position'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleAll = () => {
    if (selectedIds.length === filteredCandidates.length) setSelectedIds([]);
    else setSelectedIds(filteredCandidates.map((c) => c._id));
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header matching Sample Image 1 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate(`/recruitment/positions/${positionId}/review`)} className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600">
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Sparkles size={20} className="text-indigo-600" />
              <h1 className="text-xl font-bold text-slate-900">AI Screening Dashboard</h1>
            </div>
            <p className="text-xs text-slate-500">Advisory resume screening and candidate-to-JD matching (final approval remains human-controlled)</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <UploadCloud size={14} /> Upload Resumes
          </button>
          <button
            type="button"
            disabled={screening}
            onClick={handleRunAiScreen}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {screening ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            {selectedIds.length ? `AI Screen Selected (${selectedIds.length})` : 'Re-Run AI Screen All'}
          </button>
        </div>
      </div>

      {/* 3-Step Visual Flow matching Sample Image 1 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button type="button" onClick={() => setUploadOpen(true)} className="flex items-center gap-3 p-4 rounded-2xl border border-slate-200 bg-white hover:border-indigo-300 text-left transition">
          <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">1</span>
          <div>
            <div className="text-sm font-bold text-slate-900">Upload / Select Resumes</div>
            <div className="text-xs text-slate-500">{candidates.length} Resumes</div>
          </div>
        </button>

        <button type="button" onClick={handleRunAiScreen} className="flex items-center gap-3 p-4 rounded-2xl border border-slate-200 bg-white hover:border-indigo-300 text-left transition">
          <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">2</span>
          <div>
            <div className="text-sm font-bold text-slate-900">AI Screen with JD</div>
            <div className="text-xs text-slate-500">Match, analyze & rate</div>
          </div>
        </button>

        <div className="flex items-center gap-3 p-4 rounded-2xl border border-indigo-300 bg-gradient-to-r from-indigo-50 to-purple-50">
          <span className="w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">3</span>
          <div>
            <div className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
              <BarChart3 size={14} className="text-indigo-600" /> Screening Results
            </div>
            <div className="text-xs text-indigo-700">View ratings, insights & shortlist</div>
          </div>
        </div>
      </div>

      {/* Position Summary + JD Match Star Breakdown Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{position?.title || 'Loading...'}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Position ID: <strong>{position?.positionCode}</strong> &nbsp;|&nbsp; Resumes Screened: <strong>{candidates.length}</strong>
          </p>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {[
            { stars: 5, bg: 'bg-emerald-50 border-emerald-200 text-emerald-700' },
            { stars: 4, bg: 'bg-blue-50 border-blue-200 text-blue-700' },
            { stars: 3, bg: 'bg-amber-50 border-amber-200 text-amber-700' },
            { stars: 2, bg: 'bg-orange-50 border-orange-200 text-orange-700' },
            { stars: 1, bg: 'bg-rose-50 border-rose-200 text-rose-700' }
          ].map((item) => (
            <button
              key={item.stars}
              type="button"
              onClick={() => setStarFilter(starFilter === String(item.stars) ? 'All' : String(item.stars))}
              className={`px-3 py-2 rounded-xl border text-left transition ${item.bg} ${
                starFilter === String(item.stars) ? 'ring-2 ring-indigo-500' : ''
              }`}
            >
              <div className="text-xs font-bold">{item.stars} ★</div>
              <div className="text-[11px] font-medium">{ratingSummary[item.stars] || 0} Candidates</div>
            </button>
          ))}
        </div>
      </div>

      {/* Tabs + Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 pt-3 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex gap-5">
            {[
              { id: 'results', label: `Screening Results (${candidates.length})` },
              { id: 'jd', label: 'JD Details' },
              { id: 'settings', label: 'AI Screening Settings' }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`pb-3 text-xs font-semibold border-b-2 transition ${
                  activeTab === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'results' && (
          <>
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                <div className="relative flex-1 max-w-md">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search candidate by name, skill, or keyword..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <select
                  value={starFilter}
                  onChange={(e) => setStarFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
                >
                  <option value="All">All Ratings</option>
                  <option value="5">5 Stars</option>
                  <option value="4">4 Stars</option>
                  <option value="3">3 Stars</option>
                  <option value="2">2 Stars</option>
                  <option value="1">1 Star</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Download size={14} /> Export
                </button>
                <button
                  type="button"
                  disabled={!selectedIds.length || movingBucket}
                  onClick={handleBulkShortlist}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <FolderCheck size={14} /> Move to Shortlist ({selectedIds.length})
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-10 text-center text-slate-400 text-sm">Loading screening results...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="p-3 w-10">
                        <input type="checkbox" checked={filteredCandidates.length > 0 && selectedIds.length === filteredCandidates.length} onChange={toggleAll} />
                      </th>
                      <th className="p-3">#</th>
                      <th className="p-3">Candidate Name</th>
                      <th className="p-3">Experience</th>
                      <th className="p-3">AI Match Rating</th>
                      <th className="p-3">Match %</th>
                      <th className="p-3">Key Match Insights (AI Advisory)</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCandidates.map((c, idx) => {
                      const stars = Math.round(Number(c.aiScreening?.starRating || 0));
                      const score = Number(c.aiScreening?.matchScore || 0);
                      return (
                        <tr key={c._id} className="hover:bg-slate-50/70">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(c._id)}
                              onChange={() => setSelectedIds((prev) => prev.includes(c._id) ? prev.filter((x) => x !== c._id) : [...prev, c._id])}
                            />
                          </td>
                          <td className="p-3 text-slate-500">{idx + 1}</td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[11px] flex items-center justify-center shrink-0">
                                {getInitials(c.candidateName)}
                              </span>
                              <div>
                                <div className="font-semibold text-slate-900">{c.candidateName}</div>
                                <div className="text-[11px] text-slate-400">{c.atsStatus}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-slate-700">{c.totalExperience || 0} Years</td>
                          <td className="p-3">
                            <span className="text-amber-500 font-bold">{'★'.repeat(stars)}{'☆'.repeat(Math.max(0, 5 - stars))}</span>
                            <span className="ml-1.5 text-slate-600 font-semibold">{Number(c.aiScreening?.starRating || 0).toFixed(1)}</span>
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded-full font-bold border ${getMatchBadgeClasses(score)}`}>
                              {score}%
                            </span>
                          </td>
                          <td className="p-3 max-w-md">
                            <div className="flex items-start gap-1.5 text-slate-700">
                              {score >= 70
                                ? <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                                : <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />}
                              <span>{c.aiScreening?.keyInsight || 'Pending AI screening'}</span>
                            </div>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/recruitment/positions/${positionId}/review?candidateId=${c._id}`)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 font-medium"
                            >
                              <Eye size={13} /> Review
                            </button>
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

        {activeTab === 'jd' && position && (
          <div className="p-6 space-y-4 text-sm">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
              <div><span className="text-slate-500 block">Location</span><strong>{position.location || 'N/A'}</strong></div>
              <div><span className="text-slate-500 block">Experience</span><strong>{position.experienceMin} – {position.experienceMax || '+'} Years</strong></div>
              <div><span className="text-slate-500 block">Employment</span><strong>{position.employmentType}</strong></div>
              <div><span className="text-slate-500 block">Education</span><strong>{position.educationalRequirements || 'Any'}</strong></div>
            </div>
            <div>
              <div className="text-xs font-bold text-slate-700 mb-1.5">Required Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {(position.requiredSkills || []).map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium">{s}</span>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-bold text-slate-700 mb-1.5">Job Description</div>
              <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">{position.jobDescription}</p>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="p-6 text-xs text-slate-600 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <Sliders size={16} className="text-indigo-600" /> AI Screening Policy
            </div>
            <p>Auto-screen on upload: <strong>{position?.aiScreeningSettings?.autoScreenOnUpload !== false ? 'Enabled' : 'Disabled'}</strong></p>
            <p>AI recommendations are strictly advisory. Only Position Owners, Recruitment Managers, or Super Admins can approve or reject candidates.</p>
          </div>
        )}
      </div>

      <ResumeUploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        position={position}
        canOverrideDuplicate
        onUploaded={loadQueue}
      />
    </div>
  );
}
