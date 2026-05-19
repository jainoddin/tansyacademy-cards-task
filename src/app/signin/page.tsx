'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';

export default function SignInPage() {
  const router = useRouter();
  const { user, loading: authLoading, signInWithEmail, signInWithGoogle } = useAuth();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toasts, setToasts] = useState<{ id: number; msg: string; type: 'success' | 'error' }[]>([]);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  };

  useEffect(() => {
    if (user && !authLoading) {
      router.push('/');
    }
  }, [user, authLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setErrorMsg('Please enter both email and password.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      showToast('Welcome back! 👋');
      router.push('/');
    } catch (err: any) {
      const code = err.code;
      if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
        setErrorMsg('Invalid email or password.');
      } else {
        setErrorMsg(err.message || 'Failed to sign in.');
      }
      showToast('Sign in failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      showToast('Logged in successfully! 🚀');
      router.push('/');
    } catch (err: any) {
      if (err.code !== 'auth/popup-closed-by-user') {
        showToast(err.message || 'Google authentication failed', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="auth-wrapper">
        <div className="spinner" style={{ width: 40, height: 40, borderWidth: 4 }} />
      </div>
    );
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-bg-glow" />
      
      <div className="auth-card">
        <div className="auth-logo">
          <div className="auth-logo-icon">⚡</div>
          <span className="logo-text">TaskFlow</span>
        </div>
        
        <h1 className="auth-title">Welcome Back</h1>
        <p className="auth-subtitle">Sign in to access your dashboard</p>

        {errorMsg && (
          <div className="toast error" style={{ position: 'relative', bottom: 0, right: 0, marginBottom: 20, minWidth: '100%' }}>
            <span>⚠️ {errorMsg}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="input-wrapper">
            <input
              type="email"
              className="auth-input"
              placeholder="Email address"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              disabled={loading}
            />
            <span className="input-icon">✉️</span>
          </div>

          <div className="input-wrapper">
            <input
              type="password"
              className="auth-input"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              disabled={loading}
            />
            <span className="input-icon">🔒</span>
          </div>

          <button type="submit" className="btn-auth-submit" disabled={loading}>
            {loading ? <div className="spinner" /> : 'Sign In'}
          </button>
        </form>

        <div className="auth-divider">or continue with</div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <button 
            type="button" 
            className="social-btn google" 
            onClick={handleGoogleLogin}
            disabled={loading}
            style={{ width: '100%', display: 'flex', gap: '12px', fontWeight: '600', fontSize: '0.9rem', color: 'var(--text)' }}
            aria-label="Log in with Google"
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path fill="#EA4335" d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.54 14.98 1 12 1 7.35 1 3.37 3.67 1.39 7.56l3.85 2.99c.92-2.77 3.5-4.51 6.76-4.51z"/>
              <path fill="#4285F4" d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.28 1.48-1.12 2.74-2.38 3.58l3.7 2.87c2.16-1.99 3.71-4.92 3.71-8.6z"/>
              <path fill="#FBBC05" d="M5.24 10.55c-.24-.72-.38-1.5-.38-2.3s.14-1.58.38-2.3L1.39 2.96C.5 4.77 0 6.83 0 9s.5 4.23 1.39 6.04l3.85-2.99c-.24-.72-.38-1.5-.38-2.3z"/>
              <path fill="#34A853" d="M12 18.96c-3.26 0-5.84-1.74-6.76-4.51L1.39 17.44C3.37 21.33 7.35 24 12 24c2.97 0 5.75-1.01 7.78-2.77l-3.7-2.87c-1.12.72-2.54 1.1-4.08 1.1z"/>
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>

        <p className="auth-footer-text">
          Don&apos;t have an account? 
          <Link href="/signup" className="auth-link">Sign Up</Link>
        </p>
      </div>

      {/* Toast notifications */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>
        ))}
      </div>
    </div>
  );
}
