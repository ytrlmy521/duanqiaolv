import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, LinkBtn } from "./ui";
import { TierBadge } from "@/components/TierBadge";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { C } from "@/styles/palette";
import "./NewVersionAlert.scss";

const SPARKLE = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 2v4M12 18v4M4 12H2M22 12h-2M6.3 6.3l-1.4-1.4M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4" stroke="${C.green}" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="12" r="4" fill="${C.green}"/></svg>`;
const ARROW = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="16" viewBox="0 0 28 16" fill="none"><path d="M4 8h20M18 4l6 4-6 4" stroke="${C.green}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const UNLOCKED = ["型材壁厚 · 84 分", "隔热条材质 · 78 分"];

/**
 * 补全后新版本报告提示（设计稿 Screen_NewVersionAlert）：分数提升对比 + 新增维度。
 */
export function NewVersionAlert({ onView, onKeepOld }: { onView?: () => void; onKeepOld?: () => void }) {
  return (
    <Sheet scrimAlpha={0.48}>
      <View className="edge-sheet-pad">
        <View className="nva__head">
          <View className="nva__head-icon">
            <Svg src={SPARKLE} width={22} height={22} />
          </View>
          <View>
            <Text className="mono nva__kicker">新版报告已生成</Text>
            <Text className="nva__head-title">补全检测完成</Text>
          </View>
        </View>

        <View className="nva__diff">
          <View className="nva__diff-col">
            <Text className="mono nva__diff-ver">旧版 v1</Text>
            <Text className="mono nva__diff-score nva__diff-score--old">72</Text>
            <View className="nva__diff-badge"><TierBadge tier="一般" /></View>
          </View>
          <View className="nva__diff-mid">
            <Svg src={ARROW} width={28} height={16} />
            <Text className="mono nva__diff-delta">+7 分</Text>
          </View>
          <View className="nva__diff-col">
            <Text className="mono nva__diff-ver nva__diff-ver--new">新版 v2</Text>
            <Text className="mono nva__diff-score">79</Text>
            <View className="nva__diff-badge"><TierBadge tier="良好" /></View>
          </View>
        </View>

        <View className="nva__unlocked-head">
          <MetaLabel>新增评测维度</MetaLabel>
        </View>
        <View className="nva__unlocked">
          {UNLOCKED.map((d) => (
            <Text className="mono nva__chip" key={d}>{`✓ ${d}`}</Text>
          ))}
        </View>

        <View className="nva__primary">
          <Btn variant="accent" onClick={onView}>查看新版报告 v2</Btn>
        </View>
        <LinkBtn onClick={onKeepOld}>保留旧版 v1 继续查看</LinkBtn>
      </View>
    </Sheet>
  );
}
