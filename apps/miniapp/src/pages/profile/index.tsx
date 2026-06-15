import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import type { WalletTransaction } from "@/api/types";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";
import { TabBar } from "@/components/TabBar";
import { loadWalletTransactions, openPurchaseFlow } from "@/services/billingFlow";
import "./index.scss";

/**
 * 「我的」页面（设计稿 Screen10）：登录态、配额展示、购买入口。
 *
 * 执行步骤：
 * 1. 从 authStore 读取登录态、subjectType 与配额字段；
 * 2. 未登录时展示「登录 / 注册 →」CTA，点击跳转 /pages/login/index；
 * 3. 已登录时展示用户身份；
 * 4. 通过 billingFlow 读取余额流水，作为最近付费记录展示；
 * 5. 配额卡展示 freeRemaining / paidBalance 并提供购买按钮；
 * 6. 游客入口打开 GuestLimits，购买按钮走共享 billingFlow。
 *
 * ❌ 禁止事项：禁止在此页面发起任何网络请求；禁止在 onClick 中直接 mutate state。
 */
export default function ProfilePage() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const subjectType = useAuthStore((s) => s.subjectType);
  const freeRemaining = useAuthStore((s) => s.freeRemaining);
  const paidBalance = useAuthStore((s) => s.paidBalance);
  const overlay = useOverlayStore();
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);

  useEffect(() => {
    let active = true;
    void loadWalletTransactions()
      .then((items) => {
        if (active) setTransactions(items);
      })
      .catch(() => {
        if (active) setTransactions([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const goToLogin = () => {
    void Taro.navigateTo({ url: "/pages/login/index" });
  };

  const handleBuyQuota = () => {
    if (subjectType !== "user") {
      overlay.open("GuestLimits", { onLogin: goToLogin });
      return;
    }
    void openPurchaseFlow();
  };

  const openGuestLimits = () => {
    overlay.open("GuestLimits", { onLogin: goToLogin });
  };

  const formatTransaction = (transaction: WalletTransaction) => {
    const sign = transaction.amount >= 0 ? "+" : "";
    const labelMap: Record<WalletTransaction["type"], string> = {
      consume: "消费",
      purchase: "购买",
      refund: "退款",
      reserve: "预留",
      release: "释放"
    };
    return `${labelMap[transaction.type]} ${sign}${transaction.amount}`;
  };

  return (
    <View className="profile">
      <View className="profile__header">
        <View className="profile__avatar-section">
          {isLoggedIn ? (
            <Text className="profile__user-name">
              {subjectType === "user" ? "已登录" : "设备账号"}
            </Text>
          ) : (
            <Text className="profile__login-cta" onClick={goToLogin}>
              登录 / 注册 →
            </Text>
          )}
        </View>
      </View>

      <View className="profile__quota-card">
        <Text className="profile__quota-title">剩余评测次数</Text>
        <View className="profile__quota-numbers">
          <View className="profile__quota-item">
            <Text className="profile__quota-value">{freeRemaining}</Text>
            <Text className="profile__quota-label">免费次数</Text>
          </View>
          <View className="profile__quota-item">
            <Text className="profile__quota-value">{paidBalance}</Text>
            <Text className="profile__quota-label">付费次数</Text>
          </View>
        </View>
        <View className="profile__buy-btn" onClick={handleBuyQuota}>
          <Text>购买次数包</Text>
        </View>
      </View>

      <View className="profile__section">
        <View className="profile__section-head">
          <Text className="profile__section-title">余额流水</Text>
        </View>
        {transactions.length > 0 ? (
          transactions.slice(0, 3).map((transaction) => (
            <View className="profile__txn" key={transaction.txn_id}>
              <Text className="profile__txn-title">{formatTransaction(transaction)}</Text>
              <Text className="profile__txn-time">{transaction.created_at.slice(0, 10)}</Text>
            </View>
          ))
        ) : (
          <View className="profile__txn profile__txn--empty">
            <Text className="profile__txn-title">暂无付费流水</Text>
          </View>
        )}
      </View>

      <View className="profile__settings">
        {subjectType !== "user" ? (
          <View className="profile__setting-item" onClick={openGuestLimits}>
            <Text>游客权益说明</Text>
            <Text>›</Text>
          </View>
        ) : null}
        <View className="profile__setting-item">
          <Text>隐私政策</Text>
          <Text>›</Text>
        </View>
      </View>

      <TabBar active="profile" />
    </View>
  );
}
