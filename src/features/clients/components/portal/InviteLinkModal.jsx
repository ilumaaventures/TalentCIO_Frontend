import React from 'react';
import { Check, Copy } from 'lucide-react';

const InviteLinkModal = ({ inviteLink, copied, onCopy, onClose }) => {
  if (!inviteLink) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
        <h3 className="text-lg font-bold text-slate-900">
          Invitation Link Generated
        </h3>
        <p className="text-xs text-slate-500">
          An invitation email has been sent. You can also copy and share this activation link directly with the client:
        </p>

        <div className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
          <input
            type="text"
            readOnly
            value={inviteLink}
            className="w-full bg-transparent text-xs text-slate-700 font-mono outline-hidden"
          />
          <button
            onClick={() => onCopy(inviteLink)}
            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-md shrink-0 cursor-pointer"
            title="Copy Link"
          >
            {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
          </button>
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default InviteLinkModal;
