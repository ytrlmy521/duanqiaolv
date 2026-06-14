import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { reportApi } from "@/api/services";
import { EvidenceImage } from "@/components/report/EvidenceImage";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { MetaLabel } from "@/components/MetaLabel";
import { ScoreBar } from "@/components/ScoreBar";
import { ConfBadge } from "@/components/ConfBadge";
import { Svg } from "@/components/Svg";
import { warning, cameraSmall } from "@/components/icons";
import { C, gradeHex } from "@/styles/palette";
import "./index.scss";

const CONF_MAP: Record<string, "高" | "中" | "低"> = {
  high: "高",
  medium: "中",
  low: "低",
  高: "高",
  中: "中",
  低: "低"
};

interface MeasurementRow {
  label: string;
  value: string;
  benchmark?: string | null;
  impact?: string | null;
}

interface Dimension {
  dimension?: string;
  code?: string;
  label: string;
  status?: string;
  score_range?: { median: number };
  confidence?: string;
  evidence_boxes?: Array<{ bbox: number[]; note: string }>;
  measurement_rows?: MeasurementRow[];
  conclusion?: string;
  abstain_reason?: string;
}

function ScoredCard({ d }: { d: Dimension }) {
  const code = d.dimension ?? d.code ?? "";
  const median = d.score_range?.median ?? 0;
  const gc = gradeHex(median);
  const level = CONF_MAP[d.confidence ?? ""] ?? "中";
  const box = d.evidence_boxes?.[0];
  return (
    <View className="rd__card">
      <View className="rd__card-head">
        <View className="rd__card-title">
          <Text className="mono rd__card-code">{code}</Text>
          <Text className="rd__card-label">{d.label}</Text>
        </View>
        <View className="rd__card-score">
          <Text className="mono rd__card-score-num" style={{ color: gc }}>
            {median}
          </Text>
          <Text className="mono rd__card-score-total">/100</Text>
        </View>
      </View>

      <View className="rd__card-bar">
        <ScoreBar score={median} />
        <ConfBadge level={level} />
      </View>

      {box ? <EvidenceImage imageLabel={code || d.label} box={box} /> : null}

      {d.measurement_rows && d.measurement_rows.length > 0 ? (
        <View className="rd__metrics">
          {d.measurement_rows.map((m) => (
            <View className="rd__metric" key={m.label}>
              <Text className="mono rd__metric-label">{m.label}</Text>
              <Text className="mono rd__metric-value">{m.value}</Text>
              {m.benchmark ? <Text className="mono rd__metric-bench">{`标准 ${m.benchmark}`}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}

      {d.conclusion ? (
        <View className="rd__conclusion">
          <View className="rd__conclusion-bar" style={{ background: gc }} />
          <Text className="rd__conclusion-text">{d.conclusion}</Text>
        </View>
      ) : null}
    </View>
  );
}

function AbstainCard({ d }: { d: Dimension }) {
  const code = d.dimension ?? d.code ?? "";
  return (
    <View className="rd__abstain">
      <View className="rd__abstain-head">
        <Text className="mono rd__card-code">{code}</Text>
        <Text className="rd__abstain-label">{d.label}</Text>
        <Text className="mono rd__abstain-tag">待补拍</Text>
      </View>
      <View className="rd__abstain-body">
        <View className="rd__abstain-icon">
          <Svg src={warning(C.amber)} width={20} height={20} />
        </View>
        <Text className="rd__abstain-reason">{d.abstain_reason}</Text>
      </View>
      <View className="rd__abstain-cta">
        <Svg src={cameraSmall("#fff")} width={16} height={16} />
        <Text className="rd__abstain-cta-text">{`补拍${d.label}解锁评分`}</Text>
      </View>
    </View>
  );
}

const VISIBLE_COUNT = 3;

export default function ReportDetail() {
  const id = (Taro.useRouter().params.id as string) ?? "as_1";
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    void reportApi.get(id, "full").then((result) => setReport(result as Record<string, unknown>));
  }, [id]);

  const dimensions = (report?.dimensions as Dimension[] | undefined) ?? [];
  const measured = dimensions.filter((d) => d.status !== "abstained").length;
  const abstained = dimensions.filter((d) => d.status === "abstained").length;
  const shown = expanded ? dimensions : dimensions.slice(0, VISIBLE_COUNT);
  const collapsed = dimensions.length - shown.length;

  return (
    <View className="rd">
      <StatusBar />
      <NavBar title="逐项证据" sub={`9 维度 · ${measured} 项已测 · ${abstained} 项待补`} back />
      <View className="rd__intro">
        <MetaLabel tick>每项给出测量值与证据位置</MetaLabel>
      </View>
      <View className="rd__list">
        {shown.map((dimension) =>
          dimension.status === "abstained" ? (
            <AbstainCard key={dimension.label} d={dimension} />
          ) : (
            <ScoredCard key={dimension.label} d={dimension} />
          )
        )}
        {collapsed > 0 ? (
          <View className="rd__more" onClick={() => setExpanded(true)}>
            <Text className="rd__more-text">{`展开其余 ${collapsed} 个维度`}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
