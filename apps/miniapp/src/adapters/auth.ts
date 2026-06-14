import Taro from "@tarojs/taro";

/**
 * 调起微信登录，返回一次性 code（供后端换 openid）。
 *
 * 执行步骤：
 * 1. 调用 Taro.login() 发起微信登录授权；
 * 2. 检查返回值中的 code 字段是否有效；
 * 3. 有效则返回 code，无效则抛出错误终止流程。
 *
 * ❌ 禁止事项：
 * - 禁止在此处做任何业务逻辑（如接口调用、store 写入）；
 * - 禁止静默吞掉微信返回的错误信息。
 */
export async function getWechatLoginCode(): Promise<string> {
  const result = await Taro.login();
  if (!result.code) {
    throw new Error("微信登录未返回 code");
  }
  return result.code;
}
