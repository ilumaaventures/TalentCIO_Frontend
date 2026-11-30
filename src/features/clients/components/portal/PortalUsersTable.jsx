import React from 'react';
import { Mail, Phone, RotateCw, Shield, Trash2, Users } from 'lucide-react';

const PortalUsersTable = ({
  clientName,
  users,
  loading,
  refreshing,
  onRefresh,
  onResendInvite,
  onToggleStatus,
  onDeleteUser,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
        <div>
          <h3 className="font-bold text-slate-800 text-sm">Authorized Portal Users for {clientName}</h3>
          <p className="text-xs text-slate-500 mt-0.5">Manage client accounts with access to the client portal.</p>
        </div>
        <button
          onClick={onRefresh}
          className="text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer"
          title="Refresh List"
        >
          <RotateCw size={14} className={refreshing || loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 text-sm">Loading users...</div>
      ) : users.length === 0 ? (
        <div className="p-12 text-center">
          <Users size={32} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-600">No client users invited yet</p>
          <p className="text-xs text-slate-400 mt-1">
            Click &quot;Invite Client User&quot; above to give your client contacts access to the recruitment portal.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Last Login</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-xs">
                        {u.firstName?.[0]}{u.lastName?.[0]}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          {u.firstName} {u.lastName}
                          {u.isPrimaryContact && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-amber-50 text-amber-700 font-bold border border-amber-200">
                              Primary
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 flex items-center gap-3 mt-0.5">
                          <span className="flex items-center gap-1">
                            <Mail size={12} /> {u.email}
                          </span>
                          {u.phone && (
                            <span className="flex items-center gap-1">
                              <Phone size={12} /> {u.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                      <Shield size={12} />
                      {u.role}
                    </span>
                  </td>

                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      u.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                      u.status === 'Invited' ? 'bg-amber-50 text-amber-700 border border-amber-100' :
                      'bg-slate-100 text-slate-600'
                    }`}>
                      {u.status}
                    </span>
                  </td>

                  <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString() : 'Never'}
                  </td>

                  <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-medium space-x-2">
                    {u.status === 'Invited' && (
                      <button
                        onClick={() => onResendInvite(u._id)}
                        className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                      >
                        Resend Invite
                      </button>
                    )}

                    {u.status !== 'Invited' && (
                      <button
                        onClick={() => onToggleStatus(u)}
                        className={`${u.status === 'Active' ? 'text-amber-600 hover:text-amber-800' : 'text-emerald-600 hover:text-emerald-800'} cursor-pointer`}
                      >
                        {u.status === 'Active' ? 'Suspend' : 'Reactivate'}
                      </button>
                    )}

                    <button
                      onClick={() => onDeleteUser(u._id)}
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      title="Remove User"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default PortalUsersTable;
