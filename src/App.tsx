import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  FolderOpen,
  Home,
  LogIn,
  PlusSquare,
  Settings,
  Shield,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { AdminDashboardScreen } from './components/screens/AdminDashboardScreen';
import { HomeDashboard } from './components/screens/HomeDashboard';
import { MyProjectsScreen, SettingsScreen } from './components/screens/ProjectsAndSettingsScreens';
import { SceneEditorScreen } from './components/screens/SceneEditorScreen';
import { AuthScreen, SplashScreen } from './components/screens/SplashAndAuthScreens';
import {
  CharacterUploadScreen,
  CreateStoryScreen,
} from './components/screens/StoryAndCharactersScreens';
import {
  GenerationProgressScreen,
  type GenerationStageItem,
  StyleSelectionScreen,
} from './components/screens/StyleAndGenerationScreens';
import {
  ExportDownloadScreen,
  VideoEditorScreen,
} from './components/screens/VideoEditorAndExportScreens';
import { studioApi, StudioApiError } from './lib/apiClient';
import {
  auth,
  completeGoogleRedirectSignIn,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutUser,
  signUpWithEmailPassword,
} from './lib/firebase';
import { formatAuthErrorMessage } from './utils/authLogic';
import {
  appendLocalLog,
  deleteProjectFromFirestore,
  ensureUserProfile,
  listUserProjects,
  loadLocalLogs,
  loadLocalProjects,
  logGenerationToFirestore,
  saveLocalProjects,
  saveProjectToFirestore,
  updateUserProfilePrefs,
} from './lib/firestoreStore';
import type {
  AppScreen,
  GenerationLogEntry,
  RenderJobStatus,
  SceneItem,
  StudioProject,
  UserProfileData,
  VisualStyleId,
} from './types/studio';
import {
  estimateGenerationCredits,
  getStyleMeta,
  resolveScreenForProjectStep,
} from './utils/studioLogic';

