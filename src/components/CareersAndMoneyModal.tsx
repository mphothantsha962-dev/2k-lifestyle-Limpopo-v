import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Coins,
  FileSignature,
  GraduationCap,
  HardHat,
  HeartPulse,
  Home,
  MapPin,
  Package,
  PiggyBank,
  Play,
  Receipt,
  Shield,
  ShieldCheck,
  ShoppingCart,
  Stethoscope,
  Tractor,
  TrendingUp,
  Truck,
  UtensilsCrossed,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { buildDefaultCareerStats, CAREER_CATALOG, formatRands } from '../game/catalog';
import {
  CareerJobId,
  CareerProgress,
  MoneyLedgerEntry,
  PoliceDutyState,
  SaveState,
} from '../game/types';

export type CareersModalTab = 'careers' | 'money';

interface CareersAndMoneyModalProps {
  open: boolean;
  initialTab?: CareersModalTab;
  saveState: SaveState;
  netWorth: number;
  totalPassivePerMin: number;
  policeDutyActive: boolean;
  taxiShiftActive: boolean;
  activeFieldJobId?: CareerJobId | null;
  policeDuty: PoliceDutyState | null;
  onClose: () => void;
  onApplyForJob: (jobId: CareerJobId) => void;
  onStartCareerShift: (jobId: CareerJobId) => void;
  onWarpToCareer: (jobId: CareerJobId) => void;
  onBankTransfer: (action: 'deposit' | 'withdraw', amount: number) => void;
  onSavingsTransfer: (action: 'deposit' | 'withdraw' | 'claim_interest', amount: number) => void;
  onPayBill: (billKey: 'rent' | 'utilities' | 'groceries' | 'all') => void;
}

const JOB_ICONS: Record<CareerJobId, React.ComponentType<{ className?: string }>> = {
  taxi: Car,
  police: Shield,
  doctor: Stethoscope,
  nurse: HeartPulse,
  teacher: GraduationCap,
  mechanic: Wrench,
  construction: HardHat,
  delivery: Package,
  truck: Truck,
  bus: Car,
  supermarket: ShoppingCart,
  security: ShieldCheck,
  restaurant: UtensilsCrossed,
  farmer: Tractor,
  realestate: Home,
  business_owner: Building2,
};

function formatLedgerTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

