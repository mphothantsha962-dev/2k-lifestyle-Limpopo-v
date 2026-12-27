import {
  AIRPORT_CATALOG,
  BUSINESS_CATALOG,
  DEALERSHIP_CATALOG,
  HOTEL_CATALOG,
  HOUSE_CATALOG,
  NPC_HOUSE_CATALOG,
} from './catalog';
import { BuildingCollider, WorldPoi } from './types';

export const WORLD_BOUND = 460;

export const CASTLE_HILL_CENTER_X = 52;
export const CASTLE_HILL_CENTER_Z = -255;
export const CASTLE_HILL_HEIGHT = 12;

/**
 * Flat Limpopo highway & town grid inside 425m, featuring Polokwane Big Hill (height 12m)
 * at (52, -255) for the Biggest Castle Mansion, plus outer Waterberg/Soutpansberg/Wolkberg ranges.
 */
export function groundHeightAt(x: number, z: number): number {
  const dx = x - CASTLE_HILL_CENTER_X;
  const dz = z - CASTLE_HILL_CENTER_Z;
  const r = Math.hypot(dx, dz);
  let hillY = 0;

  if (r <= 32) {
    hillY = CASTLE_HILL_HEIGHT;
  } else if (r < 42.5) {
    const u = (r - 32) / (42.5 - 32);
    const s = 1 - u * u * (3 - 2 * u);
    hillY = CASTLE_HILL_HEIGHT * s;
  }

  // Smooth southern road ramp from R81 (x=52, z=-196) straight up to the Hilltop Castle Gate (z=-227)
  if (Math.abs(dx) <= 6.5 && z >= -229 && z <= -196) {
    const t = Math.max(0, Math.min(1, (-196 - z) / (-196 - -227)));
    const rampY = CASTLE_HILL_HEIGHT * (t * t * (3 - 2 * t));
    hillY = Math.max(hillY, rampY);
  }

  const dist = Math.max(Math.abs(x), Math.abs(z));
  if (dist <= 425) return hillY;
  const t = Math.min(1, (dist - 425) / 135);
  const ridge =
    Math.sin(x * 0.022) * Math.cos(z * 0.02) * 18 +
    Math.sin(x * 0.048 + 1.2) * 6;
  return Math.max(hillY, t * t * (34 + ridge));
}

export function getDistrictName(x: number, z: number): string {
  // 3. VHEMBE DISTRICT (Far North: Musina, Thohoyandou, Makhado, Malamulele)
  if (z <= -240) {
    if (x < -90) return 'Makhado · Vhembe District';
    if (x <= 90) return 'Musina Border · Vhembe District';
    if (x < 260) return 'Thohoyandou · Vhembe District';
    return 'Malamulele · Vhembe District';
  }

  // 2. MOPANI & EASTERN OCEAN COAST (East: Phalaborwa Kruger, Giyani, Tzaneen, Letaba, Golden Coast Beach)
  if (x >= 352 && z >= 26 && z <= 325) {
    return x >= 384 ? 'Indian Ocean · Golden Coast' : 'Golden Coast Beach · East Coast';
  }
  if (x > 165 && z > -240 && z < 165) {
    if (z < -195) return 'Phalaborwa Kruger · Mopani District';
    if (z < -145) return 'Giyani · Mopani District';
    if (z < -35) return 'Tzaneen · Mopani District';
    return 'Letaba River · Mopani District';
  }

  // 4. SEKHUKHUNE DISTRICT (South-East: Burgersfort, Steelpoort, Jane Furse, Groblersdal)
  if (z >= 175 && x >= -125) {
    if (x >= 225) return 'Burgersfort Mines · Sekhukhune District';
    if (x >= 110) return 'Steelpoort · Sekhukhune District';
    if (x >= -20) return 'Jane Furse · Sekhukhune District';
    return 'Groblersdal · Sekhukhune District';
  }

  // 5. WATERBERG DISTRICT (West: Lephalale, Thabazimbi, Mokopane, Modimolle, Bela-Bela)
  if (x <= -165) {
    if (z <= -160) return 'Lephalale Medupi · Waterberg District';
    if (z <= -40) return 'Thabazimbi · Waterberg District';
    if (z < 120) return 'Mokopane · Waterberg District';
    if (z < 215) return 'Modimolle · Waterberg District';
    return 'Bela-Bela Warm Baths · Waterberg District';
  }

  // 1. CAPRICORN DISTRICT (Heart of Limpopo: Tibane, Polokwane, Seshego, Lebowakgomo, Ga-Matlala)
  if (x < -110 && z < 10) return 'Ga-Matlala Village · Capricorn District';
  if (x < -95 && z >= 80) return 'Tibane Home · Capricorn District';
  if (x < -30 && z >= 10 && z < 80) return 'Seshego · Capricorn District';
  if (x < -30 && z >= 80) return 'Tibane · Capricorn District';
  if (x >= -20 && z >= 80) return 'Lebowakgomo · Capricorn District';
  if (Math.abs(x) <= 65 && z <= -15 && z >= -115) return 'Mall of the North · Polokwane';
  return 'Polokwane Capital · Capricorn District';
}

