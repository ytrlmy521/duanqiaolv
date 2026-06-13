import { View, Text } from "@tarojs/components";

const TIER_CLASS_MAP: Record<string, string> = {
  卓越: "excellent",
  良好: "good",
  一般: "fair",
  较差: "poor"
};

export function TierBadge({ tier, size = "sm" }: { tier: string; size?: "sm" | "lg" }) {
  return (
    <View className={`tier-badge tier-badge--${TIER_CLASS_MAP[tier] ?? "good"} tier-badge--${size}`}>
      <Text>{tier}</Text>
    </View>
  );
}
