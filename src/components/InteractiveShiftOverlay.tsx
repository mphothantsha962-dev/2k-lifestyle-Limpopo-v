import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Coins,
  Gauge,
  Package,
  ScanBarcode,
  ShoppingBag,
  Sparkles,
  SprayCan,
  Star,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { formatRands } from '../game/catalog';
import { CareerJobId, CareerProgress } from '../game/types';

export type InteractiveShiftKind =
  | 'mechanic'
  | 'supermarket'
  | 'doctor'
  | 'nurse'
  | 'teacher'
  | 'construction'
  | 'security'
  | 'restaurant'
  | 'farmer'
  | 'realestate'
  | 'business_owner';

type AdditionalShiftKind = Exclude<InteractiveShiftKind, 'mechanic' | 'supermarket'>;

interface GenericShiftSpec {
  title: string;
  workplace: string;
  accentHex: string;
  basePay: number;
  bonusPay: number;
  stations: Array<{
    id: string;
    tabLabel: string;
    title: string;
    subtitle: string;
    tasks: string[];
  }>;
}

const GENERIC_SHIFT_SPECS: Record<AdditionalShiftKind, GenericShiftSpec> = {
  doctor: {
    title: 'Polokwane Hospital ER Doctor Shift',
    workplace: 'Polokwane Provincial Hospital · Trauma & ICU',
    accentHex: '#ef4444',
    basePay: 2800,
    bonusPay: 750,
    stations: [
      {
        id: 'triage',
        tabLabel: '1. ER Triage',
        title: '1. Patient Consultation & Vitals',
        subtitle: 'Examine incoming Polokwane patients and stabilize heart rate & oxygen',
        tasks: ['Check ECG Heart Rhythm', 'Measure Blood Oxygen (SpO2)', 'Record Patient Symptoms'],
      },
      {
        id: 'diag',
        tabLabel: '2. Diagnostics',
        title: '2. X-Ray & Blood Panel Review',
        subtitle: 'Inspect digital chest X-rays and blood cultures in the lab',
        tasks: ['Analyze Chest X-Ray Scan', 'Confirm Lab Blood Panel', 'Rule Out Fracture Damage'],
      },
      {
        id: 'treat',
        tabLabel: '3. Treatment',
        title: '3. Prescription & Surgical Care',
        subtitle: 'Administer targeted medication and sign off recovery plan',
        tasks: ['Prescribe Targeted Antibiotics', 'Suture Minor Laceration', 'Sign Healthy Discharge Form'],
      },
    ],
  },
  nurse: {
    title: 'Maternity & Ward Nurse Shift',
    workplace: 'Polokwane Provincial Hospital · Care Ward',
    accentHex: '#ec4899',
    basePay: 1750,
    bonusPay: 550,
    stations: [
      {
        id: 'vitals',
        tabLabel: '1. Ward Rounds',
        title: '1. Morning Patient Vitals',
        subtitle: 'Visit bedside bays and log temperature & blood pressure',
        tasks: ['Check Bed 1–4 Blood Pressure', 'Record Fever Chart Readings', 'Log Fluid Intake Balance'],
      },
      {
        id: 'iv',
        tabLabel: '2. IV & Meds',
        title: '2. IV Drip & Wound Dressing',
        subtitle: 'Refresh saline IV bags and apply sterile bandages',
        tasks: ['Hang Fresh Saline IV Bag', 'Apply Clean Sterile Bandage', 'Dispense Scheduled Pain Relief'],
      },
      {
        id: 'maternity',
        tabLabel: '3. Maternity',
        title: '3. Newborn & Mother Care',
        subtitle: 'Monitor newborns in the warm Limpopo maternity ward',
        tasks: ['Weigh & Swaddle Newborn Baby', 'Check Mother Recovery Vitals', 'Prepare Pediatric Care Kit'],
      },
    ],
  },
  teacher: {
    title: 'Capricorn High School Teaching Day',
    workplace: 'Capricorn High School · Classroom Block',
    accentHex: '#8b5cf6',
    basePay: 1650,
    bonusPay: 500,
    stations: [
      {
        id: 'roll',
        tabLabel: '1. Roll Call',
        title: '1. Morning Assembly & Register',
        subtitle: 'Welcome Grade 10 learners and mark classroom attendance',
        tasks: ['Call Class Attendance Register', 'Collect Homework Workbooks', 'Review Morning Reading Prompt'],
      },
      {
        id: 'lesson',
        tabLabel: '2. Board Lesson',
        title: '2. Mathematics & Sepedi Lesson',
        subtitle: 'Teach equations and local heritage on the chalkboard',
        tasks: ['Solve Algebra Problems on Board', 'Lead Interactive Q&A Session', 'Tutor Struggling Learners'],
      },
      {
        id: 'grade',
        tabLabel: '3. Grading',
        title: '3. Quiz Marking & Courtyard Sports',
        subtitle: 'Grade test papers and supervise afternoon athletics',
        tasks: ['Mark 24 Class Quiz Scripts', 'Record Term Report Marks', 'Run Courtyard Netball & Soccer'],
      },
    ],
  },
  construction: {
    title: 'Polokwane Tower Build Site Shift',
    workplace: 'CBD Tower Construction Zone',
    accentHex: '#eab308',
    basePay: 1900,
    bonusPay: 650,
    stations: [
      {
        id: 'prep',
        tabLabel: '1. Safety & Prep',
        title: '1. Hard Hat & Blueprint Briefing',
        subtitle: 'Verify structural blueprints and secure perimeter cones',
        tasks: ['Strap Hard Hat & Safety Harness', 'Inspect Structural Blueprints', 'Mark Foundation Survey Pegs'],
      },
      {
        id: 'pour',
        tabLabel: '2. Concrete & Steel',
        title: '2. Rebar Tie & Concrete Pour',
        subtitle: 'Reinforce floor slab grid and smooth fresh concrete',
        tasks: ['Tie Steel Rebar Grid', 'Pour Ready-Mix Concrete Slab', 'Level Concrete with Screed'],
      },
      {
        id: 'crane',
        tabLabel: '3. Crane Lift',
        title: '3. Tower Crane Steel Beam Lift',
        subtitle: 'Radio crane operator to lock upper-story girders',
        tasks: ['Hook Steel I-Beam Rigging', 'Guide Upper Deck Placement', 'Bolt & Torque Structural Joints'],
      },
    ],
  },
  security: {
    title: 'Estate & Mall Security Watch Shift',
    workplace: 'Polokwane Luxury Estate Gate & Mall Vault',
    accentHex: '#64748b',
    basePay: 1500,
    bonusPay: 480,
    stations: [
      {
        id: 'gate',
        tabLabel: '1. Gate Control',
        title: '1. Boom Gate & Visitor Log',
        subtitle: 'Verify resident tags and log visitor vehicle plates',
        tasks: ['Scan Resident Access Tags', 'Log Delivery Van Plate Numbers', 'Raise Security Boom Barrier'],
      },
      {
        id: 'cctv',
        tabLabel: '2. CCTV Desk',
        title: '2. Live Camera Grid Sweep',
        subtitle: 'Monitor parking deck, bank ATM and backyard fences',
        tasks: ['Sweep Mall Parking Cameras', 'Verify Bank Vault Sensor', 'Check North Perimeter Motion'],
      },
      {
        id: 'patrol',
        tabLabel: '3. Night Patrol',
        title: '3. Perimeter Lockup & Radio Check',
        subtitle: 'Walk the estate perimeter with tactical flashlight',
        tasks: ['Lock Main Courtyard Gates', 'Test Panic Radio Channel', 'Sign Shift Handover Logbook'],
      },
    ],
  },
  restaurant: {
    title: 'Seshego Shisanyama & Grill Shift',
    workplace: 'Seshego Car Wash & Shisanyama',
    accentHex: '#dc2626',
    basePay: 1480,
    bonusPay: 520,
    stations: [
      {
        id: 'prep',
        tabLabel: '1. Braai Prep',
        title: '1. Light Coals & Prep Sides',
        subtitle: 'Get hardwood coals glowing and simmer chakalaka & pap',
        tasks: ['Ignite Hardwood Braai Pit', 'Stir Creamy Maize Pap Pot', 'Prep Spicy Chakalaka & Salad'],
      },
      {
        id: 'grill',
        tabLabel: '2. Grill Line',
        title: '2. Sizzle Boerewors & T-Bone Steaks',
        subtitle: 'Baste sizzling meat cuts with signature Limpopo marinade',
        tasks: ['Grill Coiled Boerewors', 'Sear T-Bone & Chuck Cuts', 'Glaze Peri-Peri Chicken Quarters'],
      },
      {
        id: 'serve',
        tabLabel: '3. Table Service',
        title: '3. Serve Platters & Collect Tips',
        subtitle: 'Deliver hot wooden boards to smiling patio guests',
        tasks: ['Plate Mixed Grill Sharing Boards', 'Serve Cold Drinks to Patio', 'Clear Tables & Ring Up Bill'],
      },
    ],
  },
  farmer: {
    title: 'Tzaneen Citrus & Livestock Farm Shift',
    workplace: 'Tzaneen Banana & Avocado Farm',
    accentHex: '#16a34a',
    basePay: 1700,
    bonusPay: 580,
    stations: [
      {
        id: 'orchard',
        tabLabel: '1. Irrigation',
        title: '1. Orchard Water & Soil Care',
        subtitle: 'Open drip lines across sunny Tzaneen banana slopes',
        tasks: ['Open Banana Grove Drip Valves', 'Check Citrus Soil Moisture', 'Apply Organic Compost Mulch'],
      },
      {
        id: 'harvest',
        tabLabel: '2. Harvest',
        title: '2. Pick Bananas, Avos & Oranges',
        subtitle: 'Fill market crates with ripe Mopani produce',
        tasks: ['Cut Fresh Banana Bunches', 'Pick Crate of Ripe Avocados', 'Sort Sweet Naval Oranges'],
      },
      {
        id: 'kraal',
        tabLabel: '3. Livestock',
        title: '3. Cattle Kraal & Market Bakkie Load',
        subtitle: 'Feed goats and cattle before loading the delivery bakkie',
        tasks: ['Refill Cattle Water Troughs', 'Spread Fresh Hay in Kraal', 'Load Produce Crates onto Bakkie'],
      },
    ],
  },
  realestate: {
    title: 'Polokwane Luxury Real Estate Shift',
    workplace: 'Polokwane Property Agency',
    accentHex: '#d97706',
    basePay: 2450,
    bonusPay: 950,
    stations: [
      {
        id: 'stage',
        tabLabel: '1. Stage Home',
        title: '1. Luxury Villa Staging & Photos',
        subtitle: 'Prepare golden-hour showcase lighting and pool terrace',
        tasks: ['Open Glass Patio Doors', 'Set Poolside Lounge Staging', 'Publish 3D Listing Brochure'],
      },
      {
        id: 'tour',
        tabLabel: '2. Open House',
        title: '2. Client Walkthrough & Tour',
        subtitle: 'Highlight bedrooms, garage capacity and mountain views',
        tasks: ['Tour 3-Bedroom Upstairs Suites', 'Showcase 10-Car Mansion Garage', 'Highlight Coastal & City Access'],
      },
      {
        id: 'close',
        tabLabel: '3. Close Deal',
        title: '3. Bond Approval & Title Deed',
        subtitle: 'Negotiate offer price and collect agent commission',
        tasks: ['Verify Buyer Bank Pre-Approval', 'Negotiate Final Offer Price', 'Countersign Property Title Deed'],
      },
    ],
  },
  business_owner: {
    title: 'Limpopo Business Empire Executive Shift',
    workplace: 'Polokwane Corporate Headquarters',
    accentHex: '#0ea5e9',
    basePay: 2600,
    bonusPay: 1100,
    stations: [
      {
        id: 'audit',
        tabLabel: '1. Financials',
        title: '1. Daily Revenue & Cashflow Audit',
        subtitle: 'Review branch receipts across Tibane, Mall & Coast',
        tasks: ['Reconcile Daily Till Totals', 'Approve Supplier EFT Invoices', 'Verify Margin Growth Targets'],
      },
      {
        id: 'ops',
        tabLabel: '2. Operations',
        title: '2. Wholesale Stock & Staff Briefing',
        subtitle: 'Keep inventory stocked and team morale at 100%',
        tasks: ['Order Wholesale Inventory Load', 'Coach Store Branch Managers', 'Launch Weekend Promo Campaign'],
      },
      {
        id: 'expand',
        tabLabel: '3. Dividends',
        title: '3. Profit Dividend & Expansion Signoff',
        subtitle: 'Release owner profit draw straight to your bank account',
        tasks: ['Review Expansion Site Bids', 'Lock Next Quarter Growth Plan', 'Disburse Owner Profit Payout'],
      },
    ],
  },
};

