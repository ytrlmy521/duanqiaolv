import { useEffect, useState } from "react";
import { View } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { reportApi } from "@/api/services";
import { useOverlayStore } from "@/store/overlayStore";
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

  /**
   * 分享处理器：调用分享接口后打开 ShareSheet 弹层，附带报告摘要与评级信息。
   *
   * 执行步骤：
   * 1. 从已加载的 report 状态中派生 summary 文案与 tier 评级。
   * 2. 调用 reportApi.share(id) 获取分享链接（share_url / expires_at）。
   * 3. 将 link、summary、tier 传入 ShareSheet，通过 overlayStore 打开弹层。
   * 4. 异常时静默（由 http 拦截器处理通用错误），不产生未处理的 Promise rejection。
   */
  const onShare = async () => {
    const r = report as { label?: string; overall?: { tier?: string; score_range?: { median?: number } } } | null;
    const summary = r ? `${r.label ?? ""} · 综合评分 ${r.overall?.score_range?.median ?? "-"}` : undefined;
    const tier = r?.overall?.tier;
    try {
      const data = (await reportApi.share(id)) as { share_url?: string };
      useOverlayStore.getState().open("ShareSheet", { link: data?.share_url, summary, tier });
    } catch {
      // http 拦截器已处理通用错误提示，此处静默
    }
  };

  if (!report) {
    return <View className="report-page report-page--loading" />;
  }

  switch (report.report_type) {
    case "partial":
      return <ReportPartial assessmentId={id} report={report as never} onShare={() => void onShare()} />;
    case "unauthentic":
      return <ReportUnauthentic report={report as never} />;
    default:
      return <ReportFull assessmentId={id} report={report as never} onShare={() => void onShare()} />;
  }
}
