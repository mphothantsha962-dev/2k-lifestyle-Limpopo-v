import { RadioStationId } from './types';

export interface RadioTrackDef {
  title: string;
  artist: string;
  variant: 0 | 1 | 2;
}

export interface RadioTalkSegmentDef {
  id: string;
  showTitle: string;
  line: string;
}

export interface RadioLocalAdDef {
  id: string;
  business: string;
  headline: string;
  accent: string;
  voice: string;
  style: string;
  line: string;
}

export interface RadioStationRichMeta {
  id: RadioStationId;
  frequency: string;
  djName: string;
  djVoice: string;
  djStyle: string;
  tagline: string;
  tracks: RadioTrackDef[];
  talkSegments: RadioTalkSegmentDef[];
}

export const RADIO_STATION_META: Record<RadioStationId, RadioStationRichMeta> = {
  off: {
    id: 'off',
    frequency: '—',
    djName: 'Silence',
    djVoice: 'Charon',
    djStyle: 'calm',
    tagline: 'Engine, wind & Limpopo road ambience',
    tracks: [{ title: 'Engine & Road Ambience', artist: 'Outside', variant: 0 }],
    talkSegments: [],
  },
  amapiano: {
    id: 'amapiano',
    frequency: '98.4 FM',
    djName: 'DJ Sello',
    djVoice: 'Fenrir',
    djStyle: 'energetic South African Amapiano radio host, warm charismatic tone, upbeat',
    tagline: 'Home of the Limpopo Log-Drum',
    tracks: [
      { title: 'Tibane Log-Drum Sunset', artist: 'Kabza-Vibe & Mzansi Keys', variant: 0 },
      { title: 'Seshego After Dark (Dub)', artist: 'Scorpion Grooves', variant: 1 },
      { title: 'R71 Weekend Groove', artist: 'Kabelo & The Subs', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'ama-1',
        showTitle: 'Piano Drive-Time',
        line: 'Yo Limpopo! DJ Sello live on 98.4 Amapiano FM. Cruising past Mall of the North? Turn the bass up — Kabza De Small and DJ Maphorisa vibes all evening!',
      },
      {
        id: 'ama-2',
        showTitle: 'R71 Traffic Check',
        line: 'Road check on 98.4 FM: smooth traffic out to Tzaneen, watch for goats by Tibane gravel road. Uncle Waffles was just spotted near Polokwane CBD!',
      },
      {
        id: 'ama-3',
        showTitle: 'Listener Shout-Out',
        line: 'Big ups to Seshego celebrating payday tonight! Keep those log-drums rolling across Polokwane — another fresh piano cut coming right up!',
      },
    ],
  },
  kwaito: {
    id: 'kwaito',
    frequency: '101.7 FM',
    djName: 'Bra Thabo',
    djVoice: 'Charon',
    djStyle: 'laid-back classic 90s South African township radio DJ, deep smooth voice, cool swagger',
    tagline: 'Old-School Township Bounce',
    tracks: [
      { title: 'Jozi 99 Township Bounce', artist: 'Pantsula Crew', variant: 0 },
      { title: 'Eita! Corner Session', artist: 'Mapetla Vibes', variant: 1 },
      { title: 'Sunday Chillas Anthem', artist: 'Kwaito Kings', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'kwa-1',
        showTitle: 'Township Throwback',
        line: 'Eita Mzansi! Bra Thabo keeping it heavy on 101.7 Kwaito Classics. One cassette used to keep the whole street dancing until sunrise — timeless vibes!',
      },
      {
        id: 'kwa-2',
        showTitle: 'Braai Forecast',
        line: 'Polokwane forecast: golden skies, warm breeze, and chakalaka on the coals. Roll your windows down and shout out Siya Kolisi at Peter Mokaba Stadium!',
      },
      {
        id: 'kwa-3',
        showTitle: 'Taxi Rank Talk',
        line: 'Shout-out to every Quantum driver pushing from Seshego rank to CBD. Keep it smooth on the clutch and respect the robots, my brothers!',
      },
    ],
  },
  gqom: {
    id: 'gqom',
    frequency: '94.2 FM',
    djName: 'Zinhle',
    djVoice: 'Kore',
    djStyle: 'bold high-energy South African club DJ, punchy exciting cadence',
    tagline: 'Late-Night Broken Bass',
    tracks: [
      { title: 'Durban Harbour Midnight', artist: 'Dark Sub Unit', variant: 0 },
      { title: 'Highway 4AM Siren', artist: 'Nathi Bass', variant: 1 },
      { title: 'Asphalt Pressure', artist: 'KZN Underground', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'gqm-1',
        showTitle: 'After-Hours Bass',
        line: 'Locked into Gqom Underground 94.2 FM with Zinhle! Heavy broken drums built for empty midnight tar roads across Limpopo.',
      },
      {
        id: 'gqm-2',
        showTitle: 'Club Alert',
        line: 'Black Coffee fans, heads up — rooftop house meets Gqom tonight in Polokwane CBD! Keep your headlights bright and your bass tight.',
      },
    ],
  },
  hiphop: {
    id: 'hiphop',
    frequency: '103.5 FM',
    djName: 'Lefa',
    djVoice: 'Puck',
    djStyle: 'sharp confident South African hip-hop host, charismatic streetwise flow',
    tagline: 'SA Bars & Heavy 808s',
    tracks: [
      { title: 'Limpopo Hustle 808s', artist: 'Capricorn Kid', variant: 0 },
      { title: 'Gold Chain N1 North', artist: 'Naledi & Crew', variant: 1 },
      { title: 'Crown Over Polokwane', artist: 'Tshepo Beats', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'hh-1',
        showTitle: 'Bar Check Radio',
        line: 'Yo, Lefa on 103.5 SA Hip-Hop! Cassper Nyovest just pulled into Mall of the North — respect everyone grinding hard in Limpopo today!',
      },
      {
        id: 'hh-2',
        showTitle: 'Studio Call-In',
        line: 'DM from a crew near Bela-Bela asking for heavier 808s. Say less — Trevor Noah was laughing on air with us earlier, now here is a fresh drop!',
      },
    ],
  },
  gospel: {
    id: 'gospel',
    frequency: '91.8 FM',
    djName: 'Sis Grace',
    djVoice: 'Zephyr',
    djStyle: 'warm uplifting South African gospel radio presenter, soothing joyful voice',
    tagline: 'Grace, Hope & Morning Peace',
    tracks: [
      { title: 'Morning Grace Over Polokwane', artist: 'Capricorn Choir', variant: 0 },
      { title: 'New Mercies on the Road', artist: 'Sister Refilwe', variant: 1 },
      { title: 'Valley of Peace', artist: 'Limpopo Voices', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'gsp-1',
        showTitle: 'Morning Encouragement',
        line: 'Dumelang friends, Sis Grace on 91.8 Limpopo Gospel. Wherever the road takes you today, breathe deep, be kind, and drive in peace.',
      },
      {
        id: 'gsp-2',
        showTitle: 'Community Blessings',
        line: 'Sending warm blessings to Tibane, Tzaneen, and Thohoyandou this afternoon. May your journey be safe and your home stay full of laughter.',
      },
    ],
  },
  venda: {
    id: 'venda',
    frequency: '96.6 FM',
    djName: 'Ndivhuwo',
    djVoice: 'Kore',
    djStyle: 'friendly proud Venda radio host, cheerful melodic tone',
    tagline: 'Spirit of Vhembe & Soutpansberg',
    tracks: [
      { title: 'Thohoyandou Mbila Groove', artist: 'Vhembe Stars', variant: 0 },
      { title: 'Soutpansberg Mist Dance', artist: 'Makhadzi Energy', variant: 1 },
      { title: 'Makhado Sunset Drums', artist: 'Mutale Rhythm', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'ven-1',
        showTitle: 'Vhembe Midday',
        line: 'Ndaa! Ndivhuwo on 96.6 Venda FM. Makhadzi just sent love to Thohoyandou! Enjoy that cool Soutpansberg mist and the mbila groove.',
      },
      {
        id: 'ven-2',
        showTitle: 'Mountain Pass Note',
        line: 'Heading toward Thohoyandou? Stop at the orchard stalls along the mountain road for fresh avocados and support our local farmers!',
      },
    ],
  },
  pedi: {
    id: 'pedi',
    frequency: '100.1 FM',
    djName: 'Mpho',
    djVoice: 'Zephyr',
    djStyle: 'upbeat friendly Sepedi radio presenter, bright warm energy',
    tagline: 'Capricorn Pride & Dinaka Beats',
    tracks: [
      { title: 'Capricorn Dinaka Celebration', artist: 'Master KG Tribute', variant: 0 },
      { title: 'Kiba Flute Highway', artist: 'Mokgadi & Band', variant: 1 },
      { title: 'Polokwane Plaza Jam', artist: 'BaPedi Soul', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'ped-1',
        showTitle: 'Dinaka Drive',
        line: 'Dumelang Limpopo! Mpho on 100.1 Pedi Kiba FM. Huge pride for our own Master KG putting Limpopo on the world map — turn it up!',
      },
      {
        id: 'ped-2',
        showTitle: 'Township News',
        line: 'Market vendors near the rank say weekend crowds are building fast. Roll in for a warm greeting and keep those wheels spinning smoothly!',
      },
    ],
  },
  tsonga: {
    id: 'tsonga',
    frequency: '105.3 FM',
    djName: 'Xitsonga Star',
    djVoice: 'Puck',
    djStyle: 'joyful fast-paced Tsonga disco radio DJ, celebratory smiling voice',
    tagline: 'Non-Stop Giyani Disco Energy',
    tracks: [
      { title: 'Giyani Xibelani Express', artist: 'Sho Madjozi Vibes', variant: 0 },
      { title: 'Letaba River Shuffle', artist: 'Tsonga Groove', variant: 1 },
      { title: 'Tzaneen Fiesta Night', artist: 'Hosi Rhythm', variant: 2 },
    ],
    talkSegments: [
      {
        id: 'tso-1',
        showTitle: 'Xibelani Hour',
        line: 'Avuxeni everyone! Non-stop Tsonga Disco on 105.3 FM. Big shout-out to Sho Madjozi repping Limpopo everywhere — nobody sits still tonight!',
      },
      {
        id: 'tso-2',
        showTitle: 'Safari Heads-Up',
        line: 'Rangers near the Kruger bushveld track report elephants and giraffes grazing close to the gravel road. Slow down and give them space!',
      },
    ],
  },
};

