import { View, Text } from "@tarojs/components";

export function MetaLabel({
  children,
  tick = false
}: {
  children: React.ReactNode;
  tick?: boolean;
}) {
  return (
    <View className="meta-label">
      {tick ? <Text className="meta-label__tick">-</Text> : null}
      <Text>{children}</Text>
    </View>
  );
}