interface InteractiveShiftOverlayProps {
  shiftKind: InteractiveShiftKind | null;
  careerProgress: CareerProgress;
  onCompleteShift: (
    jobId: CareerJobId,
    grossPay: number,
    summaryLabel: string,
    bonusTips: number
  ) => void;
  onClose: () => void;
}

const MECHANIC_CUSTOMERS = [
  { car: '1978 Tibane Classic Cruiser', plate: 'LP 780 GP', issue: 'Squeaking Front Brakes & Sump Leak', color: '#facc15' },
  { car: 'BMW E30 325i Gusheshe', plate: 'PLK 325 L', issue: 'Clutch & Suspension Service', color: '#dc2626' },
  { car: 'VW Polo GTI Turbo', plate: 'ND 442 L', issue: 'Oil Change, Belt & Wheel Alignment', color: '#38bdf8' },
  { car: 'Toyota Hilux Double Cab', plate: 'TZN 901 L', issue: '4x4 Pad Swap & Chassis Inspection', color: '#f8fafc' },
];

const MECHANIC_STAGES = [
  {
    id: 'creeper',
    title: '1. Hydraulic Jack & Creeper Underbody Check',
    subtitle: 'Slide underneath on the red creeper and inspect 3 underbody components',
    tasks: [
      'Inspect Exhaust & Catalytic Pipe',
      'Check Oil Pan Sump Gasket',
      'Test Front Control Arm Bushings',
    ],
  },
  {
    id: 'brakes',
    title: '2. Brake Calipers & Ceramic Pad Swap',
    subtitle: 'Swap worn rotors/pads and bleed hydraulic brake lines',
    tasks: [
      'Unbolt Worn Front Brake Pads',
      'Fit Heavy-Duty Ceramic Pads',
      'Bleed Hydraulic Brake Fluid Line',
    ],
  },
  {
    id: 'engine',
    title: '3. Engine Oil, Filter & Drive Belt',
    subtitle: 'Refresh 5W-40 oil, spin on new oil filter & tension fan belt',
    tasks: [
      'Drain Used Crankcase Oil',
      'Install Fresh Oil Filter Cartridge',
      'Pour 5W-40 Oil & Check Belt Tension',
    ],
  },
  {
    id: 'wheels',
    title: '4. Wheel Alignment & 120 Nm Lug Torque',
    subtitle: 'Torque all 4 wheels cleanly before handing keys back to owner',
    tasks: [
      'Front Left & Right Torque (120 Nm)',
      'Rear Axle Alignment Laser Check',
      'Final Ignition & Rev Diagnostic',
    ],
  },
];

