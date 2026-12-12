import React from 'react';
import { Sparkles, CheckCircle2, XCircle, AlertTriangle, ShieldAlert } from 'lucide-react';
import { getMatchBadgeClasses } from '../constants/recruitmentConstants';

export default function AiMatchCard({ aiScreening }) {
  if (!aiScreening || aiScreening.status === 'not_screened') {
    return (
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600 flex items-center gap-2">
        <Sparkles size={15} className="text-indigo-500" />
        AI Screening has not been run for this candidate yet.
      </div>
    );
  }

  const stars = Math.round(Number(aiScreening.starRating || 0));

  return (
    <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-purple-50/50 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <Sparkles size={14} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">AI Screening Insights</div>
            <div className="text-[11px] text-slate-500">{aiScreening.recommendation}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-amber-500 text-xs font-bold">
            {'★'.repeat(stars)}{'☆'.repeat(Math.max(0, 5 - stars))}
          </div>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${getMatchBadgeClasses(aiScreening.matchScore)}`}>
            {aiScreening.matchScore}% Match
          </span>
        </div>
      </div>

      {aiScreening.summary && (
        <p className="text-xs text-slate-700 leading-relaxed">{aiScreening.summary}</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 mb-1.5">
            <CheckCircle2 size={12} /> Matched Skills ({(aiScreening.matchedSkills || []).length})
          </div>
          <div className="flex flex-wrap gap-1">
            {(aiScreening.matchedSkills || []).length ? (
              aiScreening.matchedSkills.map((sk) => (
                <span key={sk} className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-medium">
                  {sk}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-slate-400">None detected</span>
            )}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-bold text-rose-700 flex items-center gap-1 mb-1.5">
            <XCircle size={12} /> Missing Skills ({(aiScreening.missingSkills || []).length})
          </div>
          <div className="flex flex-wrap gap-1">
            {(aiScreening.missingSkills || []).length ? (
              aiScreening.missingSkills.map((sk) => (
                <span key={sk} className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium">
                  {sk}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-emerald-600">All required skills matched</span>
            )}
          </div>
        </div>
      </div>

      {(aiScreening.potentialGaps || []).length > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
          <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
            <AlertTriangle size={12} /> Potential Gaps
          </div>
          {aiScreening.potentialGaps.map((g, i) => (
            <div key={i} className="text-[11px] text-amber-900">• {g}</div>
          ))}
        </div>
      )}

      <div className="pt-1 border-t border-indigo-100 flex items-center gap-1.5 text-[11px] text-slate-500">
        <ShieldAlert size={12} className="text-indigo-500 shrink-0" />
        <span>AI recommendations are strictly advisory. Final approval or rejection belongs to the authorized reviewer.</span>
      </div>
    </div>
  );
}
