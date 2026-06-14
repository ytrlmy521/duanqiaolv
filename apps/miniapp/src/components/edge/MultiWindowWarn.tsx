import { View, Text } from "@tarojs/components";
import { StateScreen } from "./ui";
import { Svg } from "@/components/Svg";
import { winGlyph } from "@/components/icons";
import "./MultiWindowWarn.scss";

const WINS = [
  { lbl: "图 1–2", hint: "深棕色型材", grad: "linear-gradient(135deg, #9b8878, #7a6a5a)", border: "rgba(199,119,0,0.27)" },
  { lbl: "图 3–4", hint: "白色型材", grad: "linear-gradient(135deg, #d8d8d8, #c0c0c0)", border: "rgba(220,56,56,0.27)" }
];

const OPTIONS = [
  { label: "视为同一扇窗，继续测量", sub: "可能影响准确性", border: "var(--border-strong)" },
  { label: "重新上传（清除当前图片）", sub: "推荐", accent: true },
  { label: "分开建档，各自独立测量", sub: null }
];

/**
 * 多图非同窗提示（设计稿 Screen_MultiWindowWarn）：型材颜色差异，疑似不同窗户。
 */
export function MultiWindowWarn() {
  return (
    <StateScreen navTitle="图片核验" back centered={false}>
      <View className="mww__diff">
        <View className="mww__win" style={{ borderColor: WINS[0].border }}>
          <View className="mww__win-img" style={{ background: WINS[0].grad }}>
            <Svg src={winGlyph("rgba(255,255,255,0.4)", 2)} width={36} height={36} />
          </View>
          <View className="mww__win-foot">
            <Text className="mww__win-lbl">{WINS[0].lbl}</Text>
            <Text className="mono mww__win-hint">{WINS[0].hint}</Text>
          </View>
        </View>
        <Text className="mww__ne">≠</Text>
        <View className="mww__win" style={{ borderColor: WINS[1].border }}>
          <View className="mww__win-img" style={{ background: WINS[1].grad }}>
            <Svg src={winGlyph("rgba(255,255,255,0.4)", 2)} width={36} height={36} />
          </View>
          <View className="mww__win-foot">
            <Text className="mww__win-lbl">{WINS[1].lbl}</Text>
            <Text className="mono mww__win-hint">{WINS[1].hint}</Text>
          </View>
        </View>
      </View>

      <View className="mww__chip">
        <View className="mww__chip-dot" />
        <Text className="mono mww__chip-text">疑似非同一扇窗户</Text>
      </View>
      <Text className="mww__title">检测到型材颜色差异较大</Text>
      <Text className="mww__desc">上传的图片中型材颜色出现明显差异，可能来自两扇不同窗户，混合测量会影响评分可靠性</Text>

      {OPTIONS.map((opt) => (
        <View className={opt.accent ? "mww__opt mww__opt--accent" : "mww__opt"} key={opt.label}>
          <Text className="mww__opt-label">{opt.label}</Text>
          {opt.sub ? <Text className="mww__opt-sub">{opt.sub}</Text> : null}
        </View>
      ))}
    </StateScreen>
  );
}
