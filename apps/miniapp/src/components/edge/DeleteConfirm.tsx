import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, GhostBtn } from "./ui";
import { Svg } from "@/components/Svg";
import { warning } from "@/components/icons";
import { C } from "@/styles/palette";
import "./DeleteConfirm.scss";

/**
 * 删除确认弹层（设计稿 Screen_DeleteConfirm）：记录摘要 + 不可恢复警示。
 *
 * @param record 记录摘要（评分/等级/名称/元信息）。
 */
export function DeleteConfirm({
  score = "79",
  tier = "良好",
  name = "客厅推拉主窗",
  meta = "2026-06-10 · 6 张图 · 5 项已测",
  onConfirm,
  onCancel
}: {
  score?: string;
  tier?: string;
  name?: string;
  meta?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}) {
  return (
    <Sheet scrimAlpha={0.5}>
      <View className="edge-sheet-pad">
        <View className="del__summary">
          <View className="del__score">
            <Text className="mono del__score-num">{score}</Text>
            <Text className="del__score-tier">{tier}</Text>
          </View>
          <View>
            <Text className="del__name">{name}</Text>
            <Text className="mono del__meta">{meta}</Text>
          </View>
        </View>

        <View className="del__warn">
          <View className="del__warn-icon">
            <Svg src={warning(C.red)} width={18} height={18} />
          </View>
          <View className="del__warn-body">
            <Text className="del__warn-title">删除后无法恢复</Text>
            <Text className="del__warn-desc">该记录的检测报告、原始图片及所有测量数据将被永久删除，且不可撤销</Text>
          </View>
        </View>

        <View className="del__confirm">
          <Btn variant="red" onClick={onConfirm}>确认删除</Btn>
        </View>
        <GhostBtn onClick={onCancel}>取消</GhostBtn>
      </View>
    </Sheet>
  );
}