export const ROAD_SEGMENTS = [
  // East-West Limpopo Provincial Highways & Boulevards
  { x: 0, z: -330, width: 740, depth: 16, axis: 'x' as const }, // N1 North / Makhado - Musina - Thohoyandou - Malamulele
  { x: 0, z: -185, width: 740, depth: 16, axis: 'x' as const }, // R81 / Phalaborwa - Giyani - Polokwane - Lephalale
  { x: 0, z: -105, width: 740, depth: 14, axis: 'x' as const }, // R71 Mall of the North - Tzaneen Ave
  { x: 0, z: 0, width: 740, depth: 18, axis: 'x' as const }, // Central Capricorn-Waterberg-Letaba Spine
  { x: 0, z: 95, width: 740, depth: 14, axis: 'x' as const }, // Tibane - Seshego - Lebowakgomo Blvd
  { x: 0, z: 185, width: 740, depth: 16, axis: 'x' as const }, // Modimolle - Jane Furse - Burgersfort Belt
  { x: 0, z: 330, width: 740, depth: 16, axis: 'x' as const }, // Bela-Bela - Groblersdal - Steelpoort South Belt

  // North-South Limpopo Highways & Avenues
  { x: -330, z: 0, width: 16, depth: 740, axis: 'z' as const }, // N11 Lephalale - Thabazimbi - Bela-Bela
  { x: -185, z: 0, width: 16, depth: 740, axis: 'z' as const }, // N1 West Bypass (Makhado - Mokopane - Bela-Bela)
  { x: -100, z: 0, width: 14, depth: 740, axis: 'z' as const }, // R567 Tibane - Seshego - Ga-Matlala Ave
  { x: 0, z: 0, width: 18, depth: 740, axis: 'z' as const }, // Central N1 Spine (Musina - Polokwane - Jane Furse)
  { x: 105, z: 0, width: 16, depth: 740, axis: 'z' as const }, // Polokwane CBD Mile
  { x: 185, z: 0, width: 16, depth: 740, axis: 'z' as const }, // Thohoyandou - Tzaneen - Steelpoort Corridor
  { x: 330, z: 0, width: 16, depth: 740, axis: 'z' as const }, // Kruger - Phalaborwa - Burgersfort East Hwy
];

function createWalkInHouseColliders(
  id: string,
  name: string,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  height: number,
  doorHalfW = 2.0
): BuildingCollider[] {
  const t = 0.7;
  const frontZ = cz - halfD;
  const backZ = cz + halfD;
  return [
    { id: `${id}_back`, name: `${name} Back Wall`, minX: cx - halfW, maxX: cx + halfW, minZ: backZ - t, maxZ: backZ + t, height },
    { id: `${id}_left`, name: `${name} Left Wall`, minX: cx - halfW - t * 0.5, maxX: cx - halfW + t * 0.5, minZ: frontZ, maxZ: backZ, height },
    { id: `${id}_right`, name: `${name} Right Wall`, minX: cx + halfW - t * 0.5, maxX: cx + halfW + t * 0.5, minZ: frontZ, maxZ: backZ, height },
    { id: `${id}_front_l`, name: `${name} Front L`, minX: cx - halfW, maxX: cx - doorHalfW, minZ: frontZ - t * 0.5, maxZ: frontZ + t * 0.5, height },
    { id: `${id}_front_r`, name: `${name} Front R`, minX: cx + doorHalfW, maxX: cx + halfW, minZ: frontZ - t * 0.5, maxZ: frontZ + t * 0.5, height },
  ];
}

