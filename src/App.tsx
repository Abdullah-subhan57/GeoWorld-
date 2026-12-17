import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { CampaignSetup } from './components/CampaignSetup';
import { GameHUD } from './components/GameHUD';
import { HistoryLearningScreen } from './components/HistoryLearningScreen';
import { MainMenu } from './components/MainMenu';
import {
  CreditsScreen,
  LoadCampaignScreen,
  SettingsScreen,
  TutorialsScreen,
} from './components/SecondaryScreens';
import { WorldExplorer } from './components/WorldExplorer';
import { auth, onAuthStateChanged, testConnection } from './firebase';
import { ensureUserProfile } from './storage/cloudSync';
import { useGameStore } from './store/gameStore';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const initApp = useGameStore((s) => s.initApp);
  const setAuthState = useGameStore((s) => s.setAuthState);
  const syncCloudData = useGameStore((s) => s.syncCloudData);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    void initApp();
    void testConnection();
  }, [initApp]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const lang = useGameStore.getState().settings.language;
        await ensureUserProfile(user, lang).catch(() => undefined);
        setAuthState({
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        });
        void syncCloudData();
      } else {
        setAuthState(null);
      }
    });
    return () => unsub();
  }, [setAuthState, syncCloudData]);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#0a1019] text-slate-100">
      {mapsQuotaExceeded && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 max-w-2xl w-[calc(100%-2rem)] bg-amber-950/95 border border-amber-500/70 text-amber-100 px-4 py-2.5 rounded-xl shadow-2xl flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-200 hover:text-white"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account. IMPERIA 3D Globe &amp; 2D Strategic Maps continue normally.
            </span>
          </div>
          <button
            onClick={() => setMapsQuotaExceeded(false)}
            className="p-1 rounded hover:bg-amber-900/60 text-amber-200 cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {screen === 'MAIN_MENU' && <MainMenu />}
      {screen === 'CAMPAIGN_SETUP' && <CampaignSetup />}
      {screen === 'PLAYING' && <GameHUD />}
      {screen === 'WORLD_EXPLORER' && <WorldExplorer />}
      {screen === 'HISTORY_LEARNING' && <HistoryLearningScreen />}
      {screen === 'LOAD_CAMPAIGN' && <LoadCampaignScreen />}
      {screen === 'TUTORIALS' && <TutorialsScreen />}
      {screen === 'SETTINGS' && <SettingsScreen />}
      {screen === 'CREDITS' && <CreditsScreen />}
    </div>
  );
}