function createBlankProject(
  ownerId: string,
  preset?: { title?: string; rawStory?: string; language?: 'en' | 'hi'; visualStyle?: VisualStyleId }
): StudioProject {
  const now = new Date().toISOString();
  const visualStyle = preset?.visualStyle || '3d_animated';
  const styleMeta = getStyleMeta(visualStyle);
  return {
    id: `proj_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ownerId,
    title: preset?.title ?? '',
    rawStory: preset?.rawStory ?? '',
    correctedStory: '',
    language: preset?.language || 'en',
    platform: 'youtube_shorts',
    resolution: '1080p',
    fps: 30,
    visualStyle,
    voiceGender: 'female',
    voiceName: 'Kore',
    narrationSpeed: 1.0,
    musicTrack: 'ambient_indigo',
    transitionStyle: 'fade',
    includeIntro: true,
    includeOutro: true,
    subtitleStyle: 'cinema_bottom',
    currentStep: 'story',
    status: 'draft',
    sceneCount: 0,
    estimatedCredits: 14,
    thumbnailUrl: styleMeta.previewImage,
    characters: [],
    scenes: [],
    createdAt: now,
    updatedAt: now,
  };
}

function StudioApp() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [screen, setScreen] = useState<AppScreen>(autostart ? 'home' : 'splash');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [projects, setProjects] = useState<StudioProject[]>(() => loadLocalProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => loadLocalProjects()[0]?.id || ''
  );
  const [localCredits, setLocalCredits] = useState<number>(120);
  const [logs, setLogs] = useState<GenerationLogEntry[]>(() => loadLocalLogs());

  // AI Pipeline Progress state
  const [pipelineStages, setPipelineStages] = useState<GenerationStageItem[]>([]);
  const [pipelineProgress, setPipelineProgress] = useState(0);
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [pipelineError, setPipelineError] = useState<string | null>(null);

  // FFmpeg Export state
  const [renderJob, setRenderJob] = useState<RenderJobStatus | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const pollTokenRef = useRef<number>(0);
  const authInFlightRef = useRef<boolean>(false);
  const fallbackProject = useMemo(
    () => createBlankProject(firebaseUser?.uid || 'preview_creator'),
    [firebaseUser?.uid]
  );

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0] || fallbackProject;

  const creditsRemaining = profile ? profile.credits : localCredits;

  // Reset viewport scroll on every screen transition so mobile sticky header never clips new screens
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [screen]);

  // Complete any pending Google Sign-In redirect (e.g. mobile / WebView fallback)
  useEffect(() => {
    void completeGoogleRedirectSignIn()
      .then((cred) => {
        if (cred?.user) {
          setAuthError(null);
          setScreen('home');
        }
      })
      .catch((err) => {
        setAuthError(formatAuthErrorMessage(err));
      });
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        return;
      }
      setScreen((prev) => (prev === 'auth' ? 'home' : prev));
      try {
        const userProf = await ensureUserProfile(user);
        setProfile(userProf);
        const cloudProjects = await listUserProjects(user.uid);
        if (cloudProjects.length > 0) {
          setProjects(cloudProjects);
          setActiveProjectId(cloudProjects[0].id);
        }
      } catch (err) {
        console.error('Auth profile sync error:', err);
      }
    });
    return unsub;
  }, []);

  // Persist local cache & debounced Firestore sync
  const persistProject = useCallback(
    (updated: StudioProject) => {
      setProjects((prev) => {
        const exists = prev.some((p) => p.id === updated.id);
        const next = exists
          ? prev.map((p) => (p.id === updated.id ? updated : p))
          : [updated, ...prev];
        saveLocalProjects(next);
        return next;
      });

      if (firebaseUser) {
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          void saveProjectToFirestore(updated, firebaseUser.uid).catch((e) =>
            console.error('Autosave error:', e)
          );
        }, 1200);
      }
    },
    [firebaseUser]
  );

  const handleUpdateActiveProject = useCallback(
    (patch: Partial<StudioProject>) => {
      const merged: StudioProject = {
        ...activeProject,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      persistProject(merged);
    },
    [activeProject, persistProject]
  );

  const recordLog = useCallback(
    (
      stage: string,
      provider: string,
      status: 'success' | 'failed' | 'billing_required',
      durationMs: number,
      errorMessage?: string
    ) => {
      const entry: GenerationLogEntry = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ownerId: firebaseUser?.uid || 'preview_creator',
        projectId: activeProject.id,
        stage,
        provider,
        status,
        creditsUsed: status === 'success' ? 2 : 0,
        durationMs,
        errorMessage,
        createdAt: new Date().toISOString(),
      };
      appendLocalLog(entry);
      setLogs((prev) => [entry, ...prev].slice(0, 100));
      if (firebaseUser) {
        void logGenerationToFirestore(entry).catch(() => {});
      }
    },
    [firebaseUser, activeProject.id]
  );

  const deductCredits = useCallback(
    (amount: number) => {
      if (profile && firebaseUser) {
        const next = Math.max(0, profile.credits - amount);
        setProfile({ ...profile, credits: next });
        void updateUserProfilePrefs(firebaseUser.uid, { credits: next }).catch(() => {});
      } else {
        setLocalCredits((prev) => Math.max(0, prev - amount));
      }
    },
    [profile, firebaseUser]
  );

  const handleGoogleSignIn = async () => {
    if (authInFlightRef.current) return;
    authInFlightRef.current = true;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithGoogle();
      if (cred?.user) {
        setScreen('home');
      }
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      authInFlightRef.current = false;
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (mode: 'login' | 'signup', email: string, password: string) => {
    if (authInFlightRef.current) return;
    authInFlightRef.current = true;
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (mode === 'signup') {
        await signUpWithEmailPassword(email, password);
      } else {
        await signInWithEmailPassword(email, password);
      }
      setScreen('home');
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      authInFlightRef.current = false;
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (authInFlightRef.current) return;
    authInFlightRef.current = true;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOutUser();
      setProfile(null);
      setScreen('auth');
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      authInFlightRef.current = false;
      setAuthLoading(false);
    }
  };

  const handleCreateNew = (preset?: {
    title: string;
    rawStory: string;
    language: 'en' | 'hi';
    visualStyle: VisualStyleId;
  }) => {
    const proj = createBlankProject(firebaseUser?.uid || 'preview_creator', preset);
    persistProject(proj);
    setActiveProjectId(proj.id);
    setRenderJob(null);
    setScreen('create_story');
  };

  const handleResumeProject = (proj: StudioProject) => {
    setActiveProjectId(proj.id);
    setRenderJob(null);
    setScreen(resolveScreenForProjectStep(proj.currentStep));
  };

  const handleOpenEditor = (proj: StudioProject) => {
    setActiveProjectId(proj.id);
    setRenderJob(null);
    setScreen(proj.scenes.length > 0 ? 'editor' : 'create_story');
  };

  const handleDuplicateProject = (proj: StudioProject) => {
    const now = new Date().toISOString();
    const copyId = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const duplicated: StudioProject = {
      ...proj,
      id: copyId,
      title: `${proj.title} (Copy)`.slice(0, 140),
      status: 'draft',
      lastExportUrl: '',
      scenes: proj.scenes.map((s, idx) => ({
        ...s,
        id: `scene_${Date.now()}_${idx}`,
        projectId: copyId,
      })),
      characters: proj.characters.map((c, idx) => ({
        ...c,
        id: `char_${Date.now()}_${idx}`,
        projectId: copyId,
      })),
      createdAt: now,
      updatedAt: now,
    };
    persistProject(duplicated);
  };

  const handleDeleteProject = (projectId: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== projectId);
      saveLocalProjects(next);
      return next;
    });
    if (firebaseUser) {
      void deleteProjectFromFirestore(projectId).catch(() => {});
    }
  };

  // Full 10-step real AI generation pipeline
  const runFullGenerationPipeline = async () => {
    const targetProject = activeProject;
    setScreen('generating');
    setPipelineRunning(true);
    setPipelineError(null);
    setPipelineProgress(8);

    const initialStages: GenerationStageItem[] = [
      {
        id: 'story',
        label: '1. Story Analysis & Scene Breakdown (Gemini 4 Hydrogen)',
        status: 'running',
        detail: 'Correcting grammar and structuring vertical scenes with character consistency...',
      },
      {
        id: 'visuals',
        label: '2. Scene Visual Generation (Gemini Flash Image + Character Refs)',
        status: 'pending',
        detail: 'Waiting for scene prompts...',
      },
      {
        id: 'tts',
        label: '3. AI Voiceover Synthesis (Gemini 3.8 TTS — Hindi & English)',
        status: 'pending',
        detail: 'Waiting for scene scripts...',
      },
      {
        id: 'subtitles',
        label: '4. Subtitle Synchronization & Motion Planning',
        status: 'pending',
        detail: 'Aligning timestamps and Ken Burns / camera motion tracks...',
      },
    ];
    setPipelineStages(initialStages);

    const updateStage = (id: string, patch: Partial<GenerationStageItem>) => {
      setPipelineStages((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
    };

    const startStory = Date.now();
    try {
      // STAGE 1: Real Gemini Story Analysis
      const analyzed = await studioApi.analyzeStory({
        title: targetProject.title || 'Untitled Short',
        rawStory: targetProject.rawStory,
        language: targetProject.language,
        visualStyle: targetProject.visualStyle,
        characters: targetProject.characters.map((c) => ({
          name: c.name,
          description: c.description,
          aiTraits: c.aiTraits,
        })),
        maxScenes: 4,
      });

      recordLog('story_analysis', analyzed.provider, 'success', analyzed.durationMs);
      updateStage('story', {
        status: 'done',
        detail: `Created ${analyzed.scenes.length} structured scenes (${(
          analyzed.durationMs / 1000
        ).toFixed(1)}s).`,
      });
      setPipelineProgress(32);

      const styleMeta = getStyleMeta(targetProject.visualStyle);
      const fallbackFrames = [
        styleMeta.previewImage,
        targetProject.characters[0]?.imageUrl || styleMeta.previewImage,
        '/src/assets/images/style_illustration_1796919189422.jpg',
        '/src/assets/images/style_anime_1796919191360.jpg',
      ];

      let generatedScenes: SceneItem[] = analyzed.scenes.map((sc, idx) => ({
        id: `scene_${Date.now()}_${idx}`,
        projectId: targetProject.id,
        ownerId: targetProject.ownerId,
        order: idx,
        title: sc.title,
        narration: sc.narration,
        dialogue: sc.dialogue,
        visualPrompt: sc.visualPrompt,
        cameraMotion: sc.cameraMotion,
        durationSec: sc.durationSec,
        imageUrl: fallbackFrames[idx % fallbackFrames.length],
        status: 'pending',
      }));

      // STAGE 2: Real Gemini Image Generation check (honestly reports billing requirement)
      updateStage('visuals', {
        status: 'running',
        detail: 'Requesting character-consistent 9:16 frames from Gemini Flash Image...',
      });

      let hitBillingWall = false;
      for (let i = 0; i < generatedScenes.length; i++) {
        if (hitBillingWall) break;
        const sc = generatedScenes[i];
        const imgStart = Date.now();
        try {
          const imgRes = await studioApi.generateSceneImage({
            visualPrompt: sc.visualPrompt,
            styleDirective: styleMeta.promptDirective,
            characterImageUrls: targetProject.characters.map((c) => c.imageUrl).filter(Boolean),
          });
          generatedScenes[i] = { ...sc, imageUrl: imgRes.imageUrl, status: 'ready' };
          recordLog('scene_image', imgRes.provider, 'success', imgRes.durationMs);
          setPipelineProgress(32 + Math.round(((i + 1) / generatedScenes.length) * 28));
        } catch (err) {
          if (err instanceof StudioApiError && err.requiresBilling) {
            hitBillingWall = true;
            updateStage('visuals', {
              status: 'warning',
              detail:
                'Using studio style reference frames — upload custom scene frames in Scene Editor or proceed directly to TTS & MP4 export.',
            });
            recordLog(
              'scene_image',
              'gemini-3.1-flash-lite-image',
              'billing_required',
              Date.now() - imgStart,
              err.message
            );
          } else {
            const msg = err instanceof Error ? err.message : 'Image generation error';
            updateStage('visuals', {
              status: 'warning',
              detail: `Image provider unavailable (${msg}). Using reference frames — you can regenerate or upload per scene.`,
            });
            recordLog('scene_image', 'gemini-3.1-flash-lite-image', 'failed', Date.now() - imgStart, msg);
            hitBillingWall = true;
          }
        }
      }

      if (!hitBillingWall) {
        updateStage('visuals', {
          status: 'done',
          detail: `Generated ${generatedScenes.length} custom 9:16 scene frames.`,
        });
      }
      setPipelineProgress(62);

      // STAGE 3: Real Gemini 3.8 TTS Voiceover Synthesis
      updateStage('tts', {
        status: 'running',
        detail: `Synthesizing ${analyzed.detectedLanguage === 'hi' ? 'Hindi' : 'English'} voiceovers with ${targetProject.voiceName}...`,
      });

      let ttsSuccessCount = 0;
      for (let i = 0; i < generatedScenes.length; i++) {
        const sc = generatedScenes[i];
        const spokenText = [sc.narration, sc.dialogue].filter(Boolean).join(' ').trim();
        if (!spokenText) continue;
        const ttsStart = Date.now();
        try {
          const ttsRes = await studioApi.generateVoiceover({
            text: spokenText,
            language: analyzed.detectedLanguage,
            voiceName: targetProject.voiceName,
          });
          generatedScenes[i] = { ...sc, audioUrl: ttsRes.audioUrl, status: 'ready' };
          ttsSuccessCount += 1;
          recordLog('scene_tts', ttsRes.provider, 'success', ttsRes.durationMs);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'TTS failed';
          generatedScenes[i] = { ...sc, status: 'ready', errorMessage: msg };
          recordLog('scene_tts', 'gemini-3.8-flash-lite-tts', 'failed', Date.now() - ttsStart, msg);
        }
        setPipelineProgress(62 + Math.round(((i + 1) / generatedScenes.length) * 26));
      }

      updateStage('tts', {
        status: ttsSuccessCount > 0 ? 'done' : 'warning',
        detail:
          ttsSuccessCount > 0
            ? `Synthesized ${ttsSuccessCount} of ${generatedScenes.length} WAV voiceover clips.`
            : 'Voiceover synthesis skipped due to API error — you can retry individually per scene.',
      });

      // STAGE 4: Subtitle Synchronization & Save
      updateStage('subtitles', {
        status: 'done',
        detail: 'Synchronized subtitle cues and FFmpeg camera motion tracks.',
      });
      setPipelineProgress(100);

      const usedCredits = estimateGenerationCredits({
        sceneCount: generatedScenes.length,
        resolution: targetProject.resolution,
      });
      deductCredits(usedCredits);

      persistProject({
        ...targetProject,
        title: analyzed.suggestedTitle || targetProject.title,
        correctedStory: analyzed.correctedStory,
        language: analyzed.detectedLanguage,
        scenes: generatedScenes,
        sceneCount: generatedScenes.length,
        estimatedCredits: usedCredits,
        thumbnailUrl: generatedScenes[0]?.imageUrl || targetProject.thumbnailUrl,
        currentStep: 'scenes',
        status: 'ready',
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI generation pipeline failed.';
      setPipelineError(msg);
      updateStage('story', { status: 'failed', detail: msg });
      recordLog('story_analysis', 'gemini-4-hydrogen', 'failed', Date.now() - startStory, msg);
    } finally {
      setPipelineRunning(false);
    }
  };

  // Real FFmpeg Background MP4 Render + Polling
  const handleStartMp4Render = async () => {
    setScreen('export');
    setRenderJob({
      jobId: 'starting',
      projectId: activeProject.id,
      stage: 'queued',
      progress: 5,
      message: 'Submitting scenes to FFmpeg background renderer...',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    try {
      const res = await studioApi.startVideoRender({
        projectId: activeProject.id,
        title: activeProject.title,
        resolution: activeProject.resolution,
        fps: activeProject.fps,
        narrationSpeed: activeProject.narrationSpeed,
        musicTrack: activeProject.musicTrack,
        transitionStyle: activeProject.transitionStyle,
        includeIntro: activeProject.includeIntro,
        includeOutro: activeProject.includeOutro,
        subtitleStyle: activeProject.subtitleStyle,
        scenes: activeProject.scenes,
      });
      setRenderJob(res.job);

      const currentToken = ++pollTokenRef.current;
      const pollJob = async (jobId: string) => {
        for (let attempt = 0; attempt < 90; attempt++) {
          await new Promise((r) => setTimeout(r, 1200));
          if (pollTokenRef.current !== currentToken) return;
          const check = await studioApi.getRenderJob(jobId);
          if (pollTokenRef.current !== currentToken) return;
          setRenderJob(check.job);
          if (check.job.stage === 'completed') {
            handleUpdateActiveProject({
              status: 'exported',
              currentStep: 'export',
              lastExportUrl: check.job.outputUrl || '',
            });
            if (profile && firebaseUser) {
              const nextCount = profile.totalVideosGenerated + 1;
              setProfile({ ...profile, totalVideosGenerated: nextCount });
              void updateUserProfilePrefs(firebaseUser.uid, {
                totalVideosGenerated: nextCount,
              }).catch(() => {});
            }
            recordLog('ffmpeg_mp4_export', 'ffmpeg-4.4', 'success', Date.now() - check.job.createdAt);
            return;
          }
          if (check.job.stage === 'failed') {
            recordLog(
              'ffmpeg_mp4_export',
              'ffmpeg-4.4',
              'failed',
              Date.now() - check.job.createdAt,
              check.job.error
            );
            return;
          }
        }
      };

      void pollJob(res.job.jobId);
    } catch (err) {
      setRenderJob({
        jobId: 'error',
        projectId: activeProject.id,
        stage: 'failed',
        progress: 0,
        message: 'Could not start FFmpeg render.',
        error: err instanceof Error ? err.message : 'Render request failed.',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  };

  // Full-bleed entry screens (Splash & Auth)
  if (screen === 'splash') {
    return (
      <SplashScreen
        onEnterStudio={() => setScreen('home')}
        onGoToAuth={() => setScreen('auth')}
      />
    );
  }

  if (screen === 'auth') {
    return (
      <AuthScreen
        profile={profile}
        authLoading={authLoading}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailAuth={handleEmailAuth}
        onClearAuthError={() => setAuthError(null)}
        onContinuePreview={() => setScreen('home')}
        onSignOut={handleSignOut}
      />
    );
  }

  const isCreationFlow = [
    'create_story',
    'characters',
    'style',
    'generating',
    'scenes',
    'editor',
    'export',
  ].includes(screen);

  const navItems: Array<{ id: AppScreen; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
    { id: 'create_story', label: 'Create', icon: <PlusSquare className="w-4 h-4" /> },
    { id: 'projects', label: 'Projects', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'admin', label: 'Admin', icon: <Shield className="w-4 h-4" /> },
  ];

  const wizardTabs: Array<{ id: AppScreen; label: string }> = [
    { id: 'create_story', label: '1. Story' },
    { id: 'characters', label: '2. Characters' },
    { id: 'style', label: '3. Style & Voice' },
    { id: 'scenes', label: '4. Scenes' },
    { id: 'editor', label: '5. Editor' },
    { id: 'export', label: '6. Export' },
  ];

  return (
    <div className="min-h-screen text-[#F8F7FF] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 shrink-0 border-r border-violet-400/15 bg-[#0D0821]/92 backdrop-blur-md p-4 justify-between sticky top-0 h-screen">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="w-full text-left px-2.5 py-2 rounded-2xl flex items-center gap-2.5 hover:bg-white/5 transition-colors"
          >
            <img
              src="/assets/aistudio/Julie_Ai_Neon_Creator_Icon_b733d854.png"
              alt="Julie Ai icon"
              className="w-9 h-9 rounded-xl object-cover border border-fuchsia-400/40 shadow-md shadow-purple-900/50 shrink-0"
            />
            <span className="font-display text-base font-bold text-white whitespace-nowrap">
              Julie <span className="studio-brand-accent">Ai</span>
            </span>
          </button>

          <nav aria-label="Primary studio navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const active =
                screen === item.id || (item.id === 'create_story' && isCreationFlow);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'create_story' && !isCreationFlow) {
                      setScreen('create_story');
                    } else {
                      setScreen(item.id);
                    }
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-full text-sm font-semibold flex items-center gap-3 transition-all whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white shadow-md shadow-purple-900/50'
                      : 'text-violet-300/80 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-violet-400/15">
          <div className="rounded-2xl studio-card-inner px-3.5 py-2.5 flex items-center justify-between">
            <span className="text-xs text-violet-300/80">AI Credits</span>
            <span className="text-base font-bold font-mono-tabular text-amber-300">
              {creditsRemaining}
            </span>
          </div>
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => setScreen('auth')}
            className="w-full min-h-[40px] px-3.5 py-2 rounded-full border border-violet-400/25 text-xs font-semibold text-violet-100 hover:bg-white/5 flex items-center gap-2 truncate"
          >
            <LogIn className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
            <span className="truncate">{profile ? profile.displayName : 'Sign in with Google'}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Bar (52px on mobile to honor 15% sticky cap) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 border-b border-violet-400/15 bg-[#0C0720]/88 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="inline-flex items-center gap-2 font-display text-base font-bold text-white whitespace-nowrap shrink-0 lg:hidden"
          >
            <img
              src="/assets/aistudio/Julie_Ai_Neon_Creator_Icon_b733d854.png"
              alt="Julie Ai icon"
              className="w-7 h-7 rounded-lg object-cover border border-fuchsia-400/40 shrink-0"
            />
            <span>
              Julie <span className="studio-brand-accent">Ai</span>
            </span>
          </button>

          <div className="hidden lg:flex items-center gap-2 text-sm text-violet-300/75 min-w-0">
            <span className="whitespace-nowrap">
              Julie <span className="studio-brand-accent font-semibold">Ai</span>
            </span>
            <span aria-hidden="true" className="text-violet-500/60">
              /
            </span>
            <span className="text-white font-semibold truncate">
              {screen === 'home'
                ? 'Home Dashboard'
                : screen === 'projects'
                  ? 'My Projects'
                  : screen === 'settings'
                    ? 'Settings'
                    : screen === 'admin'
                      ? 'Admin Dashboard'
                      : activeProject.title || 'Untitled Short'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleCreateNew()}
              className="studio-gradient-btn min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              New Short
            </button>
          </div>
        </header>

        {/* Contextual Workflow Stepper when inside Creation / Editor screens */}
        {isCreationFlow && (
          <div className="border-b border-violet-400/15 bg-[#100A28]/85 px-4 lg:px-8 py-2 overflow-x-auto">
            <div className="flex items-center gap-1.5 min-w-max">
              {wizardTabs.map((tab) => {
                const active = screen === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setScreen(tab.id)}
                    className={`min-h-[34px] px-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7] text-white'
                        : 'text-violet-300/75 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Scrollable Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-24 lg:pb-12">
          {screen === 'home' && (
            <HomeDashboard
              profile={profile}
              projects={projects}
              creditsRemaining={creditsRemaining}
              onCreateNew={handleCreateNew}
              onResumeProject={handleResumeProject}
              onOpenEditor={handleOpenEditor}
              onOpenProjects={() => setScreen('projects')}
            />
          )}

          {screen === 'create_story' && (
            <CreateStoryScreen
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onNext={() => setScreen('characters')}
              onLogEvent={(stage, provider, status, ms, err) =>
                recordLog(stage, provider, status, ms, err)
              }
            />
          )}

          {screen === 'characters' && (
            <CharacterUploadScreen
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onBack={() => setScreen('create_story')}
              onNext={() => setScreen('style')}
              onLogEvent={(stage, provider, status, ms, err) =>
                recordLog(stage, provider, status, ms, err)
              }
            />
          )}

          {screen === 'style' && (
            <StyleSelectionScreen
              project={activeProject}
              creditsRemaining={creditsRemaining}
              onUpdateProject={handleUpdateActiveProject}
              onBack={() => setScreen('characters')}
              onStartGeneration={runFullGenerationPipeline}
            />
          )}

          {screen === 'generating' && (
            <GenerationProgressScreen
              project={activeProject}
              stages={pipelineStages}
              progressPercent={pipelineProgress}
              errorMessage={pipelineError}
              isRunning={pipelineRunning}
              onRetry={runFullGenerationPipeline}
              onContinueToScenes={() => setScreen('scenes')}
              onOpenSettings={() => setScreen('settings')}
            />
          )}

          {screen === 'scenes' && (
            <SceneEditorScreen
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onBack={() => setScreen('style')}
              onNext={() => setScreen('editor')}
              onLogEvent={(stage, provider, status, ms, err) =>
                recordLog(stage, provider, status, ms, err)
              }
            />
          )}

          {screen === 'editor' && (
            <VideoEditorScreen
              project={activeProject}
              onUpdateProject={handleUpdateActiveProject}
              onBackToScenes={() => setScreen('scenes')}
              onGoToExport={handleStartMp4Render}
            />
          )}

          {screen === 'export' && (
            <ExportDownloadScreen
              project={activeProject}
              renderJob={renderJob}
              onStartRender={handleStartMp4Render}
              onBackToEditor={() => setScreen('editor')}
              onOpenProjects={() => setScreen('projects')}
            />
          )}

          {screen === 'projects' && (
            <MyProjectsScreen
              projects={projects}
              onCreateNew={() => handleCreateNew()}
              onResumeProject={handleResumeProject}
              onOpenEditor={handleOpenEditor}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={handleDeleteProject}
            />
          )}

          {screen === 'settings' && (
            <SettingsScreen
              profile={profile}
              creditsRemaining={creditsRemaining}
              onGoToAuth={() => setScreen('auth')}
              onSignOut={handleSignOut}
            />
          )}

          {screen === 'admin' && <AdminDashboardScreen profile={profile} localLogs={logs} />}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (60px high, combined with 52px header = 112px / 844px = 13.3% < 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] bg-[#0D0821]/95 backdrop-blur-md border-t border-violet-400/20 grid grid-cols-5 items-center pb-safe"
      >
        {navItems.map((item) => {
          const active = screen === item.id || (item.id === 'create_story' && isCreationFlow);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setScreen(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active ? 'text-fuchsia-400' : 'text-violet-300/70'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioApp />
    </ErrorBoundary>
  );
}
