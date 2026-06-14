import { View, Text } from "@tarojs/components";
import { Svg } from "@/components/Svg";
import { closeX } from "@/components/icons";
import { circleCheck, circleX, bigBan, retry as retrySolid } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./QualityReject.scss";

const REJECT_WINDOW = `
<svg xmlns="http://www.w3.org/2000/svg" width="220" height="200" viewBox="0 0 220 200" fill="none">
  <rect x="20" y="15" width="180" height="170" rx="4" stroke="white" stroke-width="8" fill="none"/>
  <line x1="110" y1="15" x2="110" y2="185" stroke="white" stroke-width="5"/>
  <line x1="20" y1="100" x2="200" y2="100" stroke="white" stroke-width="5"/>
</svg>`;

const CHECKS = [
  { label: "清晰度", val: "0.12", threshold: "≥ 0.40", pass: false },
  { label: "曝光指数", val: "0.88", threshold: "0.3–1.7", pass: true },
  { label: "窗框完整度", val: "43%", threshold: "≥ 80%", pass: false }
];

/**
 * 图片质检打回（设计稿 Screen_QualityReject）：单张被拒，全屏暗色。
 * 顶部受检图位、红框驳回预览、底部质检指标表与「重新拍摄」CTA。
 */
export function QualityReject({ onRetry, onViewGuide }: { onRetry?: () => void; onViewGuide?: () => void }) {
  return (
    <View className="qreject">
      <View className="qreject__statusbar">
        <Text className="mono qreject__time">9:41</Text>
      </View>
      <View className="qreject__top">
        <Svg src={closeX("#fff")} width={24} height={24} />
        <View className="qreject__top-center">
          <Text className="qreject__top-title">整窗正面</Text>
          <Text className="mono qreject__top-sub">OVERALL · 1 / 6</Text>
        </View>
        <View className="qreject__top-spacer" />
      </View>

      <View className="qreject__view">
        <View className="qreject__view-bg">
          <Svg src={REJECT_WINDOW} width={220} height={200} mode="aspectFit" className="qreject__view-window" />
        </View>
        <View className="qreject__view-frame" />
        <View className="qreject__view-x">
          <View className="qreject__view-x-circle">
            <Svg src={bigBan(C.red, 30)} width={30} height={30} />
          </View>
        </View>
      </View>

      <View className="qreject__card">
        <View className="qreject__card-head">
          <View className="qreject__dot" />
          <Text className="qreject__card-title">图片质检未通过</Text>
        </View>
        <View className="qreject__table">
          {CHECKS.map((c, i) => (
            <View className={i < CHECKS.length - 1 ? "qreject__row qreject__row--div" : "qreject__row"} key={c.label}>
              <Text className="qreject__row-label">{c.label}</Text>
              <Text className="mono qreject__row-val" style={{ color: c.pass ? C.green : C.red }}>{c.val}</Text>
              <Text className="mono qreject__row-th">{`阈值 ${c.threshold}`}</Text>
              <Svg src={c.pass ? circleCheck(C.green) : circleX(C.red)} width={14} height={14} />
            </View>
          ))}
        </View>
        <View className="qreject__actions">
          <View className="qreject__ghost" onClick={onViewGuide}>
            <Text className="qreject__ghost-text">查看拍摄要求</Text>
          </View>
          <View className="qreject__cta" onClick={onRetry}>
            <Svg src={retrySolid("#fff")} width={17} height={17} />
            <Text className="qreject__cta-text">重新拍摄</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
