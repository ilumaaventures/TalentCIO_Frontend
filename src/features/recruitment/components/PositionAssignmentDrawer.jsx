import React, { useEffect, useState } from 'react';
import { X, UserPlus, Trash2, KeyRound, Clock, ShieldCheck, Copy, Loader2, Building } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';

export default function PositionAssignmentDrawer({ isOpen, onClose, position, onAssigned }) {
  const [assignments, setAssignments] = useState([]);
  const [internalUsers, setInternalUsers] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [mode, setMode] = useState('existing_internal'); // existing_internal | existing_vendor | create_vendor
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [accessType, setAccessType] = useState('permanent');
  const [expiresAt, setExpiresAt] = useState('');

  // Quick-provision vendor form
  const [newVendor, setNewVendor] = useState({
    roleType: 'external_vendor',
    name: '',
    organizationName: '',
    email: '',
    phone: '',
    accessType: 'temporary',
    durationDays: 30
  });
  const [generatedCreds, setGeneratedCreds] = useState(null);

  const loadData = async () => {
    if (!position?._id) return;
    setLoading(true);
    try {
      const [assignRes, lookupsRes, vendorRes] = await Promise.all([
        recruitmentApi.listAssignments(position._id),
        recruitmentApi.getLookups(),
        recruitmentApi.listVendors()
      ]);
      setAssignments(assignRes.assignments || []);
      setInternalUsers(lookupsRes.users || []);
      setVendors((vendorRes.vendorAccesses || []).filter((v) => v.status === 'active'));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load assignments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && position?._id) {
      setGeneratedCreds(null);
      loadData();
    }
  }, [isOpen, position?._id]);

  if (!isOpen) return null;

  const handleAssignExisting = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'existing_internal') {
        if (!selectedUserId) return toast.error('Select an internal recruiter');
        await recruitmentApi.assignToPosition(position._id, {
          assigneeKind: 'user',
          userId: selectedUserId,
          roleType: 'internal_recruiter',
          accessType,
          expiresAt: accessType === 'temporary' ? expiresAt : null
        });
        toast.success('Internal recruiter assigned');
      } else if (mode === 'existing_vendor') {
        if (!selectedVendorId) return toast.error('Select a vendor/recruiter account');
        await recruitmentApi.assignToPosition(position._id, {
          assigneeKind: 'vendor_access',
          vendorAccessId: selectedVendorId,
          accessType,
          expiresAt: accessType === 'temporary' ? expiresAt : null
        });
        toast.success('Vendor assigned to position');
      } else {
        if (!newVendor.name || !newVendor.email) {
          return toast.error('Name and email are required');
        }
        const created = await recruitmentApi.createVendor(newVendor);
        setGeneratedCreds(created.generatedCredentials);
        await recruitmentApi.assignToPosition(position._id, {
          assigneeKind: 'vendor_access',
          vendorAccessId: created.vendorAccess._id,
          accessType: newVendor.accessType,
          expiresAt: created.vendorAccess.expiresAt
        });
        toast.success('Vendor provisioned & assigned to position');
        setNewVendor({
          roleType: 'external_vendor',
          name: '',
          organizationName: '',
          email: '',
          phone: '',
          accessType: 'temporary',
          durationDays: 30
        });
      }
      await loadData();
      if (onAssigned) onAssigned();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (assignmentId) => {
    try {
      await recruitmentApi.removeAssignment(position._id, assignmentId);
      toast.success('Assignment removed');
      await loadData();
      if (onAssigned) onAssigned();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove assignment');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recruiters & Vendors Assignment</h2>
            <p className="text-xs text-slate-500">{position?.title} ({position?.positionCode})</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {generatedCreds && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1.5">
              <div className="flex items-center justify-between font-bold text-emerald-900">
                <span className="flex items-center gap-1.5"><KeyRound size={14} /> Credentials Generated & Emailed</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`ID: ${generatedCreds.accessCode}\nEmail: ${generatedCreds.email}\nTemp Password: ${generatedCreds.tempPassword}`);
                    toast.success('Credentials copied');
                  }}
                  className="inline-flex items-center gap-1 text-emerald-700 hover:underline"
                >
                  <Copy size={12} /> Copy
                </button>
              </div>
              <p className="text-emerald-800">Unique ID: <strong>{generatedCreds.accessCode}</strong></p>
              <p className="text-emerald-800">Login Email: <strong>{generatedCreds.email}</strong></p>
              <p className="text-emerald-800">Temporary Password: <code className="bg-white px-1.5 py-0.5 rounded border border-emerald-200 font-bold">{generatedCreds.tempPassword}</code></p>
            </div>
          )}

          {/* Assignment Form */}
          <form onSubmit={handleAssignExisting} className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-4">
            <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
              {[
                { id: 'existing_internal', label: 'Internal Recruiter' },
                { id: 'existing_vendor', label: 'Existing Vendor' },
                { id: 'create_vendor', label: '+ New Vendor / Temp' }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMode(t.id)}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition ${
                    mode === t.id ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {mode === 'existing_internal' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Select Employee / Recruiter</label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Choose team member...</option>
                    {internalUsers.map((u) => (
                      <option key={u._id} value={u._id}>{u.name} ({u.email})</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Access Type</label>
                    <select value={accessType} onChange={(e) => setAccessType(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                      <option value="permanent">Permanent Access</option>
                      <option value="temporary">Temporary (Expiry Date)</option>
                    </select>
                  </div>
                  {accessType === 'temporary' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Expires On</label>
                      <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" required />
                    </div>
                  )}
                </div>
              </div>
            )}

            {mode === 'existing_vendor' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Select Provisioned Vendor / Recruiter</label>
                  <select
                    value={selectedVendorId}
                    onChange={(e) => setSelectedVendorId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Choose vendor account...</option>
                    {vendors.map((v) => (
                      <option key={v._id} value={v._id}>
                        {v.accessCode} — {v.name} {v.organizationName ? `(${v.organizationName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Position Access</label>
                    <select value={accessType} onChange={(e) => setAccessType(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                      <option value="permanent">Permanent (Until Removed)</option>
                      <option value="temporary">Temporary Expiry</option>
                    </select>
                  </div>
                  {accessType === 'temporary' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Expires On</label>
                      <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white" required />
                    </div>
                  )}
                </div>
              </div>
            )}

            {mode === 'create_vendor' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Account Type</label>
                  <select
                    value={newVendor.roleType}
                    onChange={(e) => setNewVendor((p) => ({ ...p, roleType: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="external_vendor">External Vendor</option>
                    <option value="internal_recruiter">Internal Recruiter (Scoped)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={newVendor.name}
                    onChange={(e) => setNewVendor((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Apex Staffing"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    value={newVendor.email}
                    onChange={(e) => setNewVendor((p) => ({ ...p, email: e.target.value }))}
                    placeholder="vendor@agency.com"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Agency / Organization</label>
                  <input
                    type="text"
                    value={newVendor.organizationName}
                    onChange={(e) => setNewVendor((p) => ({ ...p, organizationName: e.target.value }))}
                    placeholder="Agency Name"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Access Duration</label>
                  <select
                    value={newVendor.accessType}
                    onChange={(e) => setNewVendor((p) => ({ ...p, accessType: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="temporary">Temporary Access</option>
                    <option value="permanent">Permanent Access</option>
                  </select>
                </div>
                {newVendor.accessType === 'temporary' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Valid For (Days)</label>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={newVendor.durationDays}
                      onChange={(e) => setNewVendor((p) => ({ ...p, durationDays: Number(e.target.value) }))}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                    />
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition disabled:opacity-60"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
              {mode === 'create_vendor' ? 'Generate Credentials & Assign Position' : 'Assign to Position'}
            </button>
          </form>

          {/* Active Assignees */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Assigned Recruiters & Vendors ({assignments.length})
            </h3>
            {loading ? (
              <div className="py-8 text-center text-slate-400 text-sm">Loading assignments...</div>
            ) : assignments.length === 0 ? (
              <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 text-slate-500 text-sm">
                No recruiters or vendors assigned to this position yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {assignments.map((a) => (
                  <div key={a._id} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3 bg-white">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">{a.assigneeName}</span>
                        {a.assigneeCode && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-mono">{a.assigneeCode}</span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          a.roleType === 'external_vendor' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'
                        }`}>
                          {a.roleType === 'external_vendor' ? 'External Vendor' : 'Internal Recruiter'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                        <span>{a.assigneeEmail}</span>
                        <span className="inline-flex items-center gap-1">
                          {a.accessType === 'temporary' ? <Clock size={12} className="text-amber-600" /> : <ShieldCheck size={12} className="text-emerald-600" />}
                          {a.accessType === 'temporary' && a.expiresAt
                            ? `Expires ${new Date(a.expiresAt).toLocaleDateString()}`
                            : 'Permanent'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                          <Building size={12} /> {a.submissionCount || 0} submitted
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(a._id)}
                      className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 transition"
                      title="Remove assignment"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
