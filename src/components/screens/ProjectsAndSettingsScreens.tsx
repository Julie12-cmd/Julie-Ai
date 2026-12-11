import React, { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Coins,
  Copy,
  CopyPlus,
  FolderOpen,
  Globe,
  HardDrive,
  HelpCircle,
  Info,
  Loader2,
  Play,
  Plus,
  Search,
  Smartphone,
  Terminal,
  Trash2,
} from 'lucide-react';
import type { StudioProject, UserProfileData } from '../../types/studio';
import {
  getBackendBaseUrl,
  setBackendBaseUrl,
  studioApi,
  testBackendConnection,
} from '../../lib/apiClient';
import { formatDurationCompact, getStyleMeta, getTotalDurationSec } from '../../utils/studioLogic';
import { PWAInstallButton } from '../PWAInstallButton';

interface ProjectsProps {
  projects: StudioProject[];
  onCreateNew: () => void;
  onResumeProject: (project: StudioProject) => void;
  onOpenEditor: (project: StudioProject) => void;
  onDuplicateProject: (project: StudioProject) => void;
  onDeleteProject: (projectId: string) => void;
}

export const MyProjectsScreen: React.FC<ProjectsProps> = ({
  projects,
  onCreateNew,
  onResumeProject,
  onOpenEditor,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'videos' | 'draft'>('all');

  const videosCount = projects.filter((p) => p.status === 'ready' || p.status === 'exported').length;
  const draftsCount = projects.filter((p) => p.status === 'draft').length;

  const filtered = projects.filter((p) => {
    const matchesSearch =
      !search.trim() ||
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.rawStory.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'videos' && (p.status === 'ready' || p.status === 'exported')) ||
      (statusFilter === 'draft' && p.status === 'draft');
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header matching Reference Screen 11: My Projects */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">My Projects</h1>
          <p className="text-xs sm:text-sm text-violet-300/75 mt-0.5">
            Resume unfinished drafts, duplicate stories, or export completed 9:16 shorts.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="studio-gradient-btn min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Vibrant Segmented Filter Pills matching Reference Screen 11: All (N) | Videos (N) | Drafts (N) */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-full studio-card">
          {(
            [
              { id: 'all', label: `All (${projects.length})` },
              { id: 'videos', label: `Videos (${videosCount})` },
              { id: 'draft', label: `Drafts (${draftsCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                statusFilter === tab.id
                  ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow-md shadow-purple-900/50'
                  : 'text-violet-300/80 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-violet-300/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Search projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full min-h-[44px] rounded-full studio-card pl-10 pr-4 text-sm text-white placeholder:text-violet-300/45 focus:outline-none focus:border-fuchsia-400"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl studio-card p-10 text-center space-y-3">
          <FolderOpen className="w-8 h-8 text-violet-400 mx-auto" />
          <p className="text-sm font-semibold text-white">No matching projects</p>
          <p className="text-xs text-violet-300/75">
            Adjust your filter or create a brand new short video.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((project) => {
            const styleMeta = getStyleMeta(project.visualStyle);
            const dur = getTotalDurationSec(
              project.scenes,
              project.includeIntro,
              project.includeOutro
            );
            return (
              <article
                key={project.id}
                className="rounded-2xl studio-card p-3.5 sm:p-4 flex items-center gap-4 hover:border-violet-400/45 transition-colors"
              >
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#0D0922] border border-violet-400/25 shrink-0">
                  <img
                    src={project.thumbnailUrl || styleMeta.previewImage}
                    alt={`${project.title} preview`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <h2 className="text-base font-bold text-white truncate">{project.title}</h2>
                    <p className="text-xs text-violet-300/75 font-mono-tabular mt-0.5">
                      {project.language === 'hi' ? 'Hindi' : 'English'} · {styleMeta.name} ·{' '}
                      {formatDurationCompact(dur)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onResumeProject(project)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-violet-600/30 border border-violet-400/35 text-violet-100 hover:bg-violet-600/45 text-xs font-semibold whitespace-nowrap"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEditor(project)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#0D0922] border border-violet-400/25 text-violet-100 hover:border-cyan-400/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Editor</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateProject(project)}
                      aria-label={`Duplicate ${project.title}`}
                      className="min-w-[36px] min-h-[36px] rounded-full bg-[#0D0922] border border-violet-400/20 text-violet-200 hover:text-white flex items-center justify-center"
                    >
                      <CopyPlus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(project.id)}
                      aria-label={`Delete ${project.title}`}
                      className="min-w-[36px] min-h-[36px] rounded-full bg-[#0D0922] border border-violet-400/20 text-violet-300 hover:text-rose-400 hover:border-rose-400/35 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface SettingsProps {
  profile: UserProfileData | null;
  creditsRemaining: number;
  onGoToAuth: () => void;
  onSignOut: () => Promise<void>;
}

const ANDROID_APK_GUIDE = `# Included CI/CD Workflow: .github/workflows/build-android-apk.yml
# Automatically builds Julie-Ai.apk & publishes a GitHub Release on push!

# 1. Push or Export this project to GitHub (main branch)
git init && git add . && git commit -m "Julie Ai Android APK"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main

# 2. Download & Launch APK on Android
# Open GitHub -> Actions -> "Build & Release Julie Ai Android APK" (auto-runs on push)
# Then open GitHub -> Releases -> tap Julie-Ai.apk on your phone to install!

# 3. Optional: Enable Signed Production Release APK (GitHub Repo -> Settings -> Secrets)
keytool -genkey -v -keystore release-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
base64 -w 0 release-keystore.jks
# Add GitHub Secrets: ANDROID_KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD`;

export const SettingsScreen: React.FC<SettingsProps> = ({
  profile,
  creditsRemaining,
  onGoToAuth,
  onSignOut,
}) => {
  const [providerInfo, setProviderInfo] = useState<{
    geminiConfigured: boolean;
    providers: Record<string, { id: string; label: string; tier: string; active: boolean }>;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [backendUrlInput, setBackendUrlInput] = useState(() => getBackendBaseUrl());
  const [backendTesting, setBackendTesting] = useState(false);
  const [backendStatus, setBackendStatus] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const loadProviders = () => {
    void studioApi
      .getProviders()
      .then((res) =>
        setProviderInfo({ geminiConfigured: res.geminiConfigured, providers: res.providers })
      )
      .catch(() => setProviderInfo(null));
  };

  useEffect(() => {
    loadProviders();
  }, []);

  const handleSaveBackendUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (backendTesting) return;
    const trimmed = backendUrlInput.trim();
    if (!trimmed) {
      setBackendBaseUrl('');
      setBackendStatus({
        tone: 'warning',
        text: 'Cleared custom Cloud Backend URL. Using default same-origin server.',
      });
      loadProviders();
      return;
    }

    setBackendTesting(true);
    setBackendStatus(null);
    const check = await testBackendConnection(trimmed);
    setBackendTesting(false);

    if (!check.ok) {
      setBackendStatus({
        tone: 'error',
        text: check.error || 'Could not reach that backend server URL.',
      });
      return;
    }

    setBackendBaseUrl(check.url);
    setBackendUrlInput(check.url);
    if (check.providers) {
      setProviderInfo({ geminiConfigured: check.geminiConfigured, providers: check.providers });
    } else {
      loadProviders();
    }

    setBackendStatus(
      check.geminiConfigured
        ? { tone: 'success', text: 'Connected — Gemini AI & FFmpeg Ready.' }
        : {
            tone: 'warning',
            text: 'Connected to server, but GEMINI_API_KEY is not configured in Cloud Run environment variables.',
          }
    );
  };

  const handleCopyGuide = async () => {
    try {
      await navigator.clipboard.writeText(ANDROID_APK_GUIDE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Settings</h1>
        {profile ? (
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[40px] px-4 py-2 rounded-full studio-card text-xs font-semibold text-violet-100 hover:border-rose-400/40"
          >
            Sign out
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoToAuth}
            className="studio-gradient-btn min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold text-white"
          >
            Sign in with Google
          </button>
        )}
      </div>

      {/* Top Grid: Profile & Preferences + Modular AI Provider Architecture */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: User Profile Card + Settings Menu */}
        <section className="lg:col-span-6 rounded-3xl studio-card p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-fuchsia-500 to-indigo-600 border-2 border-violet-300/40 flex items-center justify-center text-lg font-bold text-white shrink-0">
              {(profile?.displayName || 'Creator').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-white truncate">
                {profile ? profile.displayName : 'Local Studio Creator'}
              </h2>
              <p className="text-xs text-violet-300/75 truncate">
                {profile ? `${profile.email} · ${profile.role}` : 'Local & Cloud Ready'}
              </p>
            </div>
          </div>

          {/* Settings Row List */}
          <div className="divide-y divide-violet-400/15 border-t border-violet-400/15 pt-1">
            {[
              {
                icon: <Coins className="w-4 h-4 text-amber-300" />,
                label: 'AI Credits',
                value: `${creditsRemaining} Credits`,
              },
              {
                icon: <Globe className="w-4 h-4 text-cyan-300" />,
                label: 'Language',
                value: 'English / हिन्दी',
              },
              {
                icon: <Bell className="w-4 h-4 text-fuchsia-300" />,
                label: 'Render Notifications',
                value: 'Enabled',
              },
              {
                icon: <HardDrive className="w-4 h-4 text-violet-300" />,
                label: 'Temp Media Cleanup',
                value: 'Automatic',
              },
              {
                icon: <HelpCircle className="w-4 h-4 text-cyan-300" />,
                label: 'Help & Support',
                value: 'Docs Ready',
              },
              {
                icon: <Info className="w-4 h-4 text-violet-300" />,
                label: 'About Julie Ai',
                value: 'v1.0 Android APK',
              },
            ].map((row) => (
              <div
                key={row.label}
                className="py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <span className="inline-flex items-center gap-3 text-white font-medium">
                  {row.icon}
                  <span>{row.label}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-violet-300/80 font-mono-tabular text-xs">
                  <span>{row.value}</span>
                  <ChevronRight className="w-4 h-4 text-violet-400/60" />
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Right: Modular AI Providers */}
        <section className="lg:col-span-6 rounded-3xl studio-card p-6 space-y-4">
          <div>
            <h2 className="text-base font-bold text-white">Modular AI Provider Architecture</h2>
            <p className="text-xs text-violet-300/75 mt-0.5">
              All AI keys remain strictly server-side so providers can be swapped without rebuilding the app.
            </p>
          </div>

          <div className="divide-y divide-violet-400/15 border-t border-violet-400/15">
            {providerInfo ? (
              Object.entries(providerInfo.providers).map(([key, item]) => (
                <div key={key} className="py-3 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-white uppercase tracking-wide">{key}</p>
                    <p
                      className={`font-mono-tabular shrink-0 ${
                        item.tier === 'paid_required'
                          ? 'text-violet-300/80'
                          : item.active
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {item.tier === 'paid_required'
                        ? 'Optional model'
                        : item.active
                          ? 'Connected on server'
                          : 'Not configured'}
                    </p>
                  </div>
                  <p className="text-violet-300/75">{item.label}</p>
                  <p className="text-[11px] font-mono-tabular text-violet-200/85 break-all">
                    {item.id}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-3 text-xs text-violet-300/75">
                {getBackendBaseUrl()
                  ? 'Could not reach the configured backend URL. Verify the server is running.'
                  : 'Connect your deployed Julie Ai Cloud Backend URL below to enable server-side AI & FFmpeg export from the APK.'}
              </p>
            )}
          </div>

          <form onSubmit={handleSaveBackendUrl} className="pt-3 border-t border-violet-400/15 space-y-2.5">
            <label htmlFor="julie-backend-url" className="block text-xs font-semibold text-violet-100">
              Cloud Backend URL (for Android APK)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="julie-backend-url"
                type="url"
                value={backendUrlInput}
                onChange={(e) => {
                  setBackendUrlInput(e.target.value);
                  if (backendStatus) setBackendStatus(null);
                }}
                placeholder="https://ai-shorts-studio-7529-xxxx.asia-east1.run.app"
                className="flex-1 min-h-[42px] rounded-xl bg-[#090517] border border-violet-400/25 px-3 text-xs text-white placeholder:text-violet-300/45 focus:outline-none focus:border-fuchsia-400"
              />
              <button
                type="submit"
                disabled={backendTesting}
                className="min-h-[42px] px-4 rounded-xl bg-violet-600/35 border border-violet-400/35 hover:bg-violet-600/50 text-xs font-semibold text-white whitespace-nowrap inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {backendTesting && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />}
                <span>{backendTesting ? 'Testing...' : 'Save & Test'}</span>
              </button>
            </div>
            {backendStatus && (
              <p
                role="status"
                className={`text-xs leading-relaxed ${
                  backendStatus.tone === 'success'
                    ? 'text-emerald-300'
                    : backendStatus.tone === 'warning'
                      ? 'text-amber-300'
                      : 'text-rose-300'
                }`}
              >
                {backendStatus.text}
              </p>
            )}
            <p className="text-[11px] text-violet-300/65 leading-relaxed">
              Tip: Add your Cloud Run URL as GitHub Repo Variable <span className="font-mono-tabular text-violet-200">API_URL</span> so future <span className="font-mono-tabular text-violet-200">Julie-Ai.apk</span> builds connect automatically.
            </p>
          </form>
        </section>
      </div>

      {/* Android Installable App + Flutter APK Deployment */}
      <section className="rounded-3xl studio-card p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-white inline-flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-cyan-300" />
              <span>GitHub Actions Android APK & PWA Install</span>
            </h2>
            <p className="text-xs text-violet-300/75 max-w-xl">
              Install immediately as a standalone Android PWA, or push this repo to GitHub to automatically compile and publish an installable Android APK via GitHub Actions.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="rounded-2xl bg-[#090517] border border-violet-400/20 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-fuchsia-300" />
              <span>GitHub Actions APK Build & Release Commands</span>
            </span>
            <button
              type="button"
              onClick={handleCopyGuide}
              className="min-h-[34px] px-3 py-1 rounded-full bg-violet-600/25 hover:bg-violet-600/40 text-xs text-white inline-flex items-center gap-1.5"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy commands'}</span>
            </button>
          </div>
          <pre className="text-[11px] leading-relaxed text-violet-200/85 font-mono-tabular overflow-x-auto whitespace-pre">
            {ANDROID_APK_GUIDE}
          </pre>
        </div>
      </section>
    </div>
  );
};
