import { View, Text } from "@tarojs/components";
import { StateScreen, GhostBtn, Btn } from "./ui";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { errorCircle, retry } from "@/components/edgeIcons";
import "./AnalysisFail.scss";

/**
 * 评测失败重试（设计稿 Screen_AnalysisFail）：网络/系统错误。
 * 工程化错误详情卡（错误码/已传图/失败阶段/任务 ID）+ 重试（不重传）。
 *
 * @param meta 错误详情键值（默认取设计稿示例）。
 */
export function AnalysisFail({
  meta = [
    ["错误码", "ERR_TIMEOUT_503"],
    ["已上传图片", "6 / 6 张"],
    ["失败阶段", "特征提取 · 阶段 2"],
    ["任务 ID", "JB-20260612-00847"]
  ],
  onRetry,
  onContact
}: {
  meta?: Array<[string, string]>;
  onRetry?: () => void;
  onContact?: () => void;
}) {
  return (
    <StateScreen navTitle="测量分析">
      <View className="afail__icon">
        <Svg src={errorCircle()} width={34} height={34} />
      </View>
      <Text className="edge-title">测量分析未能完成</Text>
      <Text className="edge-desc">图片已上传，但在分析过程中遇到错误。你的照片不会丢失，可直接重试</Text>

      <View className="afail__card">
        <View className="afail__card-head">
          <MetaLabel>错误详情</MetaLabel>
        </View>
        {meta.map(([k, v]) => (
          <View className="edge-kv" key={k}>
            <Text className="edge-kv__k">{k}</Text>
            <Text className="mono edge-kv__v">{v}</Text>
          </View>
        ))}
      </View>

      <View className="edge-btn-row">
        <GhostBtn onClick={onContact}>联系客服</GhostBtn>
        <Btn variant="accent" icon={<Svg src={retry("#fff")} width={17} height={17} />} onClick={onRetry}>
          重试分析（不重传）
        </Btn>
      </View>
    </StateScreen>
  );
}
