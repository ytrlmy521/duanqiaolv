import { View, Text } from "@tarojs/components";
import { StateScreen, Btn } from "./ui";
import { Svg } from "@/components/Svg";
import { winGlyph } from "@/components/icons";
import { C } from "@/styles/palette";
import "./ReshootList.scss";

const ITEMS = [
  { code: "OVERALL", label: "整窗正面", reason: "清晰度 0.31 < 0.40", sev: C.red },
  { code: "CORNER", label: "拼角特写", reason: "窗框完整度 44% < 80%", sev: C.red },
  { code: "HARDWARE", label: "执手五金", reason: "曝光过度，细节丢失", sev: C.amber }
];

/**
 * 逐图位重拍清单（设计稿 Screen_ReshootList）：列出需重拍图位与原因，保留已通过项。
 */
export function ReshootList({ onReshootAll }: { onReshootAll?: () => void }) {
  return (
    <StateScreen
      navTitle="重拍清单"
      navSub={`${ITEMS.length} 个图位需要重拍`}
      back
      centered={false}
      footer={<Btn variant="accent" onClick={onReshootAll}>{`一键重拍全部 ${ITEMS.length} 项`}</Btn>}
    >
      <View className="reshootl__card">
        {ITEMS.map((item, i) => (
          <View className={i < ITEMS.length - 1 ? "reshootl__row reshootl__row--div" : "reshootl__row"} key={item.code}>
            <View className="reshootl__glyph" style={{ background: `${item.sev}14` }}>
              <Svg src={winGlyph(item.sev, 1.5)} width={22} height={22} />
            </View>
            <View className="reshootl__info">
              <Text className="reshootl__label">{item.label}</Text>
              <View className="reshootl__meta">
                <Text className="mono reshootl__code">{item.code}</Text>
                <View className="reshootl__dot" />
                <Text className="mono reshootl__reason" style={{ color: item.sev }}>{item.reason}</Text>
              </View>
            </View>
            <View className="reshootl__btn">
              <Text className="reshootl__btn-text">重拍</Text>
            </View>
          </View>
        ))}
      </View>

      <View className="reshootl__note">
        <Text className="reshootl__note-text">已通过质检的图位（整窗正面 × 2 / 执手五金 × 1）将被保留，无需重传</Text>
      </View>
    </StateScreen>
  );
}
