import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import InlineResumeWorkspace from '../components/InlineResumeWorkspace';

export default function SmartReviewWorkspacePage() {
  const { positionId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  return (
    <div className="p-4 max-w-[1600px] mx-auto space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('/recruitment')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <ArrowLeft size={14} /> Back to Active Requisitions
        </button>
      </div>

      <InlineResumeWorkspace
        positionId={positionId}
        initialCandidateId={searchParams.get('candidateId') || ''}
        fullHeight
      />
    </div>
  );
}
