import { View } from "@tarojs/components";

export function WinGlyph() {
  return (
    <View className="win-glyph" aria-label="window glyph">
      <View className="win-glyph__pane win-glyph__pane--left-top" />
      <View className="win-glyph__pane win-glyph__pane--right-top" />
      <View className="win-glyph__pane win-glyph__pane--left-bottom" />
      <View className="win-glyph__pane win-glyph__pane--right-bottom" />
    </View>
  );
}