export const CareersAndMoneyModal: React.FC<CareersAndMoneyModalProps> = ({
  open,
  initialTab = 'careers',
  saveState,
  netWorth,
  totalPassivePerMin,
  policeDutyActive,
  taxiShiftActive,
  activeFieldJobId,
  onClose,
  onApplyForJob,
  onStartCareerShift,
  onWarpToCareer,
  onBankTransfer,
  onSavingsTransfer,
  onPayBill,
}) => {
  const [tab, setTab] = useState<CareersModalTab>(initialTab);
  const [jobFilter, setJobFilter] = useState<'all' | 'field' | 'shift'>('all');
  const [customAmount, setCustomAmount] = useState('2500');
  const [savingsAmount, setSavingsAmount] = useState('1500');

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  const careerStats: Record<CareerJobId, CareerProgress> = useMemo(() => {
    const def = buildDefaultCareerStats();
    const saved = (saveState.careerStats || {}) as Partial<Record<CareerJobId, CareerProgress>>;
    const merged = { ...def } as Record<CareerJobId, CareerProgress>;
    for (const k of Object.keys(def) as CareerJobId[]) {
      if (saved[k]) {
        merged[k] = { ...def[k], ...saved[k] };
      }
    }
    return merged;
  }, [saveState.careerStats]);

  const ledger: MoneyLedgerEntry[] = useMemo(
    () => saveState.moneyLedger || [],
    [saveState.moneyLedger]
  );

  const totalCareerEarned = useMemo(
    () =>
      Object.values(careerStats).reduce((sum, st) => sum + (st?.totalEarned || 0), 0),
    [careerStats]
  );

  const totalShifts = useMemo(
    () =>
      Object.values(careerStats).reduce((sum, st) => sum + (st?.shiftsCompleted || 0), 0),
    [careerStats]
  );

  const filteredJobs = useMemo(() => {
    if (jobFilter === 'all') return CAREER_CATALOG;
    return CAREER_CATALOG.filter((j) => j.mode === jobFilter);
  }, [jobFilter]);

  if (!open) return null;

  const parsedCustom = Math.max(0, Math.round(Number(customAmount) || 0));
  const parsedSavings = Math.max(0, Math.round(Number(savingsAmount) || 0));
  const savingsBal = saveState.savingsAccount ?? 0;
  const bills = saveState.billsDue ?? {
    rent: 2400,
    utilities: 850,
    groceries: 1150,
    lastBilledAt: Date.now(),
  };
  const totalBillsDue = bills.rent + bills.utilities + bills.groceries;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911]/85 p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0d121c] border border-slate-700/90 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#121926] border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                2K Lifestyle Careers, Bank &amp; Living Bills
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Apply for 16 real jobs, work shifts for salaries &amp; promotions, grow savings &amp; pay bills
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Careers and Money Hub"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar + Quick Wallet Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2.5 bg-[#0a0f18] border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('careers')}
              className={`min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                tab === 'careers'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#121926] text-slate-300 border border-slate-800 hover:border-emerald-500/50'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              All Careers ({CAREER_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('money')}
              className={`min-h-[42px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                tab === 'money'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#121926] text-slate-300 border border-slate-800 hover:border-amber-400/50'
              }`}
            >
              <Wallet className="w-4 h-4" />
              Bank, Savings &amp; Bills
              {totalBillsDue > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black">
                  DUE
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-mono-num">
            <span className="text-emerald-400 font-bold">Cash {formatRands(saveState.cash)}</span>
            <span className="text-slate-600">|</span>
            <span className="text-sky-300 font-bold">Bank {formatRands(saveState.bank)}</span>
            <span className="hidden sm:inline text-slate-600">|</span>
            <span className="hidden sm:inline text-amber-300 font-bold">
              Savings {formatRands(savingsBal)}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {tab === 'careers' && (
            <>
              {/* Career Totals Strip + Mode Filter */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl bg-[#121926] border border-slate-800 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Career Earnings
                  </div>
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-emerald-400 mt-0.5">
                    {formatRands(totalCareerEarned)}
                  </div>
                </div>
                <div className="rounded-xl bg-[#121926] border border-slate-800 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Shifts Completed
                  </div>
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-white mt-0.5">
                    {totalShifts} Shifts
                  </div>
                </div>
                <div className="rounded-xl bg-[#121926] border border-slate-800 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Business Income
                  </div>
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-amber-300 mt-0.5">
                    +{formatRands(totalPassivePerMin)}/min
                  </div>
                </div>
                <div className="rounded-xl bg-[#121926] border border-slate-800 p-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Jobs Hired
                  </div>
                  <div className="font-mono-num text-base sm:text-lg font-extrabold text-sky-300 mt-0.5">
                    {Object.values(careerStats).filter((c) => c.hired).length} / {CAREER_CATALOG.length}
                  </div>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all' as const, label: 'All 16 Careers' },
                  { id: 'field' as const, label: '3D Driving & Patrol (5)' },
                  { id: 'shift' as const, label: 'Interactive Workplaces (11)' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setJobFilter(f.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                      jobFilter === f.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-[#121926] border border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Job Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredJobs.map((job) => {
                  const Icon = JOB_ICONS[job.id];
                  const progress = careerStats[job.id];
                  const isHired = Boolean(progress.hired);
                  const rankProgressPct = Math.min(100, Math.round(((progress.xp % 250) / 250) * 100));
                  const isActiveShift =
                    (job.id === 'police' && policeDutyActive) ||
                    (job.id === 'taxi' && taxiShiftActive) ||
                    activeFieldJobId === job.id;

                  return (
                    <div
                      key={job.id}
                      className="flex flex-col justify-between rounded-2xl bg-[#111824] border border-slate-800 hover:border-slate-600 p-4 shadow-lg gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                              style={{
                                backgroundColor: `${job.accentHex}20`,
                                borderColor: `${job.accentHex}60`,
                              }}
                            >
                              <Icon className="w-5 h-5 text-white" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h3 className="font-display text-sm font-extrabold text-white">
                                  {job.title}
                                </h3>
                                {isActiveShift && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[9px] font-black uppercase">
                                    ON DUTY
                                  </span>
                                )}
                                {!isHired && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 text-[9px] font-black uppercase">
                                    APPLY OPEN
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 truncate">{job.subtitle}</p>
                            </div>
                          </div>

                          <span
                            className="px-2 py-0.5 rounded text-[9px] font-black tracking-wide shrink-0"
                            style={{
                              backgroundColor: `${job.accentHex}25`,
                              color: job.accentHex,
                            }}
                          >
                            {job.badge}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{job.description}</p>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-sky-400" />
                            Hours: <strong className="text-slate-200">{job.shiftHours}</strong>
                          </span>
                          <span className="truncate">{job.workplace}</span>
                        </div>

                        {/* Rank & Earnings Row */}
                        <div className="rounded-xl bg-[#0b1018] border border-slate-800/90 p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="flex items-center gap-1 font-bold text-amber-300">
                              <Award className="w-3.5 h-3.5" />
                              Lv.{progress.rank} · {progress.rankTitle}
                            </span>
                            <span className="font-mono-num text-emerald-400 font-extrabold">
                              {job.payUnit}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${rankProgressPct}%`,
                                backgroundColor: job.accentHex,
                              }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                            <span>{progress.shiftsCompleted} shifts done</span>
                            <span>Earned {formatRands(progress.totalEarned)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 pt-1">
                        {!isHired ? (
                          <button
                            type="button"
                            onClick={() => onApplyForJob(job.id)}
                            className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                          >
                            <FileSignature className="w-4 h-4" />
                            Apply &amp; Get Hired
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onStartCareerShift(job.id);
                            }}
                            className="flex-1 min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                          >
                            <Play className="w-4 h-4 fill-slate-950" />
                            {isActiveShift ? 'Continue Shift' : 'Start Shift Now'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onWarpToCareer(job.id);
                          }}
                          title={`Go to ${job.workplace} in 3D`}
                          className="min-h-[44px] flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#0b1018] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold cursor-pointer shrink-0"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-400" />
                          Go 3D
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'money' && (
            <>
              {/* Financial Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#111824] border border-emerald-500/40 p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-emerald-300">
                    <Coins className="w-4 h-4" />
                    Cash on Hand
                  </div>
                  <div className="font-mono-num text-xl sm:text-2xl font-black text-white mt-1">
                    {formatRands(saveState.cash)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Instant spend for shops &amp; food
                  </p>
                </div>

                <div className="rounded-2xl bg-[#111824] border border-sky-500/40 p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-sky-300">
                    <Wallet className="w-4 h-4" />
                    Bank Checking
                  </div>
                  <div className="font-mono-num text-xl sm:text-2xl font-black text-white mt-1">
                    {formatRands(saveState.bank)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Protected career salary account
                  </p>
                </div>

                <div className="rounded-2xl bg-[#111824] border border-violet-500/40 p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-violet-300">
                    <PiggyBank className="w-4 h-4" />
                    Savings Account (+3%)
                  </div>
                  <div className="font-mono-num text-xl sm:text-2xl font-black text-white mt-1">
                    {formatRands(savingsBal)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Earns interest on saved Rands
                  </p>
                </div>

                <div className="rounded-2xl bg-[#111824] border border-amber-500/40 p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-amber-300">
                    <TrendingUp className="w-4 h-4" />
                    Total Net Worth
                  </div>
                  <div className="font-mono-num text-xl sm:text-2xl font-black text-amber-300 mt-1">
                    {formatRands(netWorth)}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Passive Yield: +{formatRands(totalPassivePerMin)}/min
                  </p>
                </div>
              </div>

              {/* Rent, Utilities & Grocery Expenses */}
              <div className="rounded-2xl bg-[#111824] border border-rose-500/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                      <Receipt className="w-4 h-4 text-rose-400" />
                      Mansion Rent, Utility Bills &amp; Grocery Expenses
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Pay household bills from your earned salaries to keep the mansion thriving
                    </p>
                  </div>
                  {totalBillsDue > 0 ? (
                    <button
                      type="button"
                      onClick={() => onPayBill('all')}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Pay All Bills ({formatRands(totalBillsDue)})
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-950 border border-emerald-500/60 text-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                      All Bills Paid!
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { key: 'rent' as const, label: 'Mansion Levy / Rent', amt: bills.rent },
                    { key: 'utilities' as const, label: 'Water & Electricity', amt: bills.utilities },
                    { key: 'groceries' as const, label: 'Family Groceries', amt: bills.groceries },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl bg-[#0a0f18] border border-slate-800 p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-200">{item.label}</div>
                        <div
                          className={`font-mono-num text-sm font-extrabold mt-0.5 ${
                            item.amt > 0 ? 'text-rose-300' : 'text-emerald-400'
                          }`}
                        >
                          {item.amt > 0 ? formatRands(item.amt) : 'Settled'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={item.amt <= 0}
                        onClick={() => onPayBill(item.key)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                      >
                        Pay
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Checking & Savings Transfer Controls */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Bank Deposit & Withdraw */}
                <div className="rounded-2xl bg-[#111824] border border-slate-800 p-4 space-y-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      Checking Bank Deposit &amp; Withdraw
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Move Rands between pocket Cash and Bank Checking
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={100}
                      step={500}
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className="w-28 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0a0f18] border border-slate-700 font-mono-num text-xs font-bold text-white"
                    />
                    <button
                      type="button"
                      disabled={parsedCustom <= 0 || saveState.cash <= 0}
                      onClick={() => onBankTransfer('deposit', parsedCustom)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      Deposit
                    </button>
                    <button
                      type="button"
                      disabled={parsedCustom <= 0 || saveState.bank <= 0}
                      onClick={() => onBankTransfer('withdraw', parsedCustom)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      Withdraw
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={saveState.cash <= 0}
                      onClick={() => onBankTransfer('deposit', saveState.cash)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0a0f18] hover:bg-slate-800 border border-sky-500/40 disabled:opacity-40 text-xs font-bold text-sky-200 cursor-pointer"
                    >
                      Deposit All Cash
                    </button>
                    <button
                      type="button"
                      disabled={saveState.bank <= 0}
                      onClick={() => onBankTransfer('withdraw', saveState.bank)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0a0f18] hover:bg-slate-800 border border-emerald-500/40 disabled:opacity-40 text-xs font-bold text-emerald-200 cursor-pointer"
                    >
                      Withdraw All Bank
                    </button>
                  </div>
                </div>

                {/* High-Yield Savings Vault */}
                <div className="rounded-2xl bg-[#111824] border border-violet-500/35 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Limpopo Savings Vault
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Transfer from Bank &amp; collect +3% interest dividends
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={savingsBal < 100}
                      onClick={() => onSavingsTransfer('claim_interest', 0)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      Claim +3% Interest
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={100}
                      step={500}
                      value={savingsAmount}
                      onChange={(e) => setSavingsAmount(e.target.value)}
                      className="w-28 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#0a0f18] border border-slate-700 font-mono-num text-xs font-bold text-white"
                    />
                    <button
                      type="button"
                      disabled={parsedSavings <= 0 || (saveState.bank <= 0 && saveState.cash <= 0)}
                      onClick={() => onSavingsTransfer('deposit', parsedSavings)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Save Rands
                    </button>
                    <button
                      type="button"
                      disabled={parsedSavings <= 0 || savingsBal <= 0}
                      onClick={() => onSavingsTransfer('withdraw', parsedSavings)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-extrabold cursor-pointer"
                    >
                      To Bank
                    </button>
                  </div>
                </div>
              </div>

              {/* Recent Money Ledger */}
              <div className="rounded-2xl bg-[#111824] border border-slate-800 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-white">
                    Recent Paychecks, Bills &amp; Transactions
                  </h3>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    {ledger.length} entries
                  </span>
                </div>
                {ledger.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    Complete an optional shift, pay a bill, or make a bank transfer to record your transactions here.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                    {ledger.slice(0, 20).map((entry) => {
                      const positive = entry.amount >= 0;
                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#0a0f18] border border-slate-800/80 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-100 truncate">{entry.label}</div>
                            <div className="text-[10px] text-slate-400 uppercase">
                              {entry.source} · {formatLedgerTime(entry.at)}
                            </div>
                          </div>
                          <span
                            className={`font-mono-num font-extrabold shrink-0 ${
                              positive ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {positive ? `+${formatRands(entry.amount)}` : `-${formatRands(Math.abs(entry.amount))}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
