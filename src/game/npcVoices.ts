import { PlayerAppearance, ProtagonistId } from './types';

export type GeminiVoiceName = 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';

export type NpcSpeechCategory =
  | 'greet'
  | 'pass_by'
  | 'shout_horn'
  | 'shout_speed'
  | 'shout_fight'
  | 'shout_police'
  | 'ko'
  | 'chatter'
  | 'phone';

export interface NpcVoiceProfile {
  voice: GeminiVoiceName;
  style: string;
  playbackRate: number;
  label: string;
  accentHex: string;
}

export interface NpcSpeechEvent {
  id: string;
  name: string;
  npcRole?: PlayerAppearance['npcRole'];
  district: string;
  line: string;
  category: NpcSpeechCategory;
  voice: GeminiVoiceName;
  style: string;
  playbackRate: number;
  label: string;
  accentHex: string;
  pan: number;
  distance: number;
  interrupt: boolean;
}

const ROLE_META: Record<
  NonNullable<PlayerAppearance['npcRole']>,
  { label: string; accentHex: string }
> = {
  taxi_marshal: { label: 'TAXI RANK', accentHex: '#f59e0b' },
  spaza_mama: { label: 'SPAZA', accentHex: '#ec4899' },
  saps_police: { label: 'SAPS POLICE', accentHex: '#3b82f6' },
  market_vendor: { label: 'VENDOR', accentHex: '#10b981' },
  school_kid: { label: 'STUDENT', accentHex: '#22d3ee' },
  gogo: { label: 'GOGO', accentHex: '#a78bfa' },
  church_elder: { label: 'ELDER', accentHex: '#eab308' },
  worker: { label: 'LOCAL', accentHex: '#fb923c' },
  commuter: { label: 'STREET', accentHex: '#94a3b8' },
  celebrity: { label: 'SA ICON', accentHex: '#facc15' },
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Deterministic voice acting profile so every single Limpopo NPC keeps the
 * same recognizable voice, accent direction, and slight pitch cadence.
 */
export function getNpcVoiceProfile(
  name: string,
  gender: 'boy' | 'girl',
  npcRole?: PlayerAppearance['npcRole']
): NpcVoiceProfile {
  const h = hashString(name);
  const meta = (npcRole && ROLE_META[npcRole]) || ROLE_META.commuter;
  const lower = name.toLowerCase();

  // Slight individual pitch/tempo variance so NPCs sharing a Gemini voice feel unique
  const baseRate = 0.95 + (h % 11) * 0.011; // 0.95 .. 1.06

  // Recognizable cultural background nudges for authentic South African diversity
  const isAfrikaans =
    lower.includes('hendrik') ||
    lower.includes('johan') ||
    lower.includes('annalize') ||
    lower.includes('willem') ||
    lower.includes('pretorius') ||
    lower.includes('van der merwe') ||
    lower.includes('botha');
  const isIndianSa =
    lower.includes('patel') || lower.includes('naidoo') || lower.includes('singh');
  const isColouredSa =
    lower.includes('petersen') || lower.includes('williams') || lower.includes('rosie');

  let heritage = 'black South African from Limpopo';
  if (isAfrikaans) heritage = 'Afrikaans South African from Polokwane';
  else if (isIndianSa) heritage = 'South African Indian from Polokwane';
  else if (isColouredSa) heritage = 'Coloured South African living in Limpopo';

  if (npcRole === 'gogo') {
    return {
      voice: h % 2 === 0 ? 'Zephyr' : 'Kore',
      style: `warm, gentle elderly ${heritage} grandmother speaking with caring township wisdom`,
      playbackRate: 0.92 + (h % 5) * 0.01,
      ...meta,
    };
  }

  if (npcRole === 'school_kid') {
    return {
      voice: gender === 'girl' ? 'Zephyr' : 'Puck',
      style: `lively, bright ${heritage} high school teenager speaking with cheerful energy`,
      playbackRate: 1.04 + (h % 5) * 0.012,
      ...meta,
    };
  }

  if (npcRole === 'saps_police') {
    return {
      voice: gender === 'girl' ? 'Kore' : 'Charon',
      style: `firm, calm, authoritative ${heritage} police officer speaking clearly on patrol`,
      playbackRate: 0.97 + (h % 5) * 0.01,
      ...meta,
    };
  }

  if (npcRole === 'taxi_marshal') {
    return {
      voice: h % 2 === 0 ? 'Fenrir' : 'Puck',
      style: `booming, street-smart, friendly ${heritage} minibus taxi marshal shouting across a busy taxi rank`,
      playbackRate: 0.98 + (h % 6) * 0.012,
      ...meta,
    };
  }

  if (npcRole === 'spaza_mama' || npcRole === 'market_vendor') {
    return {
      voice: h % 2 === 0 ? 'Kore' : 'Zephyr',
      style: `warm, energetic, welcoming ${heritage} street shop owner calling out to customers`,
      playbackRate: baseRate,
      ...meta,
    };
  }

  if (npcRole === 'church_elder') {
    return {
      voice: gender === 'girl' ? 'Kore' : 'Charon',
      style: `respectful, dignified older ${heritage} community elder speaking warmly`,
      playbackRate: 0.93 + (h % 5) * 0.01,
      ...meta,
    };
  }

  if (npcRole === 'celebrity') {
    const maleVoices: GeminiVoiceName[] = ['Fenrir', 'Charon', 'Puck'];
    const femaleVoices: GeminiVoiceName[] = ['Kore', 'Zephyr'];
    return {
      voice: gender === 'girl' ? femaleVoices[h % femaleVoices.length] : maleVoices[h % maleVoices.length],
      style: `charismatic, confident famous South African celebrity icon speaking warmly to a fan with superstar energy`,
      playbackRate: baseRate,
      ...meta,
    };
  }

  if (npcRole === 'worker') {
    return {
      voice: gender === 'girl' ? 'Kore' : h % 2 === 0 ? 'Fenrir' : 'Charon',
      style: `down-to-earth, hardworking ${heritage} local speaking casually on the street`,
      playbackRate: baseRate,
      ...meta,
    };
  }

  // Commuters & street locals
  if (gender === 'girl') {
    return {
      voice: h % 2 === 0 ? 'Zephyr' : 'Kore',
      style: `natural, stylish young ${heritage} woman speaking casually in everyday conversation`,
      playbackRate: baseRate,
      ...meta,
    };
  }

  const maleVoices: GeminiVoiceName[] = ['Puck', 'Fenrir', 'Charon'];
  return {
    voice: maleVoices[h % maleVoices.length],
    style: `relaxed, confident ${heritage} guy speaking naturally with everyday South African warmth`,
    playbackRate: baseRate,
    ...meta,
  };
}

/**
 * Tailors the Gemini TTS acting direction for the specific moment (calm greeting vs loud shout!).
 */
export function buildActingStyle(baseStyle: string, category: NpcSpeechCategory): string {
  switch (category) {
    case 'shout_horn':
      return `Startled and annoyed, shouting loudly over street traffic, ${baseStyle}`;
    case 'shout_speed':
      return `Panicked and shouting urgently as a speeding car races past, ${baseStyle}`;
    case 'shout_fight':
      return `Angry, heated, shouting defensively in the middle of a street fight, ${baseStyle}`;
    case 'shout_police':
      return `Urgent, commanding shout calling for order like a real police officer, ${baseStyle}`;
    case 'ko':
      return `Winded, surprised grunt and defeat reaction, short and dramatic, ${baseStyle}`;
    case 'pass_by':
      return `Quick, natural passing street greeting, upbeat and effortless, ${baseStyle}`;
    case 'phone':
      return `Casual one-sided phone conversation while walking on the street, ${baseStyle}`;
    case 'chatter':
      return `Relaxed everyday Limpopo street conversation, lively and authentic, ${baseStyle}`;
    case 'greet':
    default:
      return `Warm, expressive face-to-face greeting, ${baseStyle}`;
  }
}

const PROTAGONIST_GREETINGS: Record<ProtagonistId, string[]> = {
  legend: [
    'Yo Legend! Bucket hat looking fresh today — big moves in Tibane?',
    'Aweh Legend! Everybody knows you run the streets with style.',
    'Sharp sharp Legend! Stack those R1,500 hustles, bro!',
  ],
  bra_t: [
    'Morning Bra T! The taxi rank respects you, boss!',
    'Sharp Bra T! Seshego Quantums are ready whenever you give the word.',
    'Respect Bra T! Gold watch shining in the Polokwane sun!',
  ],
  naledi: [
    'Hey Naledi! Looking like a boss lady walking through Polokwane!',
    'Dumela Ausi Naledi! That designer look is turning heads everywhere.',
    'Sis Naledi! All the businesses in Capricorn talk about you, Queen!',
    'Afternoon ma’am! Polokwane is lucky to have a businesswoman like you.',
  ],
};

const ROOMMATE_LINES: Record<ProtagonistId, string[]> = {
  legend: [
    'Aweh housemate! I left fresh sneakers by the front door — who is cruising to Mall of the North?',
    'Yo! Feel like grabbing a loaded kota at Tibane or chilling by the pool with some amapiano?',
    'Sharp sharp family! Love living together in this Polokwane mansion.',
  ],
  bra_t: [
    'Morning family! Keys to the Quantum are on the counter, rank is busy today!',
    'Respect housemate! Switch to me anytime if you want to cruise Seshego or check on Thandi.',
    'Good to see everyone under one roof — look after each other out on the N1.',
  ],
  naledi: [
    'Hey guys! I made coffee in the kitchen — who wants to go shopping or hit the rooftop lounge later?',
    'Welcome home! My designer X6 is parked right outside, let us go for a sunset drive.',
    'Love this crew living together — Legend, Bra T, and me running Capricorn!',
  ],
};

export function getRoommateLine(roommateId: ProtagonistId): string {
  return pick(ROOMMATE_LINES[roommateId]);
}

const ROLE_GREETINGS: Record<NonNullable<PlayerAppearance['npcRole']>, string[]> = {
  taxi_marshal: [
    'Sharp my laaitie! Quantum taxis loading for Polokwane and Seshego right now!',
    'Rank is pumping today! Watch the N1 speed traps near Mall of the North.',
    'Hey boss! Polokwane! Seshego! Mall of the North! Climb in!',
  ],
  spaza_mama: [
    'Dumela ngwanaka! Fresh bread, cold drinks and airtime right here at the Spaza!',
    'Kunjani! Come grab a hot kota before heading to Polokwane CBD!',
    'Avuxeni my dear! Everything is fresh today, pop in anytime!',
  ],
  saps_police: [
    'Morning citizen. Keep your seatbelt buckled and obey the traffic lights.',
    'SAPS Limpopo patrolling steady — stay safe out on the R71 and N1 highway.',
    'Stay out of trouble today and enjoy Polokwane peacefully.',
  ],
  market_vendor: [
    'Heita! Sweet Tzaneen oranges, avos and fresh tomatoes straight from Mopani!',
    'Support local Limpopo farmers! Best fruit prices on this street, friend!',
    'Ndaa! Fresh veggies just arrived from the farms this morning!',
  ],
  school_kid: [
    'Aweh! School just came out — we playing soccer at Tibane Stadium later!',
    'Yo! That ride is clean! You heading past Mall of the North?',
    'Hey! Wait until you see our goal celebration at the pitch!',
  ],
  gogo: [
    'Dumela ngwanaka! May God bless your journey across Limpopo today.',
    'Eish, my knees feel the sun today, but Tibane is always home!',
    'Agee child, look after yourself and respect your elders, neh?',
  ],
  church_elder: [
    'Sunday blessings my child! Stay humble and help the community.',
    'Ndaa! Choir practice starts early near Polokwane Civic Centre.',
    'Peace be with you today, young one. Drive gently on the roads.',
  ],
  worker: [
    'Howzit! Busy shift today keeping Polokwane running smooth.',
    'Sharp! Watch those big trucks coming down the N1 bypass.',
    'Lekker day out here in Limpopo, just putting in the hard work.',
  ],
  commuter: [
    'Aweh! Waiting for the next Quantum to Seshego — traffic is hectic!',
    'Just grabbing a few things at Mall of the North before sunset.',
    'Heita! Limpopo vibes are unmatched when the sun starts dipping.',
  ],
  celebrity: [
    'Aweh fam! Always love showing up in Limpopo — big energy out here!',
    'Sharp sharp! Come grab a quick selfie before the studio session starts!',
    'Much love to Polokwane! Keep chasing your dream and stay blessed.',
    'Eita! Shout-out to everyone bumping our tracks in the whip today!',
  ],
};

const PASS_BY_LINES: string[] = [
  'Aweh!',
  'Sharp sharp!',
  'Dumela!',
  'Howzit my bra!',
  'Ndaa!',
  'Heita!',
  'Avuxeni!',
  'Lekker day, neh!',
  'Eita, looking good!',
  'Safe travels!',
];

const SHOUT_HORN_LINES: string[] = [
  'Hey! Watch that hooter, my bra!',
  'Eish! Why are you hooting so loud at me?!',
  'Yo! Calm down, the road belongs to everybody!',
  'Sharp sharp! No, I am not waiting for a taxi!',
  'Whoa! Nearly jumped out of my sneakers!',
  'Ay, stop blasting that horn near the shops!',
];

const SHOUT_SPEED_LINES: string[] = [
  'Hey! Slow down! This is not a race track!',
  'Eish! Watch where you are driving, maniac!',
  'Whoa! Are you trying to run us over?!',
  'Hamba! Take that speed to the N1 highway!',
  'Jesus! My heart stopped — slow down!',
];

const SHOUT_FIGHT_LINES: string[] = [
  'Hey! You want trouble?! Come here then!',
  'Eish! Wrong person to mess with today!',
  'Whoa, back off right now!',
  'Ay! Somebody call the police, this one is wild!',
  'You really want to go there, hey?! Let us go!',
];

const SHOUT_POLICE_LINES: string[] = [
  'SAPS! Freeze right there! Stop fighting immediately!',
  'Hey! Put your hands down! Police on scene!',
  'Drop it! You are under observation in Polokwane!',
  'Control, requesting backup — we have a street fight here!',
];

const KO_LINES: string[] = [
  'Eish! Okay, okay, you got me!',
  'Ugh! My head is spinning!',
  'Agh! I need a minute, bro!',
];

const PHONE_LINES: string[] = [
  'Yeah, I am by the taxi rank now — tell Bra Sipho I am five minutes away.',
  'No serious, meet me at Mall of the North food court around four.',
  'Aweh, I will transfer the Rands when I get home to Seshego.',
  'Wait, wait, the signal is breaking on R71 — call me back!',
  'Tell Mama to keep a plate of pap and wors warm for me, please!',
];

const CHATTER_BY_ROLE: Record<NonNullable<PlayerAppearance['npcRole']>, string[]> = {
  taxi_marshal: [
    'Polokwane! Seshego! Two seats left in the front!',
    'Driver, swing around the back, mall crowd is building up!',
    'Quick quick, Mall of the North leaving now!',
  ],
  spaza_mama: [
    'Cold drinks! Ice cold! Bread is still warm from the bakery!',
    'Yes darling, airtime and electricity vouchers are back online!',
  ],
  saps_police: [
    'All quiet on this corner. Keep an eye on the intersection.',
    'Check the number plates near the mall entrance later.',
  ],
  market_vendor: [
    'Fresh oranges! Ten rand a bag! Straight from Tzaneen!',
    'Sweet tomatoes and mangoes, come taste first!',
  ],
  school_kid: [
    'Bro, did you finish the maths homework before assembly?',
    'Amapiano Friday after school, do not be late!',
  ],
  gogo: [
    'These young ones walk so fast, no time to greet anymore!',
    'Look at the clouds over the mountains, rain is coming tonight.',
  ],
  church_elder: [
    'Remember to bring your hymnal for Sunday morning service.',
    'Blessings come to those who keep their neighbourhood united.',
  ],
  worker: [
    'Two more hours and then it is straight to shisanyama.',
    'That new tar near the stadium looks really clean, hey.',
  ],
  commuter: [
    'Where is the Seshego Quantum? We have been standing ten minutes!',
    'Have you heard that new Limpopo piano track? Fire!',
  ],
  celebrity: [
    'Soundcheck at Peter Mokaba Stadium tonight is going to be crazy!',
    'Limpopo hospitality hits different — best crowd in South Africa!',
    'New single dropping Friday, make sure you tune in on the car radio!',
  ],
};

const PASS_BY_LINES_WOMAN: string[] = [
  'Dumela Ausi!',
  'Hello sis!',
  'Avuxeni my sister!',
  'Ndaa ma’am!',
  'Looking gorgeous today!',
  'Sharp sharp, boss lady!',
  'Safe travels, sis!',
  'Lekker day, Ausi!',
];

const SHOUT_HORN_LINES_WOMAN: string[] = [
  'Hey! Watch that hooter, sis!',
  'Eish! Why are you hooting so loud at me, ma’am?!',
  'Whoa! Nearly jumped out of my sneakers, Ausi!',
  'Ay, stop blasting that horn near the shops, lady!',
  'Yo! Calm down, the road belongs to everybody!',
];

const KO_LINES_WOMAN: string[] = [
  'Eish! Okay, okay, you got me, sis!',
  'Ugh! My head is spinning!',
  'Agh! You are tough, lady — I need a minute!',
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function pickNpcDialogueLine(
  category: NpcSpeechCategory,
  npcRole: PlayerAppearance['npcRole'] | undefined,
  protagonistId?: ProtagonistId
): string {
  const isWoman = protagonistId === 'naledi';
  switch (category) {
    case 'shout_horn':
      return pick(isWoman ? SHOUT_HORN_LINES_WOMAN : SHOUT_HORN_LINES);
    case 'shout_speed':
      return pick(SHOUT_SPEED_LINES);
    case 'shout_fight':
      return pick(SHOUT_FIGHT_LINES);
    case 'shout_police':
      return pick(SHOUT_POLICE_LINES);
    case 'ko':
      return pick(isWoman ? KO_LINES_WOMAN : KO_LINES);
    case 'phone':
      return pick(PHONE_LINES);
    case 'pass_by':
      return pick(isWoman ? PASS_BY_LINES_WOMAN : PASS_BY_LINES);
    case 'chatter': {
      const pool = npcRole ? CHATTER_BY_ROLE[npcRole] : CHATTER_BY_ROLE.commuter;
      return pick(pool);
    }
    case 'greet':
    default: {
      // 42% chance NPC recognizes the active protagonist by name!
      if (protagonistId && Math.random() < 0.42) {
        return pick(PROTAGONIST_GREETINGS[protagonistId]);
      }
      if (isWoman && npcRole === 'taxi_marshal') {
        return pick([
          'Morning ma’am! Quantum taxis loading for Polokwane and Seshego right now!',
          'Sharp Ausi! Rank is pumping today — need a ride to Mall of the North?',
          'Hey sis! Polokwane! Seshego! Safe seat right in front for you!',
        ]);
      }
      const pool = npcRole ? ROLE_GREETINGS[npcRole] : ROLE_GREETINGS.commuter;
      return pick(pool);
    }
  }
}
