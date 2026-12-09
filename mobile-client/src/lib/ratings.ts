// src/lib/ratings.ts
// Ratings after a date (#19), and suggestions that don't repeat (#16).
//
// On the wrap-up, each stop gets an optional Loved it / Fine / Not again
// (public.idea_ratings, through rate_stop()). They're personal: they shape
// your own suggestions, and your partner's when you plan together. Nobody
// else sees them.
//
// How the builder ranks an idea you've done (historyScore), on the same
// scale as a matching vibe (15) and a saved idea (10):
//   - Recently done: down for your last few dates (RECENT), then back to
//     normal. Fine, or not rated, works this way
//   - Loved it: only kept off your very next date, then a little up (a
//     favorite comes back)
//   - Not again: never suggested to you again (a search still finds it)
// Plus the quiet boost for everyone: how people who went felt
// (idea_rating_boosts(): -1..1, near 0 until many have rated), times
// COMMUNITY_WEIGHT. Never shown.

import {supabase} from "@/src/supabase";
import {friendlyError} from "@/src/lib/profile";
import type {Itinerary} from "@/types/dates";

export type Rating = "LOVED" | "FINE" | "NOT_AGAIN";

export const RATINGS: {value: Rating; label: string}[] = [
  {value: "LOVED", label: "Loved it"},
  {value: "FINE", label: "Fine"},
  {value: "NOT_AGAIN", label: "Not again"},
];

/** How far down an idea from your last dates goes: the last one, then the ones before */
const RECENT = [30, 20, 12, 6];
/** Dates older than this don't count against an idea */
const RECENT_DAYS = 90;
/** A loved idea, once it's had its break */
const LOVED_BOOST = 8;
/** The quiet boost at its strongest (under one matching vibe) */
const COMMUNITY_WEIGHT = 12;

/** Rate a stop on a date you're on (null: clear it). Throws a readable Error */
export async function rateStop(itineraryId: number, ideaId: number, rating: Rating | null) {
  const {error} = await supabase.rpc("rate_stop", {
    p_itinerary_id: itineraryId,
    p_idea_id: ideaId,
    p_rating: rating,
  });
  if (error) throw new Error(friendlyError(error));
}

/**
 * Ideas from your finished dates, by how recent the date was (0: your last
 * date): the last few, within RECENT_DAYS. Dates you were invited to count
 * once you accepted
 */
export function recentIdeas(itineraries: readonly Itinerary[], now = Date.now()): Map<number, number> {
  const since = now - RECENT_DAYS * 24 * 60 * 60 * 1000;
  const dates = itineraries
    .filter(
      (date) =>
        date.status === "COMPLETED" &&
        (date.my_status == null || date.my_status === "ACCEPTED") &&
        new Date(date.starts_at).getTime() >= since,
    )
    .sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime())
    .slice(0, RECENT.length);
  const out = new Map<number, number>();
  dates.forEach((date, index) => {
    for (const stop of date.stops) {
      const id = stop.activity?.idea_id;
      if (id != null && !out.has(id)) out.set(id, index);
    }
  });
  return out;
}

/** Yours and your partner's, for planning together: Not again from either wins, then Loved it */
export function combineRatings(mine: ReadonlyMap<number, Rating>, partner: ReadonlyMap<number, Rating>) {
  const out = new Map<number, Rating>();
  for (const [id, rating] of [...partner, ...mine]) {
    const had = out.get(id);
    if (had === "NOT_AGAIN" || rating === "NOT_AGAIN") out.set(id, "NOT_AGAIN");
    else if (had === "LOVED" || rating === "LOVED") out.set(id, "LOVED");
    else out.set(id, rating);
  }
  return out;
}

/** Added to an idea's rank in the builder: recency, your rating, and the quiet boost */
export function historyScore(
  ideaId: number,
  {ratings, recent, boosts}: {ratings: ReadonlyMap<number, Rating>; recent: ReadonlyMap<number, number>; boosts: ReadonlyMap<number, number>},
): number {
  const rating = ratings.get(ideaId);
  const when = recent.get(ideaId);
  let score = (boosts.get(ideaId) ?? 0) * COMMUNITY_WEIGHT;
  if (rating === "LOVED") {
    // Not on the very next date; after that, a favorite
    score += when === 0 ? -RECENT[0] : LOVED_BOOST;
  } else if (when != null) {
    score -= RECENT[when] ?? 0;
  }
  return score;
}

/** Never suggested: you (or your partner) said Not again */
export const notAgain = (ideaId: number, ratings: ReadonlyMap<number, Rating>) => ratings.get(ideaId) === "NOT_AGAIN";
