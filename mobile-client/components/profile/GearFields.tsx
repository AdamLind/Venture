// components/profile/GearFields.tsx
// Things we have (#14), in Settings › Planning: for each piece of gear, "Have
// it" or "Don't". One not answered yet stays unanswered (neither is chosen):
// the builder asks about it when a suggestion needs it, and never guesses.
// Controlled: the screen saves it (src/store/useGearStore.ts).

import React from "react";
import {Pressable, Text, View} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import {REQUIREMENTS, type Gear, type GearAnswers} from "@/src/lib/requirements";

const GEAR_ITEMS = REQUIREMENTS.filter((r) => r.kind === "need");

export default function GearFields({
  value,
  onChange,
  partnerName,
}: {
  value: GearAnswers;
  onChange: (value: GearAnswers) => void;
  /** Your partner's username, when planning counts their gear too */
  partnerName?: string | null;
}) {
  const choose = (item: Gear, answer: boolean) => onChange({...value, [item]: answer});

  return (
    <View className="gap-3">
      <Text className="text-zinc-400 text-sm leading-5">
        Suggestions skip ideas that need gear you don&apos;t have (unless the place rents it).
        {partnerName ? ` Planning counts @${partnerName}'s gear too.` : ""}
      </Text>
      <View className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
        {GEAR_ITEMS.map((item, i) => {
          const answer = value[item.value as Gear];
          return (
            <View
              key={item.value}
              className={`flex-row items-center gap-3 px-4 py-3 ${i > 0 ? "border-t border-zinc-800" : ""}`}
            >
              <Ionicons name={item.icon} size={18} color="#a1a1aa" />
              <Text className="flex-1 text-white text-base">{item.label}</Text>
              <View className="flex-row gap-1.5" accessibilityRole="radiogroup" accessibilityLabel={item.label}>
                {(
                  [
                    {answer: true, label: "Have it"},
                    {answer: false, label: "Don't"},
                  ] as const
                ).map((option) => {
                  const on = answer === option.answer;
                  return (
                    <Pressable
                      key={option.label}
                      onPress={() => choose(item.value as Gear, option.answer)}
                      accessibilityRole="radio"
                      accessibilityState={{checked: on}}
                      accessibilityLabel={`${item.label}: ${option.label}`}
                      className={`px-3 py-1.5 rounded-full border active:opacity-70 ${
                        on ? "bg-white border-white" : "bg-zinc-950 border-zinc-700"
                      }`}
                    >
                      <Text className={`text-sm font-semibold ${on ? "text-black" : "text-zinc-400"}`}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
