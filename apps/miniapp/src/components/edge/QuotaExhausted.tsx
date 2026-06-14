import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, GhostBtn, IconBadge } from "./ui";
import { Svg } from "@/components/Svg";
import { warning } from "@/components/icons";
import { star as starIcon } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./edge.scss";
import "./QuotaExhausted.scss";

const USED = ["客厅主窗 · 79分", "卧室北窗 · 61分", "书房东窗 · 91分"];

/**
 * 配额不足弹层（设计稿 Screen_QuotaExhausted）：本月免费检测用完。
 * 展示已用量条与三条已用记录，主 CTA 解锁无限、次 CTA 等下月重置。
 *
 * @param resetDate 下次重置日期（默认 07-01）。
 */
export function QuotaExhausted({
  resetDate = "07-01",
  onUpgrade,
  onWait
}: {
  resetDate?: string;
  onUpgrade?: () => void;
  onWait?: () => void;
}) {
  return (
    <Sheet>
      <View className="edge-sheet-pad">
        <View className="quota__head">
          <IconBadge color={C.amber} size={50}>
            <Svg src={warning(C.amber)} width={24} height={24} />
          </IconBadge>
          <View>
            <Text className="quota__title">本月免费检测已用完</Text>
            <View className="quota__sub">
              <Text className="mono quota__sub-count">3 / 3</Text>
              <Text className="quota__sub-text">次已使用 · 下次重置</Text>
              <Text className="mono quota__sub-date">{resetDate}</Text>
            </View>
          </View>
        </View>

        <View className="quota__usage">
          <View className="quota__usage-head">
            <Text className="mono quota__usage-label">本月使用量</Text>
            <Text className="mono quota__usage-val">3 / 3 次</Text>
          </View>
          <View className="quota__usage-track">
            <View className="quota__usage-fill" />
          </View>
          <View className="quota__usage-list">
            {USED.map((t) => (
              <Text className="mono quota__usage-item" key={t}>{t}</Text>
            ))}
          </View>
        </View>

        <View className="quota__primary">
          <Btn variant="ink" icon={<Svg src={starIcon("#fff")} width={17} height={17} />} onClick={onUpgrade}>
            解锁无限次检测
          </Btn>
        </View>
        <GhostBtn onClick={onWait}>等下月重置继续使用</GhostBtn>
      </View>
    </Sheet>
  );
}
