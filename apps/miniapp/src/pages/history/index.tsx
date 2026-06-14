import { useCallback, useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { historyApi } from "@/api/services";
import { useOverlayStore } from "@/store/overlayStore";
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
 * 每张卡新增「更多」按钮（data-testid="more-btn-{id}"），点击打开重命名/删除操作；
 * 卡片主体点击（data-testid="card-body-{id}"）导航至报告页，两者独立不互相触发。
 */
export default function History() {
  const [activeTier, setActiveTier] = useState<string>("全部");
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    void historyApi.stats().then((result) => setStats(result as Record<string, unknown>));
  }, []);

  const loadList = useCallback((tier: string) => {
    void historyApi.list(tier === "全部" ? undefined : tier).then((result) =>
      setItems(((result as { items?: Array<Record<string, unknown>> }).items ?? []) as Array<Record<string, unknown>>)
    );
  }, []);

  useEffect(() => {
    loadList(activeTier);
  }, [activeTier, loadList]);

  const summary: Array<[string, string, string]> = [
    [String(stats?.total ?? 0), "已检测窗户", "次"],
    [String(stats?.avg_score ?? "-"), "平均评分", "分"],
    [String(stats?.pending_reshoot ?? 0), "待补拍", "项"]
  ];

  /**
   * 打开重命名弹层，保存后刷新列表。
   *
   * 执行步骤：
   * 1. 通过 overlayStore.open 打开 RenameRecord，传入当前名称与 onSave 回调。
   * 2. onSave 调用 historyApi.rename 更新名称。
   * 3. 关闭弹层并重新拉取列表。
   */
  const openRename = (id: string, label: string) => {
    useOverlayStore.getState().open("RenameRecord", {
      current: label,
      onSave: async (name: string) => {
        try {
          await historyApi.rename(id, name);
          useOverlayStore.getState().close();
          loadList(activeTier);
        } catch {
          // http 拦截器已处理通用错误提示
        }
      },
      onCancel: () => useOverlayStore.getState().close()
    });
  };

  /**
   * 打开删除确认弹层，确认后删除记录并打开隐私清理提示。
   *
   * 执行步骤：
   * 1. 通过 overlayStore.open 打开 DeleteConfirm，传入 onConfirm 回调。
   * 2. onConfirm 调用 historyApi.remove 删除记录。
   * 3. 关闭 DeleteConfirm 弹层，刷新列表，再打开 DeletePrivacy。
   */
  const openDelete = (id: string, item: Record<string, unknown>) => {
    const score = String(pick(item, ["score", "overall_score"], "-"));
    const tier = String(item.tier ?? "良好");
    const label = String(item.label ?? "");
    const date = String(pick(item, ["date", "created_at", "assessed_at"], ""));
    const imgs = String(pick(item, ["imgs", "image_count", "images"], 0));
    const meta = `${date} · ${imgs} 张图`;

    useOverlayStore.getState().open("DeleteConfirm", {
      score,
      tier,
      name: label,
      meta,
      onConfirm: async () => {
        try {
          await historyApi.remove(id);
          useOverlayStore.getState().close();
          loadList(activeTier);
          useOverlayStore.getState().open("DeletePrivacy", {
            onBack: () => useOverlayStore.getState().close()
          });
        } catch {
          // http 拦截器已处理通用错误提示
        }
      },
      onCancel: () => useOverlayStore.getState().close()
    });
  };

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
          const id = String(item.assessment_id);
          const tier = String(item.tier ?? "良好");
          const tc = TIER_COLORS[tier] ?? TIER_COLORS["良好"];
          const score = String(pick(item, ["score", "overall_score"], "-"));
          const date = String(pick(item, ["date", "created_at", "assessed_at"], ""));
          const imgs = String(pick(item, ["imgs", "image_count", "images"], 0));
          const label = String(item.label);
          return (
            <View className="history-page__item" key={id}>
              {/* 卡片主体：点击导航到报告。与更多按钮平级，不嵌套，避免冒泡互扰 */}
              <View
                className="history-page__item-card"
                data-testid={`card-body-${id}`}
                onClick={() => Taro.navigateTo({ url: `/pages/report/index?id=${id}` })}
              >
                <View className="history-page__score" style={{ background: tc.bg }}>
                  <Text className="mono history-page__score-num" style={{ color: tc.text }}>{score}</Text>
                  <Text className="history-page__score-tier" style={{ color: tc.sub }}>{tier}</Text>
                </View>
                <View className="history-page__item-body">
                  <Text className="history-page__item-name">{label}</Text>
                  <View className="history-page__item-meta">
                    <Text className="mono history-page__item-date">{date}</Text>
                    <View className="history-page__item-dot" />
                    <Text className="mono history-page__item-imgs">{`${imgs} 图`}</Text>
                  </View>
                </View>
                <Svg src={chevronRight(C.text4)} width={7} height={12} />
              </View>

              {/* 更多操作区：独立于卡片主体，点击不触发导航 */}
              <View className="history-page__item-actions">
                <Text
                  className="history-page__action-btn history-page__action-btn--rename"
                  data-testid={`more-rename-${id}`}
                  onClick={() => openRename(id, label)}
                >
                  重命名
                </Text>
                <Text
                  className="history-page__action-btn history-page__action-btn--delete"
                  data-testid={`more-delete-${id}`}
                  onClick={() => openDelete(id, item)}
                >
                  删除
                </Text>
                {/* 聚合「更多」入口：点击打开重命名弹层（主要操作） */}
                <Text
                  className="history-page__action-btn history-page__action-btn--more"
                  data-testid={`more-btn-${id}`}
                  onClick={() => openRename(id, label)}
                >
                  更多
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <TabBar active="history" />
    </View>
  );
}
