import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Flame,
  Maximize2,
  Minimize2,
  Music,
  Newspaper,
  Pause,
  Play,
  Power,
  ShoppingBag,
  Smile,
  Sofa,
  Sparkles,
  Trophy,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { RADIO_STATIONS, soundEngine } from '../game/audio';
import { formatRands, TV_SHOP_CATALOG } from '../game/catalog';
import { RadioStationId } from '../game/types';

export type TvCategoryId =
  | 'all'
  | 'sports'
  | 'movies'
  | 'wwe'
  | 'songs'
  | 'cartoons'
  | 'shows'
  | 'shop';

export interface TvChannelDef {
  id: string;
  number: number;
  name: string;
  network: string;
  category: Exclude<TvCategoryId, 'all' | 'shop'>;
  programTitle: string;
  episodeInfo: string;
  description: string;
  accent: string;
  radioStationId?: RadioStationId;
  subtitles: string[];
}

export const TV_CHANNELS: TvChannelDef[] = [
  {
    id: 'ch_sports_psl',
    number: 201,
    name: 'SuperSport PSL',
    network: 'SS4 Mzansi',
    category: 'sports',
    programTitle: 'Polokwane City vs Sundowns — Live Derby',
    episodeInfo: 'Matchday 24 · Peter Mokaba Stadium',
    description: 'Live South African Premiership football action, quick passes, and thunderbolt goals.',
    accent: '#22c55e',
    subtitles: [
      'Commentary: "Through-ball down the right wing inside Peter Mokaba Stadium!"',
      'Commentary: "What a strike from 25 yards — top corner!!"',
      'Crowd roaring in Polokwane! Possession: POL 52% · SUN 48%.',
    ],
  },
  {
    id: 'ch_sports_kyalami',
    number: 202,
    name: 'Kyalami Motorsport',
    network: 'SS Motorsport',
    category: 'sports',
    programTitle: '2K GT3 Endurance Grand Prix',
    episodeInfo: 'Lap 18 / 25 · Limpopo Raceway',
    description: 'High-speed GT supercars battling wheel-to-wheel through the apex kerbs.',
    accent: '#ef4444',
    subtitles: [
      'Pit Wall: "Clean overtake into Turn 1 at 268 km/h!"',
      'Fastest sector recorded by the #2K Mzansi Gold GT!',
      'Final laps approaching — slipstream battle down the main straight!',
    ],
  },
  {
    id: 'ch_sports_rugby',
    number: 203,
    name: 'Springboks Rugby',
    network: 'SS1 HD',
    category: 'sports',
    programTitle: 'Castle Rugby Championship — Test Match',
    episodeInfo: '2nd Half · 68:00 · Ellis Park',
    description: 'Crunch tackles, sweeping backline passes, and match-winning tries.',
    accent: '#10b981',
    subtitles: [
      'Commentary: "Springboks spin it wide — wing sprints past two defenders!"',
      'TRY! Green and gold eruption across the stadium!',
      'Conversion sailing cleanly right between the uprights!',
    ],
  },
  {
    id: 'ch_wwe_smackdown',
    number: 401,
    name: 'WWE SmackDown',
    network: 'WWE Network SA',
    category: 'wwe',
    programTitle: 'WWE Mzansi Tour — Heavyweight Clash',
    episodeInfo: 'Main Event · No Disqualification',
    description: 'High-flying top-rope dives, bodyslams, steel steps, and championship pins.',
    accent: '#3b82f6',
    subtitles: [
      'Announcer: "OFF THE TOP ROPE! WHAT A MASSIVE ELBOW DROP!"',
      'Referee counts: "ONE... TWO... KICKOUT AT TWO AND A HALF!"',
      'Crowd chants "THIS IS AWESOME!" inside the arena!',
    ],
  },
  {
    id: 'ch_wwe_mania',
    number: 402,
    name: 'WWE WrestleMania',
    network: 'WWE PPV',
    category: 'wwe',
    programTitle: 'Undisputed Championship Steel Cage Match',
    episodeInfo: 'Live Pay-Per-View · Main Event',
    description: 'Championship gold on the line inside a towering steel cage with pyro.',
    accent: '#f59e0b',
    subtitles: [
      'Pyro explodes as the Champion enters with the Golden Belt!',
      'SUPLEX CITY inside the steel cage — the ring shakes!',
      'ONE... TWO... THREE! NEW UNDISPUTED CHAMPION!',
    ],
  },
  {
    id: 'ch_movie_heist',
    number: 301,
    name: 'Mzansi Cinema 1',
    network: '2K Movies HD',
    category: 'movies',
    programTitle: 'Gold Reef Heist (2026 Action Blockbuster)',
    episodeInfo: 'Action / Thriller · 1h 58m',
    description: 'Armored convoy escapes through downtown Jozi skyscrapers while choppers lock spotlights.',
    accent: '#f97316',
    subtitles: [
      '[Helicopter blades thunder above downtown towers]',
      'Driver: "Hit the nitro — N1 North bridge is three blocks ahead!"',
      '[Dramatic orchestral bass swells across the highway chase]',
    ],
  },
  {
    id: 'ch_movie_tibane',
    number: 302,
    name: 'Cinema Noir',
    network: 'BoxOffice SA',
    category: 'movies',
    programTitle: 'Midnight in Tibane (Crime Mystery)',
    episodeInfo: 'Drama / Mystery · 2h 04m',
    description: 'A lone investigator uncovers hidden gold routes on a rain-slicked neon night.',
    accent: '#a855f7',
    subtitles: [
      '[Thunder rumbles across wet asphalt streets]',
      'Detective: "Every taxi plate in Capricorn leads back to one warehouse."',
      '[Suspenseful piano motif fades in]',
    ],
  },
  {
    id: 'ch_movie_safari',
    number: 303,
    name: 'Safari Cinema',
    network: 'Kruger DocuFilm',
    category: 'movies',
    programTitle: 'Kings of Kruger & Soutpansberg',
    episodeInfo: '4K Nature Feature · 1h 32m',
    description: 'Golden-hour wildlife cinematography across the Limpopo bushveld and Letaba River.',
    accent: '#eab308',
    subtitles: [
      'Narrator: "As the African sun sinks behind Soutpansberg, the pride awakens."',
      'Elephant herds gather along the shimmering Letaba River.',
      'Filmed on location in Limpopo Province.',
    ],
  },
  {
    id: 'ch_song_amapiano',
    number: 501,
    name: 'Channel O Piano',
    network: 'Channel O Live',
    category: 'songs',
    programTitle: 'Amapiano Sunset Studio Session',
    episodeInfo: 'Live DJ Set · Real Audio Active',
    description: 'Real live Amapiano log-drums and basslines synced with concert visuals.',
    accent: '#f59e0b',
    radioStationId: 'amapiano',
    subtitles: [
      'Now Playing: Tibane Log-Drum Sunset (feat. Mzansi Keys)',
      'Live Club Floor · 112 BPM Amapiano Groove',
      'Turn up your TV volume for live studio audio!',
    ],
  },
  {
    id: 'ch_song_hiphop',
    number: 502,
    name: 'MTV Base Mzansi',
    network: 'MTV Base 322',
    category: 'songs',
    programTitle: 'SA Hip-Hop & Kwaito Countdown',
    episodeInfo: 'Top 10 Music Videos · Real Audio',
    description: 'Street anthems, 808s, and township classics straight from the music video stage.',
    accent: '#38bdf8',
    radioStationId: 'hiphop',
    subtitles: [
      'Now Playing: Limpopo Hustle 808s · #1 Video',
      'Use the station selector below to switch between Hip-Hop, Kwaito & Gqom!',
      'Live music video stage lighting synced to the beat.',
    ],
  },
  {
    id: 'ch_song_heritage',
    number: 503,
    name: 'Limpopo Beat TV',
    network: 'Mzansi Vibe',
    category: 'songs',
    programTitle: 'Venda, Pedi, Tsonga & Gospel Live',
    episodeInfo: 'Cultural Music Showcase · Real Audio',
    description: 'Authentic Limpopo sounds across Tshivenda, Sepedi, Xitsonga, and Gospel.',
    accent: '#c084fc',
    radioStationId: 'pedi',
    subtitles: [
      'Live Limpopo Cultural Festival Stage!',
      'Pick any South African groove from the music bar below.',
      'Polokwane · Thohoyandou · Giyani · Sekhukhune',
    ],
  },
  {
    id: 'ch_toon_kasi',
    number: 601,
    name: 'Cartoon Zone',
    network: 'Toons Network',
    category: 'cartoons',
    programTitle: 'Super Kasi Kid & Turbo Bakkie',
    episodeInfo: 'Season 3 · Episode 12 · Animated',
    description: 'Colorful Saturday-morning superhero cartoon adventures with comic blasts.',
    accent: '#fb7185',
    subtitles: [
      'Super Kasi Kid: "POW! Nobody steals granny’s vetkoek on my watch!"',
      'BOING! Turbo Bakkie leaps right over the taxi rank!',
      'Next up: Super Kasi Kid vs Doctor Pothole!',
    ],
  },
  {
    id: 'ch_toon_jungle',
    number: 602,
    name: 'Jungle Pals TV',
    network: 'Kids Planet',
    category: 'cartoons',
    programTitle: 'Simba & Baobab Friends',
    episodeInfo: 'Animated Series · Family Fun',
    description: 'Cheerful savannah animals singing and racing around the giant baobab tree.',
    accent: '#fbbf24',
    subtitles: [
      'Little Lion: "Last one to the baobab tree buys ice cream!"',
      'Tweety Bird: "Chirp-chirp! Look at that rainbow over Waterberg!"',
      'Haha! Everyone dances under the sunny sky!',
    ],
  },
  {
    id: 'ch_show_royals',
    number: 101,
    name: 'Mzansi Magic',
    network: 'CH 161 Prime',
    category: 'shows',
    programTitle: 'Limpopo Royals — Prime Time Drama',
    episodeInfo: 'Season Finale · Drama Series',
    description: 'High-stakes family drama, luxury mansions, and shocking cliffhanger twists.',
    accent: '#ec4899',
    subtitles: [
      'Kgosi: "You signed the Polokwane Castle deed behind my back?!"',
      'Thandi: "The empire belongs to whoever builds it, darling."',
      '[Gasps in the penthouse — To Be Continued!]',
    ],
  },
  {
    id: 'ch_show_cribs',
    number: 102,
    name: '2K Lifestyle Cribs',
    network: 'Lifestyle HD',
    category: 'shows',
    programTitle: 'Inside Polokwane’s R9M Hilltop Castle & Garages',
    episodeInfo: 'Reality Tour · Luxury Homes',
    description: 'Tour South Africa’s wildest mansions, private jets, and hypercars.',
    accent: '#14b8a6',
    subtitles: [
      'Host: "Welcome to the Castle — private cinema, helipad, and 5-star pool!"',
      'Checking out the tuned Gold Edition coupe in the showroom.',
      'Living the 2K Lifestyle across all 5 Limpopo districts.',
    ],
  },
  {
    id: 'ch_show_news',
    number: 701,
    name: 'SABC 2K News',
    network: 'News 404',
    category: 'shows',
    programTitle: 'Limpopo Evening News & Weather',
    episodeInfo: 'Live Broadcast · Polokwane Desk',
    description: 'Breaking headlines from Polokwane CBD, Golden Coast beachfront, and N1 highway.',
    accent: '#0ea5e9',
    subtitles: [
      'BREAKING: Record crowds enjoying the new Golden Coast Beachfront & Pier.',
      'TRAFFIC: Smooth flow along the N1 Highway and Letaba River Bridge.',
      'WEATHER: Warm 28°C sunshine with scattered afternoon storms.',
    ],
  },
  {
    id: 'ch_show_comedy',
    number: 702,
    name: 'Comedy Central SA',
    network: 'Laughs 122',
    category: 'shows',
    programTitle: 'Polokwane Comedy Night Live',
    episodeInfo: 'Stand-Up Special · Uncut',
    description: 'Non-stop South African stand-up comedy about taxis, load-shedding, and braais.',
    accent: '#facc15',
    subtitles: [
      'Comedian: "In Limpopo, a 2-minute taxi ride starts with three life lessons!"',
      '[Audience erupts in laughter and applause!]',
      'Comedian: "Pass the chakalaka — this braai is going till midnight!"',
    ],
  },
];

