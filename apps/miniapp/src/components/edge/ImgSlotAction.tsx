import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { LinkBtn } from "./ui";
import { Svg } from "@/components/Svg";
import { winGlyph, album } from "@/components/icons";
import { trash } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./ImgSlotAction.scss";

/**
 * 图片删除 / 替换确认（设计稿 Screen_ImgSlotAction）：图位内某张图的操作选择。
 */
export function ImgSlotAction({ onReplace, onDelete, onCancel }: { onReplace?: () => void; onDelete?: () => void; onCancel?: () => void }) {
  return (
    <Sheet scrimAlpha={0.5}>
      <View className="edge-sheet-pad">
        <Text className="imgact__title">整窗正面 · 图片 2 / 2</Text>
        <Text className="imgact__sub">当前图位共 2 张，删除后仍有 1 张可用</Text>

        <View className="imgact__thumb">
          <Svg src={winGlyph("rgba(13,17,23,0.18)", 1.8)} width={42} height={42} />
          <Text className="mono imgact__thumb-label">OVERALL · #2</Text>
        </View>

        <View className="imgact__choice imgact__choice--accent" onClick={onReplace}>
          <Svg src={album(C.accent)} width={18} height={18} />
          <Text className="imgact__choice-text imgact__choice-text--accent">替换图片</Text>
        </View>
        <View className="imgact__choice imgact__choice--red" onClick={onDelete}>
          <Svg src={trash(C.red)} width={18} height={18} />
          <Text className="imgact__choice-text imgact__choice-text--red">删除此张</Text>
        </View>

        <LinkBtn onClick={onCancel}>取消</LinkBtn>
      </View>
    </Sheet>
  );
}
