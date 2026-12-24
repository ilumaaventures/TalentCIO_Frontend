import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, UploadCloud, Sparkles, Save, Users, Loader2, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';
import { EMPLOYMENT_TYPES, WORK_MODES } from '../constants/recruitmentConstants';
import PublishingControlsCard from '../components/PublishingControlsCard';
import PositionAssignmentDrawer from '../components/PositionAssignmentDrawer';

export default function PositionEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(isEdit);
  const [parsingJd, setParsingJd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assignDrawerOpen, setAssignDrawerOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [clients, setClients] = useState([]);
  const [savedPosition, setSavedPosition] = useState(null);

  const [form, setForm] = useState({
    title: '',
    department: '',
    clientId: '',
    clientName: '',
    requiredSkillsText: '',
    niceToHaveSkillsText: '',
    experienceMin: 0,
    experienceMax: '',
    experienceText: '',
    location: '',
    workMode: 'Onsite',
    employmentType: 'Full-time',
    salaryMin: '',
    salaryMax: '',
    salaryCurrency: 'INR',
    salaryDisplayText: '',
    openPositions: 1,
    jobDescription: '',
    educationalRequirements: '',
    additionalRequirements: '',
    aiPrompt: '',
    interviewQuestions: '',
    positionOwnerId: '',
    priority: 'Medium',
    jdSource: null,
    resumeNotificationEnabled: false,
    resumeNotificationEmail: ''
  });

  useEffect(() => {
    const load = async () => {
      try {
        const lookupRes = await recruitmentApi.getLookups();
        setUsers(lookupRes.users || []);
        setClients(lookupRes.clients || []);

        if (isEdit) {
          const posRes = await recruitmentApi.getPosition(id);
          const p = posRes.position;
          setSavedPosition(p);
          setForm({
            title: p.title || '',
            department: p.department || '',
            clientId: p.clientId?._id || p.clientId || '',
            clientName: p.clientName || '',
            requiredSkillsText: (p.requiredSkills || []).join(', '),
            niceToHaveSkillsText: (p.niceToHaveSkills || []).join(', '),
            experienceMin: p.experienceMin ?? 0,
            experienceMax: p.experienceMax ?? '',
            experienceText: p.experienceText || '',
            location: p.location || '',
            workMode: p.workMode || 'Onsite',
            employmentType: p.employmentType || 'Full-time',
            salaryMin: p.salaryBudget?.min ?? '',
            salaryMax: p.salaryBudget?.max ?? '',
            salaryCurrency: p.salaryBudget?.currency || 'INR',
            salaryDisplayText: p.salaryBudget?.displayText || '',
            openPositions: p.openPositions || 1,
            jobDescription: p.jobDescription || '',
            educationalRequirements: p.educationalRequirements || '',
            additionalRequirements: p.additionalRequirements || '',
            aiPrompt: p.aiPrompt || '',
            interviewQuestions: p.interviewQuestions || '',
            positionOwnerId: p.positionOwnerId?._id || p.positionOwnerId || '',
            priority: p.priority || 'Medium',
            jdSource: p.jdSource || null,
            resumeNotificationEnabled: Boolean(p.resumeNotificationSettings?.enabled),
            resumeNotificationEmail: p.resumeNotificationSettings?.recipientEmail || ''
          });
        } else {
          const meRes = await recruitmentApi.getMe();
          if (meRes?.actor?.userId) {
            setForm((prev) => ({ ...prev, positionOwnerId: prev.positionOwnerId || meRes.actor.userId }));
          }
        }
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load position form');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, isEdit]);

  const handleJdUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsingJd(true);
    try {
      const res = await recruitmentApi.parseJdFile(file);
      const ex = res.extracted || {};
      setForm((prev) => ({
        ...prev,
        title: ex.title || prev.title,
        requiredSkillsText: (ex.requiredSkills || []).join(', ') || prev.requiredSkillsText,
        niceToHaveSkillsText: (ex.niceToHaveSkills || []).join(', ') || prev.niceToHaveSkillsText,
        experienceMin: ex.experienceMin ?? prev.experienceMin,
        experienceMax: ex.experienceMax ?? prev.experienceMax,
        experienceText: ex.experienceText || prev.experienceText,
        location: ex.location || prev.location,
        workMode: ex.workMode || prev.workMode,
        employmentType: ex.employmentType || prev.employmentType,
        salaryMin: ex.salaryBudget?.min ?? prev.salaryMin,
        salaryMax: ex.salaryBudget?.max ?? prev.salaryMax,
        salaryCurrency: ex.salaryBudget?.currency || prev.salaryCurrency,
        salaryDisplayText: ex.salaryBudget?.displayText || prev.salaryDisplayText,
        openPositions: ex.openPositions || prev.openPositions,
        jobDescription: ex.jobDescription || prev.jobDescription,
        educationalRequirements: ex.educationalRequirements || prev.educationalRequirements,
        additionalRequirements: ex.additionalRequirements || prev.additionalRequirements,
        jdSource: res.jdSource || prev.jdSource
      }));
      toast.success(`JD extracted (${ex.parserMode === 'ai' ? 'AI' : 'Smart Parser'})! Review & edit fields below.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not parse JD file');
    } finally {
      setParsingJd(false);
    }
  };

  const handleSave = async (e, publishMode = null) => {
    if (e) e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Job Title is required');
      return;
    }
    if (!form.positionOwnerId) {
      toast.error('Please assign a Position Owner');
      return;
    }
    if (form.resumeNotificationEnabled && !String(form.resumeNotificationEmail || '').trim()) {
      toast.error('Please enter a recipient email address for resume notifications');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        department: form.department.trim(),
        clientId: form.clientId || null,
        clientName: form.clientName.trim(),
        requiredSkills: form.requiredSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
        niceToHaveSkills: form.niceToHaveSkillsText.split(',').map((s) => s.trim()).filter(Boolean),
        experienceMin: Number(form.experienceMin || 0),
        experienceMax: form.experienceMax !== '' ? Number(form.experienceMax) : null,
        experienceText: form.experienceText,
        location: form.location.trim(),
        workMode: form.workMode,
        employmentType: form.employmentType,
        salaryBudget: {
          min: form.salaryMin !== '' ? Number(form.salaryMin) : null,
          max: form.salaryMax !== '' ? Number(form.salaryMax) : null,
          currency: form.salaryCurrency,
          displayText: form.salaryDisplayText
        },
        openPositions: Math.max(1, Number(form.openPositions || 1)),
        jobDescription: form.jobDescription,
        educationalRequirements: form.educationalRequirements,
        additionalRequirements: form.additionalRequirements,
        aiPrompt: form.aiPrompt,
        interviewQuestions: form.interviewQuestions,
        positionOwnerId: form.positionOwnerId,
        priority: form.priority,
        jdSource: form.jdSource || { parserMode: 'manual' },
        resumeNotificationSettings: {
          enabled: Boolean(form.resumeNotificationEnabled),
          recipientEmail: form.resumeNotificationEnabled ? String(form.resumeNotificationEmail || '').trim() : ''
        }
      };

      if (publishMode === 'Active') {
        payload.status = 'Active';
        payload.publishing = { internal: true };
      }

      if (isEdit) {
        const res = await recruitmentApi.updatePosition(id, payload);
        setSavedPosition(res.position);
        toast.success('Position updated successfully');
      } else {
        const res = await recruitmentApi.createPosition(payload);
        setSavedPosition(res.position);
        toast.success('Position created! Configure publishing or assign recruiters below.');
        navigate(`/recruitment/positions/${res.position._id}/edit`, { replace: true });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save position');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-slate-500 gap-2">
        <Loader2 size={18} className="animate-spin text-indigo-600" /> Loading position details...
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate('/recruitment')} className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600">
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {isEdit ? `Edit Position: ${savedPosition?.positionCode || ''}` : 'Create Job Position & Upload JD'}
            </h1>
            <p className="text-xs text-slate-500">Upload a JD (PDF/DOC/DOCX) for automatic extraction or enter details manually.</p>
          </div>
        </div>

        {savedPosition?._id && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAssignDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
            >
              <Users size={14} /> Assign Recruiters / Vendors
            </button>
            <button
              type="button"
              onClick={() => navigate(`/recruitment/positions/${savedPosition._id}/review`)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <Eye size={14} /> Open Review Workspace
            </button>
          </div>
        )}
      </div>

      {/* JD Upload Banner */}
      <div className="bg-gradient-to-r from-indigo-50 via-white to-purple-50 border border-indigo-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Sparkles size={18} />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Smart JD Upload & Auto-Extraction</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Supports PDF, DOC, DOCX. Automatically extracts Title, Skills, Experience, Location, Salary, Education & Job Description.
            </p>
            {form.jdSource?.fileName && (
              <p className="text-xs text-indigo-700 font-medium mt-1">
                Loaded JD: {form.jdSource.fileName} ({form.jdSource.parserMode?.toUpperCase()})
              </p>
            )}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer transition shadow-sm">
          {parsingJd ? <Loader2 size={15} className="animate-spin" /> : <UploadCloud size={15} />}
          {parsingJd ? 'Extracting JD...' : 'Upload JD (PDF / DOC / DOCX)'}
          <input type="file" accept=".pdf,.doc,.docx,.txt" onChange={handleJdUpload} disabled={parsingJd} className="hidden" />
        </label>
      </div>

      {savedPosition?._id && (
        <PublishingControlsCard position={savedPosition} onUpdated={(pos) => setSavedPosition(pos)} />
      )}

      {/* Position Form */}
      <form onSubmit={(e) => handleSave(e)} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. React Native Developer"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Position Owner * (Receives Resume Alerts)</label>
            <select
              required
              value={form.positionOwnerId}
              onChange={(e) => setForm((p) => ({ ...p, positionOwnerId: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Select Position Owner...</option>
              {users.map((u) => (
                <option key={u._id} value={u._id}>{u.name} ({u.email})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Client (Optional)</label>
            <select
              value={form.clientId}
              onChange={(e) => {
                const cid = e.target.value;
                const matched = clients.find((c) => c._id === cid);
                setForm((p) => ({
                  ...p,
                  clientId: cid,
                  clientName: matched ? (matched.companyName || matched.name) : p.clientName
                }));
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Internal / Select Client...</option>
              {clients.map((c) => (
                <option key={c._id} value={c._id}>{c.companyName || c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Client Display Name</label>
            <input
              type="text"
              value={form.clientName}
              onChange={(e) => setForm((p) => ({ ...p, clientName: e.target.value }))}
              placeholder="e.g. Acme Corp"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              placeholder="Engineering"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Job Location</label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="Gurugram / Bengaluru"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Work Mode</label>
            <select value={form.workMode} onChange={(e) => setForm((p) => ({ ...p, workMode: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              {WORK_MODES.map((wm) => <option key={wm} value={wm}>{wm}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Employment Type</label>
            <select value={form.employmentType} onChange={(e) => setForm((p) => ({ ...p, employmentType: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              {EMPLOYMENT_TYPES.map((et) => <option key={et} value={et}>{et}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Min Experience (Years)</label>
            <input type="number" min="0" step="0.5" value={form.experienceMin} onChange={(e) => setForm((p) => ({ ...p, experienceMin: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Max Experience (Years)</label>
            <input type="number" min="0" step="0.5" value={form.experienceMax} onChange={(e) => setForm((p) => ({ ...p, experienceMax: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Open Positions</label>
            <input type="number" min="1" value={form.openPositions} onChange={(e) => setForm((p) => ({ ...p, openPositions: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Salary / Budget Display</label>
            <input type="text" value={form.salaryDisplayText} onChange={(e) => setForm((p) => ({ ...p, salaryDisplayText: e.target.value }))} placeholder="e.g. 12 - 18 LPA" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Educational Requirements</label>
            <input type="text" value={form.educationalRequirements} onChange={(e) => setForm((p) => ({ ...p, educationalRequirements: e.target.value }))} placeholder="B.Tech / MCA / Graduate" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
            <select value={form.priority} onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Required Skills (comma-separated)</label>
            <input
              type="text"
              value={form.requiredSkillsText}
              onChange={(e) => setForm((p) => ({ ...p, requiredSkillsText: e.target.value }))}
              placeholder="React Native, TypeScript, Redux, REST API"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nice-to-Have Skills (comma-separated)</label>
            <input
              type="text"
              value={form.niceToHaveSkillsText}
              onChange={(e) => setForm((p) => ({ ...p, niceToHaveSkillsText: e.target.value }))}
              placeholder="CI/CD, GraphQL, Jest"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Additional Requirements</label>
          <input
            type="text"
            value={form.additionalRequirements}
            onChange={(e) => setForm((p) => ({ ...p, additionalRequirements: e.target.value }))}
            placeholder="Notice period preference, shift timings, domain experience..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Job Description</label>
          <textarea
            rows={7}
            value={form.jobDescription}
            onChange={(e) => setForm((p) => ({ ...p, jobDescription: e.target.value }))}
            placeholder="Full role summary, responsibilities, and qualifications..."
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">AI-Prompt</label>
            <textarea
              rows={5}
              value={form.aiPrompt}
              onChange={(e) => setForm((p) => ({ ...p, aiPrompt: e.target.value }))}
              placeholder="Enter AI prompt or screening instructions for this position..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Questions for the interviews</label>
            <textarea
              rows={5}
              value={form.interviewQuestions}
              onChange={(e) => setForm((p) => ({ ...p, interviewQuestions: e.target.value }))}
              placeholder="Add interview questions for this position..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(form.resumeNotificationEnabled)}
              onChange={(e) => setForm((p) => ({
                ...p,
                resumeNotificationEnabled: e.target.checked,
                resumeNotificationEmail: e.target.checked ? p.resumeNotificationEmail : ''
              }))}
              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm font-medium text-slate-700">
              Do you want to receive email notifications when resumes are added?
            </span>
          </label>
          {form.resumeNotificationEnabled && (
            <div className="max-w-md">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Recipient Email Address *</label>
              <input
                type="email"
                value={form.resumeNotificationEmail}
                onChange={(e) => setForm((p) => ({ ...p, resumeNotificationEmail: e.target.value }))}
                placeholder="e.g. hiring.manager@company.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-slate-100">
          <button type="button" onClick={() => navigate('/recruitment')} className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            Cancel
          </button>
          {!isEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(null, 'Active')}
              className="px-4 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100"
            >
              Create & Publish Internally
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            {isEdit ? 'Save Changes' : 'Save Position (Draft)'}
          </button>
        </div>
      </form>

      {savedPosition?._id && (
        <PositionAssignmentDrawer
          isOpen={assignDrawerOpen}
          onClose={() => setAssignDrawerOpen(false)}
          position={savedPosition}
        />
      )}
    </div>
  );
}
