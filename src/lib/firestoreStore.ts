import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type {
  CharacterProfile,
  GenerationLogEntry,
  ProviderConfigData,
  SceneItem,
  StudioProject,
  UserProfileData,
} from '../types/studio';
import { BLUEPRINT_LIMITS, clampString, sanitizeId } from '../utils/studioLogic';
import { BOOTSTRAP_ADMIN_EMAIL, db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_PROJECTS_KEY = 'ai_shorts_studio_projects_v1';
const LOCAL_LOGS_KEY = 'ai_shorts_studio_logs_v1';

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

export function createSeedDemoProjects(ownerId = 'preview_creator'): StudioProject[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'demo_lantern_bridge',
      ownerId,
      title: 'The Brass Lantern of Mistwood',
      rawStory:
        'A young storyteller named Mira walks onto a misty stone bridge carrying an ancient brass lantern. Every step she takes lights up hidden golden lanterns along the village rooftops. At the end of the bridge, she discovers a secret train waiting to carry her stories across the coast.',
      correctedStory:
        'At twilight, Mira steps onto the misty cobblestone bridge clutching an heirloom brass lantern. With every footstep, warm golden flames awaken across the quiet village rooftops. Beyond the mist, a glowing coastal train awaits to carry her tales to distant horizons.',
      language: 'en',
      platform: 'youtube_shorts',
      resolution: '1080p',
      fps: 30,
      visualStyle: '3d_animated',
      voiceGender: 'female',
      voiceName: 'Kore',
      narrationSpeed: 1.0,
      musicTrack: 'ambient_indigo',
      transitionStyle: 'fade',
      includeIntro: true,
      includeOutro: true,
      subtitleStyle: 'cinema_bottom',
      currentStep: 'editor',
      status: 'ready',
      sceneCount: 3,
      estimatedCredits: 14,
      thumbnailUrl: '/src/assets/images/style_3d_animated_1796919190364.jpg',
      characters: [
        {
          id: 'char_mira',
          projectId: 'demo_lantern_bridge',
          ownerId,
          name: 'Mira',
          description: 'Young curious storyteller with wavy auburn hair and an olive wool coat.',
          aiTraits:
            'Expressive 3D animated young woman with shoulder-length wavy auburn hair, warm hazel eyes, olive-brown double-breasted wool coat, knitted scarf, leather satchel, holding a vintage brass lantern.',
          imageUrl: '/src/assets/images/style_3d_animated_1796919190364.jpg',
        },
      ],
      scenes: [
        {
          id: 'scene_demo_1',
          projectId: 'demo_lantern_bridge',
          ownerId,
          order: 0,
          title: 'Twilight on the Stone Bridge',
          narration:
            'At twilight, Mira stepped onto the misty cobblestone bridge clutching an ancient brass lantern.',
          dialogue: '"Someone left the village lights waiting for us."',
          visualPrompt:
            '3D animated feature film still, Mira with wavy auburn hair and olive wool coat holding a glowing brass lantern on a misty cobblestone bridge at dusk, soft indigo twilight',
          cameraMotion: 'zoom_in',
          durationSec: 4,
          imageUrl: '/src/assets/images/style_3d_animated_1796919190364.jpg',
          status: 'ready',
        },
        {
          id: 'scene_demo_2',
          projectId: 'demo_lantern_bridge',
          ownerId,
          order: 1,
          title: 'The Mountain Path Awakens',
          narration:
            'As she climbed higher through the pines, warm lantern light sparked across every sleeping rooftop.',
          dialogue: '',
          visualPrompt:
            'Painterly twilight mountain trail leading up to a warm lantern-lit village under a starry indigo sky, matching Mira in her olive coat with brass lantern',
          cameraMotion: 'pan_right',
          durationSec: 4,
          imageUrl: '/src/assets/images/style_illustration_1796919189422.jpg',
          status: 'ready',
        },
        {
          id: 'scene_demo_3',
          projectId: 'demo_lantern_bridge',
          ownerId,
          order: 2,
          title: 'The Coastal Express',
          narration:
            'Beyond the ridge, the evening train waited on the overlook, ready to carry her story to the sea.',
          dialogue: '"Next stop: everywhere."',
          visualPrompt:
            'Cinematic twilight coastal train platform overlooking glowing harbor lights and golden clouds, dramatic vertical 9:16 composition',
          cameraMotion: 'zoom_out',
          durationSec: 4,
          imageUrl: '/src/assets/images/style_anime_1796919191360.jpg',
          status: 'ready',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'demo_hindi_monsoon',
      ownerId,
      title: 'बारिश की शाम और पुराना कैमरा',
      rawStory:
        'पुरानी दिल्ली की बारिश भरी शाम में कबीर अपनी बालकनी से शहर की रोशनी देखता है। उसके हाथ में दादाजी का पुराना कैमरा है। आज वह शहर की सबसे सच्ची कहानी रिकॉर्ड करने निकला है।',
      correctedStory:
        'पुरानी दिल्ली की भीगी शाम में कबीर बालकनी पर खड़ा होकर चमकती गलियों को देखता है। उसके हाथों में दादाजी का पुराना कैमरा है, जिससे वह शहर की सबसे सच्ची कहानी कैद करने वाला है।',
      language: 'hi',
      platform: 'instagram_reels',
      resolution: '720p',
      fps: 30,
      visualStyle: 'cinematic',
      voiceGender: 'male',
      voiceName: 'Charon',
      narrationSpeed: 1.0,
      musicTrack: 'warm_acoustic',
      transitionStyle: 'fade',
      includeIntro: true,
      includeOutro: false,
      subtitleStyle: 'bold_center',
      currentStep: 'scenes',
      status: 'draft',
      sceneCount: 2,
      estimatedCredits: 8,
      thumbnailUrl: '/src/assets/images/style_cinematic_1796919188606.jpg',
      characters: [
        {
          id: 'char_kabir',
          projectId: 'demo_hindi_monsoon',
          ownerId,
          name: 'Kabir',
          description: 'Young Indian documentary filmmaker wearing glasses and a dark navy jacket.',
          aiTraits:
            'South Asian man in his mid-20s, short black hair, round metal glasses, plaid shirt under dark navy chore jacket, holding a compact cinema camera.',
          imageUrl: '/src/assets/images/style_cinematic_1796919188606.jpg',
        },
      ],
      scenes: [
        {
          id: 'scene_hi_1',
          projectId: 'demo_hindi_monsoon',
          ownerId,
          order: 0,
          title: 'बारिश में पुरानी गली',
          narration:
            'पुरानी दिल्ली की भीगी शाम में कबीर बालकनी से चमकती गलियों को देखता है।',
          dialogue: '',
          visualPrompt:
            '35mm cinematic portrait of Kabir in dark navy jacket and round glasses holding a camera on a balcony overlooking a rainy glowing Indian market street at dusk',
          cameraMotion: 'zoom_in',
          durationSec: 5,
          imageUrl: '/src/assets/images/style_cinematic_1796919188606.jpg',
          status: 'ready',
        },
        {
          id: 'scene_hi_2',
          projectId: 'demo_hindi_monsoon',
          ownerId,
          order: 1,
          title: 'नई कहानी की शुरुआत',
          narration: 'हर चमकती खिड़की के पीछे एक अनसुनी कहानी इंतज़ार कर रही है।',
          dialogue: '"चलो आज की कहानी शुरू करते हैं।"',
          visualPrompt:
            'Warm sunlit attic workshop filled with sketches, blueprints, and inventive tools, cozy cinematic storytelling composition',
          cameraMotion: 'pan_left',
          durationSec: 4,
          imageUrl: '/src/assets/images/style_cartoon_1796919192047.jpg',
          status: 'ready',
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function loadLocalProjects(): StudioProject[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudioProject[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const seeds = createSeedDemoProjects();
  saveLocalProjects(seeds);
  return seeds;
}

export function saveLocalProjects(projects: StudioProject[]) {
  try {
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(projects.slice(0, 25)));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalLogs(): GenerationLogEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_LOGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GenerationLogEntry[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function appendLocalLog(entry: GenerationLogEntry) {
  const existing = loadLocalLogs();
  try {
    localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify([entry, ...existing].slice(0, 100)));
  } catch {
    // ignore
  }
}

export async function ensureUserProfile(user: User): Promise<UserProfileData> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        displayName: data.displayName,
        email: data.email,
        photoURL: data.photoURL || '',
        role: data.role === 'admin' || user.email === BOOTSTRAP_ADMIN_EMAIL ? 'admin' : 'creator',
        credits: Number(data.credits ?? 100),
        totalVideosGenerated: Number(data.totalVideosGenerated ?? 0),
        preferredLanguage: data.preferredLanguage === 'hi' ? 'hi' : 'en',
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    }

    const isBootstrapAdmin = user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
    const payload = {
      uid: sanitizeId(user.uid),
      displayName: clampString(user.displayName || user.email?.split('@')[0] || 'Creator', 100),
      email: clampString(user.email || 'creator@aishorts.app', 254),
      photoURL: clampString(user.photoURL || '', 500),
      role: isBootstrapAdmin ? 'admin' : 'creator',
      credits: isBootstrapAdmin ? 500 : 100,
      totalVideosGenerated: 0,
      preferredLanguage: 'en',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const now = new Date().toISOString();
    return {
      ...payload,
      role: isBootstrapAdmin ? 'admin' : 'creator',
      preferredLanguage: 'en',
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserProfilePrefs(
  uid: string,
  patch: Partial<Pick<UserProfileData, 'displayName' | 'preferredLanguage' | 'credits' | 'totalVideosGenerated'>>
) {
  const userPath = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.displayName !== undefined) clean.displayName = clampString(patch.displayName, 100);
    if (patch.preferredLanguage !== undefined) clean.preferredLanguage = patch.preferredLanguage;
    if (patch.credits !== undefined) clean.credits = Math.max(0, Math.round(patch.credits));
    if (patch.totalVideosGenerated !== undefined) {
      clean.totalVideosGenerated = Math.max(0, Math.round(patch.totalVideosGenerated));
    }
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function listUserProjects(uid: string): Promise<StudioProject[]> {
  const pathStr = 'projects';
  try {
    const q = query(
      collection(db, 'projects'),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const projects: StudioProject[] = [];

    for (const d of snap.docs) {
      const data = d.data();
      const [charSnap, sceneSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'projects', d.id, 'characters'),
            where('ownerId', '==', uid),
            limit(12)
          )
        ),
        getDocs(
          query(
            collection(db, 'projects', d.id, 'scenes'),
            where('ownerId', '==', uid),
            limit(25)
          )
        ),
      ]);

      const characters: CharacterProfile[] = charSnap.docs.map((c) => {
        const cd = c.data();
        return {
          id: cd.id,
          projectId: cd.projectId,
          ownerId: cd.ownerId,
          name: cd.name,
          description: cd.description || '',
          aiTraits: cd.aiTraits || '',
          imageUrl: cd.imageUrl || '',
        };
      });

      const scenes: SceneItem[] = sceneSnap.docs
        .map((s) => {
          const sd = s.data();
          return {
            id: sd.id,
            projectId: sd.projectId,
            ownerId: sd.ownerId,
            order: Number(sd.order ?? 0),
            title: sd.title,
            narration: sd.narration || '',
            dialogue: sd.dialogue || '',
            visualPrompt: sd.visualPrompt || '',
            cameraMotion: sd.cameraMotion || 'zoom_in',
            durationSec: Number(sd.durationSec ?? 4),
            imageUrl: sd.imageUrl || '',
            videoUrl: sd.videoUrl || '',
            audioUrl: sd.audioUrl || '',
            status: sd.status || 'pending',
            errorMessage: sd.errorMessage || '',
          } as SceneItem;
        })
        .sort((a, b) => a.order - b.order);

      projects.push({
        id: data.id,
        ownerId: data.ownerId,
        title: data.title,
        rawStory: data.rawStory || '',
        correctedStory: data.correctedStory || '',
        language: data.language === 'hi' ? 'hi' : 'en',
        platform: data.platform || 'youtube_shorts',
        resolution: data.resolution === '1080p' ? '1080p' : '720p',
        fps: Number(data.fps ?? 30),
        visualStyle: data.visualStyle || '3d_animated',
        voiceGender: data.voiceGender === 'male' ? 'male' : 'female',
        voiceName: data.voiceName || 'Kore',
        narrationSpeed: Number(data.narrationSpeed ?? 1.0),
        musicTrack: data.musicTrack || 'ambient_indigo',
        transitionStyle: data.transitionStyle || 'fade',
        includeIntro: Boolean(data.includeIntro),
        includeOutro: Boolean(data.includeOutro),
        subtitleStyle: data.subtitleStyle || 'cinema_bottom',
        currentStep: data.currentStep || 'story',
        status: data.status || 'draft',
        sceneCount: scenes.length || Number(data.sceneCount ?? 0),
        estimatedCredits: Number(data.estimatedCredits ?? 10),
        lastExportUrl: data.lastExportUrl || '',
        thumbnailUrl: data.thumbnailUrl || '',
        characters,
        scenes,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      });
    }

    return projects;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, pathStr);
  }
}

export async function saveProjectToFirestore(project: StudioProject, uid: string): Promise<void> {
  const projectId = sanitizeId(project.id);
  const projectPath = `projects/${projectId}`;
  const ref = doc(db, 'projects', projectId);

  try {
    const existingSnap = await getDoc(ref);
    const baseFields = {
      title: clampString(project.title || 'Untitled Short', BLUEPRINT_LIMITS.TITLE_MAX),
      rawStory: clampString(project.rawStory || '', BLUEPRINT_LIMITS.STORY_MAX),
      correctedStory: clampString(project.correctedStory || '', BLUEPRINT_LIMITS.STORY_MAX),
      language: project.language,
      platform: project.platform,
      resolution: project.resolution,
      fps: project.fps,
      visualStyle: project.visualStyle,
      voiceGender: project.voiceGender,
      voiceName: clampString(project.voiceName || 'Kore', 40),
      narrationSpeed: Math.max(0.7, Math.min(1.5, Number(project.narrationSpeed) || 1)),
      musicTrack: clampString(project.musicTrack || 'ambient_indigo', 60),
      transitionStyle: project.transitionStyle,
      includeIntro: Boolean(project.includeIntro),
      includeOutro: Boolean(project.includeOutro),
      subtitleStyle: project.subtitleStyle,
      currentStep: project.currentStep,
      status: project.status,
      sceneCount: project.scenes.length,
      estimatedCredits: Math.max(0, Math.min(5000, Math.round(project.estimatedCredits || 0))),
      lastExportUrl: clampString(project.lastExportUrl || '', BLUEPRINT_LIMITS.URL_MAX),
      thumbnailUrl: clampString(project.thumbnailUrl || '', BLUEPRINT_LIMITS.URL_MAX),
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        id: projectId,
        ownerId: sanitizeId(uid),
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }

    // Sync characters subcollection
    for (const ch of project.characters.slice(0, 10)) {
      const charId = sanitizeId(ch.id);
      const charRef = doc(db, 'projects', projectId, 'characters', charId);
      const charSnap = await getDoc(charRef);
      const charFields = {
        name: clampString(ch.name || 'Character', BLUEPRINT_LIMITS.CHARACTER_NAME_MAX),
        description: clampString(ch.description || '', BLUEPRINT_LIMITS.CHARACTER_DESC_MAX),
        aiTraits: clampString(ch.aiTraits || '', BLUEPRINT_LIMITS.CHARACTER_DESC_MAX),
        imageUrl: clampString(ch.imageUrl || '', BLUEPRINT_LIMITS.URL_MAX),
        updatedAt: serverTimestamp(),
      };
      if (charSnap.exists()) {
        await updateDoc(charRef, charFields);
      } else {
        await setDoc(charRef, {
          id: charId,
          projectId,
          ownerId: sanitizeId(uid),
          ...charFields,
          createdAt: serverTimestamp(),
        });
      }
    }

    // Sync scenes subcollection
    for (let i = 0; i < project.scenes.slice(0, 20).length; i++) {
      const sc = project.scenes[i];
      const sceneId = sanitizeId(sc.id);
      const sceneRef = doc(db, 'projects', projectId, 'scenes', sceneId);
      const sceneSnap = await getDoc(sceneRef);
      const sceneFields = {
        order: i,
        title: clampString(sc.title || `Scene ${i + 1}`, BLUEPRINT_LIMITS.SCENE_TITLE_MAX),
        narration: clampString(sc.narration || '', BLUEPRINT_LIMITS.SCENE_NARRATION_MAX),
        dialogue: clampString(sc.dialogue || '', BLUEPRINT_LIMITS.SCENE_NARRATION_MAX),
        visualPrompt: clampString(sc.visualPrompt || '', BLUEPRINT_LIMITS.SCENE_PROMPT_MAX),
        cameraMotion: clampString(sc.cameraMotion || 'zoom_in', 60),
        durationSec: Math.max(1, Math.min(20, Number(sc.durationSec) || 4)),
        imageUrl: clampString(sc.imageUrl || '', BLUEPRINT_LIMITS.URL_MAX),
        videoUrl: clampString(sc.videoUrl || '', BLUEPRINT_LIMITS.URL_MAX),
        audioUrl: clampString(sc.audioUrl || '', BLUEPRINT_LIMITS.URL_MAX),
        status: sc.status || 'pending',
        errorMessage: clampString(sc.errorMessage || '', 500),
        updatedAt: serverTimestamp(),
      };
      if (sceneSnap.exists()) {
        await updateDoc(sceneRef, sceneFields);
      } else {
        await setDoc(sceneRef, {
          id: sceneId,
          projectId,
          ownerId: sanitizeId(uid),
          ...sceneFields,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, projectPath);
  }
}

export async function deleteProjectFromFirestore(projectId: string): Promise<void> {
  const safeId = sanitizeId(projectId);
  try {
    await deleteDoc(doc(db, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${safeId}`);
  }
}

export async function logGenerationToFirestore(entry: GenerationLogEntry): Promise<void> {
  const logId = sanitizeId(entry.id);
  try {
    await setDoc(doc(db, 'generation_logs', logId), {
      id: logId,
      ownerId: sanitizeId(entry.ownerId),
      projectId: sanitizeId(entry.projectId),
      stage: clampString(entry.stage, 60),
      provider: clampString(entry.provider, 80),
      status: entry.status,
      creditsUsed: Math.max(0, Math.min(500, Number(entry.creditsUsed) || 0)),
      durationMs: Math.max(0, Math.min(600000, Number(entry.durationMs) || 0)),
      errorMessage: clampString(entry.errorMessage || '', 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `generation_logs/${logId}`);
  }
}

export async function loadAdminData(): Promise<{
  users: UserProfileData[];
  logs: GenerationLogEntry[];
  config: ProviderConfigData | null;
}> {
  try {
    const [usersSnap, logsSnap, configSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(50))),
      getDocs(query(collection(db, 'generation_logs'), orderBy('createdAt', 'desc'), limit(50))),
      getDoc(doc(db, 'admin_config', 'default')),
    ]);

    const users: UserProfileData[] = usersSnap.docs.map((d) => {
      const u = d.data();
      return {
        uid: u.uid,
        displayName: u.displayName,
        email: u.email,
        photoURL: u.photoURL || '',
        role: u.role === 'admin' ? 'admin' : 'creator',
        credits: Number(u.credits ?? 0),
        totalVideosGenerated: Number(u.totalVideosGenerated ?? 0),
        preferredLanguage: u.preferredLanguage === 'hi' ? 'hi' : 'en',
        createdAt: toIsoString(u.createdAt),
        updatedAt: toIsoString(u.updatedAt),
      };
    });

    const logs: GenerationLogEntry[] = logsSnap.docs.map((d) => {
      const l = d.data();
      return {
        id: l.id,
        ownerId: l.ownerId,
        projectId: l.projectId,
        stage: l.stage,
        provider: l.provider,
        status: l.status,
        creditsUsed: Number(l.creditsUsed ?? 0),
        durationMs: Number(l.durationMs ?? 0),
        errorMessage: l.errorMessage || '',
        createdAt: toIsoString(l.createdAt),
      };
    });

    const config = configSnap.exists()
      ? ({
          ...(configSnap.data() as Omit<ProviderConfigData, 'updatedAt'>),
          updatedAt: toIsoString(configSnap.data().updatedAt),
        } as ProviderConfigData)
      : null;

    return { users, logs, config };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function saveAdminProviderConfig(
  config: Omit<ProviderConfigData, 'id' | 'updatedBy' | 'updatedAt'>,
  adminUid: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'admin_config', 'default'), {
      id: 'default',
      llmProvider: clampString(config.llmProvider, 80),
      imageProvider: clampString(config.imageProvider, 80),
      videoProvider: clampString(config.videoProvider, 80),
      ttsProvider: clampString(config.ttsProvider, 80),
      musicProvider: clampString(config.musicProvider, 80),
      defaultCreditsForNewUsers: Math.max(0, Math.min(10000, Number(config.defaultCreditsForNewUsers) || 100)),
      maxScenesPerShort: Math.max(1, Math.min(20, Number(config.maxScenesPerShort) || 6)),
      updatedBy: sanitizeId(adminUid),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'admin_config/default');
  }
}
