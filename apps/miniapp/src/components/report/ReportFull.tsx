import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { ConfBadge } from "@/components/ConfBadge";
import { ScoreBar } from "@/components/ScoreBar";
import { TierBadge } from "@/components/TierBadge";

interface ReportFullProps {
  assessmentId: string;
  report: {
    overall: {
      score_range: { median: number };
      tier: string;
      confidence: "高" | "中" | "低" | "high" | "medium" | "low";
    };
    dimensions: Array<{ label: string; score_range?: { median: number }; status?: string }>;
    disclaimer: string;
  };
}

export function ReportFull({ assessmentId, report }: ReportFullProps) {
  const confidenceMap = { high: "高", medium: "中", low: "低" } as const;
  const level = confidenceMap[report.overall.confidence as "high" | "medium" | "low"] ?? report.overall.confidence;

  return (
    <View className="report-full">
      <View className="report-full__hero">
        <Text className="report-full__meta">综合评分</Text>
        <View className="report-full__score-row">
          <Text data-testid="overall-score" className="report-full__score">
            {report.overall.score_range.median}
          </Text>
          <Text>/100</Text>
        </View>
        <View className="report-full__badges">
          <TierBadge tier={report.overall.tier} size="lg" />
          <ConfBadge level={level} />
        </View>
      </View>
      <View className="report-full__list">
        {report.dimensions.map((dimension) => (
          <View className="report-full__item" key={dimension.label}>
            <Text>{dimension.label}</Text>
            {dimension.status === "abstained" ? (
              <Text>待补拍</Text>
            ) : (
              <>
                <ScoreBar score={dimension.score_range?.median ?? 0} />
                <Text>{dimension.score_range?.median ?? 0}</Text>
              </>
            )}
          </View>
        ))}
      </View>
      <View className="report-full__cta" onClick={() => Taro.navigateTo({ url: `/pages/report-detail/index?id=${assessmentId}` })}>
        <Text>查看逐项证据</Text>
      </View>
      <Text className="report-full__disclaimer">{report.disclaimer}</Text>
    </View>
  );
}
