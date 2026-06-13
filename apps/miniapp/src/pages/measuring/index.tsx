import { useEffect } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useAssessmentPolling } from "@/hooks/useAssessmentPolling";
import "./index.scss";

export default function Measuring() {
  const assessmentId = useAssessmentStore((state) => state.assessmentId) ?? "pending";
  const polling = useAssessmentPolling(assessmentId);

  useEffect(() => {
    if (polling.resultReady) {
      Taro.redirectTo({ url: `/pages/report/index?id=${assessmentId}` });
    }
  }, [assessmentId, polling.resultReady]);

  return (
    <View className="measuring">
      <Text className="measuring__title">测量分析中</Text>
      <Text className="measuring__eta">预计剩余 00:12</Text>
      <View className="measuring__progress">
        <View className="measuring__progress-fill" style={{ width: `${polling.progress}%` }} />
      </View>
      <Text>{`${polling.progress}%`}</Text>
      <View className="measuring__chips">
        {polling.dimensions.map((dimension) => (
          <Text key={dimension.label}>{dimension.label}</Text>
        ))}
      </View>
    </View>
  );
}
