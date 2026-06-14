import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, LinkBtn, Tick } from "./ui";
import { Svg } from "@/components/Svg";
import { userCircle } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./GuestLimits.scss";

const ROWS: Array<[string, boolean, boolean]> = [
  ["基础检测（3 次 / 月）", true, true],
  ["报告永久云端保存", false, true],
  ["历史记录跨设备同步", false, true],
  ["补全检测 & 版本管理", false, true],
  ["购买次数包", false, true],
  ["导出 PDF 报告", false, true]
];

/**
 * 设备态说明（设计稿 Screen_GuestLimits）：游客 vs 登录功能对比表。
 */
export function GuestLimits({ onLogin, onContinue }: { onLogin?: () => void; onContinue?: () => void }) {
  return (
    <Sheet scrimAlpha={0.48}>
      <View className="edge-sheet-pad">
        <View className="edge-sheet-head">
          <View className="guest__icon">
            <Svg src={userCircle(C.amber)} width={22} height={22} />
          </View>
          <View>
            <Text className="edge-sheet-title">游客模式使用中</Text>
            <Text className="edge-sheet-sub">登录后解锁全部功能</Text>
          </View>
        </View>

        <View className="guest__table">
          <View className="guest__thead">
            <View className="guest__col-name" />
            <Text className="mono guest__th guest__th--guest">游客</Text>
            <Text className="mono guest__th guest__th--login">登录后</Text>
          </View>
          {ROWS.map(([name, guest, login], i) => (
            <View className={i < ROWS.length - 1 ? "guest__row guest__row--div" : "guest__row"} key={name}>
              <Text className="guest__row-name">{name}</Text>
              <View className="guest__cell guest__cell--guest">
                <Tick pass={guest} />
              </View>
              <View className="guest__cell guest__cell--login">
                <Tick pass={login} />
              </View>
            </View>
          ))}
        </View>

        <View className="guest__primary">
          <Btn variant="ink" onClick={onLogin}>登录解锁全部功能</Btn>
        </View>
        <LinkBtn onClick={onContinue}>继续游客使用</LinkBtn>
      </View>
    </Sheet>
  );
}
