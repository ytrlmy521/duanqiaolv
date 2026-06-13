import Taro from "@tarojs/taro";

/**
 * 调起微信支付。
 *
 * @param params 支付参数
 * @returns 支付完成后的 Promise
 */
export async function requestWechatPayment(params: Record<string, string>): Promise<void> {
  await Taro.requestPayment(params as never);
}
