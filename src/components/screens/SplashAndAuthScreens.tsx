import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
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
import { validateAuthInput } from '../../utils/authLogic';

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
        <span className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
          <img
            src="/assets/aistudio/Julie_Ai_Neon_Creator_Icon_b733d854.png"
            alt="Julie Ai icon"
            className="w-8 h-8 rounded-xl object-cover border border-fuchsia-400/40 shadow-md shadow-purple-900/60"
          />
          <span>
            Julie <span className="studio-brand-accent">Ai</span>
          </span>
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
        {/* Julie Ai Brand App Icon Emblem */}
        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute w-48 h-48 rounded-full blur-3xl opacity-65"
            style={{
              background:
                'radial-gradient(circle, rgba(217,70,239,0.75) 0%, rgba(56,189,248,0.55) 60%, transparent 100%)',
            }}
          />
          <div className="relative w-36 h-36 sm:w-40 sm:h-40 rounded-[32px] overflow-hidden border-2 border-fuchsia-300/45 shadow-2xl shadow-purple-900/80 bg-[#090517]">
            <img
              src="/assets/aistudio/Julie_Ai_Neon_Creator_Icon_b733d854.png"
              alt="Julie Ai app icon"
              className="w-full h-full object-cover"
            />
          </div>
          <Sparkles className="w-5 h-5 text-amber-300 absolute -top-2 -right-2" aria-hidden="true" />
        </div>

        <div className="space-y-3 max-w-xl">
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
            <span className="text-white">Julie</span>{' '}
            <span className="studio-brand-accent">Ai</span>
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
  onEmailAuth: (mode: 'login' | 'signup', email: string, password: string) => Promise<void>;
  onClearAuthError: () => void;
  onContinuePreview: () => void;
  onSignOut: () => Promise<void>;
}

const GUEST_MODE_DISABLED =
  ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_DISABLE_GUEST_MODE || '')
    .toLowerCase() === 'true';

export const AuthScreen: React.FC<AuthProps> = ({
  profile,
  authLoading,
  authError,
  onGoogleSignIn,
  onEmailAuth,
  onClearAuthError,
  onContinuePreview,
  onSignOut,
}) => {
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading) return;
    setValidationError(null);
    onClearAuthError();

    const check = validateAuthInput(email, password, authTab);
    if (!check.valid) {
      setValidationError(check.error || 'Please check your email and password.');
      return;
    }

    await onEmailAuth(authTab, check.email, check.password);
  };

  const activeError = validationError || authError;

  return (
    <div className="min-h-screen studio-aurora-bg text-[#F8F7FF] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-3xl studio-card overflow-hidden shadow-2xl shadow-purple-950/60">
        {/* Top Glowing Banner */}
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
                Create, Generate &amp; Share Amazing Videos
              </p>
            </div>
            <img
              src="/assets/aistudio/Julie_Ai_Neon_Creator_Icon_b733d854.png"
              alt="Julie Ai"
              className="w-12 h-12 rounded-2xl object-cover border border-fuchsia-300/40 shrink-0 shadow-lg shadow-fuchsia-900/40"
            />
          </div>
        </div>

        <div className="p-7 pt-5 space-y-5">
          {activeError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-100 leading-relaxed"
            >
              {activeError}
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
                disabled={authLoading}
                className="w-full min-h-[44px] rounded-full border border-violet-400/25 text-violet-200 hover:bg-white/5 text-sm font-medium transition-colors disabled:opacity-60"
              >
                Logout
              </button>
            </div>
          ) : (
            <>
              {/* Segmented Pill Toggle: Login | Sign Up */}
              <div className="grid grid-cols-2 p-1 rounded-full bg-[#0C0820] border border-violet-400/20">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => {
                    setAuthTab('login');
                    setValidationError(null);
                    onClearAuthError();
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
                  disabled={authLoading}
                  onClick={() => {
                    setAuthTab('signup');
                    setValidationError(null);
                    onClearAuthError();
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

              <form onSubmit={handleFormSubmit} noValidate className="space-y-3.5">
                <div className="relative">
                  <Mail className="w-4 h-4 text-violet-300/70 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    autoComplete="email"
                    aria-label="Email Address"
                    disabled={authLoading}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="Email Address"
                    className="w-full min-h-[48px] rounded-2xl bg-[#0D0922] border border-violet-400/22 pl-11 pr-4 text-sm text-white placeholder:text-violet-300/45 focus:outline-none focus:border-fuchsia-400 disabled:opacity-60"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-violet-300/70 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                    aria-label="Password"
                    disabled={authLoading}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder={
                      authTab === 'signup' ? 'Password (min 6 chars, letter & number)' : 'Password'
                    }
                    className="w-full min-h-[48px] rounded-2xl bg-[#0D0922] border border-violet-400/22 pl-11 pr-11 text-sm text-white placeholder:text-violet-300/45 focus:outline-none focus:border-fuchsia-400 disabled:opacity-60"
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
                  disabled={authLoading}
                  className="w-full min-h-[50px] rounded-full studio-gradient-btn text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {authLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{authTab === 'login' ? 'Signing in...' : 'Creating account...'}</span>
                    </>
                  ) : (
                    <>
                      <span>{authTab === 'login' ? 'Login' : 'Sign Up'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center gap-3 text-xs text-violet-300/60">
                <div className="h-px flex-1 bg-violet-400/20" />
                <span>or continue with</span>
                <div className="h-px flex-1 bg-violet-400/20" />
              </div>

              {/* Clearly labelled Continue with Google + Guest Studio Mode */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={authLoading}
                  className="w-full min-h-[48px] px-5 rounded-full bg-white text-[#120C2B] hover:bg-violet-50 font-semibold text-sm inline-flex items-center justify-center gap-3 transition-colors shadow-md shadow-purple-950/30 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {authLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-violet-700" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29a12 12 0 0 0 0 10.78l3.99-3.1z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1C6.23 6.87 8.88 4.76 12 4.76z"
                      />
                    </svg>
                  )}
                  <span>Continue with Google</span>
                </button>

                {!GUEST_MODE_DISABLED && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={onContinuePreview}
                      disabled={authLoading}
                      className="w-full min-h-[44px] px-5 rounded-full bg-[#1C153A] border border-violet-400/30 hover:border-fuchsia-400 text-xs sm:text-sm font-semibold text-violet-100 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      <Phone className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Guest Studio Mode</span>
                    </button>
                    <p className="text-center text-[11px] text-violet-300/70">
                      Guest mode saves projects locally on this device. Sign in to enable Firebase cloud sync.
                    </p>
                  </div>
                )}
              </div>

              <p className="text-center text-xs text-violet-300/70">
                {authTab === 'login' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => {
                    setAuthTab(authTab === 'login' ? 'signup' : 'login');
                    setValidationError(null);
                    onClearAuthError();
                  }}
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
              Firebase Cloud Auth &amp; Firestore sync. All Gemini AI keys remain strictly server-side.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