const CATEGORIES: Array<{ id: TvCategoryId; label: string; icon: React.ReactNode }> = [
  { id: 'all', label: 'All TV', icon: <Tv className="w-3.5 h-3.5" /> },
  { id: 'sports', label: 'Sports', icon: <Trophy className="w-3.5 h-3.5" /> },
  { id: 'movies', label: 'Movies', icon: <Film className="w-3.5 h-3.5" /> },
  { id: 'wwe', label: 'WWE', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'songs', label: 'Songs', icon: <Music className="w-3.5 h-3.5" /> },
  { id: 'cartoons', label: 'Cartoons', icon: <Smile className="w-3.5 h-3.5" /> },
  { id: 'shows', label: 'Shows & News', icon: <Newspaper className="w-3.5 h-3.5" /> },
  { id: 'shop', label: 'TV Shop', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
];

interface TvCommercialDef {
  id: string;
  brand: string;
  tagline: string;
  offer: string;
  bgTop: string;
  bgBottom: string;
  accent: string;
}

const TV_COMMERCIAL_ADS: TvCommercialDef[] = [
  {
    id: 'ad_nandos',
    brand: "Nando's Mzansi Peri-Peri",
    tagline: 'Flame-Grilled Over Real Limpopo Coals!',
    offer: 'Half Chicken & Spicy Chips · Order or Cook Tonight!',
    bgTop: '#7f1d1d',
    bgBottom: '#1c1917',
    accent: '#ef4444',
  },
  {
    id: 'ad_motors',
    brand: '2K Motors Sandton & Polokwane',
    tagline: 'Drive Your Dream Supercar or G-Wagon Today',
    offer: 'Visit Any Showroom on the Map · Test Drives Open!',
    bgTop: '#1e293b',
    bgBottom: '#090d14',
    accent: '#f59e0b',
  },
  {
    id: 'ad_engen',
    brand: 'Engen 1-Stop & Sasol Ultra City',
    tagline: 'Full Tank, Nitro Boost & Car Service in Seconds',
    offer: '3 Highway Stations Open 24/7 Across Limpopo!',
    bgTop: '#0c4a6e',
    bgBottom: '#090d14',
    accent: '#38bdf8',
  },
  {
    id: 'ad_network',
    brand: 'Mzansi 5G HyperNet',
    tagline: 'Full Bars From Tibane Village to Beitbridge',
    offer: 'Unlimited Music Streaming & Instant Taxi Dispatch!',
    bgTop: '#422006',
    bgBottom: '#0f172a',
    accent: '#facc15',
  },
  {
    id: 'ad_castle',
    brand: 'Polokwane Hilltop Castle Realty',
    tagline: 'Private Cinema, Helipad & 10-Car Mansion Garage',
    offer: 'Buy Forever or Rent Monthly — Live Like Royalty!',
    bgTop: '#3b0764',
    bgBottom: '#090d14',
    accent: '#c084fc',
  },
];

interface HouseTvModalProps {
  houseName: string;
  totalCash: number;
  initialTab?: TvCategoryId;
  onBuyTvShopItem: (itemId: string) => void;
  onWatchChillReward: (channelName: string) => void;
  onWatchAdReward?: (brandName: string, amount: number) => void;
  onSitOnCouch: () => void;
  onClose: () => void;
}

export const HouseTvModal: React.FC<HouseTvModalProps> = ({
  houseName,
  totalCash,
  initialTab = 'all',
  onBuyTvShopItem,
  onWatchChillReward,
  onWatchAdReward,
  onSitOnCouch,
  onClose,
}) => {
  const [category, setCategory] = useState<TvCategoryId>(initialTab);
  const [selectedChannelId, setSelectedChannelId] = useState<string>(TV_CHANNELS[0].id);
  const [tvOn, setTvOn] = useState(true);
  const [paused, setPaused] = useState(false);
  const [tvMuted, setTvMuted] = useState(false);
  const [fullscreenTv, setFullscreenTv] = useState(false);
  const [selectedMusicStation, setSelectedMusicStation] = useState<RadioStationId>('amapiano');
  const [staticFlash, setStaticFlash] = useState(0);
  const [subtitleIdx, setSubtitleIdx] = useState(0);
  const [chillClaimedIds, setChillClaimedIds] = useState<Record<string, boolean>>({});
  const [activeAdIndex, setActiveAdIndex] = useState<number | null>(null);
  const [adSecondsLeft, setAdSecondsLeft] = useState(0);
  const showSecondsRef = useRef(0);
  const adRewardPendingRef = useRef(false);
  const onWatchAdRewardRef = useRef(onWatchAdReward);

  useEffect(() => {
    onWatchAdRewardRef.current = onWatchAdReward;
  }, [onWatchAdReward]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spectrumBufRef = useRef<number[]>(new Array(24).fill(0.15));
  const priorRadioStationRef = useRef<RadioStationId>(soundEngine.getRadioStation());

  const activeChannel = useMemo(
    () => TV_CHANNELS.find((c) => c.id === selectedChannelId) || TV_CHANNELS[0],
    [selectedChannelId]
  );

  const visibleChannels = useMemo(() => {
    if (category === 'all' || category === 'shop') return TV_CHANNELS;
    return TV_CHANNELS.filter((c) => c.category === category);
  }, [category]);

  // Switch channel helper with authentic static burst + sound effect
  const selectChannel = (ch: TvChannelDef) => {
    setTvOn(true);
    setPaused(false);
    setSelectedChannelId(ch.id);
    setSubtitleIdx(0);
    setStaticFlash(1);
    if (ch.radioStationId) {
      setSelectedMusicStation(ch.radioStationId);
    }
    if (category === 'shop') {
      setCategory('all');
    }
    if (!tvMuted) {
      soundEngine.playRadioStaticBurst();
      if (ch.category === 'wwe') soundEngine.playPunch(true);
      else if (ch.category === 'sports') soundEngine.playIndicatorClick(true);
      else if (ch.category === 'cartoons') soundEngine.playEat();
    }
  };

  const stepChannel = (dir: -1 | 1) => {
    const idx = TV_CHANNELS.findIndex((c) => c.id === activeChannel.id);
    const nextIdx = (idx + dir + TV_CHANNELS.length) % TV_CHANNELS.length;
    selectChannel(TV_CHANNELS[nextIdx]);
  };

  // Sync real audio playback when watching Songs channels
  useEffect(() => {
    if (!tvOn || paused || tvMuted || category === 'shop') {
      soundEngine.setRadioState(priorRadioStationRef.current, false);
      return;
    }
    if (activeChannel.category === 'songs') {
      soundEngine.setRadioState(selectedMusicStation, true);
    } else {
      soundEngine.setRadioState(priorRadioStationRef.current, false);
    }
  }, [tvOn, paused, tvMuted, category, activeChannel.category, selectedMusicStation]);

  // Restore prior audio state on close
  useEffect(() => {
    const prevStation = priorRadioStationRef.current;
    return () => {
      soundEngine.setRadioState(prevStation, false);
    };
  }, []);

  // Rotate broadcast subtitles smoothly every 4 seconds
  useEffect(() => {
    if (!tvOn || paused) return;
    const id = window.setInterval(() => {
      setSubtitleIdx((s) => (s + 1) % activeChannel.subtitles.length);
    }, 4000);
    return () => clearInterval(id);
  }, [tvOn, paused, activeChannel]);

  // Automatic TV Commercial Ad Break every 22 seconds of viewing
  useEffect(() => {
    if (!tvOn || paused || category === 'shop') return;
    const timer = window.setInterval(() => {
      if (activeAdIndex !== null) {
        setAdSecondsLeft((sec) => Math.max(0, sec - 1));
      } else {
        showSecondsRef.current += 1;
        if (showSecondsRef.current >= 22) {
          showSecondsRef.current = 0;
          const nextAd = Math.floor(Math.random() * TV_COMMERCIAL_ADS.length);
          adRewardPendingRef.current = true;
          setActiveAdIndex(nextAd);
          setAdSecondsLeft(6);
          setStaticFlash(0.6);
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [tvOn, paused, category, activeAdIndex]);

  // Pay out TV ad sponsor reward in an effect after the countdown finishes (never inside a state updater)
  useEffect(() => {
    if (activeAdIndex === null || adSecondsLeft > 0 || !adRewardPendingRef.current) return;
    adRewardPendingRef.current = false;
    const finishedAd = TV_COMMERCIAL_ADS[activeAdIndex];
    setActiveAdIndex(null);
    showSecondsRef.current = 0;
    if (finishedAd) {
      onWatchAdRewardRef.current?.(finishedAd.brand, 250);
    }
  }, [activeAdIndex, adSecondsLeft]);

  // Live 60fps HTML5 Canvas Broadcast Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();
    let lastClock = startTime;
    let simTime = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastClock) / 1000);
      lastClock = now;
      if (!paused && tvOn) {
        simTime += dt;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (!tvOn) {
        ctx.fillStyle = '#04070d';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TV POWERED OFF — PRESS POWER TO WATCH', w / 2, h / 2);
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // Render Animated TV Commercial Ad Spot during Ad Breaks
      if (activeAdIndex !== null) {
        const ad = TV_COMMERCIAL_ADS[activeAdIndex % TV_COMMERCIAL_ADS.length];
        const adGrad = ctx.createLinearGradient(0, 0, w, h);
        adGrad.addColorStop(0, ad.bgTop);
        adGrad.addColorStop(1, ad.bgBottom);
        ctx.fillStyle = adGrad;
        ctx.fillRect(0, 0, w, h);

        // Sweeping commercial light burst
        const pulse = 85 + Math.sin(simTime * 5) * 18;
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = ad.accent;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.44, pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Spinning commercial frame & showcase icon
        ctx.save();
        ctx.translate(w / 2, h * 0.34);
        ctx.rotate(Math.sin(simTime * 2.5) * 0.08);
        ctx.strokeStyle = ad.accent;
        ctx.lineWidth = 4;
        ctx.strokeRect(-140, -34, 280, 68);
        ctx.fillStyle = 'rgba(9, 13, 20, 0.88)';
        ctx.fillRect(-138, -32, 276, 64);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ad.brand.toUpperCase(), 0, 6);
        ctx.restore();

        ctx.fillStyle = ad.accent;
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ad.tagline, w / 2, h * 0.62);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 13px system-ui, sans-serif';
        ctx.fillText(ad.offer, w / 2, h * 0.72);

        // Sponsored Ad Bug
        ctx.fillStyle = '#facc15';
        ctx.fillRect(16, 16, 138, 26);
        ctx.fillStyle = '#090d14';
        ctx.font = '900 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`TV COMMERCIAL · ${adSecondsLeft}s`, 85, 33);

        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // Draw channel-specific animated world
      const cat = activeChannel.category;

      if (cat === 'sports') {
        if (activeChannel.id === 'ch_sports_kyalami') {
          // Kyalami Motorsport Racing Broadcast
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          grad.addColorStop(0, '#0f172a');
          grad.addColorStop(0.35, '#1e293b');
          grad.addColorStop(0.36, '#14532d');
          grad.addColorStop(1, '#052e16');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);

          // Oval circuit
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 56;
          ctx.beginPath();
          ctx.ellipse(w / 2, h * 0.62, w * 0.36, h * 0.25, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#ef4444';
          ctx.setLineDash([12, 12]);
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.setLineDash([]);

          // 5 racing cars orbiting fast
          const carColors = ['#f59e0b', '#ef4444', '#38bdf8', '#10b981', '#e2e8f0'];
          for (let i = 0; i < 5; i++) {
            const ang = simTime * (2.1 + i * 0.08) + i * 1.1;
            const cx = w / 2 + Math.cos(ang) * (w * 0.36);
            const cy = h * 0.62 + Math.sin(ang) * (h * 0.25);
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(ang + Math.PI / 2);
            ctx.fillStyle = carColors[i];
            ctx.fillRect(-10, -5, 20, 10);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(-3, -4, 6, 8);
            ctx.restore();
          }

          // Top-left Race Scoreboard
          ctx.fillStyle = 'rgba(9, 13, 20, 0.85)';
          ctx.fillRect(18, 16, 225, 52);
          ctx.fillStyle = '#f59e0b';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('KYALAMI GP · LAP 18/25', 28, 36);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '12px monospace';
          ctx.fillText('1. LEGEND  268 KM/H   2. DUBE +0.4s', 28, 56);
        } else {
          // Football or Rugby Stadium Pitch
          const isRugby = activeChannel.id === 'ch_sports_rugby';
          ctx.fillStyle = isRugby ? '#14532d' : '#15803d';
          ctx.fillRect(0, 0, w, h);

          // Alternating mowed grass stripes
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          for (let sx = 0; sx < w; sx += 56) {
            ctx.fillRect(sx, 0, 28, h);
          }

          // Stadium crowd top banner
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, w, 46);
          for (let fx = 12; fx < w; fx += 14) {
            const lit = Math.sin(simTime * 7 + fx) > 0.72;
            ctx.fillStyle = lit ? '#fef08a' : '#334155';
            ctx.fillRect(fx, 10 + ((fx * 3) % 24), 4, 4);
          }

          // Pitch lines
          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.lineWidth = 2;
          ctx.strokeRect(24, 58, w - 48, h - 82);
          ctx.beginPath();
          ctx.moveTo(w / 2, 58);
          ctx.lineTo(w / 2, h - 24);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(w / 2, (h + 34) / 2, 42, 0, Math.PI * 2);
          ctx.stroke();

          // Moving players & ball
          const ballX = w / 2 + Math.sin(simTime * 1.6) * (w * 0.32);
          const ballY = (h + 34) / 2 + Math.cos(simTime * 2.3) * (h * 0.24);
          for (let p = 0; p < 10; p++) {
            const home = p < 5;
            const px =
              w * (home ? 0.34 : 0.66) +
              Math.sin(simTime * (1.2 + (p % 3) * 0.4) + p) * 90 +
              (ballX - w / 2) * 0.35;
            const py = 95 + (p % 5) * 44 + Math.cos(simTime * 2.1 + p * 1.7) * 18;
            ctx.fillStyle = home ? '#facc15' : '#38bdf8';
            ctx.beginPath();
            ctx.arc(px, py, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#090d14';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ballX, ballY, 5, 0, Math.PI * 2);
          ctx.fill();

          // Broadcast Scoreboard
          ctx.fillStyle = 'rgba(9, 13, 20, 0.9)';
          ctx.fillRect(18, 56, 220, 30);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(18, 56, 5, 30);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'left';
          const scoreTxt = isRugby
            ? `RSA  27 - 18  NZL   ${68 + (Math.floor(simTime / 4) % 12)}'`
            : `POL   2 -  1  SUN   ${74 + (Math.floor(simTime / 4) % 15)}'`;
          ctx.fillText(scoreTxt, 32, 75);
        }
      } else if (cat === 'wwe') {
        // WWE Arena & Ring
        const isMania = activeChannel.id === 'ch_wwe_mania';
        const arenaGrad = ctx.createRadialGradient(w / 2, 40, 20, w / 2, h / 2, w * 0.7);
        arenaGrad.addColorStop(0, isMania ? '#78350f' : '#1e3a8a');
        arenaGrad.addColorStop(0.6, '#090d16');
        arenaGrad.addColorStop(1, '#020617');
        ctx.fillStyle = arenaGrad;
        ctx.fillRect(0, 0, w, h);

        // Sweeping spotlight beams
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.fillStyle = isMania ? '#facc15' : '#60a5fa';
        const beamX = Math.sin(simTime * 1.9) * 120;
        ctx.beginPath();
        ctx.moveTo(w * 0.25, 0);
        ctx.lineTo(w * 0.45 + beamX, h);
        ctx.lineTo(w * 0.65 + beamX, h);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Crowd camera flashes
        for (let f = 0; f < 16; f++) {
          if (Math.sin(simTime * 11 + f * 3.1) > 0.78) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(((f * 97) % (w - 40)) + 20, h - 22 - ((f * 19) % 34), 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Wrestling Ring Canvas
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(w * 0.16, h * 0.66, w * 0.68, h * 0.18);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(w * 0.18, h * 0.64, w * 0.64, h * 0.08);

        // Ropes (Blue/Red or Gold/Black)
        const ropeColor = isMania ? '#f59e0b' : '#2563eb';
        for (let r = 0; r < 3; r++) {
          ctx.strokeStyle = r === 1 && !isMania ? '#ef4444' : ropeColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(w * 0.17, h * (0.44 + r * 0.07));
          ctx.lineTo(w * 0.83, h * (0.44 + r * 0.07));
          ctx.stroke();
        }
        // Turnbuckles
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(w * 0.16, h * 0.4, 12, h * 0.28);
        ctx.fillRect(w * 0.82, h * 0.4, 12, h * 0.28);

        // Animated Wrestlers & Slam Shockwave
        const phase = simTime % 4;
        const slamBoom = phase > 2.6 && phase < 3.1;
        const w1x = w * 0.43 + Math.sin(simTime * 3.8) * 28;
        const w1y = slamBoom ? h * 0.56 : h * 0.46 - Math.abs(Math.sin(simTime * 4)) * 26;
        const w2x = w * 0.57 - Math.sin(simTime * 3.8) * 28;
        const w2y = slamBoom ? h * 0.61 : h * 0.49;

        const drawWrestler = (wx: number, wy: number, color: string, fallen: boolean) => {
          ctx.save();
          ctx.translate(wx, wy);
          if (fallen) ctx.rotate(Math.PI / 2);
          ctx.fillStyle = color;
          ctx.fillRect(-10, -24, 20, 30); // torso
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(0, -33, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(-6, 6);
          ctx.lineTo(-8, 28);
          ctx.moveTo(6, 6);
          ctx.lineTo(8, 28);
          ctx.stroke();
          ctx.restore();
        };

        drawWrestler(w1x, w1y, '#ef4444', false);
        drawWrestler(w2x, w2y, '#38bdf8', slamBoom);

        if (slamBoom) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc((w1x + w2x) / 2, h * 0.62, ((phase - 2.6) / 0.5) * 48, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.font = '900 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SLAM!', (w1x + w2x) / 2, h * 0.38);
        }
      } else if (cat === 'movies') {
        const isSafari = activeChannel.id === 'ch_movie_safari';
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        if (isSafari) {
          sky.addColorStop(0, '#7c2d12');
          sky.addColorStop(0.6, '#ea580c');
          sky.addColorStop(1, '#1c1917');
        } else {
          sky.addColorStop(0, '#020617');
          sky.addColorStop(0.6, '#0f172a');
          sky.addColorStop(1, '#1e293b');
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        if (isSafari) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(w * 0.62, h * 0.45, 58, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(0, h * 0.72, w, h * 0.28);
          // Acacia & Giraffe silhouette
          ctx.fillRect(w * 0.22, h * 0.44, 8, h * 0.28);
          ctx.beginPath();
          ctx.ellipse(w * 0.23, h * 0.43, 46, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          const gx = ((simTime * 22) % (w + 100)) - 50;
          ctx.fillRect(gx, h * 0.52, 8, 36);
          ctx.fillRect(gx - 10, h * 0.63, 22, 12);
        } else {
          // Skyline buildings & chasing car headlights
          const scroll = (simTime * 45) % 90;
          ctx.fillStyle = '#090d14';
          for (let b = -1; b < 9; b++) {
            const bx = b * 90 - scroll;
            const bh = 80 + ((b * 47) % 95);
            ctx.fillRect(bx, h * 0.74 - bh, 72, bh);
          }
          // Sweeping spotlight
          ctx.save();
          ctx.globalAlpha = 0.18;
          ctx.fillStyle = '#38bdf8';
          const sx = w * 0.5 + Math.sin(simTime * 1.4) * 160;
          ctx.beginPath();
          ctx.moveTo(w * 0.5, 28);
          ctx.lineTo(sx - 65, h * 0.78);
          ctx.lineTo(sx + 65, h * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Highway + speeding getaway car
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, h * 0.74, w, h * 0.26);
          const carX = ((simTime * 185) % (w + 120)) - 60;
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(carX, h * 0.77, 46, 14);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(carX - 88, h * 0.77, 44, 14);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(carX - 72, h * 0.72, 12, 4);
        }

        // Cinema letterbox bars
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, 28);
        ctx.fillRect(0, h - 28, w, 28);
      } else if (cat === 'songs') {
        // Music TV Live Stage & Real Audio Spectrum
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#090d16');
        bg.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        soundEngine.getRadioSpectrum(spectrumBufRef.current);
        const bars = spectrumBufRef.current;
        const barW = (w - 80) / bars.length;

        // Pulsing stage glow
        const bass = bars[1] || 0.3;
        ctx.save();
        ctx.globalAlpha = 0.25 + bass * 0.35;
        ctx.fillStyle = activeChannel.accent;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.45, 70 + bass * 75, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Real spectrum equalizer bars
        for (let i = 0; i < bars.length; i++) {
          const val = paused ? 0.12 : Math.max(0.08, bars[i] ?? 0.2);
          const bh = val * (h * 0.56);
          const bx = 40 + i * barW;
          ctx.fillStyle = i % 2 === 0 ? activeChannel.accent : '#38bdf8';
          ctx.fillRect(bx + 2, h * 0.78 - bh, Math.max(4, barW - 4), bh);
        }

        // Dancing DJ / Performer silhouette
        const bob = Math.abs(Math.sin(simTime * 7)) * 12;
        ctx.fillStyle = '#020617';
        ctx.fillRect(w / 2 - 48, h * 0.78, 96, 26);
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.62 - bob, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(w / 2 - 14, h * 0.66 - bob, 28, 30);
      } else if (cat === 'cartoons') {
        // Bright Cartoon World
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#38bdf8');
        sky.addColorStop(0.7, '#bae6fd');
        sky.addColorStop(0.71, '#22c55e');
        sky.addColorStop(1, '#15803d');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Smiling sun
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(w - 75, 58, 28, 0, Math.PI * 2);
        ctx.fill();

        // Floating fluffy clouds
        for (let c = 0; c < 3; c++) {
          const cx = ((simTime * 32 + c * 220) % (w + 120)) - 60;
          const cy = 54 + (c % 2) * 32;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx, cy, 18, 0, Math.PI * 2);
          ctx.arc(cx + 20, cy - 6, 22, 0, Math.PI * 2);
          ctx.arc(cx + 42, cy, 16, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bouncing Cartoon Hero
        const heroX = w * 0.3 + Math.sin(simTime * 2.2) * 120;
        const heroY = h * 0.56 - Math.abs(Math.sin(simTime * 4.5)) * 68;
        // Cape
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(heroX, heroY);
        ctx.lineTo(heroX - 38, heroY + 26 + Math.sin(simTime * 12) * 8);
        ctx.lineTo(heroX - 10, heroY + 34);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(heroX, heroY, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(heroX + 6, heroY - 4, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090d14';
        ctx.beginPath();
        ctx.arc(heroX + 8, heroY - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Comic burst popup
        if (Math.sin(simTime * 3) > 0.3) {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#090d14';
          ctx.lineWidth = 2.5;
          ctx.font = '900 22px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeText('POW!!', w * 0.68, h * 0.38);
          ctx.fillText('POW!!', w * 0.68, h * 0.38);
        }
      } else {
        // Shows / News / Comedy / Cribs
        const isNews = activeChannel.id === 'ch_show_news';
        const isComedy = activeChannel.id === 'ch_show_comedy';
        ctx.fillStyle = isNews ? '#0c4a6e' : isComedy ? '#451a03' : '#1e1b4b';
        ctx.fillRect(0, 0, w, h);

        if (isNews) {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(0, h - 38, w, 38);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(16, h - 32, 92, 24);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('BREAKING', 62, h - 16);
          ctx.textAlign = 'left';
          const tickX = w - ((simTime * 90) % (w + 460));
          ctx.fillText('POLOKWANE · GOLDEN COAST BEACHFRONT OPEN · KYALAMI RACEWAY LIVE', tickX, h - 16);

          // News Desk + Anchor
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.arc(w / 2, h * 0.42, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(w / 2 - 28, h * 0.5, 56, 48);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(w * 0.25, h * 0.68, w * 0.5, 36);
        } else {
          // Stage Spotlight + Actors / Comedian
          ctx.save();
          ctx.globalAlpha = 0.25;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(w / 2, 0);
          ctx.lineTo(w * 0.28, h);
          ctx.lineTo(w * 0.72, h);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          const sway = Math.sin(simTime * 2.5) * 8;
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(w / 2 + sway, h * 0.42, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = activeChannel.accent;
          ctx.fillRect(w / 2 - 18 + sway, h * 0.5, 36, 58);
        }
      }

      // Channel Network Watermark Bug (top-right inside TV frame)
      ctx.fillStyle = 'rgba(9, 13, 20, 0.78)';
      ctx.fillRect(w - 146, 16, 130, 26);
      ctx.fillStyle = activeChannel.accent;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`CH ${activeChannel.number} · ${activeChannel.network}`, w - 24, 33);

      // Subtle CRT/OLED Static Burst on channel change
      if (staticFlash > 0.02) {
        ctx.fillStyle = `rgba(255,255,255,${staticFlash * 0.35})`;
        for (let s = 0; s < 40; s++) {
          ctx.fillRect(Math.random() * w, Math.random() * h, 24, 2);
        }
        setStaticFlash((f) => Math.max(0, f - 0.14));
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [activeChannel, paused, tvOn, staticFlash, activeAdIndex, adSecondsLeft]);

  const currentSubtitle = activeChannel.subtitles[subtitleIdx % activeChannel.subtitles.length] || '';
  const alreadyChilledHere = Boolean(chillClaimedIds[activeChannel.id]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'rgba(3, 6, 12, 0.86)' }}
    >
      <div
        className={`w-full ${
          fullscreenTv ? 'max-w-6xl' : 'max-w-5xl'
        } max-h-[94vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0b0f17] text-slate-100 shadow-2xl overflow-hidden`}
      >
        {/* Top Smart TV Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0f1420]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
              <Tv className="w-4 h-4 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                2K Vision Smart TV · {houseName}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Sports, Movies, WWE, Live Songs, Cartoons, Shows & Home Shopping
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden sm:inline font-mono-num text-xs font-bold text-emerald-400 mr-2">
              {formatRands(totalCash)}
            </span>
            <button
              type="button"
              onClick={() => setFullscreenTv((f) => !f)}
              title="Toggle wide screen"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              {fullscreenTv ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Turn off & leave TV"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div className="flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b border-slate-800 bg-[#090d14] overflow-x-auto shrink-0">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  if (cat.id !== 'all' && cat.id !== 'shop') {
                    const firstInCat = TV_CHANNELS.find((c) => c.category === cat.id);
                    if (firstInCat) selectChannel(firstInCat);
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {cat.icon}
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Main Body: Widescreen TV Screen + Channel Guide */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
          {category === 'shop' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {TV_SHOP_CATALOG.map((item) => {
                const canAfford = totalCash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-800 bg-[#090d14] flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-amber-300">
                          {item.category === 'money_pack' ? 'TV Investment' : 'Home Delivery'}
                        </span>
                        <span className="font-mono-num font-bold text-emerald-400">
                          {formatRands(item.price)}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-white mt-1">{item.name}</h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBuyTvShopItem(item.id)}
                      disabled={!canAfford}
                      className={`w-full min-h-[44px] py-2.5 px-4 rounded-lg text-xs font-extrabold cursor-pointer ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {item.payoutBonus
                        ? `Invest ${formatRands(item.price)} → Return ${formatRands(item.payoutBonus)}`
                        : `Order on TV · ${formatRands(item.price)}`}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={`grid grid-cols-1 ${fullscreenTv ? '' : 'lg:grid-cols-12'} gap-4`}>
              {/* Left: Television Bezel, Animated Canvas Screen, Subtitles & Remote Controls */}
              <div className={fullscreenTv ? 'space-y-3' : 'lg:col-span-7 space-y-3'}>
                {/* Sleek Flat-Screen TV Bezel */}
                <div className="relative rounded-2xl p-2 bg-slate-950 border-2 border-slate-700 shadow-2xl">
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black">
                    <canvas
                      ref={canvasRef}
                      width={640}
                      height={360}
                      className="w-full h-full block"
                    />

                    {/* Subtitle Caption Overlay */}
                    {tvOn && activeAdIndex === null && (
                      <div className="absolute left-3 right-3 bottom-3 flex flex-col items-center pointer-events-none">
                        <div className="px-3 py-1.5 rounded-lg bg-black/80 text-white text-[11px] sm:text-xs font-semibold text-center max-w-[92%]">
                          {currentSubtitle}
                        </div>
                      </div>
                    )}

                    {/* TV Ad Skip Button Overlay */}
                    {tvOn && activeAdIndex !== null && (
                      <div className="absolute right-3 bottom-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (adSecondsLeft <= 4) {
                              adRewardPendingRef.current = false;
                              setActiveAdIndex(null);
                              setAdSecondsLeft(0);
                              showSecondsRef.current = 0;
                            }
                          }}
                          disabled={adSecondsLeft > 4}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                            adSecondsLeft <= 4
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg'
                              : 'bg-black/80 border border-slate-600 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          {adSecondsLeft <= 4 ? 'Skip Ad ›' : `Ad · ${adSecondsLeft}s`}
                        </button>
                      </div>
                    )}

                    {/* Paused indicator */}
                    {tvOn && paused && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/45 pointer-events-none">
                        <span className="px-4 py-2 rounded-xl bg-black/85 border border-slate-600 text-sm font-extrabold text-white">
                          PAUSED
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Now Playing Info + Music Station Picker for Songs */}
                <div className="p-3 rounded-xl bg-[#090d14] border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-bold text-amber-400">CH {activeChannel.number}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeChannel.network}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeChannel.episodeInfo}</span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-white mt-0.5">
                        {activeChannel.programTitle}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!alreadyChilledHere) {
                          setChillClaimedIds((prev) => ({ ...prev, [activeChannel.id]: true }));
                          onWatchChillReward(activeChannel.name);
                        }
                      }}
                      disabled={alreadyChilledHere}
                      className={`min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap ${
                        alreadyChilledHere
                          ? 'bg-emerald-950/60 border border-emerald-700/50 text-emerald-300 cursor-default'
                          : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {alreadyChilledHere ? 'Energized (+10%)' : 'Chill & Watch (+10% Energy)'}
                    </button>
                  </div>

                  {/* Live Music Channel Switcher when watching Songs */}
                  {activeChannel.category === 'songs' && (
                    <div className="pt-2 border-t border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                        Live TV Music Feed (Real Audio):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {RADIO_STATIONS.filter((st) => st.id !== 'off').map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setSelectedMusicStation(st.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                              selectedMusicStation === st.id
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {st.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tactile TV Remote Control Bar (44px+ Mobile Friendly) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTvOn((o) => !o)}
                        title="TV Power"
                        className={`min-h-[44px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-extrabold cursor-pointer ${
                          tvOn
                            ? 'bg-rose-600/20 border border-rose-500/60 text-rose-300 hover:bg-rose-600/35'
                            : 'bg-emerald-500 text-slate-950'
                        }`}
                      >
                        <Power className="w-4 h-4" />
                        {tvOn ? 'Off' : 'Power On'}
                      </button>

                      <button
                        type="button"
                        onClick={() => stepChannel(-1)}
                        title="Previous Channel"
                        className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        CH−
                      </button>

                      <button
                        type="button"
                        onClick={() => stepChannel(1)}
                        title="Next Channel"
                        className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center gap-1 text-xs font-bold cursor-pointer"
                      >
                        CH+
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPaused((p) => !p)}
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                      >
                        {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-amber-400" />}
                        {paused ? 'Play' : 'Pause'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setTvMuted((m) => !m)}
                        className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                      >
                        {tvMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
                        {tvMuted ? 'Muted' : 'Sound'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTvOn(true);
                          setPaused(false);
                          setCategory('all');
                          adRewardPendingRef.current = true;
                          setActiveAdIndex((prev) =>
                            prev === null ? Math.floor(Math.random() * TV_COMMERCIAL_ADS.length) : (prev + 1) % TV_COMMERCIAL_ADS.length
                          );
                          setAdSecondsLeft(6);
                          setStaticFlash(0.6);
                        }}
                        title="Play a TV Commercial Ad (+R250 Sponsor Reward)"
                        className="min-h-[44px] px-3 rounded-xl bg-amber-500/15 border border-amber-500/50 hover:bg-amber-500/25 text-amber-300 flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
                      >
                        Watch Ad (+R250)
                      </button>

                      <button
                        type="button"
                        onClick={onSitOnCouch}
                        title="Sit on living room couch"
                        className="min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 flex items-center gap-1.5 text-xs font-bold cursor-pointer"
                      >
                        <Sofa className="w-4 h-4" />
                        Couch
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Interactive Channel Guide */}
              {!fullscreenTv && (
                <div className="lg:col-span-5 flex flex-col gap-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-slate-300">
                      Channel Guide ({visibleChannels.length} Channels)
                    </span>
                    <span className="text-[11px] text-slate-400">Tap any show to watch live</span>
                  </div>

                  <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
                    {visibleChannels.map((ch) => {
                      const isSelected = ch.id === activeChannel.id;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => selectChannel(ch)}
                          className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/15 border-amber-400'
                              : 'bg-[#090d14] border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold" style={{ color: ch.accent }}>
                              CH {ch.number} · {ch.name}
                            </span>
                            <span className="text-slate-400 capitalize">{ch.category}</span>
                          </div>
                          <div className="text-xs sm:text-sm font-bold text-white mt-0.5 truncate">
                            {ch.programTitle}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {ch.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