interface GroceryItem {
  id: string;
  name: string;
  price: number;
  emoji: string;
  color: string;
}

const CUSTOMER_BASKETS: Array<{ customer: string; items: GroceryItem[] }> = [
  {
    customer: 'Lerato K. · Express Lane',
    items: [
      { id: 'milk', name: 'So-Fluff Fresh Milk 1L', price: 28, emoji: '🥛', color: '#f8fafc' },
      { id: 'bananas', name: 'Tzaneen Yellow Bananas', price: 32, emoji: '🍌', color: '#facc15' },
      { id: 'choco', name: 'Choco Rings Cereal Box', price: 68, emoji: '🥣', color: '#b45309' },
      { id: 'pasta', name: 'Ultima Elbows Pasta', price: 36, emoji: '🍝', color: '#ef4444' },
      { id: 'jam', name: 'Terrific Strawberry Jam', price: 49, emoji: '🍓', color: '#dc2626' },
    ],
  },
  {
    customer: 'Bra Thabo · Evening Shop',
    items: [
      { id: 'sugar', name: 'White Maize Meal 5kg', price: 94, emoji: '🌾', color: '#38bdf8' },
      { id: 'chakalaka', name: 'Spicy Chakalaka Tin', price: 29, emoji: '🥫', color: '#f97316' },
      { id: 'boerie', name: 'Shisanyama Boerewors Pack', price: 145, emoji: '🥩', color: '#b91c1c' },
      { id: 'juice', name: 'Lowveld Mango Juice 2L', price: 42, emoji: '🧃', color: '#eab308' },
    ],
  },
];

