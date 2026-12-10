import React, { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  verifyWorkspace,
  loadProfile,
  checkImpersonationStatus,
  selectAuthLoading,
  selectInvalidWorkspace
} from '@/features/auth/authSlice';
import { hasAuthSessionHint } from '@/features/auth/utils/authStorage';
import InvalidWorkspace from '@/pages/InvalidWorkspace';
import useAuth from '@/features/auth/hooks/useAuth';

// eslint-disable-next-line react-refresh/only-export-components
export { useAuth };

const isStandalonePublicRoute = (pathname = '') => (
  String(pathname || '').startsWith('/pre-onboarding')
  || String(pathname || '').startsWith('/client-portal')
  || pathname === '/login'
  || pathname === '/auth/handoff'
  || pathname === '/reset-password'
);

export const AuthProvider = ({ children }) => {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(selectAuthLoading);
  const invalidWorkspace = useAppSelector(selectInvalidWorkspace);

  useEffect(() => {
    dispatch(verifyWorkspace());
  }, [dispatch]);

  useEffect(() => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const hasSession = hasAuthSessionHint();

    if (isStandalonePublicRoute(pathname) && !hasSession) {
      return;
    }

    dispatch(loadProfile());
    if (hasSession) {
      dispatch(checkImpersonationStatus());
    }
  }, [dispatch]);

  if (loading) {
    return (
      <div style={{
        position: 'fixed', inset: 0, display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: '#f1f5f9', zIndex: 9999
      }}>
        <div style={{
          width: 36, height: 36, border: '3px solid #e2e8f0',
          borderTop: '3px solid #2563eb', borderRadius: '50%',
          animation: 'spin 0.8s linear infinite'
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (invalidWorkspace) {
    return <InvalidWorkspace />;
  }

  return children;
};

export default AuthProvider;
