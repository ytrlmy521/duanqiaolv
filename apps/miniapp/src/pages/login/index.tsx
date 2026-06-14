/**
 * 微信一键登录页面
 *
 * 执行步骤：
 * 1. 用户勾选用户协议复选框后激活登录按钮；
 * 2. 点击「微信一键登录」后调用 getWechatLoginCode() 获取微信临时 code；
 * 3. 将 code 传给 authApi.login() 换取 access_token / refresh_token；
 * 4. 调用 authStore.setSession 写入 token，若 migrated=true 弹出数据迁移提示；
 * 5. goBack() 返回触发登录的上层页面。
 *
 * ❌ 禁止事项：
 * - 禁止跳过协议勾选直接登录；
 * - 禁止对 ApiError 重复 toast（http 拦截器已处理）；
 * - 禁止在 loading 期间重复提交。
 */

import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useState } from "react";
import { authApi } from "@/api/services";
import { ApiError } from "@/api/http";
import { getWechatLoginCode } from "@/adapters/auth";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";
import { goBack } from "@/utils/navigation";
import "./index.scss";

export default function LoginPage() {
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const setSession = useAuthStore((s) => s.setSession);
  const overlay = useOverlayStore();

  const handleWechatLogin = async () => {
    if (!agreed) {
      Taro.showToast({ title: "请先同意用户协议", icon: "none" });
      return;
    }
    if (loading) return;
    setLoading(true);
    try {
      const code = await getWechatLoginCode();
      const tp = await authApi.login(code);
      setSession({
        accessToken: tp.access_token,
        refreshToken: tp.refresh_token,
        subjectType: tp.subject_type
      });
      if (tp.migrated) {
        overlay.open("DataMigration");
      }
      goBack();
    } catch (err) {
      if (!(err instanceof ApiError)) {
        Taro.showToast({ title: "登录失败，请重试", icon: "none" });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className="login">
      <Text className="login__title">登录窗鉴</Text>
      <Text className="login__subtitle">登录后可跨设备同步评测记录</Text>
      <View className="login__agreement">
        <View
          onClick={() => setAgreed(!agreed)}
          style={{
            width: 32,
            height: 32,
            border: "2rpx solid #ccc",
            borderRadius: "4rpx",
            background: agreed ? "#1a73e8" : "#fff"
          }}
        />
        <Text>我已阅读并同意《用户协议》和《隐私政策》</Text>
      </View>
      <View
        className="login__wechat-btn"
        onClick={handleWechatLogin}
      >
        <Text>{loading ? "登录中..." : "微信一键登录"}</Text>
      </View>
    </View>
  );
}
