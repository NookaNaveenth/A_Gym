import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Dumbbell, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage } from '../../api/client';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Please enter both username and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await login(username.trim(), password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid username or password'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen grid place-items-center bg-[#F3F4F6] px-4 py-8 text-gray-900"
      style={{
        backgroundImage:
          'radial-gradient(ellipse at top, rgba(197, 160, 40, 0.14), transparent 55%)',
      }}
    >
      <div className="w-full max-w-[420px]">
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-[0_12px_40px_-12px_rgba(17,24,39,0.12)]">
          <div className="flex flex-col items-center text-center mb-7">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D4AF37] to-[#9E7B16] text-white shadow-md ring-4 ring-[#FAF6EA]">
              <Dumbbell className="h-7 w-7" />
            </span>
            <h1 className="mt-4 font-display text-xl font-bold tracking-wider text-gray-900">
              ARNOLD STRONG GYM
            </h1>
            <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-[#9E7B16]">
              4 Years of Excellence
            </p>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-gray-300 bg-gray-100 px-4 py-3 text-sm text-gray-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#9E7B16]" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter admin username"
                  className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#C5A028] focus:ring-2 focus:ring-[#D4AF37]/20 focus:outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-11 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#C5A028] focus:ring-2 focus:ring-[#D4AF37]/20 focus:outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-[#9E7B16] transition"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B58F22] py-3 text-sm font-bold uppercase tracking-wider text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
            >
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-gray-100 pt-4 text-xs text-gray-400">
            <ShieldCheck className="h-3.5 w-3.5 text-[#B58F22]" />
            <span>Protected administrator access only</span>
          </div>
        </div>
      </div>
    </div>
  );
}
