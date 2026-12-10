export type AppScreen =
  | 'splash'
  | 'auth'
  | 'home'
  | 'create_story'
  | 'characters'
  | 'style'
  | 'generating'
  | 'scenes'
  | 'editor'
  | 'export'
  | 'projects'
  | 'settings'
  | 'admin';

export type ProjectStep =
  | 'story'
  | 'characters'
  | 'style'
  | 'generating'
  | 'scenes'
  | 'editor'
  | 'export';

export type ProjectStatus = 'draft' | 'generating' | 'ready' | 'exported' | 'failed';
export type SupportedLanguage = 'en' | 'hi';
export type TargetPlatform = 'youtube_shorts' | 'instagram_reels' | 'facebook_reels';
export type VideoResolution = '720p' | '1080p';
export type VisualStyleId = '3d_animated' | 'cartoon' | 'cinematic' | 'anime' | 'illustration';
export type VoiceGender = 'female' | 'male';
export type TransitionStyle = 'fade' | 'cut' | 'slide' | 'zoom';
export type SubtitleStyle = 'bold_center' | 'cinema_bottom' | 'karaoke_highlight';

export interface CharacterProfile {
  id: string;
  projectId: string;
  ownerId: string;
  name: string;
  description: string;
  aiTraits: string;
  imageUrl: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SceneItem {
  id: string;
  projectId: string;
  ownerId: string;
  order: number;
  title: string;
  narration: string;
  dialogue?: string;
  visualPrompt: string;
  cameraMotion: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'static';
  durationSec: number;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  status: 'pending' | 'generating' | 'ready' | 'failed';
  errorMessage?: string;
}

export interface SubtitleCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

export interface StudioProject {
  id: string;
  ownerId: string;
  title: string;
  rawStory: string;
  correctedStory?: string;
  language: SupportedLanguage;
  platform: TargetPlatform;
  resolution: VideoResolution;
  fps: number;
  visualStyle: VisualStyleId;
  voiceGender: VoiceGender;
  voiceName: string;
  narrationSpeed: number;
  musicTrack: string;
  transitionStyle: TransitionStyle;
  includeIntro: boolean;
  includeOutro: boolean;
  subtitleStyle: SubtitleStyle;
  currentStep: ProjectStep;
  status: ProjectStatus;
  sceneCount: number;
  estimatedCredits: number;
  lastExportUrl?: string;
  thumbnailUrl?: string;
  characters: CharacterProfile[];
  scenes: SceneItem[];
  createdAt: string;
  updatedAt: string;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  role: 'creator' | 'admin';
  credits: number;
  totalVideosGenerated: number;
  preferredLanguage: SupportedLanguage;
  createdAt: string;
  updatedAt: string;
}

export interface GenerationLogEntry {
  id: string;
  ownerId: string;
  projectId: string;
  stage: string;
  provider: string;
  status: 'success' | 'failed' | 'billing_required';
  creditsUsed: number;
  durationMs: number;
  errorMessage?: string;
  createdAt: string;
}

export interface ProviderConfigData {
  id: string;
  llmProvider: string;
  imageProvider: string;
  videoProvider: string;
  ttsProvider: string;
  musicProvider: string;
  defaultCreditsForNewUsers: number;
  maxScenesPerShort: number;
  updatedBy: string;
  updatedAt: string;
}

export interface RenderJobStatus {
  jobId: string;
  projectId: string;
  stage:
    | 'queued'
    | 'preparing_media'
    | 'animating_scenes'
    | 'mixing_audio'
    | 'generating_subtitles'
    | 'encoding_mp4'
    | 'completed'
    | 'failed';
  progress: number;
  message: string;
  outputUrl?: string;
  srtUrl?: string;
  fileSizeBytes?: number;
  durationSec?: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
}
