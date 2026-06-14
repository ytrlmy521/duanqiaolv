import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { ConfBadge } from "@/components/ConfBadge";
import { ScoreBar } from "@/components/ScoreBar";
import { TierBadge } from "@/components/TierBadge";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { TabBar } from "@/components/TabBar";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { share, chevronRight } from "@/components/icons";
import { C, gradeHex } from "@/styles/palette";
import "./ReportFull.scss";

interface ReportFullProps {
  assessmentId: string;
  report: {
    label?: string;
    overall: {
      score_range: { min?: number; median: number; max?: number };
      tier: string;
      confidence: "高" | "中" | "低" | "high" | "medium" | "low";
    };
    dimensions: Array<{ label: string; score_range?: { median: number }; status?: string }>;
    disclaimer: string;
  };
  /** 点击分享按钮的回调，由 report 页面注入。 */
  onShare?: () => void;
}

const CONF_MAP = { high: "高", medium: "中", low: "低" } as const;

// 精度刻度条四段（较差/一般/良好/卓越）的占比与刻度标签
const SCALE_SEGMENTS = [
  { w: "50%", bg: "#F0C9C9" },
  { w: "19%", bg: "#F6E0B8" },
  { w: "15%", bg: "#BFD6FB" },
  { w: "16%", bg: "#C5CAD2" }
];
const SCALE_MARKS = [
  ["0", "较差"],
  ["50", "一般"],
  ["70", "良好"],
  ["85", "卓越"]
];

export function ReportFull({ assessmentId, report, onShare }: ReportFullProps) {
  const level = (CONF_MAP[report.overall.confidence as "high" | "medium" | "low"] ??
    report.overall.confidence) as "高" | "中" | "低";
  const score = report.overall.score_range.median;
  const { min, max } = report.overall.score_range;
  const measured = report.dimensions.filter((d) => d.status !== "abstained").length;
  const abstained = report.dimensions.filter((d) => d.status === "abstained").length;

  const auxParts: string[] = [];
  if (min !== undefined && max !== undefined) auxParts.push(`评分区间 ${min}–${max}`);
  auxParts.push(`${measured} 项已测`);
  if (abstained > 0) auxParts.push(`${abstained} 项待补`);

  return (
    <View className="report-full">
      <StatusBar />
      <NavBar
        title="检测报告"
        sub={report.label}
        back
        right={
          <View data-testid="share-btn" onClick={onShare}>
            <Svg src={share(C.ink)} width={20} height={20} />
          </View>
        }
      />

      <View className="report-full__hero">
        <View className="report-full__hero-top">
          <View>
            <MetaLabel>综合评分</MetaLabel>
            <View className="report-full__score-row">
              <Text data-testid="overall-score" className="mono report-full__score">
                {score}
              </Text>
              <Text className="mono report-full__score-total">/100</Text>
            </View>
          </View>
          <View className="report-full__badges">
            <TierBadge tier={report.overall.tier} size="lg" />
            <View className="report-full__conf">
              <ConfBadge level={level} />
            </View>
          </View>
        </View>

        <View className="report-full__scale">
          <View className="report-full__scale-bar">
            {SCALE_SEGMENTS.map((seg, i) => (
              <View key={i} className="report-full__scale-seg" style={{ width: seg.w, background: seg.bg }} />
            ))}
            <View className="report-full__scale-marker" style={{ left: `${score}%` }} />
          </View>
          <View className="report-full__scale-marks">
            {SCALE_MARKS.map(([v, t]) => (
              <Text key={v} className="mono report-full__scale-mark">{`${v} ${t}`}</Text>
            ))}
            <Text className="mono report-full__scale-mark">100</Text>
          </View>
        </View>

        <View className="report-full__conclusion">
          <View className="report-full__conclusion-bar" />
          <View className="report-full__conclusion-body">
            <Text className="report-full__conclusion-text">{report.disclaimer}</Text>
            <Text className="mono report-full__conclusion-aux">{auxParts.join(" · ")}</Text>
          </View>
        </View>
      </View>

      <View className="report-full__dims">
        <View className="report-full__dims-head">
          <MetaLabel>分项明细</MetaLabel>
          <Text className="mono report-full__legend">绿 ≥80 · 黄 60–79 · 红 &lt;60</Text>
        </View>
        <View className="report-full__list">
          {report.dimensions.map((dimension) => {
            const abstain = dimension.status === "abstained";
            const median = dimension.score_range?.median ?? 0;
            return (
              <View className="report-full__item" key={dimension.label}>
                <Text className="report-full__item-label">{dimension.label}</Text>
                {abstain ? (
                  <View className="report-full__item-abstain">
                    <View className="report-full__item-dashed" />
                    <Text className="mono report-full__item-pend">待补拍</Text>
                  </View>
                ) : (
                  <>
                    <ScoreBar score={median} />
                    <Text className="mono report-full__item-score" style={{ color: gradeHex(median) }}>
                      {median}
                    </Text>
                  </>
                )}
                <Svg src={chevronRight(C.text4)} width={6} height={11} />
              </View>
            );
          })}
        </View>

        <View
          className="report-full__cta"
          onClick={() => Taro.navigateTo({ url: `/pages/report-detail/index?id=${assessmentId}` })}
        >
          <Text className="report-full__cta-text">查看逐项证据</Text>
          <Svg src={chevronRight("#fff")} width={7} height={13} />
        </View>
      </View>

      <TabBar active="scan" />
    </View>
  );
}
