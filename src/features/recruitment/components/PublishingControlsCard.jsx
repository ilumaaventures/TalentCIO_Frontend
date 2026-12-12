import React, { useState } from 'react';
import { Globe, Linkedin, Building2, FileEdit, PauseCircle, XCircle, CheckCircle2, Copy, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';

export default function PublishingControlsCard({ position, onUpdated }) {
  const [saving, setSaving] = useState(false);
  const [channels, setChannels] = useState({
    resourceGateway: Boolean(position?.publishing?.resourceGateway),
    linkedin: Boolean(position?.publishing?.linkedin),
    internal: Boolean(position?.publishing?.internal)
  });

  const handlePublish = async (action = 'publish') => {
    if (!position?._id) return;
    setSaving(true);
    try {
      const payload = action === 'publish'
        ? { ...channels, action: 'publish' }
        : { action };
      const res = await recruitmentApi.publishPosition(position._id, payload);
      toast.success(
        action === 'draft'
          ? 'Saved as Draft'
          : action === 'pause'
            ? 'Position Paused & Unpublished'
            : action === 'close'
              ? 'Position Closed'
              : 'Publishing channels updated'
      );
      if (res?.publishingResults?.linkedin?.status === 'pending_oauth') {
        toast('LinkedIn OAuth not configured yet — formatted post copied/ready below.', { icon: 'ℹ️' });
      }
      if (onUpdated) onUpdated(res.position);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update publishing settings');
    } finally {
      setSaving(false);
    }
  };

  const copyLinkedInPost = () => {
    const txt = position?.publishing?.linkedinPostText;
    if (!txt) return;
    navigator.clipboard.writeText(txt);
    toast.success('LinkedIn post copy copied to clipboard');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">One-Click Job Publishing</h3>
          <p className="text-xs text-slate-500">Publish simultaneously across platforms or manage lifecycle status.</p>
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
          position?.status === 'Active'
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : position?.status === 'Paused'
              ? 'bg-amber-50 text-amber-700 border-amber-200'
              : position?.status === 'Closed'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-slate-100 text-slate-700 border-slate-200'
        }`}>
          {position?.status || 'Draft'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${channels.resourceGateway ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:bg-slate-50'}`}>
          <input
            type="checkbox"
            checked={channels.resourceGateway}
            onChange={(e) => setChannels((prev) => ({ ...prev, resourceGateway: e.target.checked }))}
            className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Globe size={15} className="text-indigo-600" />
              Resource Gateway
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Publish on Resource Gateway careers portal</p>
          </div>
        </label>

        <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${channels.linkedin ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:bg-slate-50'}`}>
          <input
            type="checkbox"
            checked={channels.linkedin}
            onChange={(e) => setChannels((prev) => ({ ...prev, linkedin: e.target.checked }))}
            className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Linkedin size={15} className="text-sky-600" />
              LinkedIn
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {position?.publishing?.linkedinStatus === 'published'
                ? 'Published to LinkedIn'
                : 'Authorized LinkedIn integration'}
            </p>
          </div>
        </label>

        <label className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${channels.internal ? 'border-indigo-500 bg-indigo-50/50' : 'border-slate-200 hover:bg-slate-50'}`}>
          <input
            type="checkbox"
            checked={channels.internal}
            onChange={(e) => setChannels((prev) => ({ ...prev, internal: e.target.checked }))}
            className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <Building2 size={15} className="text-emerald-600" />
              Internal TalentCIO
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Publish internally within TalentCIO</p>
          </div>
        </label>
      </div>

      {position?.publishing?.linkedinPostText && channels.linkedin && (
        <div className="mb-4 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold">
              LinkedIn Status: {position.publishing.linkedinStatus === 'published' ? 'Published' : 'Ready / OAuth Pending'}
            </span>
            <button type="button" onClick={copyLinkedInPost} className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-medium">
              <Copy size={12} /> Copy Post Text
            </button>
          </div>
          {position.publishing.linkedinError && (
            <p className="text-sky-700">{position.publishing.linkedinError}</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => handlePublish('publish')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition disabled:opacity-60"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
          Publish Selected Channels
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => handlePublish('draft')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium"
        >
          <FileEdit size={14} /> Save as Draft
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => handlePublish('pause')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium"
        >
          <PauseCircle size={14} /> Pause / Unpublish
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => handlePublish('close')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium"
        >
          <XCircle size={14} /> Close Job
        </button>
      </div>
    </div>
  );
}
