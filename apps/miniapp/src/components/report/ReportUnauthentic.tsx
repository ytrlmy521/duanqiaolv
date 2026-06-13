import { View, Text } from "@tarojs/components";

export function ReportUnauthentic({
  report
}: {
  report: { consumer_message?: string; disclaimer: string };
}) {
  return (
    <View className="report-unauthentic">
      <Text>真实性存疑</Text>
      <Text>{report.consumer_message ?? "我们无法确认这是实物照片"}</Text>
      <Text>{report.disclaimer}</Text>
    </View>
  );
}
