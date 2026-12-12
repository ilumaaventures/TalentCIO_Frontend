import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Briefcase, Users, CheckCircle2, XCircle, Send, Calendar, Award, Clock, Activity } from 'lucide-react';
import toast from 'react-hot-toast';
import { recruitmentApi } from '../api/recruitmentApi';

export default function RecruitmentAnalyticsPage({ embedded = false }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await recruitmentApi.getAnalytics();
        setData(res);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load recruitment analytics');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return <div className="p-10 text-center text-slate-400 text-sm">Loading recruitment analytics...</div>;
  }

  const kpis = data?.kpis || {};
  const kpiCards = [
    { label: 'Active Positions', value: kpis.totalActivePositions || 0, icon: Briefcase, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Total Open Positions', value: kpis.totalOpenPositions || 0, icon: Users, color: 'text-blue-600 bg-blue-50' },
    { label: 'Resumes Received', value: kpis.totalResumesReceived || 0, icon: Activity, color: 'text-slate-700 bg-slate-100' },
    { label: 'Pending Reviews', value: kpis.pendingResumeReviews || 0, icon: Clock, color: 'text-amber-600 bg-amber-50' },
    { label: 'Approved Candidates', value: kpis.approvedCandidates || 0, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Rejected Candidates', value: kpis.rejectedCandidates || 0, icon: XCircle, color: 'text-rose-600 bg-rose-50' },
    { label: 'Client Submissions', value: kpis.clientSubmissions || 0, icon: Send, color: 'text-violet-600 bg-violet-50' },
    { label: 'Client Shortlisted', value: kpis.clientShortlistedCandidates || 0, icon: Award, color: 'text-purple-600 bg-purple-50' },
    { label: 'Interview Pipeline', value: kpis.interviewPipeline || 0, icon: Calendar, color: 'text-cyan-600 bg-cyan-50' },
    { label: 'Selected Candidates', value: kpis.selectedCandidates || 0, icon: CheckCircle2, color: 'text-teal-600 bg-teal-50' }
  ];

  return (
    <div className={embedded ? 'space-y-6' : 'p-6 max-w-7xl mx-auto space-y-6'}>
      {!embedded && (
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recruitment Analytics & Performance</h1>
          <p className="text-xs text-slate-500">Live pipeline, vendor conversion rates, recruiter metrics, and position statistics.</p>
        </div>
      )}

      {/* 10 KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.color}`}>
                <Icon size={18} />
              </div>
              <div>
                <div className="text-xl font-bold text-slate-900">{card.value}</div>
                <div className="text-[11px] font-medium text-slate-500">{card.label}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pipeline Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <h3 className="text-sm font-bold text-slate-900 mb-4">14-Stage Recruitment Pipeline Distribution</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.pipelineBreakdown || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="status" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" height={60} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Vendor & Recruiter Performance Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-900">Vendor Performance Analytics</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Vendor</th>
                  <th className="p-3">Submitted</th>
                  <th className="p-3">Approved</th>
                  <th className="p-3">Shortlisted</th>
                  <th className="p-3">Selected</th>
                  <th className="p-3">Conv. Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.vendorPerformance || []).length === 0 ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">No vendor submissions yet</td></tr>
                ) : data.vendorPerformance.map((v) => (
                  <tr key={v.id}>
                    <td className="p-3 font-semibold text-slate-900">{v.name} <span className="block text-[11px] font-normal text-slate-400">{v.organization || v.code}</span></td>
                    <td className="p-3">{v.totalSubmitted}</td>
                    <td className="p-3 text-emerald-700 font-semibold">{v.approved}</td>
                    <td className="p-3 text-indigo-700 font-semibold">{v.clientShortlisted}</td>
                    <td className="p-3 text-teal-700 font-bold">{v.selected}</td>
                    <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold">{v.conversionRate}%</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-900">Recruiter Performance Analytics</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-3">Recruiter</th>
                  <th className="p-3">Submitted</th>
                  <th className="p-3">Approved</th>
                  <th className="p-3">Shortlisted</th>
                  <th className="p-3">Selected</th>
                  <th className="p-3">Conv. Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recruiterPerformance || []).length === 0 ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">No internal submissions yet</td></tr>
                ) : data.recruiterPerformance.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-semibold text-slate-900">{r.name}</td>
                    <td className="p-3">{r.totalSubmitted}</td>
                    <td className="p-3 text-emerald-700 font-semibold">{r.approved}</td>
                    <td className="p-3 text-indigo-700 font-semibold">{r.clientShortlisted}</td>
                    <td className="p-3 text-teal-700 font-bold">{r.selected}</td>
                    <td className="p-3"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">{r.conversionRate}%</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Position-wise Analytics */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 font-bold text-sm text-slate-900">Position-wise Recruitment Statistics</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-3">Position</th>
                <th className="p-3">Owner</th>
                <th className="p-3">Assigned Team</th>
                <th className="p-3">Submitted</th>
                <th className="p-3">Approved</th>
                <th className="p-3">Rejected</th>
                <th className="p-3">Sent to Client</th>
                <th className="p-3">Feedbacks</th>
                <th className="p-3">Selected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.positionAnalytics || []).map((p) => (
                <tr key={p._id}>
                  <td className="p-3 font-semibold text-slate-900">{p.title} <span className="block text-[11px] font-mono text-indigo-600">{p.positionCode}</span></td>
                  <td className="p-3">{p.ownerName}</td>
                  <td className="p-3">{p.assignedTeam?.length ? p.assignedTeam.map((t) => t.name).join(', ') : 'None'}</td>
                  <td className="p-3">{p.totalResumes}</td>
                  <td className="p-3 text-emerald-700 font-semibold">{p.approved}</td>
                  <td className="p-3 text-rose-600">{p.rejected}</td>
                  <td className="p-3 text-indigo-700 font-semibold">{p.sentToClient}</td>
                  <td className="p-3">{p.clientFeedbackCount}</td>
                  <td className="p-3 font-bold text-teal-700">{p.selected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
