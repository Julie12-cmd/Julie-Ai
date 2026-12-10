import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Languages,
  Lightbulb,
  Loader2,
  Mic,
  Pencil,
  Plus,
  ScanFace,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { CharacterProfile, StudioProject, SupportedLanguage } from '../../types/studio';
import { studioApi } from '../../lib/apiClient';
import {
  detectStoryLanguage,
  validateStoryInput,
  VOICE_OPTIONS,
} from '../../utils/studioLogic';

interface CreateStoryProps {
  project: StudioProject;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onNext: () => void;
  onLogEvent: (
    stage: string,
    provider: string,
    status: 'success' | 'failed',
    durationMs: number,
    error?: string
  ) => void;
}

const SAMPLE_STORIES: Record<SupportedLanguage, { title: string; text: string }> = {
  en: {
    title: 'Jungle Adventure',
    text: 'A brave boy finds a magical forest and meets a friendly lion. Together they face a dangerous dragon and save the kingdom.',
  },
  hi: {
    title: 'पहाड़ी गाँव की रोशनी',
    text: '1. शाम के धुंधलके में आरव अपनी पीतल की लालटेन लेकर पहाड़ी रास्ते पर निकलता है।\n2. तेज हवा में भी उसकी लालटेन की लौ बुझती नहीं है।\n3. गाँव पहुँचकर वह हर घर के दरवाज़े पर नई उम्मीद की रोशनी बाँटता है।\n4. तारों भरे आसमान के नीचे पूरा गाँव फिर से जगमगा उठता है।',
  },
};

