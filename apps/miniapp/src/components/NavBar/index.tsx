import { View, Text } from "@tarojs/components";

export function NavBar({
  title,
  sub,
  back,
  right
}: {
  title: string;
  sub?: string;
  back?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <View className="nav-bar">
      {back ? <Text className="nav-bar__back">返回</Text> : null}
      <View className="nav-bar__center">
        <Text>{title}</Text>
        {sub ? <Text>{sub}</Text> : null}
      </View>
      <View className="nav-bar__right">{right}</View>
    </View>
  );
}