function createDealershipColliders(
  id: string,
  name: string,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
  height: number,
  doorHalfD = 4.2
): BuildingCollider[] {
  const t = 0.75;
  const frontX = cx - halfW;
  const backX = cx + halfW;
  return [
    { id: `${id}_back`, name: `${name} East Wall`, minX: backX - t, maxX: backX + t, minZ: cz - halfD, maxZ: cz + halfD, height },
    { id: `${id}_north`, name: `${name} North Wall`, minX: frontX, maxX: backX, minZ: cz - halfD - t * 0.5, maxZ: cz - halfD + t * 0.5, height },
    { id: `${id}_south`, name: `${name} South Wall`, minX: frontX, maxX: backX, minZ: cz + halfD - t * 0.5, maxZ: cz + halfD + t * 0.5, height },
    { id: `${id}_front_n`, name: `${name} Front N`, minX: frontX - t * 0.5, maxX: frontX + t * 0.5, minZ: cz - halfD, maxZ: cz - doorHalfD, height },
    { id: `${id}_front_s`, name: `${name} Front S`, minX: frontX - t * 0.5, maxX: frontX + t * 0.5, minZ: cz + doorHalfD, maxZ: cz + halfD, height },
  ];
}

export const BUILDING_COLLIDERS: BuildingCollider[] = [
  // Mall of the North complex (Polokwane)
  { id: 'mall_north', name: 'Mall of the North', minX: -36, maxX: 36, minZ: -94, maxZ: -44, height: 14 },
  // 5 Walk-In Glass Car Dealerships (Polokwane, Tzaneen, Thohoyandou, Burgersfort, Bela-Bela)
  ...DEALERSHIP_CATALOG.flatMap((d) =>
    createDealershipColliders(d.id, d.name, d.position[0], d.position[2], d.footprint.hw, d.footprint.hd, d.footprint.h, d.footprint.dhw)
  ),
  // Polokwane CBD Towers & Iconic Sky Tower
  { id: 'plk_tower_1', name: 'Capricorn One Tower', minX: 122, maxX: 152, minZ: -38, maxZ: -12, height: 42 },
  { id: 'plk_tower_2', name: 'Limpopo Platinum Plaza', minX: 156, maxX: 176, minZ: -34, maxZ: -12, height: 30 },
  { id: 'plk_tower_3', name: 'Polokwane Civic Centre', minX: 122, maxX: 154, minZ: 14, maxZ: 36, height: 26 },
  { id: 'plk_tower_4', name: 'Polokwane Central Glass Tower', minX: 199, maxX: 217, minZ: -30, maxZ: -10, height: 42 },
  { id: 'plk_tower_5', name: 'Highveld Terracotta Heights', minX: 199, maxX: 217, minZ: 14, maxZ: 34, height: 31 },
  { id: 'plk_tower_6', name: 'Mopani Corporate Tower', minX: 159, maxX: 175, minZ: 17, maxZ: 35, height: 35 },
  { id: 'plk_tower_7', name: 'Northview Brick Apartments', minX: 74, maxX: 90, minZ: -38, maxZ: -18, height: 30 },
  { id: 'plk_tower_8', name: 'Boulevard Green Residences', minX: 74, maxX: 90, minZ: 17, maxZ: 35, height: 25 },
  { id: 'plk_tower_9', name: 'Capricorn Sky Plaza', minX: 199, maxX: 217, minZ: -91, maxZ: -73, height: 34 },
  { id: 'hillbrow_sky_tower', name: 'Polokwane Sky Tower', minX: 204, maxX: 212, minZ: -52, maxZ: -44, height: 74 },
  // Polokwane Terracotta Boulevard, Civic Dome & Waterfront Glass Towers
  { id: 'plk_civic_dome', name: 'Polokwane Domed Civic Tower', minX: 20, maxX: 32, minZ: -30, maxZ: -18, height: 26 },
  { id: 'plk_terracotta_n', name: 'Polokwane Old Town Shophouses North', minX: 40, maxX: 66, minZ: -30, maxZ: -19, height: 9 },
  { id: 'plk_terracotta_s', name: 'Polokwane Terracotta Boulevard South', minX: 20, maxX: 66, minZ: 18, maxZ: 31, height: 9 },
  { id: 'plk_waterfront_tower_1', name: 'Waterfront Glass Tower West', minX: 20, maxX: 33, minZ: 44, maxZ: 56, height: 32 },
  { id: 'plk_waterfront_tower_2', name: 'Waterfront Glass Tower East', minX: 74, maxX: 86, minZ: 44, maxZ: 56, height: 27 },
  { id: 'cbd_crown_tower', name: 'Jozi-Polokwane Mzansi Crown Tower', minX: 128, maxX: 144, minZ: -78, maxZ: -62, height: 58 },
  { id: 'cbd_brick_quarter', name: 'Inner-City Brick Residences', minX: 152, maxX: 172, minZ: -55, maxZ: -43, height: 15 },
  { id: 'cbd_east_apartments_1', name: 'CBD East Terracotta Block A', minX: 199, maxX: 217, minZ: 46, maxZ: 62, height: 22 },
  { id: 'cbd_east_apartments_2', name: 'CBD East Terracotta Block B', minX: 199, maxX: 217, minZ: 67, maxZ: 83, height: 18 },
  { id: 'marina_tower_1', name: 'Golden Coast Marina Suites North', minX: 306, maxX: 319, minZ: 46, maxZ: 68, height: 28 },
  { id: 'marina_tower_2', name: 'Golden Coast Marina Plaza', minX: 306, maxX: 319, minZ: 112, maxZ: 136, height: 24 },
  { id: 'marina_tower_3', name: 'Golden Coast Bayview Hotel', minX: 306, maxX: 319, minZ: 208, maxZ: 232, height: 30 },
  // Wholesale Depot
  { id: 'wholesale_depot', name: 'Polokwane Freight Depot', minX: 148, maxX: 176, minZ: 105, maxZ: 138, height: 10 },
  // Tibane & Seshego landmarks
  { id: 'spaza_bldg', name: 'Tibane Corner Spaza', minX: -158, maxX: -132, minZ: 56, maxZ: 76, height: 5 },
  { id: 'shisa_bldg', name: 'Seshego Car Wash & Shisanyama', minX: -84, maxX: -54, minZ: 56, maxZ: 78, height: 6 },
  { id: 'taxi_shelter', name: 'Tibane Taxi Rank Canopy', minX: -128, maxX: -116, minZ: 22, maxZ: 38, height: 4.5 },

  // 20 Walk-In Enterable Player Houses (1 in every Limpopo Village & Town!)
  ...HOUSE_CATALOG.flatMap((h) =>
    createWalkInHouseColliders(h.id, h.name, h.position[0], h.position[2], h.footprint.hw, h.footprint.hd, h.footprint.h, h.footprint.dhw)
  ),

  // 10 Walk-In NPC Houses (Locked unless you KNOCK & NPC welcomes you!)
  ...NPC_HOUSE_CATALOG.flatMap((nh) =>
    createWalkInHouseColliders(nh.id, nh.houseName, nh.position[0], nh.position[2], nh.footprint.hw, nh.footprint.hd, nh.footprint.h, nh.footprint.dhw)
  ),

  // Limpopo Provincial Businesses & Landmarks
  { id: 'ga_matlala_village', name: 'Ga-Matlala Village Hall', minX: -152, maxX: -124, minZ: -74, maxZ: -48, height: 7 },
  { id: 'musina_border_gate', name: 'Musina Zimbabwe Border Gate', minX: -36, maxX: 36, minZ: -372, maxZ: -350, height: 12 },
  { id: 'univen_campus', name: 'University of Venda', minX: 162, maxX: 210, minZ: -375, maxZ: -346, height: 14 },
  { id: 'tzaneen_farm_bldg', name: 'Tzaneen Banana & Avocado Farm', minX: 252, maxX: 278, minZ: -120, maxZ: -100, height: 6 },
  { id: 'kruger_gate_bldg', name: 'Phalaborwa Kruger Gate', minX: 252, maxX: 278, minZ: -220, maxZ: -200, height: 6 },
  { id: 'burgersfort_mine_bldg', name: 'Burgersfort Platinum Mine', minX: 266, maxX: 304, minZ: 245, maxZ: 275, height: 16 },
  { id: 'medupi_plant', name: 'Lephalale Medupi Power Station', minX: -306, maxX: -252, minZ: -275, maxZ: -246, height: 24 },
  { id: 'bela_resort_bldg', name: 'Bela-Bela Warm Baths Resort', minX: -256, maxX: -224, minZ: 282, maxZ: 308, height: 9 },

  // Hotels & Walk-In 3D Hotel Suite 101 (center entrance x: 59..77 left open!)
  { id: 'polokwane_grand_hotel', name: 'Polokwane Grand Hotel', minX: 48, maxX: 88, minZ: -172, maxZ: -148, height: 28 },
  { id: 'hotel_suite_wall_l', name: 'Hotel Suite West Wall', minX: 56, maxX: 58.2, minZ: -148, maxZ: -130, height: 5.2 },
  { id: 'hotel_suite_wall_r', name: 'Hotel Suite East Wall', minX: 77.8, maxX: 80, minZ: -148, maxZ: -130, height: 5.2 },
  { id: 'hotel_tzaneen_bldg', name: 'Tzaneen Mountain Hotel', minX: 232, maxX: 256, minZ: -65, maxZ: -41, height: 18 },
  { id: 'hotel_bela_bldg', name: 'Bela-Bela Warm Baths Hotel', minX: -234, maxX: -210, minZ: 248, maxZ: 272, height: 22 },
  { id: 'hotel_kruger_bldg', name: 'Phalaborwa Kruger Safari Hotel', minX: 214, maxX: 236, minZ: -273, maxZ: -251, height: 11 },

  // Polokwane Airport & Jet Dealership Terminal
  { id: 'plk_airport_terminal', name: 'Polokwane Airport Jet Dealership Terminal', minX: -172, maxX: -156, minZ: -162, maxZ: -128, height: 9 },
  { id: 'bela_airport_terminal', name: 'Bela-Bela Airstrip Lounge', minX: -292, maxX: -278, minZ: 365, maxZ: 385, height: 6 },
  { id: 'thohoyandou_airport_terminal', name: 'Thohoyandou Vhembe Terminal', minX: 228, maxX: 242, minZ: -385, maxZ: -365, height: 7 },

  // Civic Limpopo Landmarks: Hospital, SAPS Police Station, School & Peter Mokaba Stadium
  { id: 'plk_hospital', name: 'Polokwane Provincial Hospital', minX: 54, maxX: 86, minZ: -82, maxZ: -54, height: 18 },
  { id: 'plk_saps_station', name: 'Polokwane SAPS Police Station', minX: -80, maxX: -56, minZ: -66, maxZ: -46, height: 11 },
  { id: 'capricorn_high_school', name: 'Capricorn High School', minX: 138, maxX: 166, minZ: 52, maxZ: 76, height: 9 },
  { id: 'peter_mokaba_stadium', name: 'Peter Mokaba Stadium', minX: 121, maxX: 169, minZ: 240, maxZ: 280, height: 22 },

  // 3 Petrol Station Convenience Kiosks (forecourts open for driving through!)
  { id: 'petrol_n1_shop', name: 'Polokwane N1 Engen QuickShop', minX: -41, maxX: -23, minZ: -152, maxZ: -144, height: 5.2 },
  { id: 'petrol_tibane_shop', name: 'Tibane Sasol QuickShop', minX: -155, maxX: -137, minZ: 26, maxZ: 34, height: 5.2 },
  { id: 'petrol_east_shop', name: 'Capricorn East Shell QuickShop', minX: 136, maxX: 154, minZ: 150, maxZ: 158, height: 5.2 },

  // Limpopo Kyalami Raceway Grandstand & Pit Bays (track oval stays wide open for racing!)
  { id: 'raceway_grandstand', name: 'Kyalami Limpopo Grandstand', minX: -282, maxX: -232, minZ: -178, maxZ: -169, height: 9 },

  // Golden Coast Beach Lifeguard Tower
  { id: 'beach_lifeguard_tower', name: 'Golden Coast Lifeguard Tower', minX: 372, maxX: 378, minZ: 136, maxZ: 142, height: 7 },
];