export const LOCAL_LIMPOPO_ADS: RadioLocalAdDef[] = [
  {
    id: 'ad-mall-north',
    business: 'Mall of the North',
    headline: 'Weekend Drip & Food Specials',
    accent: '#f59e0b',
    voice: 'Kore',
    style: 'bright upbeat South African commercial voiceover, polished friendly radio ad',
    line: 'Need fresh sneakers or a quick bite? Swing by Mall of the North off Polokwane’s main road — open daily with free parking and massive weekend specials!',
  },
  {
    id: 'ad-tibane-spaza',
    business: 'Tibane Corner Spaza',
    headline: 'Ice-Cold Drinks & Kota Deals',
    accent: '#10b981',
    voice: 'Fenrir',
    style: 'cheerful local South African shopkeeper doing a fun neighborhood radio ad',
    line: 'Hungry on the road? Pull up at Tibane Corner Spaza! Hot loaded kotas, cold fizzy drinks, airtime, and fresh bread every morning!',
  },
  {
    id: 'ad-seshego-shisanyama',
    business: 'Seshego Shisanyama',
    headline: 'Flame-Grilled Chisa & Vibes',
    accent: '#fb923c',
    voice: 'Charon',
    style: 'mouth-watering lively South African radio announcer, energetic commercial tone',
    line: 'Sizzling boerewors, tender chuck, hot pap and chakalaka — Seshego Shisanyama is firing up the braai right now! Bring the crew before sunset.',
  },
  {
    id: 'ad-polokwane-motors',
    business: 'Polokwane Quantum Motors',
    headline: 'Taxis, Bakkies & Instant Swaps',
    accent: '#38bdf8',
    voice: 'Charon',
    style: 'confident persuasive South African car dealership radio voiceover',
    line: 'Ready to upgrade your hustle? Polokwane Quantum Motors stocks reliable taxis, tough 4x4 bakkies, and clean city rides. Drive out shining today!',
  },
  {
    id: 'ad-bela-springs',
    business: 'Bela-Bela Hot Springs',
    headline: 'Relax in the Warm Mineral Pools',
    accent: '#22d3ee',
    voice: 'Zephyr',
    style: 'calm inviting South African travel commercial voiceover',
    line: 'Stressed from traffic? Escape to Bela-Bela Hot Springs! Warm mineral pools, shady braai lawns, and fresh Waterberg air one scenic drive away.',
  },
  {
    id: 'ad-kruger-safari',
    business: 'Phalaborwa Bushveld Safaris',
    headline: 'Guided 4x4 Wildlife Drives',
    accent: '#eab308',
    voice: 'Kore',
    style: 'adventurous warm South African safari guide commercial voice',
    line: 'Spot elephants, giraffes, and impala beneath giant baobabs! Book a sunrise drive with Phalaborwa Bushveld Safaris — wild Limpopo magic.',
  },
  {
    id: 'ad-mzansi-clinic',
    business: 'Mzansi Auto Clinic',
    headline: 'Fast Repairs & Wheel Alignment',
    accent: '#f43f5e',
    voice: 'Puck',
    style: 'punchy trustworthy South African mechanic radio commercial',
    line: 'Gravel roads knocking your suspension? Roll into Mzansi Auto Clinic for fast panel beating, fresh tyres, and turbo tune-ups today!',
  },
  {
    id: 'ad-capricorn-produce',
    business: 'Tzaneen Orchard Market',
    headline: 'Fresh Mangoes, Citrus & Avos',
    accent: '#a855f7',
    voice: 'Zephyr',
    style: 'sunny welcoming South African farmers market radio ad',
    line: 'Straight from the misty Tzaneen valleys! Stop at Tzaneen Orchard Market for sweet mangoes, golden oranges, and creamy farm avocados!',
  },
];
