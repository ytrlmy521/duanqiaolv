import { View, Text } from "@tarojs/components";
import { StateScreen, GhostBtn, Btn, StateKicker } from "./ui";
import { Svg } from "@/components/Svg";
import { bell } from "@/components/icons";
import { C } from "@/styles/palette";
import "./Queued.scss";

/**
 * 排队中（设计稿 Screen_Queued）：后台任务等待，可离开等微信通知。
 *
 * @param ahead 前方任务数（默认 3）。
 */
export function Queued({ ahead = 3, onLeave, onStay }: { ahead?: number; onLeave?: () => void; onStay?: () => void }) {
  return (
    <StateScreen navTitle="任务已提交">
      <View className="queued__illus">
        <View className="queued__dots">
          <View className="queued__dot queued__dot--me">
            <Text className="mono queued__dot-text">你</Text>
          </View>
          <View className="queued__dot queued__dot--1" />
          <View className="queued__dot queued__dot--2" />
          <View className="queued__dot queued__dot--3" />
        </View>
        <View className="queued__badge">
          <Text className="mono queued__badge-text">队列 #4</Text>
        </View>
      </View>

      <StateKicker>排队等候</StateKicker>
      <Text className="edge-title" style={{ marginTop: 8 }}>{`服务繁忙，前方还有 ${ahead} 个任务`}</Text>
      <View className="queued__eta">
        <Text className="mono queued__eta-label">预计等待</Text>
        <Text className="mono queued__eta-value">约 2 分钟</Text>
      </View>

      <View className="queued__bar">
        <View className="queued__bar-fill" />
      </View>

      <View className="queued__info">
        <Svg src={bell(C.accent)} width={20} height={20} />
        <Text className="queued__info-text">可以离开此页面，分析完成后微信通知你</Text>
      </View>

      <View className="edge-btn-row">
        <GhostBtn onClick={onLeave}>离开，稍后查看</GhostBtn>
        <Btn variant="accent" onClick={onStay}>留在此页等待</Btn>
      </View>
    </StateScreen>
  );
}
