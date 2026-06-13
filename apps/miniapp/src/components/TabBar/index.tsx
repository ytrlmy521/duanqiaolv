import { View, Text } from "@tarojs/components";

export function TabBar({ active = "home" }: { active?: "home" | "scan" | "history" }) {
  return (
    <View className="tab-bar">
      <Text>{active === "home" ? "首页" : "检测"}</Text>
    </View>
  );
}
