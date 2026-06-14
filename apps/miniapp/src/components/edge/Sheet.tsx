import { View } from "@tarojs/components";
import type { ReactNode } from "react";
import "./edge.scss";

/**
 * 底部弹层外壳（设计稿 SheetHost）：暗色 scrim + 圆角白卡 + 顶部抓手。
 *
 * 用于登录、配额、分享、删除、重命名等所有 bottom-sheet 形态的边缘态。
 * 背景可传入 `bg` 模拟被遮挡的页面（设计稿用模糊占位）。
 *
 * @param scrimAlpha 遮罩不透明度（0–1），默认 0.55。
 * @param bg 背景占位节点（可选）。
 */
export function Sheet({
  children,
  scrimAlpha = 0.55,
  bg
}: {
  children: ReactNode;
  scrimAlpha?: number;
  bg?: ReactNode;
}) {
  return (
    <View className="sheet-host">
      {bg ? <View className="sheet-host__bg">{bg}</View> : null}
      <View className="sheet-host__scrim" style={{ background: `rgba(13,17,23,${scrimAlpha})` }} />
      <View className="sheet-host__sheet">
        <View className="sheet-host__handle" />
        {children}
      </View>
    </View>
  );
}
