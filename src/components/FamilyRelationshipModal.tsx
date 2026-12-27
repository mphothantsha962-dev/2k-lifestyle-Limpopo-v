import React, { useMemo, useState } from 'react';
import {
  Baby,
  CalendarHeart,
  Crown,
  Droplets,
  Gem,
  Heart,
  MapPin,
  MessageCircle,
  Plane,
  Plus,
  Smile,
  Sparkles,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { DATE_VENUES, formatRands, PROTAGONISTS } from '../game/catalog';
import {
  ChildAgeGroup,
  FamilyDateSession,
  FamilyLifeState,
  NpcBond,
  ProtagonistId,
  RelationshipStage,
} from '../game/types';

export type FamilyModalSubTab = 'romance' | 'kids' | 'household';

interface FamilyRelationshipModalProps {
  open: boolean;
  onClose: () => void;
  activeProtagonistId: ProtagonistId;
  cash: number;
  familyLife: FamilyLifeState;
  activeDate: FamilyDateSession | null;
  focusedNpcId?: string | null;
  initialTab?: FamilyModalSubTab;
  onSelectPartner: (npcId: string) => void;
  onRomanceAction: (
    npcId: string,
    action: 'chat' | 'flirt' | 'first_kiss' | 'propose' | 'marry'
  ) => { ok: boolean; message: string; chancePct?: number } | void;
  onStartDate: (npcId: string, venueId: string) => void;
  onFastTravelSpot: (x: number, z: number, label: string) => void;
  onToggleCarryChild: (childId: string) => void;
  onChildCareAction: (
    childId: string,
    action: 'airplane' | 'feed' | 'diaper' | 'swing' | 'slide' | 'slip_slide'
  ) => void;
  onAddChild: (name: string, gender: 'boy' | 'girl', ageGroup: ChildAgeGroup) => void;
}

const STAGE_LABEL: Record<RelationshipStage, string> = {
  stranger: 'Stranger',
  friend: 'Close Friend',
  crush: 'Crush',
  dating: 'Dating',
  engaged: 'Engaged',
  married: 'Married',
};

const STAGE_BADGE_CLASS: Record<RelationshipStage, string> = {
  stranger: 'bg-slate-800 text-slate-300 border-slate-700',
  friend: 'bg-sky-950 text-sky-300 border-sky-700/60',
  crush: 'bg-pink-950 text-pink-300 border-pink-700/60',
  dating: 'bg-rose-950 text-rose-300 border-rose-600/70',
  engaged: 'bg-amber-950 text-amber-300 border-amber-500/70',
  married: 'bg-emerald-950 text-emerald-300 border-emerald-500/70',
};

export function computeFirstKissChance(bond: NpcBond): number {
  return Math.max(12, Math.min(98, Math.round(14 + bond.romance * 0.65 + bond.affection * 0.28)));
}

export const FamilyRelationshipModal: React.FC<FamilyRelationshipModalProps> = ({
  open,
  onClose,
  activeProtagonistId,
  cash,
  familyLife,
  activeDate,
  focusedNpcId,
  initialTab = 'romance',
  onSelectPartner,
  onRomanceAction,
  onStartDate,
  onFastTravelSpot,
  onToggleCarryChild,
  onChildCareAction,
  onAddChild,
}) => {
  const [subTab, setSubTab] = useState<FamilyModalSubTab>(initialTab);
  const [selectedVenueId, setSelectedVenueId] = useState(DATE_VENUES[0].id);
  const [actionBanner, setActionBanner] = useState<{ text: string; success: boolean } | null>(null);
  const [newChildName, setNewChildName] = useState('');
  const [newChildGender, setNewChildGender] = useState<'boy' | 'girl'>('boy');
  const [newChildAge, setNewChildAge] = useState<ChildAgeGroup>('baby');

  const bondsList = useMemo(
    () =>
      Object.values(familyLife.bonds).filter(
        (b) => b.npcId !== `roommate_${activeProtagonistId}`
      ),
    [familyLife.bonds, activeProtagonistId]
  );

  const currentPartnerId =
    (focusedNpcId && familyLife.bonds[focusedNpcId] ? focusedNpcId : null) ||
    familyLife.partnersByProtagonist[activeProtagonistId] ||
    bondsList[0]?.npcId ||
    'npc_anisa';

  const activeBond = familyLife.bonds[currentPartnerId] || bondsList[0];
  const kissChance = activeBond ? computeFirstKissChance(activeBond) : 33;
  const cryingCount = familyLife.children.filter((c) => c.diaperNeed > 65 || c.hunger < 40).length;

  if (!open) return null;

  const triggerRomance = (
    action: 'chat' | 'flirt' | 'first_kiss' | 'propose' | 'marry'
  ) => {
    if (!activeBond) return;
    const res = onRomanceAction(activeBond.npcId, action);
    if (res && res.message) {
      setActionBanner({ text: res.message, success: res.ok });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[#0d121c] border border-slate-700/90 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#121826]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/50 flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5 text-rose-400 fill-rose-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                Relationships, Dating &amp; Family Lifestyle
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Flirt, first kiss, romantic 50s dates, proposals, baby carrier &amp; Polokwane Mansion backyard play
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Family and Relationships"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-800 bg-[#0b0f18] overflow-x-auto">
          {[
            { id: 'romance' as const, label: 'Romance & Dates', icon: Heart },
            {
              id: 'kids' as const,
              label:
                cryingCount > 0
                  ? `Family & Kids (${familyLife.children.length} · ${cryingCount} Need Care)`
                  : `Family & Kids (${familyLife.children.length})`,
              icon: Baby,
            },
            { id: 'household' as const, label: 'Household & Backyard', icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-rose-500 text-white'
                    : 'bg-[#121927] border border-slate-800 text-slate-300 hover:border-rose-400/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <div className="ml-auto hidden sm:flex items-center gap-3 text-xs font-mono-num text-slate-300 shrink-0">
            <span>Cash: {formatRands(cash)}</span>
            <span className="text-rose-300">Dates: {familyLife.datesCompletedTotal}</span>
            <span className="text-amber-300">Married: {familyLife.marriagesCount}</span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {subTab === 'romance' && activeBond && (
            <>
              {/* Feedback Banner (First Kiss SUCCESS! / Proposal / etc.) */}
              {actionBanner && (
                <div
                  className={`px-4 py-3 rounded-xl border text-xs font-extrabold flex items-center justify-between gap-2 ${
                    actionBanner.success
                      ? 'bg-emerald-950/90 border-emerald-500/70 text-emerald-200'
                      : 'bg-rose-950/90 border-rose-500/70 text-rose-200'
                  }`}
                >
                  <span>{actionBanner.text}</span>
                  <button
                    type="button"
                    onClick={() => setActionBanner(null)}
                    className="text-slate-300 hover:text-white cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Active Bond Spotlight */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 rounded-2xl bg-[#121827] border border-slate-800 p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-display text-lg font-extrabold text-white">
                          {activeBond.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            STAGE_BADGE_CLASS[activeBond.stage]
                          }`}
                        >
                          {STAGE_LABEL[activeBond.stage]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {activeBond.role} · {activeBond.district}
                      </p>
                    </div>
                    {activeBond.spot && (
                      <button
                        type="button"
                        onClick={() => {
                          onFastTravelSpot(
                            activeBond.spot![0] - 1.4,
                            activeBond.spot![2],
                            activeBond.name
                          );
                          onClose();
                        }}
                        className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                      >
                        <MapPin className="w-4 h-4" />
                        Go Meet {activeBond.name}
                      </button>
                    )}
                  </div>

                  {/* Affection & Romance Bars */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#0b101b] border border-slate-800/80 p-3">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-sky-300 font-bold">Friendship &amp; Affection</span>
                        <span className="font-mono-num font-extrabold text-white">
                          {Math.round(activeBond.affection)}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-sky-500 transition-all"
                          style={{ width: `${Math.min(100, activeBond.affection)}%` }}
                        />
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0b101b] border border-slate-800/80 p-3">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-rose-300 font-bold">Romance Chemistry</span>
                        <span className="font-mono-num font-extrabold text-white">
                          {Math.round(activeBond.romance)}%
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-rose-500 transition-all"
                          style={{ width: `${Math.min(100, activeBond.romance)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live 3D Romance & Proposal Actions */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => triggerRomance('chat')}
                      className="min-h-[46px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4 text-sky-400" />
                      Compliment
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerRomance('flirt')}
                      className="min-h-[46px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white text-xs font-extrabold cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      Flirt in 3D
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerRomance('first_kiss')}
                      className="min-h-[46px] flex flex-col items-center justify-center px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer col-span-2 sm:col-span-1"
                    >
                      <span className="flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 fill-white" />
                        Attempt First Kiss
                      </span>
                      <span className="font-mono-num text-[10px] text-rose-100">
                        Chance {kissChance}%
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerRomance('propose')}
                      className="min-h-[46px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <Gem className="w-4 h-4" />
                      Propose (R12k Ring)
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerRomance('marry')}
                      className="min-h-[46px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer col-span-2"
                    >
                      <Crown className="w-4 h-4" />
                      {activeBond.stage === 'married' ? 'Renew Vows' : 'Get Married & Celebrate'}
                    </button>
                  </div>

                  {/* Plan Your Romantic 50s Date */}
                  <div className="rounded-xl bg-[#0b101b] border border-amber-500/40 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                        <CalendarHeart className="w-4 h-4" />
                        PLAN YOUR ROMANTIC DATE (50s Mini-Date)
                      </span>
                      {activeDate && (
                        <span className="font-mono-num text-[11px] font-bold text-rose-300">
                          ACTIVE: {activeDate.remainingSec}s
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {DATE_VENUES.map((v) => {
                        const selected = selectedVenueId === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVenueId(v.id)}
                            className={`text-left p-2.5 rounded-xl border cursor-pointer transition-colors ${
                              selected
                                ? 'bg-rose-950/70 border-rose-400 text-white'
                                : 'bg-[#121827] border-slate-800 text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="truncate">{v.name}</span>
                              <span className="font-mono-num text-amber-300 shrink-0 ml-1">
                                {formatRands(v.cost)}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                              {v.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onStartDate(activeBond.npcId, selectedVenueId);
                        onClose();
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-2"
                    >
                      <CalendarHeart className="w-4 h-4" />
                      Go On 50s Date with {activeBond.name}
                    </button>
                  </div>
                </div>

                {/* Partner & Contact Directory */}
                <div className="lg:col-span-5 rounded-2xl bg-[#121827] border border-slate-800 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-slate-200 uppercase tracking-wider">
                    Limpopo Love &amp; Friends ({bondsList.length})
                  </div>
                  <div className="space-y-2 max-h-[390px] overflow-y-auto pr-1">
                    {bondsList.map((b) => {
                      const isSelected = b.npcId === activeBond.npcId;
                      return (
                        <button
                          key={b.npcId}
                          type="button"
                          onClick={() => onSelectPartner(b.npcId)}
                          className={`w-full min-h-[56px] text-left p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-rose-950/60 border-rose-400'
                              : 'bg-[#0b101b] border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-white truncate">
                              {b.name}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                                STAGE_BADGE_CLASS[b.stage]
                              }`}
                            >
                              {STAGE_LABEL[b.stage]}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                            <span className="truncate">{b.district}</span>
                            <span className="font-mono-num text-rose-300 shrink-0">
                              ♥ {Math.round(b.romance)}%
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}

          {subTab === 'kids' && (
            <div className="space-y-4">
              {/* Children Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {familyLife.children.map((child) => {
                  const isCarrying = familyLife.carryingChildId === child.id;
                  const needsDiaper = child.diaperNeed > 65;
                  return (
                    <div
                      key={child.id}
                      className={`rounded-2xl bg-[#121827] border p-4 space-y-3 ${
                        needsDiaper ? 'border-rose-500/70' : 'border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-display text-base font-extrabold text-white">
                              {child.name}
                            </h3>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold uppercase text-sky-300">
                              {child.ageGroup}
                            </span>
                            {isCarrying && (
                              <span className="px-2 py-0.5 rounded bg-rose-600 text-[10px] font-extrabold text-white">
                                IN BACKPACK
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Polokwane Mansion Backyard · Parent:{' '}
                            {PROTAGONISTS.find((p) => p.id === child.parentProtagonistId)?.name ||
                              'Family'}
                          </p>
                        </div>
                        {needsDiaper && (
                          <span className="px-2 py-1 rounded-lg bg-rose-950 border border-rose-500 text-[10px] font-extrabold text-rose-200">
                            Needs Diaper!
                          </span>
                        )}
                      </div>

                      {/* Needs Bars */}
                      <div className="grid grid-cols-3 gap-2 text-[11px]">
                        <div className="rounded-lg bg-[#0b101b] p-2">
                          <div className="flex justify-between text-amber-300 font-bold mb-1">
                            <span>Hunger</span>
                            <span className="font-mono-num">{Math.round(child.hunger)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-amber-400"
                              style={{ width: `${child.hunger}%` }}
                            />
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0b101b] p-2">
                          <div className="flex justify-between text-emerald-300 font-bold mb-1">
                            <span>Happy</span>
                            <span className="font-mono-num">{Math.round(child.happiness)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-emerald-400"
                              style={{ width: `${child.happiness}%` }}
                            />
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#0b101b] p-2">
                          <div className="flex justify-between text-rose-300 font-bold mb-1">
                            <span>Diaper</span>
                            <span className="font-mono-num">{Math.round(child.diaperNeed)}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full ${
                                needsDiaper ? 'bg-rose-500' : 'bg-sky-400'
                              }`}
                              style={{ width: `${child.diaperNeed}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Interactive 3D Parenting & Backyard Playground Actions */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(child.ageGroup === 'baby' || child.ageGroup === 'toddler') && (
                          <button
                            type="button"
                            onClick={() => onToggleCarryChild(child.id)}
                            className={`min-h-[44px] flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                              isCarrying
                                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            }`}
                          >
                            <Baby className="w-3.5 h-3.5" />
                            {isCarrying ? 'Put Down' : 'Carry Backpack'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            onChildCareAction(child.id, 'airplane');
                            onClose();
                          }}
                          className="min-h-[44px] flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          <Plane className="w-3.5 h-3.5" />
                          Airplane Lift!
                        </button>

                        <button
                          type="button"
                          onClick={() => onChildCareAction(child.id, 'feed')}
                          className="min-h-[44px] flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          <Utensils className="w-3.5 h-3.5" />
                          Feed Meal
                        </button>

                        {child.ageGroup !== 'kid' && (
                          <button
                            type="button"
                            onClick={() => onChildCareAction(child.id, 'diaper')}
                            className="min-h-[44px] flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            <Smile className="w-3.5 h-3.5" />
                            Change Diaper
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            onChildCareAction(child.id, 'swing');
                            onClose();
                          }}
                          className="min-h-[44px] flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold cursor-pointer"
                        >
                          Garden Swing
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onChildCareAction(child.id, 'slide');
                            onClose();
                          }}
                          className="min-h-[44px] flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold cursor-pointer"
                        >
                          Whale Slide
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onChildCareAction(child.id, 'slip_slide');
                            onClose();
                          }}
                          className="min-h-[44px] flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-extrabold cursor-pointer"
                        >
                          <Droplets className="w-3.5 h-3.5" />
                          Slip-n-Slide
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Welcome a New Baby / Adopt Child */}
              <div className="rounded-2xl bg-[#121827] border border-slate-800 p-4 space-y-3">
                <div className="text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                  Welcome New Baby / Grow Your Family
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={newChildName}
                    onChange={(e) => setNewChildName(e.target.value)}
                    placeholder="Child Name (e.g. Tshego)"
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0b101b] border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <select
                    value={newChildGender}
                    onChange={(e) => setNewChildGender(e.target.value as 'boy' | 'girl')}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0b101b] border border-slate-700 text-xs text-white"
                  >
                    <option value="boy">Boy</option>
                    <option value="girl">Girl</option>
                  </select>
                  <select
                    value={newChildAge}
                    onChange={(e) => setNewChildAge(e.target.value as ChildAgeGroup)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-[#0b101b] border border-slate-700 text-xs text-white"
                  >
                    <option value="baby">Baby (Carrier &amp; Mat)</option>
                    <option value="toddler">Toddler (Slide &amp; Airplane)</option>
                    <option value="kid">Kid (Swing &amp; Yard)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newChildName.trim() || (newChildGender === 'girl' ? 'Lindiwe' : 'Tshego');
                      onAddChild(clean, newChildGender, newChildAge);
                      setNewChildName('');
                    }}
                    className="min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Welcome Child
                  </button>
                </div>
              </div>
            </div>
          )}

          {subTab === 'household' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {PROTAGONISTS.map((p) => {
                  const pId = familyLife.partnersByProtagonist[p.id];
                  const partnerBond = pId ? familyLife.bonds[pId] : null;
                  const isActive = p.id === activeProtagonistId;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl bg-[#121827] border p-4 space-y-2 ${
                        isActive ? 'border-amber-400' : 'border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-base font-extrabold text-white">
                          {p.name}
                        </h3>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black">
                            PLAYING
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">{p.role}</p>
                      <div className="rounded-xl bg-[#0b101b] p-2.5 text-xs">
                        <div className="text-slate-400 text-[10px] uppercase font-bold">
                          Current Partner
                        </div>
                        {partnerBond ? (
                          <div className="flex items-center justify-between mt-1">
                            <span className="font-bold text-rose-300">{partnerBond.name}</span>
                            <span className="text-[10px] text-slate-300">
                              {STAGE_LABEL[partnerBond.stage]} · ♥ {Math.round(partnerBond.romance)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500">Single</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-[#121827] border border-slate-800 p-4 space-y-3">
                <div className="text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                  Quick Travel to Family &amp; Romance Spots
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onFastTravelSpot(178, -140, 'Polokwane Mansion Family Backyard');
                      onClose();
                    }}
                    className="min-h-[48px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    Mansion Family Backyard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFastTravelSpot(4.8, -34, 'Mall of the North Café Patio');
                      onClose();
                    }}
                    className="min-h-[48px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    Mall Café Date Patio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onFastTravelSpot(46.5, -4, 'Harang Park Romance Gazebo');
                      onClose();
                    }}
                    className="min-h-[48px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    <MapPin className="w-4 h-4" />
                    Park Proposal Gazebo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
