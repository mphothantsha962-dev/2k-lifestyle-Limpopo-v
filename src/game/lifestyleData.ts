import { formatRands } from './catalog';

export type LifestyleCategory =
  | 'all'
  | 'dining'
  | 'nightlife'
  | 'fitness'
  | 'shopping'
  | 'beaches'
  | 'social';

export interface LifestyleVenue {
  id: string;
  name: string;
  category: Exclude<LifestyleCategory, 'all'>;
  district: string;
  tagline: string;
  description: string;
  x: number;
  z: number;
  entryCost: number;
  hours: string;
  highlights: string[];
  actionLabel: string;
  actionKind:
    | 'eat_dine_in'
    | 'dance_amapiano'
    | 'workout_gym'
    | 'swim_pool'
    | 'shop_wardrobe'
    | 'chill_social'
    | 'spa_relax';
  actionEffectText: string;
}

export const LIFESTYLE_VENUES: LifestyleVenue[] = [
  // 1. DINING & SHISANYAMA
  {
    id: 'venue_seshego_braai',
    name: 'Seshego Shisanyama & Braai Deck',
    category: 'dining',
    district: 'Seshego · Polokwane',
    tagline: 'Flame-grilled Chuck, Boerewors, Pap & Spicy Chakalaka',
    description:
      'Legendary open-air butchery and braai spot with vibrant outdoor seating, chilled music, and sizzling cuts straight off the open coals.',
    x: -55,
    z: 28,
    entryCost: 140,
    hours: '11:00 - 23:00 Daily',
    highlights: ['Flame-Grilled Chuck', 'Farm Boerewors', 'Hot Chakalaka', 'Stiff Maize Pap'],
    actionLabel: 'Eat Braai Platter',
    actionKind: 'eat_dine_in',
    actionEffectText: 'Restores Hunger (+85%) & Energy (+35%). Feeling energized and full!',
  },
  {
    id: 'venue_tibane_kota',
    name: 'Tibane Corner Spaza & Kota Joint',
    category: 'dining',
    district: 'Tibane · Capricorn',
    tagline: 'Authentic Loaded Kasi Kota with Slap Chips & Russian',
    description:
      'The neighborhood corner heartbeat. Quarter loaf packed with fresh slap chips, polony, melted cheddar cheese, russian sausage, and mango atchar.',
    x: -110,
    z: 40,
    entryCost: 45,
    hours: '07:00 - 21:00 Daily',
    highlights: ['Special Loaded Kota', 'Slap Chips', 'Ice-Cold Sparletta', 'Fresh Atchar'],
    actionLabel: 'Order Loaded Kota',
    actionKind: 'eat_dine_in',
    actionEffectText: 'Restores Hunger (+60%) & Energy (+20%). Delicious South African comfort food!',
  },
  {
    id: 'venue_cbd_bistro',
    name: 'Polokwane CBD Afro-Bistro & Cafe',
    category: 'dining',
    district: 'Polokwane CBD',
    tagline: 'Artisan Rooibos Cappuccinos, Koeksisters & Gourmet Brunch',
    description:
      'Chic urban cafe on Market Street. Sip hot rooibos lattes, bite into golden syrupy koeksisters, and enjoy light jazz while meeting city professionals.',
    x: 18,
    z: -25,
    entryCost: 85,
    hours: '06:30 - 20:00 Daily',
    highlights: ['Rooibos Lattes', 'Gourmet Beef Burger', 'Sweet Koeksisters', 'Free Wi-Fi'],
    actionLabel: 'Dine In & Drink Coffee',
    actionKind: 'eat_dine_in',
    actionEffectText: 'Restores Hunger (+45%) & Energy (+50%). Boosts alertness and social charisma!',
  },
  {
    id: 'venue_giyani_kitchen',
    name: 'Giyani Lowveld Traditional Kitchen',
    category: 'dining',
    district: 'Giyani · Mopani',
    tagline: 'Mopani Worms, Peanut Xigugu & Vatsonga Traditional Cuisine',
    description:
      'Renowned heritage kitchen serving protein-rich toasted mopani worms, sweet peanut xigugu mash, and slow-simmered pumpkin leaves.',
    x: 92,
    z: 120,
    entryCost: 95,
    hours: '08:00 - 20:00 Daily',
    highlights: ['Crisp Mopani Worms', 'Peanut Xigugu', 'Vombe Greens', 'Sour Porridge (Amasi)'],
    actionLabel: 'Taste Heritage Plate',
    actionKind: 'eat_dine_in',
    actionEffectText: 'Restores Hunger (+70%) & Health (+30%). Rich traditional nutrition!',
  },
  {
    id: 'venue_bela_padstal',
    name: 'Waterberg Padstal & Biltong Bar',
    category: 'dining',
    district: 'Bela-Bela · Waterberg',
    tagline: 'Spiced Kudu Biltong, Drywors & Homemade Ginger Beer',
    description:
      'Warm roadside haven packed with curing racks of premium kudu and beef biltong, spicy chili bites, and fizzy homemade ginger beer.',
    x: -40,
    z: -140,
    entryCost: 75,
    hours: '07:30 - 19:30 Daily',
    highlights: ['Sliced Kudu Biltong', 'Chili Beef Drywors', 'Stoneground Rusks', 'Ginger Beer'],
    actionLabel: 'Grab Biltong & Drinks',
    actionKind: 'eat_dine_in',
    actionEffectText: 'Restores Hunger (+40%) & Energy (+30%). Great road-trip fuel!',
  },

  // 2. NIGHTLIFE & AMAPIANO LOUNGES
  {
    id: 'venue_konka_soweto',
    name: 'Konka Polokwane VIP Lounge',
    category: 'nightlife',
    district: 'Polokwane Nightlife Hub',
    tagline: 'The Ultimate High-Energy Amapiano Club with Sparkler Service',
    description:
      'South Africa’s premier nightlife atmosphere. Red velvet ropes, sparklers atop champagne bottles, thunderous amapiano log-drums, and celebrity guest DJs.',
    x: 35,
    z: -65,
    entryCost: 250,
    hours: '19:00 - 04:00 (Thu - Sun)',
    highlights: ['Deep Amapiano Sets', 'Sparkler Bottle Service', 'VIP Leather Booths', 'Celebrity Guests'],
    actionLabel: 'Dance to Amapiano',
    actionKind: 'dance_amapiano',
    actionEffectText: 'Groove to infectious log-drums! Boosts Fun & Mood to 100%, plays amapiano beats.',
  },
  {
    id: 'venue_ayepyep_lifestyle',
    name: 'Ayepyep Lifestyle & Pool Deck',
    category: 'nightlife',
    district: 'Polokwane North Boulevard',
    tagline: 'Open-Air Pool Lounge, Afro-Tech Beats & Sunset Cocktails',
    description:
      'Trendy sunset venue blending luxury pool cabanas, Afro-tech rhythms, and artisan mixology. The spot where Limpopo movers and shakers mingle.',
    x: -15,
    z: -70,
    entryCost: 180,
    hours: '15:00 - 02:00 Daily',
    highlights: ['Poolside Cabanas', 'Live Afro-House Sets', 'Signature Cocktails', 'Outdoor Fire Pits'],
    actionLabel: 'Party at Pool Deck',
    actionKind: 'dance_amapiano',
    actionEffectText: 'Party with the crowd on the outdoor deck! Boosts Charisma & Social Energy.',
  },
  {
    id: 'venue_platinum_rooftop',
    name: 'Platinum City Skyline Rooftop',
    category: 'nightlife',
    district: 'Polokwane CBD Rooftop',
    tagline: 'Panoramic Sunset Skyline, Chilled Deep House & Velvet Bar',
    description:
      'Perched high above Market Street. Watch the city lights ignite against the sunset while savoring South African craft gin and deep house.',
    x: 45,
    z: -35,
    entryCost: 150,
    hours: '16:00 - 01:00 Daily',
    highlights: ['360° City Sunset Views', 'Artisan Gin Bar', 'Velvet Lounge Sofas', 'Chillout Beats'],
    actionLabel: 'Chill on Rooftop',
    actionKind: 'chill_social',
    actionEffectText: 'Relax with panoramic sunset city views! Calms stress and restores serenity.',
  },

  // 3. FITNESS, GYM & SPORTS
  {
    id: 'venue_virgin_active',
    name: 'Virgin Active Polokwane Health Club',
    category: 'fitness',
    district: 'Polokwane Central',
    tagline: 'Olympic Free Weights, Treadmills, Boxing Ring & Sauna',
    description:
      'State-of-the-art wellness facility. Power rack bench presses, heavy dumbbells up to 50kg, cardio treadmills, boxing bags, and a hot cedar sauna.',
    x: 28,
    z: 12,
    entryCost: 90,
    hours: '05:00 - 21:00 Daily',
    highlights: ['Heavy Free Weights', 'Cardio Treadmill Bay', 'Boxing Ring', 'Recovery Cedar Sauna'],
    actionLabel: 'Workout & Lift Weights',
    actionKind: 'workout_gym',
    actionEffectText: 'Pump iron and do pushups! Boosts Stamina, Strength & Health (+40%).',
  },
  {
    id: 'venue_tibane_park_gym',
    name: 'Tibane Township Outdoor Fitness Park',
    category: 'fitness',
    district: 'Tibane Park · Capricorn',
    tagline: 'Community Pull-Up Bars, Parallel Dips & Jogging Track',
    description:
      'Open-air calisthenics zone with steel pull-up bars, parallel dip stations, and a packed dirt running circuit where local athletes train daily.',
    x: -95,
    z: 48,
    entryCost: 0,
    hours: '24/7 Open Park',
    highlights: ['Steel Pull-up Bars', 'Parallel Dip Station', 'Calisthenics Grounds', 'Community Running Track'],
    actionLabel: 'Calisthenics Pushups',
    actionKind: 'workout_gym',
    actionEffectText: 'Completed outdoor bodyweight training! Boosts Fitness (+30%) for free.',
  },
  {
    id: 'venue_peter_mokaba',
    name: 'Peter Mokaba Stadium Sports Complex',
    category: 'fitness',
    district: 'Polokwane Sports District',
    tagline: 'Historic 2010 World Cup Arena, Soccer Pitch & 400m Track',
    description:
      'The iconic cathedral of Limpopo soccer. Magnificent baobab-inspired architecture, lush green pitch, and full athletics track open for running.',
    x: 145,
    z: 234,
    entryCost: 20,
    hours: '06:00 - 19:00 Daily',
    highlights: ['World Cup Soccer Pitch', '400m Running Track', 'Sweeping Baobab Arches', 'Community Games'],
    actionLabel: 'Sprint on Soccer Pitch',
    actionKind: 'workout_gym',
    actionEffectText: 'Ran sprint laps on the iconic soccer pitch! Maximizes Running Speed (+25%).',
  },

  // 4. SHOPPING, BOUTIQUES & BARBERS
  {
    id: 'venue_mall_north',
    name: 'Mall of the North Shopping Centre',
    category: 'shopping',
    district: 'Polokwane North',
    tagline: 'Over 180 Stores: Nike, Adidas, Gucci, GalxBoy & Streetwear',
    description:
      'Limpopo’s premier retail paradise. Explore flagship sneaker boutiques, designer fashion houses, jewelry stores, electronics, and entertainment.',
    x: 0,
    z: -36,
    entryCost: 0,
    hours: '09:00 - 19:00 Daily',
    highlights: ['Official Brand Boutiques', 'Bathu & Drip Sneakers', 'Gold & Diamond Jewelers', 'Food Court & Cinema'],
    actionLabel: 'Shop Outfits & Drip',
    actionKind: 'shop_wardrobe',
    actionEffectText: 'Browse designer fashion and equip your signature South African look!',
  },
  {
    id: 'venue_kasi_barber',
    name: 'Seshego Fresh Cut Barbershop & Salon',
    category: 'shopping',
    district: 'Seshego High Street',
    tagline: 'Sharp Skin Fades, Clean Line-ups, Braids & Beard Styling',
    description:
      'The neighborhood styling hotspot. Sit back in classic chrome barber chairs for a razor-sharp fade, artistic hair dye, or fresh cornrows.',
    x: -80,
    z: 35,
    entryCost: 60,
    hours: '08:00 - 19:30 Daily',
    highlights: ['Razor Sharp Skin Fade', 'Traditional Cornrows', 'Hot Towel Beard Trim', 'Vibrant Kasi Music'],
    actionLabel: 'Get a Fresh Fade',
    actionKind: 'shop_wardrobe',
    actionEffectText: 'Looking clean and sharp! Boosts Style & Self-Confidence.',
  },

  // 5. BEACHES, SWIMMING & RESORTS
  {
    id: 'venue_mansion_pool',
    name: 'Polokwane Shared Mansion Pool & Deck',
    category: 'beaches',
    district: 'Polokwane Luxury Suburbs',
    tagline: 'Private Olympic Pool, Backyard Slip’n’Slide & Sunbeds',
    description:
      'Right in the backyard of Legend, Bra T and Naledi’s shared mansion. Crystal blue swimming pool, fast water slide, sun loungers, and braai stand.',
    x: -15,
    z: 18,
    entryCost: 0,
    hours: '24/7 Home Living',
    highlights: ['Crystal Swimming Pool', 'Backyard Slip’n’Slide', 'Teak Sun Loungers', 'Poolside Braai Stand'],
    actionLabel: 'Swim in Mansion Pool',
    actionKind: 'swim_pool',
    actionEffectText: 'Jump in the water! Triggers swimming animation and refreshes body temperature.',
  },
  {
    id: 'venue_bela_bela_springs',
    name: 'Bela-Bela Warm Baths Mineral Resort',
    category: 'beaches',
    district: 'Bela-Bela · Waterberg',
    tagline: 'Natural Geothermal Hot Springs, Wave Pools & Palm Cabanas',
    description:
      'World-famous mineral-rich hot spring pools heated naturally by the earth. Relax in therapeutic warm waters, ride the wave pool, and soak under palm trees.',
    x: -65,
    z: -160,
    entryCost: 120,
    hours: '08:00 - 18:00 Daily',
    highlights: ['Natural Hot Mineral Pools', 'Gentle Wave Pool', 'Therapeutic Mud Wraps', 'Palm Shaded Gardens'],
    actionLabel: 'Soak in Warm Baths',
    actionKind: 'spa_relax',
    actionEffectText: 'Relax in natural warm mineral springs! Heals Health to 100% and melts fatigue away.',
  },
  {
    id: 'venue_golden_coast',
    name: 'Golden Coast Marina Beach & Lagoon',
    category: 'beaches',
    district: 'Golden Coast Waterfront',
    tagline: 'Warm Ocean Waves, Sandy Dunes & Seaside Promenade',
    description:
      'Vast coastal waters with rolling ocean waves, soft golden sands, beachfront walking pier, and beach volleyball courts.',
    x: 160,
    z: -110,
    entryCost: 0,
    hours: '24/7 Ocean Access',
    highlights: ['Ocean Swimming', 'Soft Sand Beach', 'Seaside Sunset Pier', 'Coastal Jet-Ski Bay'],
    actionLabel: 'Swim in the Ocean',
    actionKind: 'swim_pool',
    actionEffectText: 'Swim in the warm ocean waves! Splashes water and grants coastal freshness.',
  },

  // 6. SOCIAL & FAMILY HANGOUTS
  {
    id: 'venue_mansion_lounge',
    name: 'Shared Mansion TV Lounge & Kitchen',
    category: 'social',
    district: 'Polokwane Luxury Suburbs',
    tagline: 'Giant Smart TV, Cook Homemade Meals & Chill on Sofa',
    description:
      'Home base for Legend, Bra T, and Naledi. Watch sports, WWE, music, news, and movies on the big screen TV with live commercials, cook food in the modern kitchen, and sleep in your private suite.',
    x: -18,
    z: 15,
    entryCost: 0,
    hours: '24/7 Home Living',
    highlights: ['Watch TV & Ads', 'Cook in Modern Kitchen', 'Sleep in Bedroom Suite', 'Hang Out with Roommates'],
    actionLabel: 'Relax in Living Room',
    actionKind: 'chill_social',
    actionEffectText: 'Kicking back on the plush sofa with the big screen TV playing!',
  },
  {
    id: 'venue_bakone_village',
    name: 'Bakone Malapa Cultural Heritage Village',
    category: 'social',
    district: 'Chuniespoort Road · Polokwane',
    tagline: 'Traditional Northern Sotho Thatched Homesteads & Storytelling',
    description:
      'Authentic living cultural museum with traditional mud and thatch rondavels, indigenous beadwork, ancient fire hearths, and tribal elders sharing folklore.',
    x: 60,
    z: 85,
    entryCost: 35,
    hours: '08:30 - 16:30 Daily',
    highlights: ['Thatched Rondavels', 'Indigenous Beadwork', 'Traditional Pottery', 'Cultural Story Circles'],
    actionLabel: 'Visit Heritage Village',
    actionKind: 'chill_social',
    actionEffectText: 'Explored cultural heritage and listened to historic storytelling!',
  },
];
