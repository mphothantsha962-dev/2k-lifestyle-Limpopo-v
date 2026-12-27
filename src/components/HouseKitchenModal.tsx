import React, { useEffect, useState } from 'react';
import { Flame, Refrigerator, Sparkles, Utensils, X } from 'lucide-react';

export interface HomeDishDef {
  id: string;
  name: string;
  mode: 'cook' | 'eat';
  description: string;
  hunger: number;
  health: number;
  energy: number;
  strength?: number;
}

export const HOME_KITCHEN_DISHES: HomeDishDef[] = [
  {
    id: 'cook_pap_wors',
    name: 'Pap & Braai Boerewors',
    mode: 'cook',
    description: 'Sizzling Limpopo boerewors cooked on the stove with creamy pap & tomato chakalaka.',
    hunger: 65,
    health: 25,
    energy: 30,
    strength: 2,
  },
  {
    id: 'cook_breyani',
    name: 'Spicy Chicken Breyani',
    mode: 'cook',
    description: 'Fragrant spiced basmati rice, tender chicken, and crispy onions simmered in the pot.',
    hunger: 75,
    health: 30,
    energy: 35,
    strength: 2,
  },
  {
    id: 'cook_mogodu',
    name: 'Mogodu & Hot Dombolo',
    mode: 'cook',
    description: 'Traditional slow-simmered tripe stew served with fluffy steamed bread.',
    hunger: 85,
    health: 35,
    energy: 40,
    strength: 3,
  },
  {
    id: 'cook_steak',
    name: '2K Chef T-Bone & Chips',
    mode: 'cook',
    description: 'Pan-seared rump & T-bone steak with golden home fries and herb butter.',
    hunger: 90,
    health: 40,
    energy: 45,
    strength: 4,
  },
  {
    id: 'cook_breakfast',
    name: 'Eggs, Bacon & Vetkoek',
    mode: 'cook',
    description: 'Hot golden fried vetkoek stuffed with crispy bacon and sunny-side eggs.',
    hunger: 55,
    health: 20,
    energy: 30,
  },
  {
    id: 'eat_kota',
    name: 'Fridge Kota Special',
    mode: 'eat',
    description: 'Ready-to-eat quarter-loaf kota with polony, cheese, egg & atchar.',
    hunger: 50,
    health: 15,
    energy: 20,
  },
  {
    id: 'eat_fruit',
    name: 'Fresh Mango & Yogurt',
    mode: 'eat',
    description: 'Chilled Limpopo mango slices with honey yogurt straight from the fridge.',
    hunger: 30,
    health: 25,
    energy: 25,
  },
  {
    id: 'eat_drink',
    name: 'Cold Ginger Beer & Crisps',
    mode: 'eat',
    description: 'Refreshing homemade gemmer & crunchy salted crisps.',
    hunger: 20,
    health: 10,
    energy: 25,
  },
];

interface HouseKitchenModalProps {
  houseName: string;
  hunger: number;
  health: number;
  energy: number;
  onStartCookingPose: () => void;
  onFinishDish: (dish: HomeDishDef) => void;
  onClose: () => void;
}

export const HouseKitchenModal: React.FC<HouseKitchenModalProps> = ({
  houseName,
  hunger,
  health,
  energy,
  onStartCookingPose,
  onFinishDish,
  onClose,
}) => {
  const [tab, setTab] = useState<'cook' | 'eat'>('cook');
  const [cookingDish, setCookingDish] = useState<HomeDishDef | null>(null);
  const [cookProgress, setCookProgress] = useState(0);

  useEffect(() => {
    if (!cookingDish) return;
    setCookProgress(0);
    const start = performance.now();
    const duration = 2200;
    const id = window.setInterval(() => {
      const pct = Math.min(100, ((performance.now() - start) / duration) * 100);
      setCookProgress(pct);
      if (pct >= 100) {
        clearInterval(id);
        const doneDish = cookingDish;
        setCookingDish(null);
        setCookProgress(0);
        onFinishDish(doneDish);
      }
    }, 60);
    return () => clearInterval(id);
  }, [cookingDish, onFinishDish]);

  const dishes = HOME_KITCHEN_DISHES.filter((d) => d.mode === tab);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(3, 6, 12, 0.84)' }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-700 bg-[#0b0f17] text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0f1420]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                Home Kitchen · {houseName}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Hunger {Math.round(hunger)}% · Health {Math.round(health)}% · Energy {Math.round(energy)}%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Leave Kitchen"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher: Cook on Stove vs Eat from Fridge */}
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-800 bg-[#090d14]">
          <button
            type="button"
            onClick={() => setTab('cook')}
            className={`min-h-[40px] flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === 'cook'
                ? 'bg-orange-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Flame className="w-4 h-4" />
            Cook on Stove
          </button>
          <button
            type="button"
            onClick={() => setTab('eat')}
            className={`min-h-[40px] flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              tab === 'eat'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Refrigerator className="w-4 h-4" />
            Eat From Fridge
          </button>
        </div>

        {/* Active Cooking Sizzle Banner */}
        {cookingDish && (
          <div className="px-4 py-3 bg-orange-950/50 border-b border-orange-500/40">
            <div className="flex items-center justify-between text-xs font-bold text-orange-200 mb-1.5">
              <span>Cooking {cookingDish.name} on Stove...</span>
              <span className="font-mono-num">{Math.round(cookProgress)}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-orange-500 transition-all duration-75"
                style={{ width: `${cookProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {dishes.map((dish) => (
            <div
              key={dish.id}
              className="p-3.5 rounded-xl border border-slate-800 bg-[#090d14] flex flex-col justify-between gap-3"
            >
              <div>
                <h3 className="font-display text-sm font-extrabold text-white">{dish.name}</h3>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{dish.description}</p>
                <div className="text-[11px] font-semibold text-emerald-300 mt-2">
                  +{dish.hunger}% Hunger · +{dish.health}% HP · +{dish.energy}% Energy
                  {dish.strength ? ` · +${dish.strength} Strength` : ''}
                </div>
              </div>
              <button
                type="button"
                disabled={Boolean(cookingDish)}
                onClick={() => {
                  if (dish.mode === 'cook') {
                    onStartCookingPose();
                    setCookingDish(dish);
                  } else {
                    onFinishDish(dish);
                  }
                }}
                className={`w-full min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50 ${
                  dish.mode === 'cook'
                    ? 'bg-orange-500 hover:bg-orange-400 text-slate-950'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {dish.mode === 'cook' ? <Flame className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                {dish.mode === 'cook' ? 'Cook & Eat Fresh' : 'Grab & Eat Now'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
