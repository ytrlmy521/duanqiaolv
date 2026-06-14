import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, GhostBtn } from "./ui";
import { Svg } from "@/components/Svg";
import { winGlyph } from "@/components/icons";
import { wechat } from "@/components/edgeIcons";
import "./edge.scss";
import "./LoginSheet.scss";

/**
 * 登录弹层（设计稿 Screen_LoginSheet）：首次进入/未登录触发。
 * 微信一键登录为主、游客体验为次，底部协议说明。
 *
 * @param onWechatLogin 微信登录回调。
 * @param onGuest 游客体验回调。
 */
export function LoginSheet({ onWechatLogin, onGuest }: { onWechatLogin?: () => void; onGuest?: () => void }) {
  const bg = (
    <View className="login-sheet__bg">
      <View className="login-sheet__bg-hero">
        <View className="login-sheet__bg-line login-sheet__bg-line--a" />
        <View className="login-sheet__bg-line login-sheet__bg-line--b" />
        <View className="login-sheet__bg-line login-sheet__bg-line--c" />
      </View>
    </View>
  );

  return (
    <Sheet bg={bg}>
      <View className="edge-sheet-pad">
        <View className="login-sheet__brand">
          <View className="login-sheet__logo">
            <Svg src={winGlyph("rgba(255,255,255,0.85)", 1.8)} width={24} height={24} />
          </View>
          <View>
            <Text className="login-sheet__brand-name">窗鉴</Text>
            <Text className="mono login-sheet__brand-meta">FENESTRA</Text>
          </View>
        </View>

        <Text className="login-sheet__title">登录后开始检测</Text>
        <Text className="login-sheet__desc">登录后可保存检测报告、查看历史记录，报告永久云端保存</Text>

        <View className="login-sheet__primary">
          <Btn variant="wechat" icon={<Svg src={wechat("#fff")} width={22} height={22} />} onClick={onWechatLogin}>
            微信一键登录
          </Btn>
        </View>
        <GhostBtn onClick={onGuest}>暂不登录，游客体验</GhostBtn>

        <View className="login-sheet__legal">
          <Text className="login-sheet__legal-text">
            登录即同意 <Text className="login-sheet__legal-link">用户协议</Text> 与{" "}
            <Text className="login-sheet__legal-link">隐私政策</Text>
          </Text>
        </View>
      </View>
    </Sheet>
  );
}
