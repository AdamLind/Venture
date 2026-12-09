// components/ideas/IdeaRequirements.tsx
// "What it takes" on an idea's page (#13): the gear it needs ("Kayak or
// paddleboard · rentals there"), what to bring, and what to book ahead.
// Nothing when it takes nothing. src/lib/requirements.ts has the list.

import React from "react";
import {Text, View} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

import {requirementsOf} from "@/src/lib/requirements";

type Item = {value: string; label: string; icon: React.ComponentProps<typeof Ionicons>["name"]; rentable?: boolean};

function Row({title, items}: {title: string; items: Item[]}) {
  if (!items.length) return null;
  return (
    <View className="gap-2">
      <Text className="text-zinc-500 text-xs font-bold">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <View
            key={item.value}
            className="flex-row items-center gap-1.5 bg-zinc-800 rounded-full px-3 py-1.5"
            accessibilityLabel={item.rentable ? `${item.label}, rentals there` : item.label}
          >
            <Ionicons name={item.icon} size={14} color="#d4d4d8" />
            <Text className="text-zinc-200 text-sm font-semibold">{item.label}</Text>
            {item.rentable ? <Text className="text-zinc-400 text-sm">· rentals there</Text> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function IdeaRequirements({
  idea,
  className = "",
}: {
  idea: {requirements?: string[] | null; rentals?: string[] | null};
  className?: string;
}) {
  const {need, bring, book} = requirementsOf(idea);
  if (!need.length && !bring.length && !book.length) return null;
  return (
    <View className={`bg-zinc-900/80 border border-zinc-800 rounded-3xl p-4 gap-3 ${className}`}>
      <Text className="text-zinc-400 text-sm font-bold">WHAT IT TAKES</Text>
      <Row title="NEEDS" items={need} />
      <Row title="BRING" items={bring} />
      <Row title="BOOK AHEAD" items={book} />
    </View>
  );
}
