import { View, Text } from "@tarojs/components";
import { StateScreen, Btn, LinkBtn } from "./ui";
import { Svg } from "@/components/Svg";
import { bigCheck } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./PaymentResult.scss";

/**
 * 支付结果·成功（设计稿 Screen_PaymentResult）：到账金额 + 余量卡 + 开始检测。
 *
 * @param amount 支付金额（元）。
 * @param count 到账次数。
 */
export function PaymentResult({
  amount = "17.9",
  count = "10",
  onStart,
  onHome
}: {
  amount?: string;
  count?: string;
  onStart?: () => void;
  onHome?: () => void;
}) {
  return (
    <StateScreen
      navTitle="支付结果"
      footer={
        <View>
          <Btn variant="accent" onClick={onStart}>立即开始检测</Btn>
          <LinkBtn onClick={onHome}>返回首页</LinkBtn>
        </View>
      }
    >
      <View className="payres__icon">
        <Svg src={bigCheck(C.green, 38)} width={38} height={38} />
      </View>
      <Text className="payres__title">支付成功</Text>
      <View className="payres__amount">
        <Text className="mono payres__amount-sign">¥</Text>
        <Text className="mono payres__amount-num">{amount}</Text>
      </View>
      <Text className="payres__sub">{`${count} 次检测已到账，有效期 12 个月`}</Text>

      <View className="payres__card">
        <View className="payres__card-head">
          <Text className="payres__card-title">检测次数余量</Text>
          <Text className="mono payres__card-tag">已到账</Text>
        </View>
        <View className="payres__card-num">
          <Text className="mono payres__card-num-val">{count}</Text>
          <Text className="mono payres__card-num-unit">次</Text>
        </View>
        <View className="payres__card-bar">
          <View className="payres__card-bar-fill" />
        </View>
      </View>
    </StateScreen>
  );
}
