import React from 'react';
import { ArrowRight, Clapperboard, Play, Plus, Sparkles } from 'lucide-react';
import type { StudioProject, UserProfileData, VisualStyleId } from '../../types/studio';
import { formatDurationCompact, getStyleMeta, getTotalDurationSec } from '../../utils/studioLogic';

interface HomeDashboardProps {
  profile: UserProfileData | null;
  projects: StudioProject[];
  creditsRemaining: number;
  onCreateNew: (preset?: {
    title: string;
    rawStory: string;
    language: 'en' | 'hi';
    visualStyle: VisualStyleId;
  }) => void;
  onResumeProject: (project: StudioProject) => void;
  onOpenEditor: (project: StudioProject) => void;
  onOpenProjects: () => void;
}

const STYLE_IDS: VisualStyleId[] = ['3d_animated', 'cinematic', 'anime', 'illustration', 'cartoon'];

const QUICK_TEMPLATES: Array<{
  title: string;
  language: 'en' | 'hi';
  visualStyle: VisualStyleId;
  summary: string;
  rawStory: string;
}> = [
  {
    title: 'Jungle Adventure',
    language: 'en',
    visualStyle: '3d_animated',
    summary: 'English · 3D Cartoon · 4 Scenes',
    rawStory:
      'A brave boy finds a magical forest glowing with emerald fireflies. Deep inside the clearing he meets a friendly golden lion with a warm smile. Together they cross a crystal bridge to face a looming shadow dragon. With courage and kindness, they restore light to the kingdom.',
  },
  {
    title: 'नन्हा आविष्कारक और उड़ती चिड़िया',
    language: 'hi',
    visualStyle: 'cartoon',
    summary: 'Hindi · Cartoon 2D · 4 Scenes',
    rawStory:
      'अपनी धूप भरी अटारी में अनन्या एक छोटी चाबी वाली चिड़िया बनाती है। पहली कोशिश में चिड़िया मेज़ पर गिर जाती है, लेकिन अनन्या हार नहीं मानती। वह छोटे पीतल के पंख जोड़ती है और खिड़की खोलती है। सूरज की रोशनी में चिड़िया पहली बार उड़कर शहर के ऊपर चक्कर लगाती है।',
  },
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  profile,
  projects,
  creditsRemaining,
  onCreateNew,
  onResumeProject,
  onOpenEditor,
  onOpenProjects,
}) => {
  const readyProject = projects.find((p) => p.scenes.length > 0) || projects[0];
  const readyCount = projects.filter((p) => p.status === 'ready' || p.status === 'exported').length;
  const draftCount = projects.filter((p) => p.status === 'draft').length;

  return (
    <div className="space-y-8">
      {/* Top Hero Row — Matching Reference Screen 3 */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Hero Magic Promo Banner */}
        <div
          className="lg:col-span-7 rounded-3xl border border-violet-400/25 p-6 sm:p-7 relative overflow-hidden flex items-center justify-between gap-5 shadow-xl shadow-purple-950/40"
          style={{
            background:
              'linear-gradient(125deg, #2B1768 0%, #431C88 52%, #1D255B 100%)',
          }}
        >
          <div className="space-y-4 relative z-10 max-w-md">
            <p className="text-xs font-medium text-fuchsia-200/90">
              {profile ? `Welcome back, ${profile.displayName}` : 'AI Shorts Studio Workspace'}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
              Create Viral Shorts with AI Magic
            </h1>
            <p className="text-xs sm:text-sm text-violet-100/80 leading-relaxed">
              Write Hindi or English story points, lock character appearance from photos, generate voiceovers, and export 9:16 MP4 reels.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => (readyProject ? onOpenEditor(readyProject) : onCreateNew())}
                className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] hover:brightness-110 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 shadow-lg shadow-purple-950/40 whitespace-nowrap transition-all"
              >
                <span>Watch Demo</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </button>
            </div>
          </div>

          {/* 3D Animated Character Preview Artwork matching Reference Screen 3 */}
          <div className="hidden sm:block w-36 md:w-44 aspect-[3/4] rounded-2xl overflow-hidden border border-violet-300/30 shadow-2xl shadow-purple-950/60 shrink-0 relative z-10">
            <img
              src="/src/assets/images/style_3d_animated_1796919190364.jpg"
              alt="3D animated story character preview"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Prominent Purple Create New Video Card matching Reference Screen 3 */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <button
            type="button"
            onClick={() => onCreateNew()}
            className="flex-1 studio-violet-card-btn rounded-3xl border border-violet-300/30 p-6 text-left flex items-center gap-5 transition-transform active:scale-[0.99] group"
          >
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Plus className="w-8 h-8 text-white" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-xl sm:text-2xl font-bold text-white">
                Create New Video
              </p>
              <p className="text-xs sm:text-sm text-violet-100/85 mt-1">
                Turn your story into video
              </p>
            </div>
          </button>

          {/* Compact 4-Stat Metric Strip */}
          <div
            aria-label="Studio overview metrics"
            className="grid grid-cols-4 gap-2.5"
          >
            <div className="rounded-2xl studio-card p-3 text-center">
              <p className="text-lg font-bold text-white font-mono-tabular">{creditsRemaining}</p>
              <p className="text-[11px] text-violet-300/75 truncate">Credits</p>
            </div>
            <div className="rounded-2xl studio-card p-3 text-center">
              <p className="text-lg font-bold text-white font-mono-tabular">{projects.length}</p>
              <p className="text-[11px] text-violet-300/75 truncate">Projects</p>
            </div>
            <div className="rounded-2xl studio-card p-3 text-center">
              <p className="text-lg font-bold text-emerald-300 font-mono-tabular">{readyCount}</p>
              <p className="text-[11px] text-violet-300/75 truncate">Ready</p>
            </div>
            <div className="rounded-2xl studio-card p-3 text-center">
              <p className="text-lg font-bold text-fuchsia-300 font-mono-tabular">{draftCount}</p>
              <p className="text-[11px] text-violet-300/75 truncate">Drafts</p>
            </div>
          </div>
        </div>
      </section>

      {/* My Projects Section — Matching Reference Screen 3 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-white">My Projects</h2>
          <button
            type="button"
            onClick={onOpenProjects}
            className="text-xs sm:text-sm font-semibold text-violet-300 hover:text-white inline-flex items-center gap-1 min-h-[40px] px-2 whitespace-nowrap"
          >
            <span>See All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-3xl studio-card p-8 text-center space-y-3">
            <Clapperboard className="w-8 h-8 text-violet-400 mx-auto" />
            <p className="text-sm font-semibold text-white">No short-video projects yet</p>
            <p className="text-xs text-violet-300/75">
              Tap Create New Video to turn your Hindi or English story into a 9:16 reel.
            </p>
            <button
              type="button"
              onClick={() => onCreateNew()}
              className="studio-gradient-btn min-h-[44px] px-6 py-2.5 rounded-full text-sm font-semibold text-white"
            >
              Create First Short
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.slice(0, 4).map((project) => {
              const duration = getTotalDurationSec(
                project.scenes,
                project.includeIntro,
                project.includeOutro
              );
              const styleMeta = getStyleMeta(project.visualStyle);
              return (
                <article
                  key={project.id}
                  className="rounded-2xl studio-card p-4 flex gap-4 items-center hover:border-violet-400/40 transition-colors"
                >
                  <div className="w-20 sm:w-24 aspect-square rounded-2xl overflow-hidden bg-[#0D0922] border border-violet-400/20 shrink-0">
                    <img
                      src={project.thumbnailUrl || styleMeta.previewImage}
                      alt={`${project.title} thumbnail`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2.5">
                    <div>
                      <h3 className="text-base font-bold text-white truncate">{project.title}</h3>
                      <p className="text-xs text-violet-300/75 flex flex-wrap items-center gap-1.5 font-mono-tabular mt-0.5">
                        <span>{project.language === 'hi' ? 'Hindi' : 'English'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{styleMeta.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDurationCompact(duration)}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Resume ${project.title}`}
                        onClick={() => onResumeProject(project)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-violet-600/30 border border-violet-400/35 text-violet-100 hover:bg-violet-600/45 text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        Resume Step
                      </button>
                      <button
                        type="button"
                        aria-label={`Preview and export ${project.title}`}
                        onClick={() => onOpenEditor(project)}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#0D0922] border border-violet-400/25 text-violet-100 hover:border-cyan-400/50 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 text-cyan-300" />
                        <span>Preview & Export</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Templates + Supported Visual Styles */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-fuchsia-400" />
            <h2 className="font-display text-lg font-bold text-white">Quick Story Templates</h2>
          </div>
          <div className="space-y-3">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() =>
                  onCreateNew({
                    title: tpl.title,
                    rawStory: tpl.rawStory,
                    language: tpl.language,
                    visualStyle: tpl.visualStyle,
                  })
                }
                className="w-full text-left rounded-2xl studio-card hover:border-fuchsia-400/45 p-4 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white group-hover:text-fuchsia-300 transition-colors truncate">
                    {tpl.title}
                  </span>
                  <ArrowRight className="w-4 h-4 text-violet-400 group-hover:text-cyan-300 shrink-0" />
                </div>
                <p className="text-xs text-violet-300/70 mt-1">{tpl.summary}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-3">
          <h2 className="font-display text-lg font-bold text-white">Choose Video Style</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {STYLE_IDS.map((styleId) => {
              const meta = getStyleMeta(styleId);
              return (
                <button
                  key={styleId}
                  type="button"
                  aria-label={`Create new ${meta.name} short`}
                  onClick={() =>
                    onCreateNew({
                      title: `${meta.name} Short`,
                      rawStory: '',
                      language: 'en',
                      visualStyle: styleId,
                    })
                  }
                  className="group text-left rounded-2xl overflow-hidden studio-card hover:border-cyan-400/60 transition-all"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0D0922]">
                    <img
                      src={meta.previewImage}
                      alt={`${meta.name} visual style example`}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
                        styleId === 'illustration' ? 'scale-[1.06]' : ''
                      }`}
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-2.5 text-center">
                      <p className="text-xs font-bold text-white">{meta.name}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
