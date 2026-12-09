// components/builder/GearQuestion.tsx
// "Do you have a car?" in the builder (#14): asked once, the first time
// suggestions include ideas that need gear you haven't been asked about. The
// answer is saved to Things we have (Settings › Planning); "No" skips those
// ideas from then on (unless the place rents it). One question at a time: the
// gear the most suggestions need.

import React, {useState} from "react";
import {ActivityIndicator, Pressable, Text, View} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import {requirementInfo, unaskedGear, type Gear, type GearAnswers} from "@/src/lib/requirements";
import {useGearStore} from "@/src/store/useGearStore";
import {showError} from "@/src/lib/notify";

/** The gear the most of `ideas` need and you haven't been asked about */
export function gearToAsk(
  ideas: readonly {requirements?: string[] | null; rentals?: string[] | null}[],
  gear: GearAnswers,
): {item: Gear; count: number} | null {
  const counts = new Map<Gear, number>();
  for (const idea of ideas) for (const item of unaskedGear(idea, gear)) counts.set(item, (counts.get(item) ?? 0) + 1);
  let best: {item: Gear; count: number} | null = null;
  for (const [item, count] of counts) if (!best || count > best.count) best = {item, count};
  return best;
}

export default function GearQuestion({
  ideas,
  className = "",
}: {
  /** The suggestions showing (it asks about the gear most of them need) */
  ideas: readonly {requirements?: string[] | null; rentals?: string[] | null}[];
  className?: string;
}) {
  // (asks the next one once answered: the answers change)
  const gear = useGearStore((s) => s.combined);
  const answer = useGearStore((s) => s.answer);
  const [saving, setSaving] = useState<boolean | null>(null);
  const ask = gearToAsk(ideas, gear);
  if (!ask) return null;
  const info = requirementInfo(ask.item);
  if (!info) return null;

  const reply = async (have: boolean) => {
    setSaving(have);
    try {
      await answer({[ask.item]: have});
    } catch (e) {
      showError("Couldn't save that", e);
    } finally {
      setSaving(null);
    }
  };

  return (
    <View className={`flex-row items-center gap-3 rounded-2xl bg-zinc-900 border border-zinc-800 px-4 py-3 ${className}`}>
      <Ionicons name={info.icon} size={20} color="#d4d4d8" />
      <View className="flex-1">
        <Text className="text-white font-semibold text-[15px]">Do you have {info.noun}?</Text>
        <Text className="text-zinc-500 text-xs">
          {ask.count === 1 ? "An idea here needs it." : `${ask.count} ideas here need it.`}
        </Text>
      </View>
      {([true, false] as const).map((have) => (
        <Pressable
          key={String(have)}
          onPress={() => reply(have)}
          disabled={saving !== null}
          accessibilityRole="button"
          accessibilityLabel={have ? `Yes, we have ${info.noun}` : `No ${info.noun}`}
          className={`px-3.5 py-2 rounded-full active:opacity-70 ${have ? "bg-white" : "bg-zinc-800"}`}
        >
          {saving === have ? (
            <ActivityIndicator size="small" color={have ? "black" : "white"} />
          ) : (
            <Text className={`text-sm font-bold ${have ? "text-black" : "text-white"}`}>{have ? "Yes" : "No"}</Text>
          )}
        </Pressable>
      ))}
    </View>
  );
}
