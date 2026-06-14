import { useState } from "react";
import { View, Text } from "@tarojs/components";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { star } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./PurchasePackage.scss";

const PKGS = [
  { id: "a", count: 5, price: "9.9", unit: "¥1.98/次", tag: null },
  { id: "b", count: 10, price: "17.9", unit: "¥1.79/次", tag: "最划算" },
  { id: "c", count: 30, price: "39.9", unit: "¥1.33/次", tag: "大额包" }
];

/**
 * 购买次数包（设计稿 Screen_PurchasePackage）：余量卡 + 三档次数包 + 订阅升舱。
 */
export function PurchasePackage({ onBuy }: { onBuy?: (id: string) => void }) {
  const [selected, setSelected] = useState("b");
  const picked = PKGS.find((p) => p.id === selected) ?? PKGS[1];

  return (
    <View className="purchase">
      <StatusBar />
      <NavBar title="检测次数包" />

      <View className="purchase__quota">
        <View>
          <Text className="mono purchase__quota-label">当前余量</Text>
          <View className="purchase__quota-row">
            <Text className="mono purchase__quota-num">0</Text>
            <Text className="mono purchase__quota-unit">/ 3 本月基础</Text>
          </View>
        </View>
        <View className="purchase__quota-reset">
          <Text className="mono purchase__quota-reset-label">免费重置</Text>
          <Text className="mono purchase__quota-reset-date">07 月 01 日</Text>
        </View>
      </View>

      <View className="purchase__list">
        <View className="purchase__list-head">
          <MetaLabel>选择次数包</MetaLabel>
        </View>
        {PKGS.map((p) => {
          const on = p.id === selected;
          return (
            <View className={on ? "purchase__pkg purchase__pkg--on" : "purchase__pkg"} key={p.id} onClick={() => setSelected(p.id)}>
              {p.tag ? (
                <View className="purchase__pkg-tag">
                  <Text className="mono purchase__pkg-tag-text">{p.tag}</Text>
                </View>
              ) : null}
              <View className="purchase__pkg-row">
                <View>
                  <View className="purchase__pkg-count">
                    <Text className="mono purchase__pkg-count-num">{p.count}</Text>
                    <Text className="purchase__pkg-count-unit">次检测</Text>
                  </View>
                  <Text className="mono purchase__pkg-per">{p.unit}</Text>
                </View>
                <View className="purchase__pkg-right">
                  <View className="purchase__pkg-price">
                    <Text className="purchase__pkg-price-sign">¥</Text>
                    <Text className="mono purchase__pkg-price-num" style={{ color: on ? C.accent : C.ink }}>{p.price}</Text>
                  </View>
                  <View className={on ? "purchase__radio purchase__radio--on" : "purchase__radio"}>
                    {on ? <View className="purchase__radio-dot" /> : null}
                  </View>
                </View>
              </View>
            </View>
          );
        })}

        <View className="purchase__sub">
          <Svg src={star(C.amber)} width={18} height={18} />
          <View className="purchase__sub-body">
            <Text className="purchase__sub-title">无限次订阅 ¥29.9 / 月</Text>
            <Text className="purchase__sub-desc">每月不限次，适合装修季密集使用</Text>
          </View>
          <Text className="purchase__sub-link">了解</Text>
        </View>
      </View>

      <View className="purchase__footer">
        <View className="purchase__buy" onClick={() => onBuy?.(picked.id)}>
          <Text className="purchase__buy-text">{`立即购买 ${picked.count} 次 · ¥${picked.price}`}</Text>
        </View>
      </View>
    </View>
  );
}
