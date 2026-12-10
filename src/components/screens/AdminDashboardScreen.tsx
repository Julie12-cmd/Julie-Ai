import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  HardDrive,
  RefreshCw,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import type {
  GenerationLogEntry,
  ProviderConfigData,
  RenderJobStatus,
  UserProfileData,
} from '../../types/studio';
import { studioApi } from '../../lib/apiClient';
import {
  loadAdminData,
  saveAdminProviderConfig,
  updateUserProfilePrefs,
} from '../../lib/firestoreStore';

interface AdminDashboardProps {
  profile: UserProfileData | null;
  localLogs: GenerationLogEntry[];
}

export const AdminDashboardScreen: React.FC<AdminDashboardProps> = ({ profile, localLogs }) => {
  const [users, setUsers] = useState<UserProfileData[]>([]);
  const [logs, setLogs] = useState<GenerationLogEntry[]>(localLogs);
  const [storage, setStorage] = useState<{
    mediaFiles: number;
    renderFiles: number;
    totalBytes: number;
    mediaDir: string;
  } | null>(null);
  const [recentJobs, setRecentJobs] = useState<RenderJobStatus[]>([]);
  const [config, setConfig] = useState<Omit<ProviderConfigData, 'id' | 'updatedBy' | 'updatedAt'>>({
    llmProvider: 'gemini-4-hydrogen',
    imageProvider: 'gemini-3.1-flash-lite-image',
    videoProvider: 'ffmpeg-ken-burns + gemini-omni-1.2-flash',
    ttsProvider: 'gemini-3.8-flash-lite-tts',
    musicProvider: 'studio-synth + lyria-3-clip-preview',
    defaultCreditsForNewUsers: 100,
    maxScenesPerShort: 6,
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const refreshAll = async () => {
    setLoading(true);
    try {
      const storageRes = await studioApi.getStorageStats();
      setStorage(storageRes.storage);
      setRecentJobs(storageRes.recentJobs);

      if (isAdmin) {
        const adminData = await loadAdminData();
        setUsers(adminData.users);
        setLogs(adminData.logs.length > 0 ? adminData.logs : localLogs);
        if (adminData.config) {
          setConfig({
            llmProvider: adminData.config.llmProvider,
            imageProvider: adminData.config.imageProvider,
            videoProvider: adminData.config.videoProvider,
            ttsProvider: adminData.config.ttsProvider,
            musicProvider: adminData.config.musicProvider,
            defaultCreditsForNewUsers: adminData.config.defaultCreditsForNewUsers,
            maxScenesPerShort: adminData.config.maxScenesPerShort,
          });
        }
      } else {
        setLogs(localLogs);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to load admin telemetry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshAll();
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      setLogs(localLogs);
    }
  }, [isAdmin, localLogs]);

  const handleAdjustCredits = async (targetUser: UserProfileData, delta: number) => {
    if (!isAdmin) return;
    const nextCredits = Math.max(0, targetUser.credits + delta);
    try {
      await updateUserProfilePrefs(targetUser.uid, { credits: nextCredits });
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, credits: nextCredits } : u))
      );
      setStatusMsg(`Updated ${targetUser.displayName}'s credits to ${nextCredits}.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Credit update failed.');
    }
  };

  const handleSaveProviderConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !profile) {
      setStatusMsg('Sign in with the verified Admin account to persist provider configuration to Firestore.');
      return;
    }
    try {
      await saveAdminProviderConfig(config, profile.uid);
      setStatusMsg('AI provider configuration saved to Firestore.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not save provider configuration.');
    }
  };

  const handleCleanupStorage = async () => {
    try {
      const res = await studioApi.cleanupStorage();
      setStorage(res.storage);
      setStatusMsg(`Temp cleanup complete — removed ${res.deletedFiles} expired file(s).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Storage cleanup failed.');
    }
  };

  const totalCalls = logs.length;
  const failures = logs.filter((l) => l.status !== 'success').length;
  const successRate =
    totalCalls > 0 ? Math.round(((totalCalls - failures) / totalCalls) * 100) : 100;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-indigo-400 inline-flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Operations Console</span>
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
            Admin Dashboard
          </h1>
          <p className="text-sm text-slate-400">
            Monitor users, credit balances, AI API usage, failure logs, provider routing, and temporary render storage.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-white/10 bg-[#141826] hover:bg-white/5 text-xs font-medium text-white inline-flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {!isAdmin && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 flex items-start gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Viewing local session diagnostics. Sign in via Google with your verified admin account to manage all Firestore users, grant credits, and persist global AI provider config.
          </span>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#150F2C] border border-violet-400/20 p-5">
          <p className="text-xs text-slate-400">Registered Users</p>
          <p className="text-2xl font-bold text-white font-mono-tabular mt-1.5">
            {users.length || (profile ? 1 : 0)}
          </p>
        </div>
        <div className="rounded-xl bg-[#150F2C] border border-violet-400/20 p-5">
          <p className="text-xs text-slate-400">AI API Calls Logged</p>
          <p className="text-2xl font-bold text-white font-mono-tabular mt-1.5">{totalCalls}</p>
        </div>
        <div className="rounded-xl bg-[#150F2C] border border-violet-400/20 p-5">
          <p className="text-xs text-slate-400">Pipeline Success Rate</p>
          <p className="text-2xl font-bold text-white font-mono-tabular mt-1.5">{successRate}%</p>
        </div>
        <div className="rounded-xl bg-[#150F2C] border border-violet-400/20 p-5">
          <p className="text-xs text-slate-400">Temp Render Storage</p>
          <p className="text-2xl font-bold text-white font-mono-tabular mt-1.5">
            {storage ? `${(storage.totalBytes / (1024 * 1024)).toFixed(2)} MB` : '0.00 MB'}
          </p>
        </div>
      </section>

      {/* User & Credit Management */}
      <section className="rounded-2xl bg-[#150F2C] border border-violet-400/20 overflow-hidden">
        <div className="p-5 border-b border-white/8 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">User & Credit Management</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Grant or adjust creator generation credits directly in Firestore.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0E111B] text-slate-400 border-b border-white/8">
              <tr>
                <th className="py-3 px-4 font-medium">User</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium text-right">Videos</th>
                <th className="py-3 px-4 font-medium text-right">Credits</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-slate-500">
                    {isAdmin
                      ? 'No registered users found yet.'
                      : 'Sign in with admin account to list Firestore users.'}
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.uid} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4">
                      <p className="font-medium text-white">{u.displayName}</p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-300">{u.role}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-200">
                      {u.totalVideosGenerated}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-white">
                      {u.credits}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAdjustCredits(u, 50)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/30 font-mono-tabular"
                        >
                          +50
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustCredits(u, -25)}
                          className="px-2.5 py-1 rounded-lg border border-white/10 text-slate-300 hover:bg-white/5 font-mono-tabular"
                        >
                          -25
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modular AI Provider Configuration + Storage Monitoring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSaveProviderConfig}
          className="lg:col-span-7 rounded-2xl bg-[#150F2C] border border-violet-400/20 p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-white">AI Provider Routing Config</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Swap AI model adapters without rebuilding client binaries.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                ['llmProvider', 'Story & Script LLM'],
                ['imageProvider', 'Scene Image Generator'],
                ['videoProvider', 'Image-to-Video Engine'],
                ['ttsProvider', 'Voiceover TTS Engine'],
                ['musicProvider', 'Music Soundtrack Engine'],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="space-y-1">
                <label htmlFor={`cfg-${field}`} className="block text-xs text-slate-400">
                  {label}
                </label>
                <input
                  id={`cfg-${field}`}
                  type="text"
                  value={config[field]}
                  onChange={(e) => setConfig((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="w-full min-h-[40px] rounded-xl bg-[#0E111B] border border-white/10 px-3 text-xs font-mono-tabular text-white"
                />
              </div>
            ))}

            <div className="space-y-1">
              <label htmlFor="cfg-credits" className="block text-xs text-slate-400">
                Default New-User Credits
              </label>
              <input
                id="cfg-credits"
                type="number"
                min={0}
                max={10000}
                value={config.defaultCreditsForNewUsers}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    defaultCreditsForNewUsers: Number(e.target.value),
                  }))
                }
                className="w-full min-h-[40px] rounded-xl bg-[#0E111B] border border-white/10 px-3 text-xs font-mono-tabular text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            className="studio-gradient-btn min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save Provider Configuration</span>
          </button>
        </form>

        <section className="lg:col-span-5 rounded-2xl bg-[#150F2C] border border-violet-400/20 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white inline-flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-indigo-400" />
              <span>Storage & Render Queue</span>
            </h2>
            <button
              type="button"
              onClick={handleCleanupStorage}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/10 text-xs text-slate-200 hover:bg-white/5 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clean Temp</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs font-mono-tabular">
            <div className="rounded-xl bg-[#0E111B] border border-white/6 p-3">
              <p className="text-slate-400">Media Assets</p>
              <p className="text-lg font-bold text-white mt-0.5">{storage?.mediaFiles ?? 0}</p>
            </div>
            <div className="rounded-xl bg-[#0E111B] border border-white/6 p-3">
              <p className="text-slate-400">Active Work Dirs</p>
              <p className="text-lg font-bold text-white mt-0.5">{storage?.renderFiles ?? 0}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-400">Recent FFmpeg Background Jobs</p>
            {recentJobs.length === 0 ? (
              <p className="text-xs text-slate-500">No MP4 render jobs recorded in this session.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {recentJobs.slice(0, 5).map((job) => (
                  <li
                    key={job.jobId}
                    className="rounded-lg bg-[#0E111B] border border-white/6 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="font-mono-tabular text-slate-300 truncate">{job.jobId}</span>
                    <span className="font-mono-tabular text-slate-400 capitalize">
                      {job.stage} · {job.progress}%
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Generation & Failure Logs */}
      <section className="rounded-2xl bg-[#150F2C] border border-violet-400/20 overflow-hidden">
        <div className="p-5 border-b border-white/8">
          <h2 className="text-base font-semibold text-white">API Usage & Failure Logs</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time audit of AI story analysis, vision, TTS, image/video, and unavailable provider responses.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0E111B] text-slate-400 border-b border-white/8">
              <tr>
                <th className="py-3 px-4 font-medium">Stage</th>
                <th className="py-3 px-4 font-medium">Provider</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Latency</th>
                <th className="py-3 px-4 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-slate-500">
                    No AI generation events recorded yet. Run a story analysis or voiceover synthesis to populate live telemetry.
                  </td>
                </tr>
              ) : (
                logs.slice(0, 20).map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-medium text-white">{log.stage}</td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-300">{log.provider}</td>
                    <td className="py-3 px-4">
                      <span
                        className={
                          log.status === 'success'
                            ? 'text-emerald-400 font-medium'
                            : log.status === 'billing_required'
                              ? 'text-amber-300 font-medium'
                              : 'text-rose-400 font-medium'
                        }
                      >
                        {log.status === 'billing_required' ? 'unavailable' : log.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-slate-400">
                      {log.durationMs} ms
                    </td>
                    <td className="py-3 px-4 text-slate-400 max-w-xs truncate">
                      {log.errorMessage || 'OK'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
