import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";
import { TabBar } from "@/components/TabBar";
import "./index.scss";

/**
 * 「我的」页面（设计稿 Screen10）：登录态、配额展示、购买入口。
 *
 * 执行步骤：
 * 1. 从 authStore 读取登录态、subjectType 与配额字段；
 * 2. 未登录时展示「登录 / 注册 →」CTA，点击跳转 /pages/login/index；
 * 3. 已登录时展示用户身份；
 * 4. 配额卡展示 freeRemaining / paidBalance 并提供购买按钮；
 * 5. 购买按钮点击调用 overlayStore.open("PurchasePackage")。
 *
 * ❌ 禁止事项：禁止在此页面发起任何网络请求；禁止在 onClick 中直接 mutate state。
 */
export default function ProfilePage() {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const subjectType = useAuthStore((s) => s.subjectType);
  const freeRemaining = useAuthStore((s) => s.freeRemaining);
  const paidBalance = useAuthStore((s) => s.paidBalance);
  const overlay = useOverlayStore();

  const goToLogin = () => {
    void Taro.navigateTo({ url: "/pages/login/index" });
  };

  const handleBuyQuota = () => {
    overlay.open("PurchasePackage");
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

      <View className="profile__settings">
        <View className="profile__setting-item">
          <Text>隐私政策</Text>
          <Text>›</Text>
        </View>
      </View>

      <TabBar active="profile" />
    </View>
  );
}
