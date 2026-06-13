import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import { historyApi } from "@/api/services";
import { TierBadge } from "@/components/TierBadge";
import "./index.scss";

const TIERS = ["全部", "卓越", "良好", "一般", "较差"];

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

  return (
    <View className="history-page">
      <View className="history-page__stats">
        <Text>{String(stats?.total ?? 0)}</Text>
        <Text>{String(stats?.avg_score ?? "-")}</Text>
        <Text>{String(stats?.pending_reshoot ?? 0)}</Text>
      </View>
      <View className="history-page__filters">
        {TIERS.map((tier) => (
          <Text className={tier === activeTier ? "history-page__filter history-page__filter--active" : "history-page__filter"} key={tier} onClick={() => setActiveTier(tier)}>
            {tier}
          </Text>
        ))}
      </View>
      <View className="history-page__list">
        {items.map((item) => (
          <View className="history-page__item" key={String(item.assessment_id)}>
            <Text>{String(item.label)}</Text>
            {item.tier ? <TierBadge tier={String(item.tier)} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}
