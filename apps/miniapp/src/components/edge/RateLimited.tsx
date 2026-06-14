import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, LinkBtn } from "./ui";
import { Svg } from "@/components/Svg";
import { clock } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./RateLimited.scss";

/**
 * 限流提示（设计稿 Screen_RateLimited）：提交过于频繁，冷却倒计时。
 *
 * @param countdown 冷却倒计时显示（默认 00:47）。
 */
export function RateLimited({ countdown = "00:47", onOk, onBuy }: { countdown?: string; onOk?: () => void; onBuy?: () => void }) {
  return (
    <Sheet scrimAlpha={0.5}>
      <View className="edge-sheet-pad">
        <View className="rl__head">
          <View className="rl__icon">
            <Svg src={clock(C.amber)} width={22} height={22} />
          </View>
          <View>
            <Text className="edge-sheet-title">检测过于频繁</Text>
            <Text className="edge-sheet-sub">请等待后再试</Text>
          </View>
        </View>

        <View className="rl__count">
          <Text className="mono rl__count-label">冷却倒计时</Text>
          <Text className="mono rl__count-time">{countdown}</Text>
        </View>

        <View className="rl__info">
          <Text className="rl__info-text">为保障所有用户的服务质量，每位用户每小时最多提交 5 次检测任务。当前 1 小时内已提交 5 次。</Text>
        </View>

        <View className="rl__primary">
          <Btn variant="ink" onClick={onOk}>我知道了</Btn>
        </View>
        <LinkBtn onClick={onBuy}>购买次数包（不受限制）</LinkBtn>
      </View>
    </Sheet>
  );
}
