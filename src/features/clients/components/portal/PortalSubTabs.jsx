import React from 'react';
import { Briefcase, Shield, Users } from 'lucide-react';

const PortalSubTabs = ({
  activeSubTab,
  totalRequisitions,
  usersCount,
  onSelectTab,
}) => {
  return (
    <div className="flex border-b border-slate-200 bg-white rounded-t-xl px-6 pt-3 gap-8 shadow-2xs">
      <button
        onClick={() => onSelectTab('requisitions')}
        className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
          activeSubTab === 'requisitions'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
        }`}
      >
        <Briefcase size={16} />
        Shared Requisitions
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
            activeSubTab === 'requisitions' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {totalRequisitions}
        </span>
      </button>

      <button
        onClick={() => onSelectTab('policy')}
        className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
          activeSubTab === 'policy'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
        }`}
      >
        <Shield size={16} />
        What Client Can Access & Policies
      </button>

      <button
        onClick={() => onSelectTab('users')}
        className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
          activeSubTab === 'users'
            ? 'border-indigo-600 text-indigo-600'
            : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
        }`}
      >
        <Users size={16} />
        Authorized Portal Stakeholders
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
            activeSubTab === 'users' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {usersCount}
        </span>
      </button>
    </div>
  );
};

export default PortalSubTabs;
