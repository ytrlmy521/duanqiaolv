import { View, Text } from "@tarojs/components";

const LEVEL_CLASS: Record<string, string> = {
  高: "high",
  中: "mid",
  低: "low"
};

/**
 * 置信度徽标（设计稿：圆点 + 「置信 X」+ 半透明同色底）。
 *
 * @param light 深色背景上使用时置白。
 */
export function ConfBadge({ level, light = false }: { level: "高" | "中" | "低"; light?: boolean }) {
  const cls = LEVEL_CLASS[level] ?? "mid";
  return (
    <View className={`conf-badge conf-badge--${cls} ${light ? "conf-badge--light" : ""}`}>
      <View className="conf-badge__dot" />
      <Text className="conf-badge__text">{`置信 ${level}`}</Text>
    </View>
  );
}
