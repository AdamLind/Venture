// src/store/useGearStore.ts
// Things we have (#14): what you've said about each piece of gear, and your
// partner's, for planning together (planning_gear()). One answer per item:
// have it, don't, or not asked yet (src/lib/requirements.ts). Loaded by the
// root layout after sign-in, and again when the builder opens (your partner
// may have answered since). Answering is optimistic and rolls back on failure.

import {create} from "zustand";

import {supabase} from "@/src/supabase";
import {friendlyError} from "@/src/lib/profile";
import {combineGear, isGear, type Gear, type GearAnswers} from "@/src/lib/requirements";

interface GearState {
  userId: string | null;
  mine: GearAnswers;
  partner: GearAnswers | null;
  /** Yours and your partner's together: what planning uses */
  combined: GearAnswers;

  load: (userId: string) => Promise<void>;
  /** Saves answers ({CAR: true}); others are kept. Throws a readable Error. */
  answer: (answers: GearAnswers) => Promise<void>;
  clear: () => void;
}

/** Only known gear with yes/no answers (the database checks too) */
const clean = (value: unknown): GearAnswers => {
  const out: GearAnswers = {};
  if (value && typeof value === "object") {
    for (const [key, answer] of Object.entries(value as Record<string, unknown>)) {
      if (isGear(key) && typeof answer === "boolean") out[key as Gear] = answer;
    }
  }
  return out;
};

export const useGearStore = create<GearState>((set, get) => ({
  userId: null,
  mine: {},
  partner: null,
  combined: {},

  load: async (userId) => {
    set({userId});
    const {data, error} = await supabase.rpc("planning_gear");
    if (get().userId !== userId || error) return;
    const mine = clean(data?.mine);
    const partner = data?.partner == null ? null : clean(data.partner);
    set({mine, partner, combined: combineGear(mine, partner)});
  },

  answer: async (answers) => {
    const {userId, mine: before, partner} = get();
    if (!userId) throw new Error("Sign in first.");
    const mine = {...before, ...answers};
    set({mine, combined: combineGear(mine, partner)});
    const {error} = await supabase.from("user_preferences").update({gear: mine}).eq("user_id", userId);
    if (error) {
      set({mine: before, combined: combineGear(before, partner)});
      throw new Error(friendlyError(error));
    }
  },

  clear: () => set({userId: null, mine: {}, partner: null, combined: {}}),
}));
