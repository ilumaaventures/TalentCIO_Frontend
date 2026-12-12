import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi, setVendorSession } from '../api/recruitmentApi';

export default function VendorLoginPage() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const isCode = /^(VND|REC)-/i.test(identifier.trim());
      const res = await recruitmentApi.vendorLogin({
        ...(isCode ? { accessCode: identifier.trim() } : { email: identifier.trim() }),
        password
      });
      setVendorSession(res.token, res.actor);
      toast.success(`Welcome, ${res.actor.name} (${res.actor.accessCode})`);
      navigate('/recruitment/vendor-portal');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg">
            <KeyRound size={22} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">TalentCIO Recruitment Partner Portal</h1>
          <p className="text-xs text-slate-500">Sign in with your Vendor / Recruiter Access ID (VND-/REC-) or registered email.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email or Access ID *</label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="vendor@agency.com or VND-0001"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password *</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
            Sign In to Assigned Positions
          </button>
        </form>
      </div>
    </div>
  );
}
