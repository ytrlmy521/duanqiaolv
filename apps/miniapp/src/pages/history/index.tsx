import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { historyApi } from "@/api/services";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { TabBar } from "@/components/TabBar";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { search, chevronRight } from "@/components/icons";
import { C, TIER_COLORS } from "@/styles/palette";
import "./index.scss";

const TIERS = ["全部", "卓越", "良好", "一般", "较差"];

/** 安全读取记录字段（后端字段名可能为 score / image_count 等）。 */
function pick(item: Record<string, unknown>, keys: string[], fallback: unknown): unknown {
  for (const key of keys) {
    if (item[key] !== undefined && item[key] !== null) return item[key];
  }
  return fallback;
}

/**
 * 检测记录（设计稿 Screen7）：聚合摘要条 + 等级筛选 + 记录卡列表。
 *
 * 还原要点：三栏统计、等级筛选芯片（选中态石墨底）、记录卡左侧 tier 实心分数方块、
 * 日期·图数元信息、尾部 chevron。historyApi 拉取与按等级过滤逻辑保持不变。
 */
export default function History() {
  const [activeTier, setActiveTier] = useState<string>("全部");
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    void historyApi.stats().then((result) => setStats(result as Record<string, unknown>));
  }, []);

  useEffect(() => {
    void historyApi.list(activeTier === "全部" ? undefined : activeTier).then((result) =>
      setItems(((result as { items?: Array<Record<string, unknown>> }).items ?? []) as Array<Record<string, unknown>>)
    );
  }, [activeTier]);

  const summary: Array<[string, string, string]> = [
    [String(stats?.total ?? 0), "已检测窗户", "次"],
    [String(stats?.avg_score ?? "-"), "平均评分", "分"],
    [String(stats?.pending_reshoot ?? 0), "待补拍", "项"]
  ];

  return (
    <View className="history-page">
      <StatusBar />
      <NavBar title="检测记录" right={<Svg src={search(C.ink)} width={19} height={19} />} />

      <View className="history-page__stats">
        {summary.map(([num, label, unit], i) => (
          <View className="history-page__stat" key={label}>
            {i > 0 ? <View className="history-page__stat-div" /> : null}
            <View className="history-page__stat-body">
              <View className="history-page__stat-num-row">
                <Text className="mono history-page__stat-num">{num}</Text>
                <Text className="mono history-page__stat-unit">{unit}</Text>
              </View>
              <Text className="history-page__stat-label">{label}</Text>
            </View>
          </View>
        ))}
      </View>

      <View className="history-page__filters">
        {TIERS.map((tier) => (
          <Text
            className={tier === activeTier ? "history-page__filter history-page__filter--active" : "history-page__filter"}
            key={tier}
            onClick={() => setActiveTier(tier)}
          >
            {tier}
          </Text>
        ))}
      </View>

      <View className="history-page__list">
        <View className="history-page__list-head">
          <MetaLabel>{`共 ${items.length} 条记录`}</MetaLabel>
        </View>
        {items.map((item) => {
          const tier = String(item.tier ?? "良好");
          const tc = TIER_COLORS[tier] ?? TIER_COLORS["良好"];
          const score = String(pick(item, ["score", "overall_score"], "-"));
          const date = String(pick(item, ["date", "created_at", "assessed_at"], ""));
          const imgs = String(pick(item, ["imgs", "image_count", "images"], 0));
          return (
            <View
              className="history-page__item"
              key={String(item.assessment_id)}
              onClick={() => Taro.navigateTo({ url: `/pages/report/index?id=${String(item.assessment_id)}` })}
            >
              <View className="history-page__score" style={{ background: tc.bg }}>
                <Text className="mono history-page__score-num" style={{ color: tc.text }}>{score}</Text>
                <Text className="history-page__score-tier" style={{ color: tc.sub }}>{tier}</Text>
              </View>
              <View className="history-page__item-body">
                <Text className="history-page__item-name">{String(item.label)}</Text>
                <View className="history-page__item-meta">
                  <Text className="mono history-page__item-date">{date}</Text>
                  <View className="history-page__item-dot" />
                  <Text className="mono history-page__item-imgs">{`${imgs} 图`}</Text>
                </View>
              </View>
              <Svg src={chevronRight(C.text4)} width={7} height={12} />
            </View>
          );
        })}
      </View>

      <TabBar active="history" />
    </View>
  );
}
