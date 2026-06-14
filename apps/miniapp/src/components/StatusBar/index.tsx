import { View } from "@tarojs/components";
import Taro from "@tarojs/taro";

/**
 * 系统状态栏占位条。
 *
 * 设计稿中的「9:41 + 信号/WiFi/电量」是 iOS 原型的模拟状态栏；微信小程序无法
 * 隐藏原生状态栏，若再自绘会出现「双状态栏」重叠。因此此组件不再绘制模拟内容，
 * 改为按真机 `statusBarHeight` 撑出等高占位，让微信原生状态栏自然显示、
 * 页面内容在其下方正确避让。
 *
 * 执行步骤：
 * 1. 运行时读取系统信息中的 statusBarHeight（失败回退 iOS 默认 44px）
 * 2. 渲染一个等高空占位 View，占据原生状态栏的安全区高度
 * 3. light 参数保留以兼容历史调用（深色页占位），当前仅透传类名
 *
 * @param light 深色背景页占位（可选，保留以兼容旧调用）。
 */

/**
 * 读取真机状态栏高度。
 *
 * @returns 状态栏高度（px），获取失败时回退 iOS 默认 44。
 */
function readStatusBarHeight(): number {
  try {
    const info = Taro.getWindowInfo ? Taro.getWindowInfo() : Taro.getSystemInfoSync();
    const height = info?.statusBarHeight;
    return typeof height === "number" && height > 0 ? height : 44;
  } catch (error) {
    // 极端环境下系统信息不可用，退回 iOS 默认状态栏高度，保证不重叠。
    console.warn("读取状态栏高度失败，回退默认值。", error);
    return 44;
  }
}

const STATUS_BAR_HEIGHT = readStatusBarHeight();

export function StatusBar({ light = false }: { light?: boolean }) {
  return (
    <View
      className={`status-bar ${light ? "status-bar--light" : ""}`}
      style={{ height: `${STATUS_BAR_HEIGHT}px` }}
    />
  );
}
