import { View, Text } from "@tarojs/components";
import { StateScreen, GhostBtn, Btn, StateKicker } from "./ui";
import { Svg } from "@/components/Svg";
import { bellSolid } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./ServiceDown.scss";

const WRENCH = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 38 38" fill="none"><path d="M19 4l2.2 6.6h6.8l-5.4 4 2 6.4-5.6-4-5.6 4 2-6.4-5.4-4h6.8L19 4z" stroke="${C.text3}" stroke-width="1.8" fill="none" stroke-linejoin="round"/><path d="M6 28l6 6M26 28l6 6M10 34h18" stroke="${C.text3}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * 服务维护 / 模型不可用（设计稿 Screen_ServiceDown）：倒计时恢复 + 通知我。
 */
export function ServiceDown({ onRetryLater, onNotify }: { onRetryLater?: () => void; onNotify?: () => void }) {
  return (
    <StateScreen navTitle="测量分析">
      <View className="svcdown__icon">
        <Svg src={WRENCH} width={36} height={36} />
      </View>
      <StateKicker>服务维护中</StateKicker>
      <Text className="edge-title" style={{ marginTop: 10 }}>检测服务暂时不可用</Text>
      <Text className="edge-desc">测量引擎正在进行例行维护，预计在 15:30 恢复。你的照片已保存，维护结束后可继续检测</Text>

      <View className="svcdown__count">
        <Text className="mono svcdown__count-label">预计恢复</Text>
        <Text className="mono svcdown__count-time">01:24:37</Text>
        <Text className="svcdown__count-sub">今日 15:30 · 北京时间</Text>
      </View>

      <View className="edge-btn-row">
        <GhostBtn onClick={onRetryLater}>稍后再试</GhostBtn>
        <Btn variant="ink" icon={<Svg src={bellSolid("#fff")} width={16} height={16} />} onClick={onNotify}>
          恢复后通知我
        </Btn>
      </View>
    </StateScreen>
  );
}
