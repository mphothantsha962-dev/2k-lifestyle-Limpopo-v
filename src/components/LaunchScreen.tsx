import React, { useEffect, useState } from 'react';
import {
  Globe,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  Settings,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { CHARACTER_PRESETS, formatRands } from '../game/catalog';
import { RoomSummary, SaveState } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface LaunchScreenProps {
  saveState: SaveState;
  onStartOffline: (playerName: string) => void;
  onStartOnline: (playerName: string, roomId: string) => void;
  onOpenSettings: () => void;
  onResetSave: () => void;
}

export const LaunchScreen: React.FC<LaunchScreenProps> = ({
  saveState,
  onStartOffline,
  onStartOnline,
  onOpenSettings,
  onResetSave,
}) => {
  const [playerName, setPlayerName] = useState(saveState.playerName || 'Thabo_2K');
  const [modeTab, setModeTab] = useState<'offline' | 'online'>('offline');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [selectedRoom, setSelectedRoom] = useState('limpopo-central');
  const [customRoom, setCustomRoom] = useState('');
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [exitBanner, setExitBanner] = useState(false);

  const hasSavedCareer =
    saveState.completedMissions > 0 ||
    saveState.cash !== 500 ||
    saveState.ownedHouses.length > 1 ||
    saveState.ownedVehicles.length > 2 ||
    saveState.ownedJets.length > 0 ||
    saveState.castleRented;

  const lockedChar =
    CHARACTER_PRESETS.find((c) => c.id === saveState.characterId) || CHARACTER_PRESETS[0];

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: RoomSummary[] };
        setRooms(data.rooms || []);
      }
    } catch {
      // ignore offline fetch error
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = playerName.trim() || 'Thabo_2K';
    if (modeTab === 'offline') {
      onStartOffline(cleanName);
    } else {
      const targetRoom = customRoom.trim()
        ? customRoom.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '')
        : selectedRoom;
      onStartOnline(cleanName, targetRoom || 'limpopo-central');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center bg-[#090c12]/95 p-3 sm:p-4 md:p-8 overflow-y-auto">
      <div className="my-auto w-full max-w-5xl rounded-2xl border border-slate-800 bg-[#0f131b] shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Hero Artwork */}
        <div className="lg:col-span-7 flex flex-col bg-[#07090e] border-b lg:border-b-0 lg:border-r border-slate-800">
          <div className="relative flex-1 min-h-[240px] sm:min-h-[320px] lg:min-h-[470px] flex items-center justify-center p-3 sm:p-4 bg-[#07090e]">
            <img
              src="/assets/aistudio/IMG-20261201-WA6464_0fbc47c9.jpg"
              alt="2K LIFESTYLE 2026 Limpopo Version Extreme Edition artwork"
              referrerPolicy="no-referrer"
              className="w-full h-full max-h-[480px] object-contain rounded-xl"
            />
          </div>
          <div className="px-6 py-4 bg-[#0b0e16] border-t border-slate-800/90 space-y-1.5">
            <p className="text-xs font-medium text-amber-400">
              Made in Tibane, Limpopo · 5 Districts · 20+ Towns · 3 Airports · Polokwane Castle
            </p>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Drive automatic D-N-P-R cars, buy or rent the Polokwane Hilltop Castle Mansion, fly
              your Private Jet, unlock guns after Mission 25, and build your Limpopo empire.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
              <span>5 Glass Dealerships</span>
              <span aria-hidden="true">·</span>
              <span>20 Openable Houses</span>
              <span aria-hidden="true">·</span>
              <span>3 Private Jets</span>
              <span aria-hidden="true">·</span>
              <span>150 Missions</span>
            </div>
          </div>
        </div>

        {/* Right Big-Game Start Menu (PLAY / CONTINUE / SETTINGS / NEW GAME / EXIT) */}
        <form onSubmit={handleLaunch} className="lg:col-span-5 p-6 md:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/aistudio/IMG-20261130-WA5996_8bf15ef1.jpg"
                  alt="2K LIFESTYLE game icon"
                  className="w-12 h-12 rounded-xl object-cover border border-amber-500/40 shadow-md shrink-0"
                />
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Start Menu</h2>
                  <p className="text-xs text-amber-300 font-medium">
                    {lockedChar.title} · {formatRands(saveState.cash + saveState.bank)}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-bold text-slate-200 whitespace-nowrap">
                {saveState.completedMissions}/150 Missions
              </span>
            </div>

            <div>
              <label htmlFor="player-name" className="block text-xs font-medium text-slate-300 mb-1">
                Player Name
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={22}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="e.g. Thabo_2K"
                className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>

            {/* Session Mode */}
            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1">Mode</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0b0e14] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setModeTab('offline')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    modeTab === 'offline'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Offline Solo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModeTab('online');
                    fetchRooms();
                  }}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    modeTab === 'online'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Online Friends
                </button>
              </div>
            </div>

            {modeTab === 'online' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">Public & Friend Servers</span>
                  <button
                    type="button"
                    onClick={fetchRooms}
                    className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                </div>

                <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                  {(rooms.length > 0
                    ? rooms
                    : [
                        { id: 'limpopo-central', name: 'Limpopo Central', playerCount: 0, maxPlayers: 24 },
                        { id: 'polokwane-vip', name: 'Polokwane & Mall', playerCount: 0, maxPlayers: 24 },
                        { id: 'tibane-crew', name: 'Tibane & Seshego Crew', playerCount: 0, maxPlayers: 24 },
                      ]
                  ).map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => {
                        setSelectedRoom(room.id);
                        setCustomRoom('');
                      }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                        selectedRoom === room.id && !customRoom
                          ? 'border-amber-500 bg-amber-500/10 text-white'
                          : 'border-slate-800 bg-[#0b0e14] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="font-medium truncate">{room.name}</span>
                      <span className="font-mono-num text-slate-400 flex items-center gap-1 shrink-0">
                        <Users className="w-3 h-3" />
                        {room.playerCount}/{room.maxPlayers}
                      </span>
                    </button>
                  ))}
                </div>

                <input
                  id="custom-room"
                  type="text"
                  maxLength={24}
                  value={customRoom}
                  onChange={(e) => setCustomRoom(e.target.value)}
                  placeholder="Private Friend Room Code (optional)"
                  className="w-full rounded-lg border border-slate-700 bg-[#0b0e14] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}

            {exitBanner && (
              <div className="p-3 rounded-xl border border-slate-700 bg-[#0b0e14] text-xs text-slate-300 flex items-center justify-between gap-2">
                <span>Session paused on Start Menu. Press PLAY anytime to return to Limpopo!</span>
                <button
                  type="button"
                  onClick={() => setExitBanner(false)}
                  className="px-2 py-1 rounded bg-slate-800 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>

          {/* Primary Menu Buttons: CONTINUE / PLAY / SETTINGS / NEW GAME / EXIT */}
          <div className="space-y-2.5 pt-2 border-t border-slate-800">
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm py-3 px-5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {hasSavedCareer ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>
                {modeTab === 'online'
                  ? 'PLAY ONLINE CREW'
                  : hasSavedCareer
                    ? 'CONTINUE CAREER'
                    : 'PLAY LIMPOPO'}
              </span>
            </button>

            <PWAInstallButton variant="primary" />

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-700 bg-[#0b0e14] hover:border-amber-500/60 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400" />
                SETTINGS
              </button>

              {!confirmNewGame ? (
                <button
                  type="button"
                  onClick={() => setConfirmNewGame(true)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-700 bg-[#0b0e14] hover:border-rose-500/60 text-xs font-semibold text-rose-300 cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  NEW GAME
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmNewGame(false);
                    onResetSave();
                  }}
                  className="flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-extrabold text-white cursor-pointer whitespace-nowrap"
                >
                  CONFIRM RESET
                </button>
              )}

              <button
                type="button"
                onClick={() => setExitBanner(true)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-700 bg-[#0b0e14] hover:bg-slate-800 text-xs font-semibold text-slate-300 cursor-pointer whitespace-nowrap"
              >
                <Power className="w-3.5 h-3.5 text-slate-400" />
                EXIT
              </button>
            </div>

            <p className="text-[11px] text-slate-400 text-center">
              M Big Map · V Camera · ESC Pause · F Enter Car/Jet · R Radio · G Gun (M25+)
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};
