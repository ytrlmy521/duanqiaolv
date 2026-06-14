import { View, Text } from "@tarojs/components";
import { StateScreen, GhostBtn, Btn, StateKicker } from "./ui";
import { Svg } from "@/components/Svg";
import { clockAlarm, retry } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./Timeout.scss";

const META: Array<[string, string]> = [
  ["超时时长", "120 s"],
  ["已上传图片", "6 / 6 张"],
  ["失败阶段", "多维交叉测量"],
  ["任务 ID", "JB-20260612-00847"]
];

/**
 * 超时失败（设计稿 Screen_Timeout）：等待超过 120s 自动中止，可重试不重传。
 */
export function Timeout({ onRetry, onContact }: { onRetry?: () => void; onContact?: () => void }) {
  return (
    <StateScreen navTitle="测量分析">
      <View className="timeout__icon">
        <Svg src={clockAlarm(C.amber)} width={36} height={36} />
      </View>
      <StateKicker color={C.amber}>分析超时</StateKicker>
      <Text className="edge-title" style={{ marginTop: 10 }}>等待超过 120 秒</Text>
      <Text className="edge-desc">分析超出最长等待时间，已自动中止。你的照片已安全保存，可直接重试无需重传</Text>

      <View className="timeout__card">
        {META.map(([k, v], i) => (
          <View className={i < META.length - 1 ? "timeout__kv timeout__kv--div" : "timeout__kv"} key={k}>
            <Text className="edge-kv__k">{k}</Text>
            <Text className="mono edge-kv__v">{v}</Text>
          </View>
        ))}
      </View>

      <View className="edge-btn-row">
        <GhostBtn onClick={onContact}>联系客服</GhostBtn>
        <Btn variant="accent" icon={<Svg src={retry("#fff")} width={16} height={16} />} onClick={onRetry}>
          重试（不重传图片）
        </Btn>
      </View>
    </StateScreen>
  );
}
