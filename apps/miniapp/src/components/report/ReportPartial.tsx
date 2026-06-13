import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { ScoreBar } from "@/components/ScoreBar";

interface ReportPartialProps {
  assessmentId: string;
  report: {
    report_type: "partial";
    dimensions: Array<{ label: string; status?: string; score_range?: { median: number } }>;
    completeness?: { missing_slots?: string[] };
  };
}

export function ReportPartial({ assessmentId, report }: ReportPartialProps) {
  const missingSlots = report.completeness?.missing_slots ?? [];
  return (
    <View className="report-partial">
      <View className="report-partial__lock">
        <Text>综合评分待解锁</Text>
        <Text>{`还需补齐 ${missingSlots.join(" / ") || "更多角度"}`}</Text>
        <View className="report-partial__cta" onClick={() => Taro.navigateTo({ url: `/pages/reshoot/index?id=${assessmentId}` })}>
          <Text>补拍解锁</Text>
        </View>
      </View>
      <View className="report-partial__list">
        {report.dimensions.map((dimension) => (
          <View className="report-partial__item" key={dimension.label}>
            <Text>{dimension.label}</Text>
            <ScoreBar score={dimension.score_range?.median ?? 0} />
          </View>
        ))}
      </View>
    </View>
  );
}
