import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, UploadCloud, LogOut, Clock, ShieldCheck, FileText, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { clearVendorSession, getVendorActor, getVendorToken, recruitmentApi } from '../api/recruitmentApi';
import { STATUS_BADGE_MAP } from '../constants/recruitmentConstants';
import ResumeUploadModal from '../components/ResumeUploadModal';

export default function VendorPortalPage() {
  const navigate = useNavigate();
  const [actor, setActor] = useState(getVendorActor());
  const [positions, setPositions] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadPos, setUploadPos] = useState(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });

  const loadPortal = async () => {
    if (!getVendorToken()) {
      navigate('/recruitment/vendor-login');
      return;
    }
    setLoading(true);
    try {
      const [meRes, posRes, subRes] = await Promise.all([
        recruitmentApi.getMe(true),
        recruitmentApi.listPositions({}, true),
        recruitmentApi.listResumes({}, true)
      ]);
      setActor(meRes.actor);
      setPositions(posRes.positions || []);
      setSubmissions(subRes.candidates || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Session expired');
      clearVendorSession();
      navigate('/recruitment/vendor-login');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPortal();
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await recruitmentApi.changeVendorPassword(passwords);
      toast.success('Password updated');
      setPwdModalOpen(false);
      setPasswords({ currentPassword: '', newPassword: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password update failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-base">TalentCIO® Recruitment Portal</span>
            {actor?.code && <span className="px-2 py-0.5 rounded bg-indigo-600 text-[11px] font-mono">{actor.code}</span>}
          </div>
          <div className="text-xs text-slate-300 flex items-center gap-3 mt-0.5">
            <span>{actor?.name} ({actor?.email})</span>
            {actor?.accessType === 'temporary' && actor?.expiresAt ? (
              <span className="inline-flex items-center gap-1 text-amber-300"><Clock size={12} /> Access expires {new Date(actor.expiresAt).toLocaleDateString()}</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-emerald-300"><ShieldCheck size={12} /> Permanent Access</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPwdModalOpen(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold">
            <KeyRound size={13} /> Change Password
          </button>
          <button
            type="button"
            onClick={() => { clearVendorSession(); navigate('/recruitment/vendor-login'); }}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold"
          >
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Briefcase size={17} className="text-indigo-600" /> Assigned Positions ({positions.length})
          </h2>

          {loading ? (
            <div className="p-8 text-center text-slate-400 text-sm">Loading assigned positions...</div>
          ) : positions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No active positions are currently assigned to your account.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {positions.map((pos) => (
                <div key={pos._id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[11px] font-bold">{pos.positionCode}</span>
                      <h3 className="text-base font-bold text-slate-900 mt-1">{pos.title}</h3>
                      <p className="text-xs text-slate-500">{pos.location || 'Flexible'} • {pos.employmentType} • Exp: {pos.experienceMin}–{pos.experienceMax || '+'} yrs</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUploadPos(pos)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                    >
                      <UploadCloud size={14} /> Upload Resumes
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(pos.requiredSkills || []).slice(0, 8).map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]">{s}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2 font-bold text-sm text-slate-900">
            <FileText size={16} className="text-indigo-600" /> My Submission History ({submissions.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Candidate</th>
                  <th className="p-3">Position</th>
                  <th className="p-3">Submitted On</th>
                  <th className="p-3">Current Status</th>
                  <th className="p-3">Info Request / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((c) => (
                  <tr key={c._id}>
                    <td className="p-3 font-semibold text-slate-900">{c.candidateName} <span className="block text-[11px] font-normal text-slate-400">{c.email}</span></td>
                    <td className="p-3">{c.positionId?.title} ({c.positionId?.positionCode})</td>
                    <td className="p-3">{new Date(c.submittedAt).toLocaleString()}</td>
                    <td className="p-3">
                      <span className={`px-2.5 py-0.5 rounded-full font-semibold border ${STATUS_BADGE_MAP[c.atsStatus] || 'bg-slate-100'}`}>
                        {c.atsStatus}
                      </span>
                    </td>
                    <td className="p-3 text-slate-600">{c.infoRequestedMessage || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <ResumeUploadModal
        isOpen={Boolean(uploadPos)}
        onClose={() => setUploadPos(null)}
        position={uploadPos}
        useVendorClient
        onUploaded={loadPortal}
      />

      {pwdModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handlePasswordChange} className="w-full max-w-sm bg-white rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Change Password</h3>
            <input type="password" placeholder="Current Password" value={passwords.currentPassword} onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input type="password" required placeholder="New Password (min 6 chars)" value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPwdModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold">Save Password</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
