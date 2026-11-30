import React from 'react';
import { createPortal } from 'react-dom';
import { LogOut, X } from 'lucide-react';

const CheckoutConfirmModal = ({ open, onClose, onConfirm, loading = false }) => {
    if (!open || typeof document === 'undefined') return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[9999] flex items-start justify-center bg-slate-950/50 pt-8 px-4 backdrop-blur-xs"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-100"
                role="dialog"
                aria-modal="true"
                aria-label="Confirm Checkout"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-3.5 right-3.5 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
                    aria-label="Close"
                >
                    <X size={16} />
                </button>

                <div className="flex items-center gap-4 mb-5">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 shadow-inner shrink-0">
                        <LogOut size={24} />
                    </div>
                    <div>
                        <h3 className="text-base font-extrabold text-slate-900 tracking-tight">Confirm Checkout?</h3>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">Are you sure you want to end your session?</p>
                    </div>
                </div>

                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="flex-1 py-2.5 px-4 text-xs font-bold text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all active:scale-95 border border-slate-200 cursor-pointer disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={loading}
                        className="flex-1 py-2.5 px-4 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md rounded-xl transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                        {loading ? 'Checking out...' : 'Confirm'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default CheckoutConfirmModal;
