import { useState } from "react";
import { View, Text } from "@tarojs/components";
import { Sheet } from "./Sheet";
import { Btn, LinkBtn } from "./ui";
import { Svg } from "@/components/Svg";
import { winGlyph } from "@/components/icons";
import { C } from "@/styles/palette";
import "./LowConfAngle.scss";

const ANGLES = [
  { code: "OVERALL", label: "整窗正面", top: false },
  { code: "CORNER", label: "拼角特写", top: true },
  { code: "HARDWARE", label: "执手五金", top: false },
  { code: "SECTION", label: "型材断面", top: false },
  { code: "DRAINAGE", label: "排水区域", top: false },
  { code: "SEAL", label: "胶条转角", top: false }
];

/**
 * 识别低置信 · 手动指认图位（设计稿 Screen_LowConfAngle）。
 * 最高匹配项高亮并标置信百分比，用户手动确认或移除。
 */
export function LowConfAngle({
  onConfirm,
  onRemove
}: {
  onConfirm?: (slot: string) => void;
  onRemove?: () => void;
}) {
  const [selected, setSelected] = useState("CORNER");
  const picked = ANGLES.find((angle) => angle.code === selected) ?? ANGLES[1];

  return (
    <Sheet scrimAlpha={0.52}>
      <View className="lowconf__pad">
        <View className="lowconf__head">
          <View className="lowconf__thumb">
            <Svg src={winGlyph("rgba(13,17,23,0.25)", 1.5)} width={30} height={30} />
          </View>
          <View className="lowconf__head-copy">
            <View className="lowconf__chip">
              <View className="lowconf__chip-dot" />
              <Text className="mono lowconf__chip-text">识别置信度不足</Text>
            </View>
            <Text className="lowconf__title">请确认这张图的角度</Text>
            <Text className="lowconf__desc">{`最高匹配「${picked.label}」置信 54%，请手动确认`}</Text>
          </View>
        </View>

        <View className="lowconf__grid">
          {ANGLES.map((a) => (
            <View
              className={a.code === selected ? "lowconf__cell lowconf__cell--top" : "lowconf__cell"}
              key={a.code}
              onClick={() => setSelected(a.code)}
            >
              <Text className="lowconf__cell-label">{a.label}</Text>
              <Text className="mono lowconf__cell-code">{a.code}</Text>
              {a.code === selected ? (
                <View className="lowconf__cell-badge">
                  <Text className="mono lowconf__cell-badge-text">54%</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <View className="lowconf__primary">
          <Btn variant="ink" onClick={() => onConfirm?.(selected)}>{`确认为「${picked.label}」`}</Btn>
        </View>
        <LinkBtn onClick={onRemove}>与所有角度均不符，移除此张</LinkBtn>
      </View>
    </Sheet>
  );
}
