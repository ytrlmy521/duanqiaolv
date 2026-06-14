import { View, Text } from "@tarojs/components";

/**
 * 元信息小标签（设计稿：大写 mono、宽字距，可带前导刻度短线）。
 *
 * @param tick 是否显示前导刻度短线。
 * @param light 深色背景上使用时置白。
 */
export function MetaLabel({
  children,
  tick = false,
  light = false
}: {
  children: React.ReactNode;
  tick?: boolean;
  light?: boolean;
}) {
  return (
    <View className={`meta-label ${light ? "meta-label--light" : ""}`}>
      {tick ? <View className="meta-label__tick" /> : null}
      <Text className="meta-label__text">{children}</Text>
    </View>
  );
}
