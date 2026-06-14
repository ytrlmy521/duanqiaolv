import Taro from "@tarojs/taro";

/**
 * 安全返回：避免栈底页面调用 navigateBack 抛出
 * "cannot navigate back at first page"。
 *
 * 执行步骤：
 * 1. 读取当前页面栈 Taro.getCurrentPages()。
 * 2. 栈深 > 1 时正常 navigateBack 返回上一页。
 * 3. 栈深 ≤ 1（当前为首页 / 入口页）时 reLaunch 回首页兜底。
 */
export function goBack(): void {
  const pages = Taro.getCurrentPages?.() ?? [];
  if (pages.length > 1) {
    void Taro.navigateBack();
  } else {
    void Taro.reLaunch({ url: "/pages/home/index" });
  }
}