export const InteractiveShiftOverlay: React.FC<InteractiveShiftOverlayProps> = ({
  shiftKind,
  careerProgress,
  onCompleteShift,
  onClose,
}) => {
  // Mechanic state
  const [customerIdx] = useState(() => Math.floor(Math.random() * MECHANIC_CUSTOMERS.length));
  const [completedMechTasks, setCompletedMechTasks] = useState<Record<string, boolean>>({});
  const [activeMechStage, setActiveMechStage] = useState(0);

  // Supermarket state
  const [basketIdx, setBasketIdx] = useState(0);
  const [scannedIds, setScannedIds] = useState<string[]>([]);
  const [customersServed, setCustomersServed] = useState(0);
  const [shelfDone, setShelfDone] = useState(0);
  const [cleanDone, setCleanDone] = useState(0);
  const [unloadDone, setUnloadDone] = useState(0);
  const [promoDone, setPromoDone] = useState(0);
  const [activeStorePane, setActiveStorePane] = useState<
    'register' | 'shelf' | 'clean' | 'unload' | 'promo'
  >('register');

  // Generic workplace shift state (for 9 interactive careers)
  const [completedGenericTasks, setCompletedGenericTasks] = useState<Record<string, boolean>>({});
  const [activeGenericStage, setActiveGenericStage] = useState(0);

  // Reset state whenever shift opens cleanly
  React.useEffect(() => {
    setCompletedMechTasks({});
    setActiveMechStage(0);
    setCompletedGenericTasks({});
    setActiveGenericStage(0);
    setBasketIdx(0);
    setScannedIds([]);
    setCustomersServed(0);
    setShelfDone(0);
    setCleanDone(0);
    setUnloadDone(0);
    setPromoDone(0);
    setActiveStorePane('register');
  }, [shiftKind]);

  const mechCustomer = MECHANIC_CUSTOMERS[customerIdx];
  const totalMechTasks = 12;
  const doneMechCount = Object.values(completedMechTasks).filter(Boolean).length;
  const mechPercent = Math.round((doneMechCount / totalMechTasks) * 100);

  const currentBasket = CUSTOMER_BASKETS[basketIdx % CUSTOMER_BASKETS.length];
  const basketSubtotal = useMemo(
    () =>
      currentBasket.items
        .filter((item) => scannedIds.includes(item.id))
        .reduce((sum, item) => sum + item.price, 0),
    [currentBasket.items, scannedIds]
  );

  const floorTotalTarget = 4 + 3 + 3 + 2; // 12 tasks matching screenshot (4,3,3,2)
  const floorTotalDone = shelfDone + cleanDone + unloadDone + promoDone;
  const marketProgressPct = Math.min(
    100,
    Math.round(((floorTotalDone + customersServed * 3) / (floorTotalTarget + 6)) * 100)
  );

  if (!shiftKind) return null;

  const rankBonus = Math.max(0, (careerProgress.rank - 1) * 280);

  if (shiftKind === 'mechanic') {
    const stage = MECHANIC_STAGES[activeMechStage];
    const stageAllDone = stage.tasks.every((_, i) => completedMechTasks[`${stage.id}_${i}`]);
    const estimatedPayout = 1850 + rankBonus + doneMechCount * 115;

    const handleToggleMechTask = (stageId: string, idx: number) => {
      const key = `${stageId}_${idx}`;
      if (completedMechTasks[key]) return;
      soundEngine.playPurchase();
      const next = { ...completedMechTasks, [key]: true };
      setCompletedMechTasks(next);

      const curStageObj = MECHANIC_STAGES[activeMechStage];
      if (
        curStageObj &&
        curStageObj.tasks.every((_, i) => next[`${curStageObj.id}_${i}`]) &&
        activeMechStage < MECHANIC_STAGES.length - 1
      ) {
        window.setTimeout(() => {
          setActiveMechStage((s) => Math.min(MECHANIC_STAGES.length - 1, s + 1));
        }, 250);
      }
    };

    const handleCompleteAllStage = () => {
      soundEngine.playPurchase();
      const next = { ...completedMechTasks };
      stage.tasks.forEach((_, i) => {
        next[`${stage.id}_${i}`] = true;
      });
      setCompletedMechTasks(next);
      if (activeMechStage < MECHANIC_STAGES.length - 1) {
        setActiveMechStage((s) => s + 1);
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/90 p-3 sm:p-5">
        <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0e131d] border border-orange-500/50 shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#151c29] border-b border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-400/50 flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5 text-orange-400" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                  Polokwane N1 Auto Mechanic Bay
                </h2>
                <p className="text-[11px] text-orange-300 truncate">
                  Lv.{careerProgress.rank} {careerProgress.rankTitle} · Lift &amp; Creeper Repair Shift
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Customer Car Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#141c2b] border border-slate-700/80 p-3.5">
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-9 rounded-lg border border-white/30 shadow-inner flex items-center justify-center text-[10px] font-black text-slate-950"
                  style={{ backgroundColor: mechCustomer.color }}
                >
                  CAR
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">
                    {mechCustomer.car}{' '}
                    <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 ml-1">
                      {mechCustomer.plate}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">Work Order: {mechCustomer.issue}</div>
                </div>
              </div>

              <div className="text-right font-mono-num">
                <div className="text-[10px] uppercase text-slate-400 font-bold">Repair Fee</div>
                <div className="text-base font-extrabold text-emerald-400">
                  {formatRands(estimatedPayout)}
                </div>
              </div>
            </div>

            {/* Garage Bay Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-300">Workshop Progress ({doneMechCount}/12 Checks)</span>
                <span className="font-mono-num text-orange-300">{mechPercent}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-orange-500 transition-all duration-300"
                  style={{ width: `${mechPercent}%` }}
                />
              </div>
            </div>

            {/* 4 Bay Station Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MECHANIC_STAGES.map((st, idx) => {
                const done = st.tasks.every((_, ti) => completedMechTasks[`${st.id}_${ti}`]);
                const active = activeMechStage === idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveMechStage(idx)}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left text-[11px] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-orange-500/20 border-orange-400 text-white'
                        : done
                          ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                          : 'bg-[#0a0f18] border-slate-800 text-slate-400 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span>Bay {idx + 1}</span>
                      {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="truncate mt-0.5 text-[10px]">
                      {idx === 0
                        ? 'Jack & Creeper'
                        : idx === 1
                          ? 'Brakes'
                          : idx === 2
                            ? 'Oil & Belt'
                            : 'Wheel Torque'}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Station Interactive Tasks */}
            <div className="rounded-2xl bg-[#111824] border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white">{stage.title}</h3>
                  <p className="text-xs text-slate-400">{stage.subtitle}</p>
                </div>
                {!stageAllDone && (
                  <button
                    type="button"
                    onClick={handleCompleteAllStage}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Complete Station
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {stage.tasks.map((taskLabel, i) => {
                  const key = `${stage.id}_${i}`;
                  const checked = Boolean(completedMechTasks[key]);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleToggleMechTask(stage.id, i)}
                      className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        checked
                          ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                          : 'bg-[#0a0f18] border-slate-700 hover:border-orange-400 text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-xs font-bold">
                        <Gauge className={`w-4 h-4 ${checked ? 'text-emerald-400' : 'text-orange-400'}`} />
                        {taskLabel}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${
                          checked
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-orange-500 text-slate-950'
                        }`}
                      >
                        {checked ? 'DONE' : 'FIX NOW'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-[#121824] border-t border-slate-800">
            <span className="text-xs text-slate-400">
              {doneMechCount >= totalMechTasks
                ? 'Vehicle passed all 12 diagnostic checks! Ready to collect fee.'
                : `Finish ${totalMechTasks - doneMechCount} more checks for full customer tip`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Leave Bay
              </button>
              <button
                type="button"
                disabled={doneMechCount < 4}
                onClick={() => {
                  const precisionBonus = doneMechCount === totalMechTasks ? 450 : 0;
                  onCompleteShift(
                    'mechanic',
                    estimatedPayout + precisionBonus,
                    `Mechanic Service · ${mechCustomer.car}`,
                    precisionBonus
                  );
                }}
                className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <Coins className="w-4 h-4" />
                Collect {formatRands(estimatedPayout + (doneMechCount === totalMechTasks ? 450 : 0))}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (shiftKind !== 'supermarket') {
    const spec = GENERIC_SHIFT_SPECS[shiftKind as AdditionalShiftKind];
    const totalTasks = spec.stations.reduce((s, st) => s + st.tasks.length, 0);
    const doneCount = Object.values(completedGenericTasks).filter(Boolean).length;
    const pct = Math.round((doneCount / Math.max(1, totalTasks)) * 100);
    const stage = spec.stations[activeGenericStage] || spec.stations[0];
    const stageDone = stage.tasks.every((_, i) => completedGenericTasks[`${stage.id}_${i}`]);
    const estimatedPay = spec.basePay + rankBonus + doneCount * 140;
    const allCompleteBonus = doneCount >= totalTasks ? spec.bonusPay : 0;

    const toggleTask = (stageId: string, idx: number) => {
      const key = `${stageId}_${idx}`;
      if (completedGenericTasks[key]) return;
      soundEngine.playPurchase();
      const next = { ...completedGenericTasks, [key]: true };
      setCompletedGenericTasks(next);
      if (
        stage.tasks.every((_, i) => next[`${stage.id}_${i}`]) &&
        activeGenericStage < spec.stations.length - 1
      ) {
        window.setTimeout(() => {
          setActiveGenericStage((s) => Math.min(spec.stations.length - 1, s + 1));
        }, 220);
      }
    };

    const completeStation = () => {
      soundEngine.playPurchase();
      const next = { ...completedGenericTasks };
      stage.tasks.forEach((_, i) => {
        next[`${stage.id}_${i}`] = true;
      });
      setCompletedGenericTasks(next);
      if (activeGenericStage < spec.stations.length - 1) {
        setActiveGenericStage((s) => s + 1);
      }
    };

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/90 p-3 sm:p-5">
        <div
          className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0e131d] border shadow-2xl overflow-hidden"
          style={{ borderColor: `${spec.accentHex}88` }}
        >
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-[#151c29] border-b border-slate-800">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                {spec.title}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Lv.{careerProgress.rank} {careerProgress.rankTitle} · {spec.workplace}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-300">
                  Shift Tasks ({doneCount}/{totalTasks})
                </span>
                <span className="font-mono-num text-emerald-400">
                  Pay: {formatRands(estimatedPay + allCompleteBonus)} ({pct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: spec.accentHex }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {spec.stations.map((st, idx) => {
                const done = st.tasks.every((_, ti) => completedGenericTasks[`${st.id}_${ti}`]);
                const active = activeGenericStage === idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveGenericStage(idx)}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left text-[11px] font-bold cursor-pointer ${
                      active
                        ? 'bg-slate-800 border-white/60 text-white'
                        : done
                          ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-200'
                          : 'bg-[#0a0f18] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate">{st.tabLabel}</span>
                      {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#111824] border border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-white">{stage.title}</h3>
                  <p className="text-xs text-slate-400">{stage.subtitle}</p>
                </div>
                {!stageDone && (
                  <button
                    type="button"
                    onClick={completeStation}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Complete Stage
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {stage.tasks.map((taskLabel, i) => {
                  const key = `${stage.id}_${i}`;
                  const checked = Boolean(completedGenericTasks[key]);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleTask(stage.id, i)}
                      className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left cursor-pointer ${
                        checked
                          ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                          : 'bg-[#0a0f18] border-slate-700 hover:border-slate-500 text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-xs font-bold">
                        <ClipboardCheck
                          className={`w-4 h-4 ${checked ? 'text-emerald-400' : 'text-amber-300'}`}
                        />
                        {taskLabel}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${
                          checked ? 'bg-emerald-500 text-slate-950' : 'bg-amber-400 text-slate-950'
                        }`}
                      >
                        {checked ? 'DONE' : 'DO TASK'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-[#121824] border-t border-slate-800">
            <span className="text-xs text-slate-400">
              {doneCount >= totalTasks
                ? `Shift complete! Full bonus +${formatRands(spec.bonusPay)} unlocked.`
                : `Complete at least 3 duties to clock out (${Math.max(0, 3 - doneCount)} left)`}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Leave Shift
              </button>
              <button
                type="button"
                disabled={doneCount < 3}
                onClick={() =>
                  onCompleteShift(
                    shiftKind,
                    estimatedPay + allCompleteBonus,
                    `${spec.title} (${doneCount}/${totalTasks} duties)`,
                    allCompleteBonus
                  )
                }
                className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                <Coins className="w-4 h-4" />
                Clock Out &amp; Collect {formatRands(estimatedPay + allCompleteBonus)}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SUPERMARKET WORKER & CASHIER MODE
  const allBasketScanned = scannedIds.length >= currentBasket.items.length;
  const shiftEarnedPreview =
    1550 + rankBonus + customersServed * 240 + floorTotalDone * 85;

  const handleScanItem = (item: GroceryItem) => {
    if (scannedIds.includes(item.id)) return;
    soundEngine.playPurchase();
    setScannedIds((prev) => [...prev, item.id]);
  };

  const handleScanNext = () => {
    const next = currentBasket.items.find((it) => !scannedIds.includes(it.id));
    if (next) handleScanItem(next);
  };

  const handleFinishCustomer = () => {
    if (!allBasketScanned) return;
    soundEngine.playCashEarned();
    setCustomersServed((c) => c + 1);
    setBasketIdx((b) => b + 1);
    setScannedIds([]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/90 p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0e141f] border border-emerald-500/50 shadow-2xl overflow-hidden">
        {/* Top Shift Progress Bar matching supermarket layout */}
        <div className="px-4 sm:px-5 py-3 bg-[#131b28] border-b border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-display text-sm sm:text-base font-extrabold text-white">
                  Mall of the North Supermarket Shift
                </h2>
                <p className="text-[11px] text-emerald-300">
                  Lv.{careerProgress.rank} {careerProgress.rankTitle} · Cashier &amp; Floor Operations
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-2.5 rounded-full bg-slate-800 overflow-hidden relative">
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{ width: `${marketProgressPct}%` }}
              />
            </div>
            <span className="font-mono-num text-xs font-extrabold text-amber-300 whitespace-nowrap">
              {marketProgressPct}% Shift Goal
            </span>
          </div>
        </div>

        {/* Main 2-column Floor Checklist + Register Desk */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left-hand Task Checklist (like supermarket HUD) */}
          <div className="md:col-span-5 space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
              Store Checklist
            </div>

            {[
              {
                key: 'register' as const,
                label: 'Operate Checkout Register',
                count: `${customersServed}/2`,
                done: customersServed >= 2,
                icon: ScanBarcode,
              },
              {
                key: 'shelf' as const,
                label: 'Put goods on shelf',
                count: `${shelfDone}/4`,
                done: shelfDone >= 4,
                icon: Package,
              },
              {
                key: 'clean' as const,
                label: 'Keep floor clean',
                count: `${cleanDone}/3`,
                done: cleanDone >= 3,
                icon: SprayCan,
              },
              {
                key: 'unload' as const,
                label: 'Unload delivery goods',
                count: `${unloadDone}/3`,
                done: unloadDone >= 3,
                icon: Truck,
              },
              {
                key: 'promo' as const,
                label: 'Take care of advertising',
                count: `${promoDone}/2`,
                done: promoDone >= 2,
                icon: Sparkles,
              },
            ].map((task) => {
              const Icon = task.icon;
              const selected = activeStorePane === task.key;
              return (
                <button
                  key={task.key}
                  type="button"
                  onClick={() => setActiveStorePane(task.key)}
                  className={`w-full min-h-[48px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                    selected
                      ? 'bg-emerald-500/20 border-emerald-400 text-white'
                      : task.done
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                        : 'bg-[#111824] border-slate-800 text-slate-200 hover:border-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-bold min-w-0">
                    <Star
                      className={`w-3.5 h-3.5 shrink-0 ${
                        task.done ? 'text-amber-400 fill-amber-400' : 'text-slate-500'
                      }`}
                    />
                    <Icon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{task.label}</span>
                  </span>
                  <span className="font-mono-num text-[11px] font-extrabold text-amber-300 shrink-0">
                    {task.count}
                  </span>
                </button>
              );
            })}

            <div className="rounded-xl bg-[#111824] border border-slate-800 p-3 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">Estimated Paycheck</span>
              <span className="font-mono-num text-sm font-black text-emerald-400">
                {formatRands(shiftEarnedPreview)}
              </span>
            </div>
          </div>

          {/* Right-hand Active Workstation */}
          <div className="md:col-span-7 rounded-2xl bg-[#111824] border border-slate-800 p-4 flex flex-col justify-between gap-4">
            {activeStorePane === 'register' ? (
              <>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                        Checkout Counter · Customer #{customersServed + 1}
                      </div>
                      <h3 className="text-sm font-extrabold text-white">
                        {currentBasket.customer}
                      </h3>
                    </div>

                    {/* Digital Cash Register Display */}
                    <div className="px-3 py-1.5 rounded-xl bg-[#070b12] border border-amber-500/50 text-right">
                      <div className="text-[9px] font-bold uppercase text-amber-300">
                        REGISTER TOTAL ({scannedIds.length}/{currentBasket.items.length})
                      </div>
                      <div className="font-mono-num text-base font-black text-emerald-400">
                        {formatRands(basketSubtotal)}
                      </div>
                    </div>
                  </div>

                  {/* Conveyor Belt Grocery Items */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {currentBasket.items.map((item) => {
                      const scanned = scannedIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleScanItem(item)}
                          className={`min-h-[52px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                            scanned
                              ? 'bg-emerald-950/60 border-emerald-500/60 opacity-75'
                              : 'bg-[#0a0f18] border-slate-700 hover:border-amber-400'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-lg">{item.emoji}</span>
                            <span className="min-w-0">
                              <span className="block text-xs font-bold text-white truncate">
                                {item.name}
                              </span>
                              <span className="block font-mono-num text-[10px] text-amber-300">
                                {formatRands(item.price)}
                              </span>
                            </span>
                          </span>
                          <span
                            className={`px-2 py-1 rounded-lg text-[10px] font-black shrink-0 ${
                              scanned
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-amber-400 text-slate-950'
                            }`}
                          >
                            {scanned ? 'BEEP ✓' : 'SCAN'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                  {!allBasketScanned ? (
                    <button
                      type="button"
                      onClick={handleScanNext}
                      className="flex-1 min-h-[46px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <ScanBarcode className="w-4 h-4" />
                      Scan Next Item on Belt
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFinishCustomer}
                      className="flex-1 min-h-[46px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Bag Groceries &amp; Ring Up (+R 240 Tip)
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center">
                  <ClipboardCheck className="w-7 h-7 text-emerald-400" />
                </div>
                {activeStorePane === 'shelf' && (
                  <>
                    <h3 className="text-base font-extrabold text-white">
                      Stock Aisle Shelves ({shelfDone}/4)
                    </h3>
                    <p className="text-xs text-slate-400 max-w-sm">
                      Fill empty green shelves with detergent bottles, cereal boxes &amp; fresh snacks.
                    </p>
                    <button
                      type="button"
                      disabled={shelfDone >= 4}
                      onClick={() => {
                        soundEngine.playPurchase();
                        setShelfDone((n) => Math.min(4, n + 1));
                      }}
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      {shelfDone >= 4 ? 'Shelves 100% Stocked ✓' : 'Restock Shelf Bay (+R 85)'}
                    </button>
                  </>
                )}
                {activeStorePane === 'clean' && (
                  <>
                    <h3 className="text-base font-extrabold text-white">
                      Keep Store Floor Clean ({cleanDone}/3)
                    </h3>
                    <p className="text-xs text-slate-400 max-w-sm">
                      Mop spills in the beverage aisle and keep checkout lanes spotless.
                    </p>
                    <button
                      type="button"
                      disabled={cleanDone >= 3}
                      onClick={() => {
                        soundEngine.playPurchase();
                        setCleanDone((n) => Math.min(3, n + 1));
                      }}
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      {cleanDone >= 3 ? 'Floors Spotless ✓' : 'Mop Aisle Section (+R 85)'}
                    </button>
                  </>
                )}
                {activeStorePane === 'unload' && (
                  <>
                    <h3 className="text-base font-extrabold text-white">
                      Unload Delivery Truck ({unloadDone}/3)
                    </h3>
                    <p className="text-xs text-slate-400 max-w-sm">
                      Wheel Tzaneen banana &amp; dairy crates from the loading bay into backstock.
                    </p>
                    <button
                      type="button"
                      disabled={unloadDone >= 3}
                      onClick={() => {
                        soundEngine.playPurchase();
                        setUnloadDone((n) => Math.min(3, n + 1));
                      }}
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      {unloadDone >= 3 ? 'Delivery Truck Unloaded ✓' : 'Unload Crate Pallet (+R 85)'}
                    </button>
                  </>
                )}
                {activeStorePane === 'promo' && (
                  <>
                    <h3 className="text-base font-extrabold text-white">
                      Store Advertising Signs ({promoDone}/2)
                    </h3>
                    <p className="text-xs text-slate-400 max-w-sm">
                      Place weekend Kota &amp; Dairy specials boards near the Mall entrance.
                    </p>
                    <button
                      type="button"
                      disabled={promoDone >= 2}
                      onClick={() => {
                        soundEngine.playPurchase();
                        setPromoDone((n) => Math.min(2, n + 1));
                      }}
                      className="min-h-[46px] px-5 py-2.5 rounded-xl bg-purple-400 hover:bg-purple-300 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      {promoDone >= 2 ? 'Advertising Set Up ✓' : 'Hang Store Banner (+R 85)'}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveStorePane('register')}
                  className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                >
                  Back to Cash Register
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Clock-Out Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-[#131b28] border-t border-slate-800">
          <span className="text-xs text-slate-400">
            Served <strong className="text-white">{customersServed}</strong> customers · Floor Tasks{' '}
            <strong className="text-white">{floorTotalDone}/12</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={customersServed < 1 && floorTotalDone < 2}
              onClick={() => {
                const fullBonus =
                  customersServed >= 2 && floorTotalDone >= floorTotalTarget ? 450 : 0;
                onCompleteShift(
                  'supermarket',
                  shiftEarnedPreview + fullBonus,
                  `Supermarket Shift (${customersServed} checkouts, ${floorTotalDone} tasks)`,
                  customersServed * 240 + fullBonus
                );
              }}
              className="min-h-[44px] flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              Clock Out &amp; Collect {formatRands(shiftEarnedPreview)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