export const WORLD_POIS: WorldPoi[] = [
  {
    id: 'poi_mall',
    label: 'Mall of the North · Polokwane',
    subtitle: 'Shop outfits, Nike kicks, Venda/Pedi/Tsonga clothes & accessories',
    type: 'mall',
    x: 0,
    z: -36,
    radius: 10,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_supermarket_work',
    label: 'Mall Supermarket · Cashier & Store Job',
    subtitle: 'Clock in as Cashier or Floor Worker (Scan, Restock, Clean) for hourly Rands',
    type: 'supermarket',
    x: 12,
    z: -38,
    radius: 9,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_mechanic_bay',
    label: 'Polokwane N1 Auto Mechanic Bay',
    subtitle: 'Work Mechanic Shift (Brakes, Oil, Diagnostics) & earn R 1,850+ per car',
    type: 'mechanic_bay',
    x: -22,
    z: -158,
    radius: 10,
    district: 'Polokwane · Capricorn',
  },
  ...DEALERSHIP_CATALOG.map((dealer) => ({
    id: `poi_dealer_${dealer.id}`,
    label: dealer.name,
    subtitle: `Walk inside to Buy, Sell, Paint, Fix or Test Drive cars (${dealer.specialty})`,
    type: 'dealership' as const,
    x: dealer.entrancePoint[0],
    z: dealer.entrancePoint[2],
    radius: 12,
    district: dealer.district,
    refId: dealer.id,
  })),
  {
    id: 'poi_taxi_rank',
    label: 'Tibane Taxi Rank & Transport Hub',
    subtitle: 'Toyota Quantum taxi ranks, inter-district routes & local commuter transport',
    type: 'job_rank',
    x: -105,
    z: 32,
    radius: 9,
    district: 'Tibane · Capricorn',
  },
  {
    id: 'poi_tibane_stadium',
    label: 'Tibane Stadium · Soccer Pitch',
    subtitle: 'Local football ground, community sports matches & village music concerts',
    type: 'job_rank',
    x: -45,
    z: 52,
    radius: 10,
    district: 'Tibane · Capricorn',
  },
  {
    id: 'poi_realestate',
    label: 'Polokwane Property Agency',
    subtitle: 'Buy walk-in houses, farms & lodges across all 5 districts',
    type: 'realestate',
    x: 118,
    z: -24,
    radius: 9,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_plk_hospital',
    label: 'Polokwane Provincial Hospital',
    subtitle: 'Emergency care, ambulance bay & rooftop medical helipad',
    type: 'food',
    x: 70,
    z: -50,
    radius: 11,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_plk_police',
    label: 'Polokwane SAPS Police Station',
    subtitle: 'South African Police Service HQ, patrol bay & law enforcement hub',
    type: 'job_rank',
    x: -68,
    z: -42,
    radius: 10,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_capricorn_school',
    label: 'Capricorn High School',
    subtitle: 'Limpopo secondary school, assembly courtyard & community classrooms',
    type: 'job_rank',
    x: 152,
    z: 48,
    radius: 10,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_peter_mokaba',
    label: 'Peter Mokaba Stadium · Polokwane',
    subtitle: 'Iconic 2010 World Cup arena, sweeping white arches & PSL match venue',
    type: 'job_rank',
    x: 145,
    z: 234,
    radius: 14,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_musina_border',
    label: 'Musina · Zimbabwe Border Post',
    subtitle: 'Beitbridge freight crossing, baobabs & Vhembe highway terminus',
    type: 'job_rank',
    x: 0,
    z: -345,
    radius: 11,
    district: 'Musina · Vhembe',
  },
  {
    id: 'poi_thohoyandou',
    label: 'Thohoyandou · University of Venda',
    subtitle: 'Vhembe cultural capital, traditional regalia & campus hub',
    type: 'food',
    x: 185,
    z: -330,
    radius: 11,
    district: 'Thohoyandou · Vhembe',
  },
  {
    id: 'poi_makhado',
    label: 'Makhado · Soutpansberg Mountains',
    subtitle: 'Mountain passes, hidden cars & scenic farms',
    type: 'job_rank',
    x: -185,
    z: -330,
    radius: 10,
    district: 'Makhado · Vhembe',
  },
  {
    id: 'poi_phalaborwa_kruger',
    label: 'Phalaborwa · Kruger National Park Gate',
    subtitle: 'Big Five lions & elephants roaming the Mopani bushveld',
    type: 'food',
    x: 265,
    z: -210,
    radius: 11,
    district: 'Phalaborwa · Mopani',
  },
  {
    id: 'poi_giyani',
    label: 'Giyani Markets & Cultural Hub',
    subtitle: 'Mopani & Xigugu street kitchen & Xitsonga heritage market',
    type: 'food',
    x: 250,
    z: -185,
    radius: 10,
    district: 'Giyani · Mopani',
  },
  {
    id: 'poi_letaba',
    label: 'Letaba River Nature Crossing',
    subtitle: 'Riverbed bridge, lush banks & Mopani wildlife trails',
    type: 'job_rank',
    x: 260,
    z: 0,
    radius: 10,
    district: 'Letaba · Mopani',
  },
  {
    id: 'poi_mokopane',
    label: 'Mokopane Mining Gateway',
    subtitle: 'Waterberg platinum & industrial haulage corridor',
    type: 'job_rank',
    x: -265,
    z: 0,
    radius: 10,
    district: 'Mokopane · Waterberg',
  },
  {
    id: 'poi_lephalale',
    label: 'Lephalale · Medupi Power Station',
    subtitle: 'Twin cooling towers, coal haulage trucks & Waterberg bushveld',
    type: 'job_rank',
    x: -280,
    z: -245,
    radius: 11,
    district: 'Lephalale · Waterberg',
  },
  {
    id: 'poi_ga_matlala',
    label: 'Ga-Matlala Village Farms',
    subtitle: 'Dirt trails, roaming cattle & goats west of Tibane',
    type: 'food',
    x: -140,
    z: -60,
    radius: 10,
    district: 'Ga-Matlala · Capricorn',
  },
  ...BUSINESS_CATALOG.map((biz) => ({
    id: `poi_biz_${biz.id}`,
    label: biz.name,
    subtitle: 'Acquire or upgrade this Limpopo business for passive Rands',
    type: 'business' as const,
    x: biz.position[0],
    z: biz.position[2] - 16,
    radius: 9,
    district: biz.district,
    refId: biz.id,
  })),
  ...HOUSE_CATALOG.map((house) => ({
    id: `poi_house_${house.id}`,
    label: house.name,
    subtitle: 'Walk straight inside the open front door or rest at home',
    type: 'house' as const,
    x: house.spawnPoint[0],
    z: house.spawnPoint[2],
    radius: 9,
    district: house.district,
    refId: house.id,
  })),
  ...HOTEL_CATALOG.map((hotel) => ({
    id: `poi_${hotel.id}`,
    label: `${hotel.hotelName} · ${hotel.roomName}`,
    subtitle: 'Walk into Suite 101 or check into Limpopo regional hotel suites',
    type: 'hotel' as const,
    x: hotel.id === 'hotel_sandton' ? 68 : hotel.spawnPoint[0],
    z: hotel.id === 'hotel_sandton' ? -135 : hotel.spawnPoint[2],
    radius: hotel.id === 'hotel_sandton' ? 13 : 10,
    district: hotel.district,
    refId: hotel.id,
  })),
  ...AIRPORT_CATALOG.map((ap) => ({
    id: `poi_airport_${ap.id}`,
    label: ap.name,
    subtitle: ap.hasDealership
      ? 'Buy Private Jets (R2M Small, R5M Big, R10M LEGEND JET) & Fly across Limpopo'
      : 'Land & take off in your Private Jet across Limpopo',
    type: (ap.hasDealership ? 'jet_dealership' : 'airport') as 'jet_dealership' | 'airport',
    x: ap.position[0],
    z: ap.position[2],
    radius: 16,
    district: ap.district,
    refId: ap.id,
  })),
  {
    id: 'poi_castle_gate',
    label: 'Biggest House in Limpopo · Castle Gate',
    subtitle: 'BUY FOREVER for R9,000,000 OR RENT for R6,000/month!',
    type: 'realestate',
    x: 52,
    z: -230,
    radius: 11,
    district: 'Polokwane · Capricorn',
    refId: 'polokwane_castle',
  },
  // 3 Highway Petrol Stations (Drive-through Refuel & Car Repair)
  {
    id: 'poi_petrol_n1',
    label: 'Polokwane N1 Engen Petrol Station',
    subtitle: 'Drive under the canopy to Refuel & Repair your car to 100%',
    type: 'garage',
    x: -32,
    z: -162,
    radius: 11,
    district: 'Polokwane · Capricorn',
  },
  {
    id: 'poi_petrol_tibane',
    label: 'Tibane Sasol Forecourt & Shop',
    subtitle: 'Drive-in fuel pumps, car repair & township quick-stop',
    type: 'garage',
    x: -146,
    z: 18,
    radius: 11,
    district: 'Tibane · Capricorn',
  },
  {
    id: 'poi_petrol_east',
    label: 'Capricorn East Shell Ultra City',
    subtitle: 'Highway service forecourt, boost top-up & full vehicle repair',
    type: 'garage',
    x: 145,
    z: 166,
    radius: 11,
    district: 'Lebowakgomo · Capricorn',
  },
  // Kyalami Limpopo Racing Circuit
  {
    id: 'poi_raceway',
    label: 'Limpopo Kyalami Raceway · Track',
    subtitle: 'Full asphalt racing circuit with apex kerbs, pit lane & starting grid',
    type: 'job_rank',
    x: -257,
    z: -120,
    radius: 13,
    district: 'Thabazimbi · Waterberg',
  },
  // East Coast Beach & Ocean Resort
  {
    id: 'poi_golden_beach',
    label: 'Golden Coast Beach & Ocean Pier',
    subtitle: 'Sandy oceanfront promenade, swimming waves, pier & yachts',
    type: 'food',
    x: 368,
    z: 162,
    radius: 14,
    district: 'Golden Coast · East Coast',
  },
];

