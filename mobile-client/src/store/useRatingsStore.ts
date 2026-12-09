// src/store/useRatingsStore.ts
// Your ratings of ideas after dates (#19), your partner's (for planning
// together), and the quiet boost (how everyone who went felt). Loaded by the
// root layout after sign-in; the boost again when the builder opens. Rating
// is optimistic and rolls back on failure. src/lib/ratings.ts has the rules.

import {create} from "zustand";

import {supabase} from "@/src/supabase";
import {combineRatings, rateStop, type Rating} from "@/src/lib/ratings";

interface RatingsState {
  userId: string | null;
  mine: Map<number, Rating>;
  partner: Map<number, Rating>;
  /** Yours and your partner's together: what planning uses */
  combined: Map<number, Rating>;
  /** The quiet boost per idea (-1..1) */
  boosts: Map<number, number>;

  load: (userId: string) => Promise<void>;
  loadBoosts: () => Promise<void>;
  /** Rate a stop on a date (null: clear). Throws a readable Error */
  rate: (itineraryId: number, ideaId: number, rating: Rating | null) => Promise<void>;
  clear: () => void;
}

const VALID = new Set<Rating>(["LOVED", "FINE", "NOT_AGAIN"]);

export const useRatingsStore = create<RatingsState>((set, get) => ({
  userId: null,
  mine: new Map(),
  partner: new Map(),
  combined: new Map(),
  boosts: new Map(),

  load: async (userId) => {
    set({userId});
    // (yours and your partner's: the table's rules allow both)
    const {data, error} = await supabase.from("idea_ratings").select("user_id, idea_id, rating");
    if (get().userId !== userId || error) return;
    const mine = new Map<number, Rating>();
    const partner = new Map<number, Rating>();
    for (const row of data ?? []) {
      if (!VALID.has(row.rating)) continue;
      (row.user_id === userId ? mine : partner).set(row.idea_id, row.rating as Rating);
    }
    set({mine, partner, combined: combineRatings(mine, partner)});
    get().loadBoosts();
  },

  loadBoosts: async () => {
    const {data, error} = await supabase.rpc("idea_rating_boosts");
    if (error) return;
    set({boosts: new Map((data ?? []).map((row: {idea_id: number; boost: number}) => [row.idea_id, Number(row.boost) || 0]))});
  },

  rate: async (itineraryId, ideaId, rating) => {
    const {mine: before, partner} = get();
    const mine = new Map(before);
    if (rating) mine.set(ideaId, rating);
    else mine.delete(ideaId);
    set({mine, combined: combineRatings(mine, partner)});
    try {
      await rateStop(itineraryId, ideaId, rating);
    } catch (e) {
      set({mine: before, combined: combineRatings(before, partner)});
      throw e;
    }
  },

  clear: () => set({userId: null, mine: new Map(), partner: new Map(), combined: new Map(), boosts: new Map()}),
}));
