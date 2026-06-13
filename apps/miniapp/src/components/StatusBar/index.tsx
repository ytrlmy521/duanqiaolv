import { View, Text } from "@tarojs/components";

export function StatusBar({ light = false }: { light?: boolean }) {
  return (
    <View className={`status-bar ${light ? "status-bar--light" : ""}`}>
      <Text>9:41</Text>
      <Text>◐◐◐</Text>
    </View>
  );
}
