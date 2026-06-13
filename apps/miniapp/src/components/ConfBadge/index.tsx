import { View, Text } from "@tarojs/components";

export function ConfBadge({ level }: { level: "高" | "中" | "低" }) {
  return (
    <View className={`conf-badge conf-badge--${level}`}>
      <Text>{`置信 ${level}`}</Text>
    </View>
  );
}
