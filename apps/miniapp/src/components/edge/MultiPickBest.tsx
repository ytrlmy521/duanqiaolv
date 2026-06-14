import { View, Text } from "@tarojs/components";
import { StateScreen, Btn } from "./ui";
import { Svg } from "@/components/Svg";
import { winGlyph, infoCircle } from "@/components/icons";
import { C } from "@/styles/palette";
import "./MultiPickBest.scss";

const IMGS = [
  { n: 1, clarity: "0.34", framing: "0.61", selected: false, reject: "清晰度不足" },
  { n: 2, clarity: "0.92", framing: "0.88", selected: true, reject: null },
  { n: 3, clarity: "0.78", framing: "0.71", selected: false, reject: null }
];

/**
 * 同图位多图择优明细（设计稿 Screen_MultiPickBest）：系统选用最优一张，可手动改选。
 */
export function MultiPickBest({ onConfirm }: { onConfirm?: () => void }) {
  return (
    <StateScreen
      navTitle="拼角特写 · 择优明细"
      navSub="已上传 3 张，系统自动选用最优一张"
      back
      centered={false}
      footer={<Btn variant="accent" onClick={onConfirm}>确认，继续测量</Btn>}
    >
      <View className="pickbest__note">
        <Svg src={infoCircle(C.accent)} width={16} height={16} />
        <Text className="pickbest__note-text">多张图中系统选用了综合评分最高的一张参与测量。你可以手动更改选择。</Text>
      </View>

      {IMGS.map((img) => (
        <View className={img.selected ? "pickbest__card pickbest__card--on" : "pickbest__card"} key={img.n}>
          {img.selected ? (
            <View className="pickbest__tag">
              <Text className="mono pickbest__tag-text">系统选用</Text>
            </View>
          ) : null}
          <View className="pickbest__row">
            <View className="pickbest__thumb">
              <Svg src={winGlyph("rgba(13,17,23,0.22)", 1.4)} width={28} height={28} />
              <Text className="mono pickbest__thumb-idx">{`#${img.n}`}</Text>
            </View>
            <View className="pickbest__body">
              <View className="pickbest__metrics">
                {[["清晰度", img.clarity], ["构图分", img.framing]].map(([k, v]) => (
                  <View className="pickbest__metric" key={k}>
                    <Text className="mono pickbest__metric-k">{k}</Text>
                    <Text className="mono pickbest__metric-v" style={{ color: img.selected ? C.accent : C.text1 }}>{v}</Text>
                  </View>
                ))}
              </View>
              {img.reject ? <Text className="mono pickbest__reject">{`⚠ ${img.reject}`}</Text> : null}
              {!img.selected ? (
                <View className="pickbest__switch">
                  <Text className="pickbest__switch-text">改用此张</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      ))}
    </StateScreen>
  );
}