export const CreateStoryScreen: React.FC<CreateStoryProps> = ({
  project,
  onUpdateProject,
  onNext,
  onLogEvent,
}) => {
  const [errors, setErrors] = useState<string[]>([]);
  const [polishing, setPolishing] = useState(false);
  const [polishNote, setPolishNote] = useState<string | null>(null);

  const handleStoryChange = (val: string) => {
    const detected = detectStoryLanguage(val);
    onUpdateProject({
      rawStory: val,
      language: val.trim().length > 10 ? detected : project.language,
    });
    if (errors.length > 0) setErrors([]);
  };

  const handleLoadIdea = () => {
    const sample = SAMPLE_STORIES[project.language];
    onUpdateProject({
      title: sample.title,
      rawStory: sample.text,
    });
    setErrors([]);
  };

  const handleGrammarOrganize = async () => {
    const validation = validateStoryInput(project.title, project.rawStory);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors([]);
    setPolishing(true);
    setPolishNote(null);
    const start = Date.now();
    try {
      const res = await studioApi.analyzeStory({
        title: project.title,
        rawStory: project.rawStory,
        language: project.language,
        visualStyle: project.visualStyle,
        characters: project.characters.map((c) => ({
          name: c.name,
          description: c.description,
          aiTraits: c.aiTraits,
        })),
      });
      onUpdateProject({
        title: res.suggestedTitle || project.title,
        correctedStory: res.correctedStory,
        language: res.detectedLanguage,
      });
      setPolishNote(
        `Grammar corrected and organized via ${res.provider} (${(res.durationMs / 1000).toFixed(1)}s).`
      );
      onLogEvent('grammar_polish', res.provider, 'success', res.durationMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Story analysis failed.';
      setErrors([msg]);
      onLogEvent('grammar_polish', 'gemini-4-hydrogen', 'failed', Date.now() - start, msg);
    } finally {
      setPolishing(false);
    }
  };

  const handleContinue = () => {
    const validation = validateStoryInput(project.title, project.rawStory);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    setErrors([]);
    onUpdateProject({ currentStep: 'characters' });
    onNext();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Screen 4 Header matching Reference: Create Your Story + Glowing Idea Bulb */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-fuchsia-300">Step 1 of 5</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Create Your Story
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLoadIdea}
          aria-label="Load sample story idea"
          title="Load sample story idea"
          className="w-11 h-11 rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-300 hover:bg-amber-400/25 flex items-center justify-center shrink-0 transition-colors"
        >
          <Lightbulb className="w-5 h-5" />
        </button>
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/35 bg-rose-500/12 p-4 space-y-1 text-xs text-rose-100"
        >
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      <div className="rounded-3xl studio-card p-5 sm:p-6 space-y-6">
        {/* Title Row */}
        <div className="space-y-1.5">
          <label htmlFor="story-title" className="block text-xs font-semibold text-violet-200">
            Story Title
          </label>
          <input
            id="story-title"
            type="text"
            value={project.title}
            onChange={(e) => {
              onUpdateProject({ title: e.target.value });
              if (errors.length > 0) setErrors([]);
            }}
            placeholder="e.g., Jungle Adventure"
            maxLength={140}
            className="w-full min-h-[46px] rounded-2xl bg-[#0D0922] border border-violet-400/25 px-4 text-sm text-white placeholder:text-violet-300/40 focus:outline-none focus:border-fuchsia-400"
          />
        </div>

        {/* Story Content Section matching Reference Screen 4 */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="story-input"
              className="text-sm font-semibold text-white inline-flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-fuchsia-400" />
              <span>Story Content</span>
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  onUpdateProject({
                    title: SAMPLE_STORIES.en.title,
                    rawStory: SAMPLE_STORIES.en.text,
                    language: 'en',
                  })
                }
                className="text-xs text-cyan-300 hover:text-cyan-200"
              >
                English sample
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateProject({
                    title: SAMPLE_STORIES.hi.title,
                    rawStory: SAMPLE_STORIES.hi.text,
                    language: 'hi',
                  })
                }
                className="text-xs text-fuchsia-300 hover:text-fuchsia-200"
              >
                Hindi sample
              </button>
              <button
                type="button"
                onClick={() => onUpdateProject({ rawStory: '', correctedStory: '' })}
                className="text-xs text-violet-300/75 hover:text-white"
              >
                Clear All
              </button>
            </div>
          </div>

          <div className="relative">
            <textarea
              id="story-input"
              rows={6}
              value={project.rawStory}
              onChange={(e) => handleStoryChange(e.target.value)}
              placeholder="A brave boy finds a magical forest and meets a friendly lion. Together they face a dangerous dragon and save the kingdom..."
              maxLength={12000}
              className="w-full rounded-2xl bg-[#0D0922] border border-violet-400/25 p-4 pb-8 text-sm text-white placeholder:text-violet-300/40 leading-relaxed focus:outline-none focus:border-fuchsia-400 resize-y"
            />
            <span className="absolute bottom-2.5 right-3.5 text-[11px] font-mono-tabular text-violet-300/60">
              {project.rawStory.length}/12000
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleGrammarOrganize}
              disabled={polishing}
              className="min-h-[40px] px-4 py-2 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25 text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {polishing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{polishing ? 'Polishing with Gemini...' : 'AI Fix Grammar & Organize'}</span>
            </button>
            {polishNote && <p className="text-xs text-cyan-300">{polishNote}</p>}
          </div>
        </div>

        {project.correctedStory && (
          <div className="rounded-2xl bg-[#0D0922] border border-emerald-400/30 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>AI Grammar-Corrected & Organized Story</span>
            </div>
            <p className="text-sm text-violet-100 leading-relaxed whitespace-pre-line">
              {project.correctedStory}
            </p>
          </div>
        )}

        {/* Character Images Quick Strip (Up to 5) matching Reference Screen 4 */}
        <div className="space-y-2.5 pt-2 border-t border-violet-400/15">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-violet-300" />
              <span>Character Images</span>
            </span>
            <span className="text-xs text-violet-300/70">(Up to 5)</span>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto pb-1">
            {project.characters.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={handleContinue}
                className="w-16 h-16 rounded-2xl overflow-hidden border border-violet-400/35 bg-[#0D0922] shrink-0 relative group"
              >
                <img
                  src={c.imageUrl}
                  alt={c.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-black/75 text-[10px] text-white truncate px-1 py-0.5">
                  {c.name}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={handleContinue}
              aria-label="Add character reference images"
              className="w-16 h-16 rounded-2xl border border-dashed border-violet-400/45 bg-[#0D0922] hover:bg-violet-500/15 text-violet-200 flex items-center justify-center shrink-0 transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Language & Voice Quick Row matching Reference Screen 4 */}
        <div className="space-y-2.5 pt-2 border-t border-violet-400/15">
          <span className="text-sm font-semibold text-white inline-flex items-center gap-2">
            <Languages className="w-4 h-4 text-cyan-300" />
            <span>Language & Voice</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <select
                aria-label="Story Language"
                value={project.language}
                onChange={(e) =>
                  onUpdateProject({ language: e.target.value as SupportedLanguage })
                }
                className="w-full min-h-[46px] rounded-full bg-[#0D0922] border border-violet-400/25 px-4 text-sm text-white focus:outline-none focus:border-fuchsia-400"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>

            <div className="relative flex items-center">
              <Mic className="w-4 h-4 text-fuchsia-300 absolute left-4 pointer-events-none" />
              <select
                aria-label="Voice Gender"
                value={project.voiceGender}
                onChange={(e) => {
                  const gender = e.target.value as 'male' | 'female';
                  const matching = VOICE_OPTIONS.find((v) => v.gender === gender);
                  onUpdateProject({
                    voiceGender: gender,
                    voiceName: matching ? matching.id : project.voiceName,
                  });
                }}
                className="w-full min-h-[46px] rounded-full bg-[#0D0922] border border-violet-400/25 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-fuchsia-400"
              >
                <option value="male">Male Voice</option>
                <option value="female">Female Voice</option>
              </select>
            </div>
          </div>
        </div>

        {/* Glowing Full-Width Next Pill CTA matching Reference Screen 4 */}
        <button
          type="button"
          onClick={handleContinue}
          className="w-full studio-gradient-btn min-h-[52px] px-6 py-3 rounded-full text-sm sm:text-base font-semibold text-white inline-flex items-center justify-center gap-2"
        >
          <span>Next: Characters</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

interface CharactersProps {
  project: StudioProject;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onBack: () => void;
  onNext: () => void;
  onLogEvent: (
    stage: string,
    provider: string,
    status: 'success' | 'failed',
    durationMs: number,
    error?: string
  ) => void;
}

export const CharacterUploadScreen: React.FC<CharactersProps> = ({
  project,
  onUpdateProject,
  onBack,
  onNext,
  onLogEvent,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setUploading(true);

    try {
      const added: CharacterProfile[] = [];
      for (const file of Array.from(files).slice(0, 5)) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          setErrorMsg('Only JPG, PNG, and WEBP character images are supported.');
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Could not read file'));
          reader.readAsDataURL(file);
        });

        const uploaded = await studioApi.uploadImage(dataUrl);
        const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
        added.push({
          id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          projectId: project.id,
          ownerId: project.ownerId,
          name: baseName || `Character ${project.characters.length + added.length + 1}`,
          description: '',
          aiTraits: '',
          imageUrl: uploaded.url,
        });
      }

      if (added.length > 0) {
        onUpdateProject({ characters: [...project.characters, ...added] });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Character image upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const updateChar = (id: string, patch: Partial<CharacterProfile>) => {
    onUpdateProject({
      characters: project.characters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const removeChar = (id: string) => {
    onUpdateProject({
      characters: project.characters.filter((c) => c.id !== id),
    });
  };

  const handleAnalyzeCharacter = async (char: CharacterProfile) => {
    setAnalyzingId(char.id);
    setErrorMsg(null);
    const start = Date.now();
    try {
      const res = await studioApi.analyzeCharacter({
        name: char.name,
        imageUrl: char.imageUrl,
        userNotes: char.description,
      });
      updateChar(char.id, { aiTraits: res.aiTraits });
      onLogEvent('character_vision', res.provider, 'success', res.durationMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Character vision analysis failed.';
      setErrorMsg(msg);
      onLogEvent('character_vision', 'gemini-4-hydrogen', 'failed', Date.now() - start, msg);
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleContinue = () => {
    onUpdateProject({ currentStep: 'style' });
    onNext();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Screen 5 Header matching Reference: Character Upload */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Create Story"
          className="w-10 h-10 rounded-full studio-card flex items-center justify-center text-violet-200 hover:text-white shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <p className="text-xs font-semibold text-fuchsia-300">Step 2 of 5</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Character Upload
          </h1>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/35 bg-rose-500/12 p-4 text-xs text-rose-100"
        >
          {errorMsg}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => handleFilesSelected(e.target.files)}
        className="sr-only"
        id="character-upload-input"
      />

      {/* Character Cards matching Reference Screen 5 */}
      <div className="space-y-4">
        {project.characters.map((char) => (
          <div
            key={char.id}
            className="rounded-3xl studio-card p-4 flex flex-col sm:flex-row gap-4 items-stretch"
          >
            <div className="w-full sm:w-32 aspect-square rounded-2xl overflow-hidden bg-[#0D0922] border border-violet-400/25 shrink-0">
              <img
                src={char.imageUrl}
                alt={`Character reference for ${char.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 space-y-2">
                  <div className="relative">
                    <input
                      id={`char-name-${char.id}`}
                      type="text"
                      aria-label="Character Name"
                      value={char.name}
                      onChange={(e) => updateChar(char.id, { name: e.target.value })}
                      maxLength={80}
                      placeholder="Hero (Boy)"
                      className="w-full min-h-[42px] rounded-xl bg-[#0D0922] border border-violet-400/22 pl-3.5 pr-9 text-sm font-semibold text-white focus:outline-none focus:border-fuchsia-400"
                    />
                    <Pencil className="w-3.5 h-3.5 text-violet-300/65 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <input
                    id={`char-desc-${char.id}`}
                    type="text"
                    aria-label="Character role or outfit notes"
                    value={char.description}
                    onChange={(e) => updateChar(char.id, { description: e.target.value })}
                    placeholder="Role & outfit (e.g., Brave hero in red hoodie)"
                    maxLength={500}
                    className="w-full min-h-[38px] rounded-xl bg-[#0D0922] border border-violet-400/18 px-3.5 text-xs text-violet-100 placeholder:text-violet-300/45 focus:outline-none focus:border-fuchsia-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeChar(char.id)}
                  aria-label={`Remove character ${char.name}`}
                  className="min-w-[40px] min-h-[40px] rounded-xl text-violet-300/70 hover:text-rose-400 hover:bg-rose-500/12 flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {char.aiTraits && (
                <div className="rounded-xl bg-[#0D0922] border border-cyan-400/25 p-3 text-xs text-violet-100 leading-relaxed">
                  <span className="text-cyan-300 font-semibold block mb-0.5">
                    AI Appearance Lock
                  </span>
                  {char.aiTraits}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleAnalyzeCharacter(char)}
                disabled={analyzingId === char.id}
                className="w-full min-h-[40px] px-4 py-2 rounded-full bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/35 text-xs font-semibold text-violet-100 inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {analyzingId === char.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ScanFace className="w-3.5 h-3.5 text-cyan-300" />
                )}
                <span>
                  {analyzingId === char.id
                    ? 'Analyzing Appearance...'
                    : char.aiTraits
                      ? 'Re-analyze Character Traits'
                      : 'Extract AI Character Description'}
                </span>
              </button>
            </div>
          </div>
        ))}

        {/* Dashed + Add Character Button matching Reference Screen 5 */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="w-full min-h-[64px] rounded-2xl border-2 border-dashed border-violet-400/35 bg-[#150F2E]/70 hover:bg-violet-500/15 text-sm font-semibold text-violet-100 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
        >
          {uploading ? <Loader2 className="w-5 h-5 animate-spin text-cyan-300" /> : <Plus className="w-5 h-5 text-fuchsia-300" />}
          <span>{uploading ? 'Uploading Character Photo...' : 'Add Character (JPG, PNG, WEBP)'}</span>
        </button>
      </div>

      {/* Glowing Full-Width Next CTA */}
      <button
        type="button"
        onClick={handleContinue}
        className="w-full studio-gradient-btn min-h-[52px] px-6 py-3 rounded-full text-sm sm:text-base font-semibold text-white inline-flex items-center justify-center gap-2"
      >
        <span>
          {project.characters.length > 0 ? 'Next: Choose Video Style' : 'Next: Skip & Choose Style'}
        </span>
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
};