export const ROAD_GRID_X = [-330, -185, -100, 0, 105, 185, 330] as const;
export const ROAD_GRID_Z = [-330, -185, -105, 0, 95, 185, 330] as const;

export const TRAFFIC_SIGNAL_INTERSECTIONS: Array<[number, number]> = [
  [-100, -105],
  [0, -105],
  [105, -105],
  [-100, 0],
  [0, 0],
  [105, 0],
  [-100, 95],
  [0, 95],
  [105, 95],
  [0, -185],
  [0, 185],
  [-185, 0],
  [185, 0],
  [-330, 185],
  [330, 0],
  [0, -330],
  [0, 330],
];

export const TRAFFIC_SPAWN_PRESETS: Array<{
  vehicleId: string;
  color: string;
  speed: number;
  isTaxi: boolean;
}> = [
  { vehicleId: 'taxi_quantum', color: '#f8fafc', speed: 12.2, isTaxi: true },
  { vehicleId: 'polo_vivo', color: '#f8fafc', speed: 14.0, isTaxi: false },
  { vehicleId: 'bmw_x6', color: '#1d4ed8', speed: 15.2, isTaxi: false },
  { vehicleId: 'bmw_m4', color: '#15803d', speed: 16.8, isTaxi: false },
  { vehicleId: 'merc_c63', color: '#334155', speed: 16.4, isTaxi: false },
  { vehicleId: 'toyota_corolla', color: '#94a3b8', speed: 14.5, isTaxi: false },
  { vehicleId: 'taxi_quantum', color: '#f8fafc', speed: 12.6, isTaxi: true },
  { vehicleId: 'gusheshe', color: '#b91c1c', speed: 15.2, isTaxi: false },
  { vehicleId: 'hilux_bakkie', color: '#d97706', speed: 13.8, isTaxi: false },
  { vehicleId: 'bmw_police', color: '#f8fafc', speed: 16.5, isTaxi: false },
  { vehicleId: 'taxi_quantum', color: '#f8fafc', speed: 12.0, isTaxi: true },
  { vehicleId: 'polo_gti', color: '#ef4444', speed: 15.4, isTaxi: false },
  { vehicleId: 'big_truck', color: '#1e293b', speed: 11.4, isTaxi: false },
  { vehicleId: 'audi_rs3', color: '#475569', speed: 16.0, isTaxi: false },
  { vehicleId: 'taxi_quantum', color: '#f8fafc', speed: 12.4, isTaxi: true },
  { vehicleId: 'ford_raptor', color: '#0284c7', speed: 14.5, isTaxi: false },
  { vehicleId: 'ford_mustang', color: '#b91c1c', speed: 16.8, isTaxi: false },
  { vehicleId: 'coach_bus', color: '#1d4ed8', speed: 11.8, isTaxi: false },
  { vehicleId: 'range_rover', color: '#f8fafc', speed: 14.8, isTaxi: false },
  { vehicleId: 'golf_8r', color: '#2563eb', speed: 15.6, isTaxi: false },
  { vehicleId: 'ambulance', color: '#f8fafc', speed: 15.0, isTaxi: false },
  { vehicleId: 'coal_truck', color: '#ca8a04', speed: 11.2, isTaxi: false },
  { vehicleId: 'minibus', color: '#e2e8f0', speed: 12.8, isTaxi: true },
  { vehicleId: 'nissan_navara', color: '#0f172a', speed: 14.0, isTaxi: false },
  { vehicleId: 'gusheshe', color: '#059669', speed: 15.0, isTaxi: false },
  { vehicleId: 'lambo_huracan', color: '#eab308', speed: 17.5, isTaxi: false },
  { vehicleId: 'motorbike', color: '#ef4444', speed: 16.2, isTaxi: false },
];
