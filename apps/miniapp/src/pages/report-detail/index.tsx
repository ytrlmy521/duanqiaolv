import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { reportApi } from "@/api/services";
import { EvidenceImage } from "@/components/report/EvidenceImage";
import "./index.scss";

export default function ReportDetail() {
  const id = (Taro.useRouter().params.id as string) ?? "as_1";
  const [report, setReport] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    void reportApi.get(id, "full").then((result) => setReport(result as Record<string, unknown>));
  }, [id]);

  const dimensions = (report?.dimensions as Array<Record<string, unknown>> | undefined) ?? [];

  return (
    <View className="report-detail">
      {dimensions.map((dimension) => (
        <View className="report-detail__card" key={String(dimension.label)}>
          <Text>{String(dimension.label)}</Text>
          {(dimension.evidence_boxes as Array<{ bbox: number[]; note: string }> | undefined)?.map((box, index) => (
            <EvidenceImage
              key={`${String(dimension.label)}-${index}`}
              imageLabel={String(dimension.code ?? dimension.label)}
              box={box}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
