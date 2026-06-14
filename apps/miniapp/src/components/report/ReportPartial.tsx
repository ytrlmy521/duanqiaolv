import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { ScoreBar } from "@/components/ScoreBar";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { TabBar } from "@/components/TabBar";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { share, lock, chevronRight } from "@/components/icons";
import { C, gradeHex } from "@/styles/palette";
import "./ReportPartial.scss";

/** 补拍角度 → 其可解锁维度（用于「待补拍维度」列表展示）。 */
const SLOT_DIMENSIONS: Record<string, string[]> = {
  OVERALL: ["整体比例", "型材诚意"],
  CORNER: ["拼角工艺"],
  HARDWARE: ["五金品质"],
  SECTION: ["型材壁厚", "隔热条材质"],
  DRAINAGE: ["排水设计"],
  SEAL: ["密封胶条"]
};

interface ReportPartialProps {
  assessmentId: string;
  report: {
    report_type: "partial";
    label?: string;
    dimensions: Array<{ label: string; status?: string; score_range?: { median: number } }>;
    completeness?: { missing_slots?: string[] };
  };
  /** 点击分享按钮的回调，由 report 页面注入。 */
  onShare?: () => void;
}

/**
 * 局部评测报告（设计稿 Screen5b · 无总分锁定态）。
 *
 * 还原要点：综合评分以「锁」呈现待解锁、解释三必拍方可出总分；墨色补拍 CTA
 * 跳转补全页；已评测维度列表（ScoreBar + 等级色分数）；待补拍维度列表（虚线 +
 * 待解锁徽标）。核心铁律：仅展示有证据的维度评分，其余诚实标记待补拍。
 */
export function ReportPartial({ assessmentId, report, onShare }: ReportPartialProps) {
  const missingSlots = report.completeness?.missing_slots ?? [];
  const evaluated = report.dimensions;
  const lockedDims = Array.from(new Set(missingSlots.flatMap((slot) => SLOT_DIMENSIONS[slot] ?? [slot])));

  const goReshoot = () => Taro.navigateTo({ url: `/pages/reshoot/index?id=${assessmentId}` });

  return (
    <View className="report-partial">
      <StatusBar />
      <NavBar
        title="局部评测报告"
        sub={report.label ?? `${evaluated.length} 项已测 · 待解锁总分`}
        back
        right={
          <View data-testid="share-btn" onClick={onShare}>
            <Svg src={share(C.ink)} width={20} height={20} />
          </View>
        }
      />

      <View className="report-partial__hero">
        <MetaLabel>综合评分</MetaLabel>
        <View className="report-partial__lock-row">
          <View className="report-partial__lock-box">
            <Svg src={lock(C.text3)} width={22} height={22} />
            <Text className="mono report-partial__lock-tag">待解锁</Text>
          </View>
          <View className="report-partial__lock-copy">
            <Text className="report-partial__lock-title">综合评分待解锁</Text>
            <Text className="report-partial__lock-desc">整窗 + 拼角 + 五金三个角度齐全后，方可给出综合总分</Text>
          </View>
        </View>

        <View className="report-partial__unlock" onClick={goReshoot}>
          <View className="report-partial__unlock-body">
            <Text className="report-partial__unlock-title">{`补拍 ${missingSlots.length || 3} 个角度解锁综合评分`}</Text>
            <Text className="mono report-partial__unlock-sub">{missingSlots.join(" · ") || "整窗正面 · 拼角特写 · 执手五金"}</Text>
          </View>
          <View className="report-partial__unlock-arrow">
            <Svg src={chevronRight("#fff")} width={7} height={13} />
          </View>
        </View>
      </View>

      <View className="report-partial__section">
        <View className="report-partial__section-head">
          <MetaLabel>{`已评测 ${evaluated.length} 项`}</MetaLabel>
          <Text className="mono report-partial__legend">绿 ≥80 · 黄 60–79 · 红 &lt;60</Text>
        </View>
        <View className="report-partial__list">
          {evaluated.map((dimension) => {
            const median = dimension.score_range?.median ?? 0;
            return (
              <View className="report-partial__item" key={dimension.label}>
                <Text className="report-partial__item-label">{dimension.label}</Text>
                <ScoreBar score={median} />
                <Text className="mono report-partial__item-score" style={{ color: gradeHex(median) }}>{median}</Text>
                <Svg src={chevronRight(C.text4)} width={6} height={11} />
              </View>
            );
          })}
        </View>
      </View>

      {lockedDims.length > 0 ? (
        <View className="report-partial__section">
          <View className="report-partial__section-head">
            <MetaLabel>{`待补拍维度（${lockedDims.length} 项）`}</MetaLabel>
          </View>
          <View className="report-partial__list">
            {lockedDims.map((dimension) => (
              <View className="report-partial__locked" key={dimension}>
                <Text className="report-partial__locked-label">{dimension}</Text>
                <View className="report-partial__locked-bar" />
                <View className="report-partial__locked-tag">
                  <Svg src={lock(C.text4, 1.4)} width={10} height={11} />
                  <Text className="mono report-partial__locked-tag-text">待解锁</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      <TabBar active="scan" />
    </View>
  );
}
