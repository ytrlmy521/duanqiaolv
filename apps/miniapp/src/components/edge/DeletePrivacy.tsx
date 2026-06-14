import { View, Text } from "@tarojs/components";
import { StateScreen, Btn } from "./ui";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { bigCheck, circleCheck } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./DeletePrivacy.scss";

const CLEARED = ["原始上传图片（6 张）", "测量数据与中间结果", "报告文本与分数", "云端备份副本", "任务队列记录"];

/**
 * 删除后隐私清理提示（设计稿 Screen_DeletePrivacy）：确认数据已彻底清除。
 */
export function DeletePrivacy({ onBack }: { onBack?: () => void }) {
  return (
    <StateScreen navTitle="记录已删除" footer={<Btn variant="ink" onClick={onBack}>返回检测记录</Btn>}>
      <View className="dprivacy__icon">
        <Svg src={bigCheck(C.green, 34)} width={34} height={34} />
      </View>
      <Text className="edge-title">记录已彻底删除</Text>
      <Text className="edge-desc">所有数据已从服务器清除，无法找回</Text>

      <View className="dprivacy__card">
        <View className="dprivacy__card-head">
          <MetaLabel>已清除内容</MetaLabel>
        </View>
        {CLEARED.map((item, i) => (
          <View className={i < CLEARED.length - 1 ? "dprivacy__row dprivacy__row--div" : "dprivacy__row"} key={item}>
            <Svg src={circleCheck(C.green)} width={16} height={16} />
            <Text className="dprivacy__row-text">{item}</Text>
          </View>
        ))}
      </View>
    </StateScreen>
  );
}
