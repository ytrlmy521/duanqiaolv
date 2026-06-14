import { View, Text } from "@tarojs/components";
import type { ReactNode } from "react";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { Svg } from "@/components/Svg";
import { check } from "@/components/icons";
import { C } from "@/styles/palette";
import "./edge.scss";

/**
 * 彩色圆角图标徽标（设计稿 IconBadge）：底色为 color 的低透明度版本。
 */
export function IconBadge({
  children,
  color,
  size = 52
}: {
  children: ReactNode;
  color: string;
  size?: number;
}) {
  return (
    <View
      className="edge-badge"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: `${Math.round(size * 0.26)}px`,
        background: `${color}18`
      }}
    >
      {children}
    </View>
  );
}

/** 通过/未通过对勾（设计稿 Tick）：绿底白勾 / 灰底灰叉。 */
export function Tick({ pass }: { pass: boolean }) {
  return (
    <View className={pass ? "edge-tick edge-tick--pass" : "edge-tick edge-tick--off"}>
      {pass ? <Svg src={check("#fff")} width={9} height={7} /> : <View className="edge-tick__x" />}
    </View>
  );
}

/**
 * 主按钮（设计稿各色实心 CTA）。
 *
 * @param variant 配色：ink / accent / red / green / wechat。
 */
export function Btn({
  children,
  variant = "accent",
  icon,
  onClick
}: {
  children: ReactNode;
  variant?: "ink" | "accent" | "red" | "green" | "wechat";
  icon?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <View className={`edge-btn edge-btn--${variant}`} onClick={onClick}>
      {icon}
      <Text className="edge-btn__text">{children}</Text>
    </View>
  );
}

/** 次按钮（描边/幽灵）。 */
export function GhostBtn({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <View className="edge-btn edge-btn--ghost" onClick={onClick}>
      <Text className="edge-btn__text edge-btn__text--ghost">{children}</Text>
    </View>
  );
}

/** 纯文字链接（取消/跳过等）。 */
export function LinkBtn({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <View className="edge-link" onClick={onClick}>
      <Text className="edge-link__text">{children}</Text>
    </View>
  );
}

/**
 * 全屏状态脚手架（设计稿大量全屏态：StatusBar + NavBar + 居中内容 + 可选底部）。
 */
export function StateScreen({
  navTitle,
  navSub,
  back = false,
  centered = true,
  children,
  footer
}: {
  navTitle: string;
  navSub?: string;
  back?: boolean;
  centered?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <View className="edge-screen">
      <StatusBar />
      <NavBar title={navTitle} sub={navSub} back={back} />
      <View className={centered ? "edge-screen__body edge-screen__body--center" : "edge-screen__body"}>
        {children}
      </View>
      {footer ? <View className="edge-screen__footer">{footer}</View> : null}
    </View>
  );
}

/** 上小标（uppercase mono），用于「分析超时 / 排队等候」等状态徽。 */
export function StateKicker({ children, color = C.text3 }: { children: ReactNode; color?: string }) {
  return <Text className="mono edge-kicker" style={{ color }}>{children}</Text>;
}
