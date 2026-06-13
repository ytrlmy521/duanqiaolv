import { useEffect, useState } from "react";
import { View } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { reportApi } from "@/api/services";
import { ReportFull } from "@/components/report/ReportFull";
import { ReportPartial } from "@/components/report/ReportPartial";
import { ReportUnauthentic } from "@/components/report/ReportUnauthentic";
import "./index.scss";

export default function Report() {
  const id = (Taro.useRouter().params.id as string) ?? "as_1";
  const [report, setReport] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    void reportApi.get(id).then((result) => setReport(result as Record<string, unknown>));
  }, [id]);

  if (!report) {
    return <View className="report-page report-page--loading" />;
  }

  switch (report.report_type) {
    case "partial":
      return <ReportPartial assessmentId={id} report={report as never} />;
    case "unauthentic":
      return <ReportUnauthentic report={report as never} />;
    default:
      return <ReportFull assessmentId={id} report={report as never} />;
  }
}
