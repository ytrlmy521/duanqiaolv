import { PropsWithChildren } from "react";
import Taro from "@tarojs/taro";
import { authApi, quotaApi } from "@/api/services";
import { useAuthStore } from "@/store/authStore";
import { OverlayHost } from "@/components/OverlayHost";
import "./app.scss";

/**
 * 应用根组件，负责首启设备态身份与配额初始化。
 *
 * 执行步骤：
 * 1. 首次启动时检查本地 token 是否存在
 * 2. 无 token 时向后端申请 anonymous 身份
 * 3. 拉取当前主体配额并写入全局 store
 *
 * @param children 子页面树
 * @returns 应用页面内容
 */
export default function App({ children }: PropsWithChildren) {
  Taro.useLaunch(async () => {
    try {
      // 第一步：检查是否已有访问令牌
      const state = useAuthStore.getState();
      if (!state.accessToken) {
        // 第二步：无 token 时申请设备态身份
        const session = await authApi.anonymous();
        useAuthStore.getState().setSession({
          accessToken: session.access_token,
          subjectType: session.subject_type
        });
      }

      // 第三步：拉取当前主体配额
      const quota = await quotaApi.get();
      useAuthStore.getState().setQuota({
        freeRemaining: quota.free_remaining,
        paidBalance: quota.paid_balance
      });
    } catch (error) {
      // 启动阶段允许后端未就绪，首屏 UI 不能因此白屏。
      console.warn("应用初始化失败，已跳过远端引导。", error);
    }
  });

  return (
    <>
      {children}
      <OverlayHost />
    </>
  );
}
