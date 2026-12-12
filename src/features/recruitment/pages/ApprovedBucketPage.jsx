import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Folder, Send, Search, Undo2, Download, Users, MapPin, Briefcase, Eye, X, ChevronLeft, ChevronRight, FileText, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';
import { getInitials, STATUS_BADGE_MAP } from '../constants/recruitmentConstants';
import SendToClientDrawer from '../components/SendToClientDrawer';

export default function ApprovedBucketPage() {
  const { positionId } = useParams();

  const [loading, setLoading] = useState(true);
  const [bucket, setBucket] = useState(null);
  const [position, setPosition] = useState(null);
  const [summary, setSummary] = useState({ candidateCount: 0, experienceSummary: '0 Years', majorityLocation: 'Flexible', availabilitySummary: 'TBD' });
  const [candidates, setCandidates] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState('');
  const [sendDrawerOpen, setSendDrawerOpen] = useState(false);
  const [viewingCandidateId, setViewingCandidateId] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMode, setPreviewMode] = useState('none');
  const docxContainerRef = useRef(null);

  const loadBucket = async () => {
    setLoading(true);
    try {
      const res = await recruitmentApi.getPositionBucket(positionId);
      setBucket(res.bucket);
      setPosition(res.position);
      window.dispatchEvent(new CustomEvent('recruitment:bucket-counts', { detail: res.counts || {} }));
      setSummary(res.summary || {});
      setCandidates(res.candidates || []);
      setSelectedIds((res.candidates || []).map((c) => c._id));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load approved candidate bucket');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (positionId) loadBucket();
  }, [positionId]);

  const filtered = useMemo(() => {
    if (!search.trim()) return candidates;
    const q = search.toLowerCase();
    return candidates.filter((c) => `${c.candidateName} ${c.currentLocation} ${c.preferredLocation} ${(c.primarySkills || []).join(' ')}`.toLowerCase().includes(q));
  }, [candidates, search]);

  const viewingIndex = useMemo(
    () => filtered.findIndex((c) => c._id === viewingCandidateId),
    [filtered, viewingCandidateId]
  );
  const viewingCandidate = viewingIndex >= 0 ? filtered[viewingIndex] : null;

  useEffect(() => {
    let active = true;
    let createdObjectUrl = '';

    const loadPreview = async () => {
      if (!viewingCandidate?._id || !viewingCandidate.resumeUrl) {
        setPreviewUrl('');
        setPreviewMode('empty');
        setPreviewLoading(false);
        return;
      }

      const fileName = String(viewingCandidate.resumeFileName || viewingCandidate.resumeUrl || '').toLowerCase().split('?')[0];
      const isPdf = fileName.endsWith('.pdf');
      const isDocx = fileName.endsWith('.docx');
      const isDoc = fileName.endsWith('.doc');

      setPreviewLoading(true);
      setPreviewUrl('');
      if (docxContainerRef.current) docxContainerRef.current.innerHTML = '';

      if (isDoc) {
        setPreviewMode('office');
        setPreviewUrl(viewingCandidate.resumeUrl);
        setPreviewLoading(false);
        return;
      }

      try {
        const resp = await recruitmentApi.fetchResumePreviewBlob(viewingCandidate._id);
        if (!active) return;
        const buffer = resp.data;
        const contentType = String(resp.headers?.['content-type'] || '').toLowerCase();

        if (isDocx || contentType.includes('wordprocessingml')) {
          if (docxContainerRef.current) {
            setPreviewMode('docx');
            const { renderAsync } = await import('docx-preview');
            if (!active || !docxContainerRef.current) return;
            await renderAsync(buffer, docxContainerRef.current, null, {
              inWrapper: false,
              ignoreWidth: true,
              ignoreHeight: true
            });
          } else {
            setPreviewMode('office');
            setPreviewUrl(viewingCandidate.resumeUrl);
          }
        } else if (isPdf || contentType.includes('pdf')) {
          const blob = new Blob([buffer], { type: 'application/pdf' });
          createdObjectUrl = URL.createObjectURL(blob);
          setPreviewUrl(createdObjectUrl);
          setPreviewMode('pdf');
        } else {
          setPreviewMode('office');
          setPreviewUrl(viewingCandidate.resumeUrl);
        }
      } catch {
        if (active) {
          setPreviewMode(isDocx || isDoc ? 'office' : 'error');
          setPreviewUrl(viewingCandidate.resumeUrl || '');
        }
      } finally {
        if (active) setPreviewLoading(false);
      }
    };

    loadPreview();
    return () => {
      active = false;
      if (createdObjectUrl) URL.revokeObjectURL(createdObjectUrl);
    };
  }, [viewingCandidate?._id]);

  const handleMoveBackToScreening = async () => {
    if (!selectedIds.length) return;
    const reason = window.prompt('Enter reason for moving selected candidate(s) back to screening:', 'Needs additional screening');
    if (reason === null) return;
    try {
      await recruitmentApi.bulkBucketAction(positionId, {
        candidateIds: selectedIds,
        action: 'move_to_screening',
        reason
      });
      toast.success(`Moved ${selectedIds.length} candidate(s) back to screening`);
      await loadBucket();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to move candidates back to screening');
    }
  };

  const exportCsv = () => {
    const headers = ['Candidate Name', 'Email', 'Phone', 'Experience', 'Availability', 'Current Location', 'Preferred Location', 'Status'];
    const rows = filtered.map((c) => [
      `"${c.candidateName}"`,
      `"${c.email}"`,
      `"${c.phone || ''}"`,
      c.totalExperience || 0,
      `"${c.availabilityLabel || c.noticePeriod || ''}"`,
      `"${c.currentLocation || ''}"`,
      `"${c.preferredLocation || ''}"`,
      `"${c.atsStatus}"`
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Approved_Bucket_${bucket?.bucketCode || 'Candidates'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-3.5 sm:p-4 max-w-7xl mx-auto space-y-3">
      {/* Bucket Summary Banner matching Sample Image 3 */}
      <div className="bg-gradient-to-r from-indigo-50/80 via-white to-purple-50/80 border border-indigo-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
            <Folder size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{bucket?.title || `${position?.title || ''} – Shortlisted`}</h2>
            <p className="text-[11px] text-slate-500">Bucket ID: <strong>{bucket?.bucketCode}</strong> &nbsp;|&nbsp; {candidates.length} Candidates</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center gap-1.5">
            <Users size={13} className="text-indigo-600" />
            <div><strong className="block text-slate-900 leading-tight">{summary.candidateCount}</strong><span className="text-[10px] text-slate-400">Candidates</span></div>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center gap-1.5">
            <Briefcase size={13} className="text-indigo-600" />
            <div><strong className="block text-slate-900 leading-tight">{summary.experienceSummary}</strong><span className="text-[10px] text-slate-400">Experience</span></div>
          </div>
          <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center gap-1.5">
            <MapPin size={13} className="text-indigo-600" />
            <div><strong className="block text-slate-900 leading-tight">{summary.majorityLocation}</strong><span className="text-[10px] text-slate-400">Location</span></div>
          </div>
        </div>
      </div>

      {/* Bucket Candidate Table + Optional Right-Side Resume Preview */}
      <div className={viewingCandidate ? 'grid grid-cols-1 lg:grid-cols-12 gap-3 items-start' : ''}>
      <div className={`${viewingCandidate ? 'lg:col-span-5' : ''} bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden`}>
        <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
            <h3 className="text-xs font-bold text-slate-900">Candidates in Bucket ({filtered.length})</h3>
            <div className="relative flex-1 max-w-xs">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, location..."
                className="w-full pl-8 pr-2.5 py-1 rounded-xl border border-slate-200 text-[11px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!selectedIds.length}
              onClick={handleMoveBackToScreening}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Undo2 size={12} /> Move Back to Screening
            </button>
            <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
              <Download size={12} /> Export
            </button>
            <button
              type="button"
              disabled={!selectedIds.length}
              onClick={() => setSendDrawerOpen(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold disabled:opacity-50"
            >
              <Send size={12} /> Share with Client
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400 text-xs">Loading bucket...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            No approved candidates in this bucket yet. Approve candidates in the Split-Screen Review Dashboard.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-2.5 py-2 w-8">
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && selectedIds.length === filtered.length}
                      onChange={() => setSelectedIds(selectedIds.length === filtered.length ? [] : filtered.map((c) => c._id))}
                    />
                  </th>
                  <th className="px-2.5 py-2">#</th>
                  <th className="px-2.5 py-2">Candidate Name</th>
                  <th className="px-2.5 py-2">Experience</th>
                  <th className="px-2.5 py-2">Current Location</th>
                  <th className="px-2.5 py-2">Preferred Location</th>
                  <th className="px-2.5 py-2">Submission Status</th>
                  <th className="px-2.5 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c, idx) => (
                  <tr
                    key={c._id}
                    onClick={() => setViewingCandidateId(c._id)}
                    className={`cursor-pointer transition hover:bg-slate-50/70 ${
                      c._id === viewingCandidateId ? 'bg-indigo-50/70' : ''
                    }`}
                  >
                    <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c._id)}
                        onChange={() => setSelectedIds((prev) => prev.includes(c._id) ? prev.filter((x) => x !== c._id) : [...prev, c._id])}
                      />
                    </td>
                    <td className="px-2.5 py-2 text-slate-500">{idx + 1}</td>
                    <td className="px-2.5 py-2">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center">
                          {getInitials(c.candidateName)}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">{c.candidateName}</div>
                          <div className="text-[10px] text-slate-400">{c.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-slate-700">{c.totalExperience || 0} Years</td>
                    <td className="px-2.5 py-2 text-slate-700">{c.currentLocation || '-'}</td>
                    <td className="px-2.5 py-2 text-slate-700">{c.preferredLocation || c.currentLocation || '-'}</td>
                    <td className="px-2.5 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE_MAP[c.atsStatus] || 'bg-slate-100'}`}>
                        {c.atsStatus}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setViewingCandidateId(c._id);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 text-[10px] font-medium text-slate-600"
                      >
                        <Eye size={12} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {viewingCandidate && (
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="p-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 truncate">{viewingCandidate.candidateName}</h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE_MAP[viewingCandidate.atsStatus] || 'bg-slate-100'}`}>
                  {viewingCandidate.atsStatus}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {viewingCandidate.email}{viewingCandidate.phone ? ` • ${viewingCandidate.phone}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={viewingIndex <= 0}
                onClick={() => setViewingCandidateId(filtered[viewingIndex - 1]._id)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft size={12} /> Prev
              </button>
              <span className="text-[11px] text-slate-500 px-1">{viewingIndex + 1} / {filtered.length}</span>
              <button
                type="button"
                disabled={viewingIndex >= filtered.length - 1}
                onClick={() => setViewingCandidateId(filtered[viewingIndex + 1]._id)}
                className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next <ChevronRight size={12} />
              </button>
              <button
                type="button"
                onClick={() => setViewingCandidateId('')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 ml-1"
              >
                <X size={12} /> Close
              </button>
            </div>
          </div>

          <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between bg-slate-50 text-[11px]">
            <span className="font-semibold text-slate-700 truncate">{viewingCandidate.resumeFileName || 'Candidate Resume'}</span>
            {viewingCandidate.resumeUrl && (
              <a href={viewingCandidate.resumeUrl} target="_blank" rel="noreferrer" className="text-indigo-600 font-semibold hover:underline shrink-0">
                Open / Download
              </a>
            )}
          </div>

          <div className="relative bg-slate-100 overflow-auto min-h-[680px]">
            {previewLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 text-xs text-slate-600 gap-2">
                <Loader2 size={16} className="animate-spin text-indigo-600" /> Loading resume preview...
              </div>
            )}
            {previewMode === 'empty' && (
              <div className="flex flex-col items-center justify-center h-[680px] text-slate-400 text-xs p-6">
                <FileText size={32} className="mb-2 text-slate-300" />
                No resume document attached for this candidate.
              </div>
            )}
            {previewMode === 'error' && (
              <div className="flex flex-col items-center justify-center h-[680px] text-slate-500 text-xs p-6 text-center space-y-2">
                <FileText size={32} className="text-slate-300" />
                <div className="font-semibold text-slate-700">Preview unavailable for this file</div>
                {viewingCandidate.resumeUrl && (
                  <a href={viewingCandidate.resumeUrl} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700">
                    Open / Download Resume
                  </a>
                )}
              </div>
            )}
            {previewMode === 'pdf' && previewUrl && (
              <iframe title="Resume PDF Preview" src={`${previewUrl}#toolbar=0&view=FitH`} className="w-full h-[680px] border-0" />
            )}
            <div ref={docxContainerRef} className={previewMode === 'docx' ? 'p-5 bg-white min-h-[680px] text-sm' : 'hidden'} />
            {previewMode === 'office' && previewUrl && (
              <iframe
                title="Word Document Viewer"
                src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewUrl)}`}
                className="w-full h-[680px] border-0"
              />
            )}
          </div>
        </div>
      )}
      </div>

      <SendToClientDrawer
        isOpen={sendDrawerOpen}
        onClose={() => setSendDrawerOpen(false)}
        position={position}
        selectedCandidateIds={selectedIds}
        onSubmitted={loadBucket}
      />
    </div>
  );
}
