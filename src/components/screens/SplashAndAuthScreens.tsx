import React, { useState } from 'react';
import {
  ArrowRight,
  Clapperboard,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  Phone,
  Play,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { UserProfileData } from '../../types/studio';

interface SplashProps {
  onEnterStudio: () => void;
  onGoToAuth: () => void;
}

export const SplashScreen: React.FC<SplashProps> = ({ onEnterStudio, onGoToAuth }) => {
  return (
    <div className="min-h-screen studio-aurora-bg text-[#F8F7FF] flex flex-col items-center justify-between px-6 py-10 relative overflow-hidden">
      {/* Decorative glowing light waves matching reference screen 1 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-70"
        style={{
          background:
            'radial-gradient(ellipse 85% 60% at 50% 100%, rgba(168,85,247,0.35), rgba(34,211,238,0.2) 45%, transparent 75%)',
        }}
      />

      <header className="w-full max-w-5xl flex items-center justify-between relative z-10">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
          AI Shorts <span className="studio-brand-accent">Studio</span>
        </span>
        <button
          type="button"
          onClick={onGoToAuth}
          className="min-h-[42px] px-4 rounded-full border border-violet-400/25 bg-[#161030]/80 text-xs font-semibold text-violet-100 hover:bg-violet-500/20 transition-colors whitespace-nowrap"
        >
          Login / Sign Up
        </button>
      </header>

      <main className="relative z-10 w-full max-w-4xl flex flex-col items-center text-center py-8 gap-8">
        {/* Glowing 3D Play Emblem matching Reference Screen 1 */}
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute w-44 h-44 rounded-full blur-3xl opacity-60"
            style={{
              background:
                'radial-gradient(circle, rgba(217,70,239,0.75) 0%, rgba(56,189,248,0.55) 60%, transparent 100%)',
            }}
          />
          <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-3xl bg-gradient-to-br from-[#2B175A] via-[#1B1040] to-[#111A3F] border border-violet-300/35 shadow-2xl shadow-purple-900/70 flex items-center justify-center">
            <svg viewBox="0 0 120 120" className="w-24 h-24 drop-shadow-[0_0_20px_rgba(192,132,252,0.8)]" aria-hidden="true">
              <defs>
                <linearGradient id="splashPlayGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F472B6" />
                  <stop offset="50%" stopColor="#A855F7" />
                  <stop offset="100%" stopColor="#22D3EE" />
                </linearGradient>
              </defs>
              <circle cx="60" cy="60" r="46" fill="none" stroke="url(#splashPlayGrad)" strokeWidth="4" opacity="0.55" />
              <path
                d="M46 36 C46 31 52 28 56 31 L88 53 C92 56 92 64 88 67 L56 89 C52 92 46 89 46 84 Z"
                fill="url(#splashPlayGrad)"
              />
              <path
                d="M53 45 L77 60 L53 75 Z"
                fill="#0D0824"
                opacity="0.45"
              />
            </svg>
            <Sparkles className="w-5 h-5 text-amber-300 absolute -top-2.5 -right-2.5" aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-3 max-w-xl">
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
            <span className="text-white">AI Shorts</span>{' '}
            <span className="studio-brand-accent block sm:inline">Studio</span>
          </h1>
          <p className="text-base sm:text-lg text-violet-100/80 leading-relaxed">
            Turn Your Ideas into Amazing Short Videos
          </p>
        </div>

        {/* Glowing Cyan-Blue Loading Ring + Immediate Action CTAs */}
        <div className="flex flex-col items-center gap-5 w-full max-w-sm">
          <div className="flex flex-col items-center gap-2">
            <div className="w-11 h-11 rounded-full border-[3px] border-violet-500/25 border-t-cyan-400 border-r-fuchsia-400 animate-spin" />
            <span className="text-xs text-violet-200/75 font-medium">Studio Engine Ready</span>
          </div>

          <button
            type="button"
            onClick={onEnterStudio}
            className="w-full studio-gradient-btn min-h-[52px] px-7 py-3.5 rounded-full text-sm sm:text-base font-semibold text-white inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
          >
            <span>Enter Studio</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onGoToAuth}
            className="w-full min-h-[48px] px-6 py-3 rounded-full border border-violet-400/25 bg-[#150F2E]/85 text-sm font-medium text-violet-100 hover:bg-violet-500/15 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <LogIn className="w-4 h-4 text-fuchsia-300" />
            <span>Sign in with Google</span>
          </button>
        </div>

        {/* Compact Showcase Strip of 3 Vertical Visual Styles */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full max-w-lg pt-2">
          {[
            { src: '/src/assets/images/style_3d_animated_1796919190364.jpg', label: '3D Cartoon' },
            { src: '/src/assets/images/style_cinematic_1796919188606.jpg', label: 'Realistic' },
            { src: '/src/assets/images/style_anime_1796919191360.jpg', label: 'Anime' },
          ].map((item) => (
            <div
              key={item.label}
              className="relative aspect-[9/16] rounded-2xl overflow-hidden border border-violet-400/25 bg-[#150F2E]"
            >
              <img
                src={item.src}
                alt={`${item.label} vertical short preview`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-2.5 py-2">
                <p className="text-[11px] font-semibold text-white">{item.label}</p>
              </div>
            </div>
          ))}
        </div>
      </main>

      <footer className="relative z-10 w-full max-w-5xl flex flex-wrap items-center justify-center sm:justify-between gap-3 pt-4 text-xs text-violet-300/60">
        <span>Hindi & English AI Voiceover · Character Consistency · 9:16 MP4 Export</span>
        <span>YouTube Shorts · Instagram Reels · Facebook Reels</span>
      </footer>
    </div>
  );
};

interface AuthProps {
  profile: UserProfileData | null;
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: () => Promise<void>;
  onContinuePreview: () => void;
  onSignOut: () => Promise<void>;
}

export const AuthScreen: React.FC<AuthProps> = ({
  profile,
  authLoading,
  authError,
  onGoogleSignIn,
  onContinuePreview,
  onSignOut,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setFormNotice('Please enter a valid email address, or sign in instantly with Google below.');
      return;
    }
    if (password.trim().length < 6) {
      setFormNotice('Please enter a password of at least 6 characters, or use Google Sign-In below.');
      return;
    }
    setFormNotice(
      'Cloud sync uses verified Google OAuth via Firebase Auth. Click Continue with Google below or proceed in Local Studio Mode.'
    );
  };

  return (
    <div className="min-h-screen studio-aurora-bg text-[#F8F7FF] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl studio-card overflow-hidden shadow-2xl shadow-purple-950/60">
        {/* Top Glowing Clapperboard Banner matching Reference Screen 2 */}
        <div
          className="px-7 pt-8 pb-6 relative overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, rgba(124,58,237,0.38) 0%, rgba(217,70,239,0.22) 55%, rgba(15,10,36,0.9) 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {profile ? 'Welcome Back' : authTab === 'login' ? 'Welcome Back' : 'Create Account'}
              </h1>
              <p className="text-xs sm:text-sm text-violet-200/80 leading-relaxed">
                Create, Generate & Share Amazing Videos
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-fuchsia-500/80 to-indigo-600/80 border border-white/20 flex items-center justify-center shrink-0 shadow-lg shadow-fuchsia-900/40">
              <Clapperboard className="w-6 h-6 text-white" />
            </div>
          </div>
        </div>

        <div className="p-7 pt-5 space-y-5">
          {(authError || formNotice) && (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-100 leading-relaxed"
            >
              {authError || formNotice}
            </div>
          )}

          {profile ? (
            <div className="space-y-4">
              <div className="rounded-2xl studio-card-inner p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>{profile.displayName}</span>
                </div>
                <p className="text-xs text-violet-200/75">{profile.email}</p>
                <p className="text-xs text-violet-300/75 font-mono-tabular pt-1">
                  Role: {profile.role} · Credits: {profile.credits}
                </p>
              </div>
              <button
                type="button"
                onClick={onContinuePreview}
                className="w-full min-h-[50px] rounded-full studio-gradient-btn text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" />
                <span>Open Home Dashboard</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full min-h-[44px] rounded-full border border-violet-400/25 text-violet-200 hover:bg-white/5 text-sm font-medium transition-colors"
              >
                Sign out
              </button>
            </div>
          ) : (
            <>
              {/* Segmented Pill Toggle: Login | Sign Up */}
              <div className="grid grid-cols-2 p-1 rounded-full bg-[#0C0820] border border-violet-400/20">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('login');
                    setFormNotice(null);
                  }}
                  className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-all ${
                    authTab === 'login'
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow-md shadow-purple-900/50'
                      : 'text-violet-300/75 hover:text-white'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signup');
                    setFormNotice(null);
                  }}
                  className={`min-h-[40px] rounded-full text-xs sm:text-sm font-semibold transition-all ${
                    authTab === 'signup'
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow-md shadow-purple-900/50'
                      : 'text-violet-300/75 hover:text-white'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-3.5">
                <div className="relative">
                  <Mail className="w-4 h-4 text-violet-300/70 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    aria-label="Email Address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    className="w-full min-h-[48px] rounded-2xl bg-[#0D0922] border border-violet-400/22 pl-11 pr-4 text-sm text-white placeholder:text-violet-300/45 focus:outline-none focus:border-fuchsia-400"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-violet-300/70 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    aria-label="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full min-h-[48px] rounded-2xl bg-[#0D0922] border border-violet-400/22 pl-11 pr-11 text-sm text-white placeholder:text-violet-300/45 focus:outline-none focus:border-fuchsia-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-violet-300/70 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[50px] rounded-full studio-gradient-btn text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <span>{authTab === 'login' ? 'Login' : 'Sign Up'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="flex items-center gap-3 text-xs text-violet-300/60">
                <div className="h-px flex-1 bg-violet-400/20" />
                <span>or continue with</span>
                <div className="h-px flex-1 bg-violet-400/20" />
              </div>

              {/* Circular Social Auth Triggers matching Reference Screen 2 */}
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={authLoading}
                  aria-label="Continue with Google"
                  className="w-12 h-12 rounded-full bg-[#1C153A] border border-violet-400/30 hover:border-cyan-400 text-white font-bold text-base flex items-center justify-center transition-colors disabled:opacity-60"
                >
                  G
                </button>
                <button
                  type="button"
                  onClick={onContinuePreview}
                  aria-label="Continue in Local Studio Mode"
                  className="h-12 px-5 rounded-full bg-[#1C153A] border border-violet-400/30 hover:border-fuchsia-400 text-xs font-semibold text-violet-100 inline-flex items-center gap-2 transition-colors"
                >
                  <Phone className="w-3.5 h-3.5 text-cyan-300" />
                  <span>Guest Studio Mode</span>
                </button>
              </div>

              <p className="text-center text-xs text-violet-300/70">
                {authTab === 'login' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => setAuthTab(authTab === 'login' ? 'signup' : 'login')}
                  className="text-cyan-300 hover:text-cyan-200 font-semibold"
                >
                  {authTab === 'login' ? 'Sign Up' : 'Login'}
                </button>
              </p>
            </>
          )}

          <div className="pt-3 border-t border-violet-400/15 flex items-start gap-2.5 text-[11px] text-violet-300/65">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              Firebase Cloud Auth & Firestore sync. All Gemini AI keys remain strictly server-side.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
