import { View, Text } from "@tarojs/components";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { ScoreBar } from "@/components/ScoreBar";
import { Svg } from "@/components/Svg";
import { reloadSmall } from "@/components/edgeIcons";
import { C, gradeHex } from "@/styles/palette";
import "./EvidenceLoadFail.scss";

const BROKEN_IMG = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 34 34" fill="none"><rect x="3" y="3" width="28" height="28" rx="4" stroke="${C.text3}" stroke-width="1.8"/><path d="M10 17h14M17 10v14" stroke="${C.text3}" stroke-width="1.8" stroke-linecap="round" opacity="0.4"/><circle cx="17" cy="17" r="4" stroke="${C.text3}" stroke-width="1.5" fill="none"/><path d="M22 12L12 22" stroke="${C.red}" stroke-width="2" stroke-linecap="round"/></svg>`;

/**
 * 证据图片加载失败（设计稿 Screen_EvidenceLoadFail）：报告详情中某卡证据图失效，
 * 提供「重新加载此图」，其余卡片正常展示。
 */
export function EvidenceLoadFail({ onReload }: { onReload?: () => void }) {
  return (
    <View className="elf">
      <StatusBar />
      <NavBar title="逐项证据" sub="加载部分失败" back />

      <View className="elf__body">
        <View className="elf__card">
          <View className="elf__card-head">
            <View className="elf__card-title">
              <Text className="mono elf__card-code">D4</Text>
              <Text className="elf__card-label">拼角工艺</Text>
            </View>
            <Text className="mono elf__card-score" style={{ color: gradeHex(72) }}>72</Text>
          </View>
          <View className="elf__card-bar">
            <ScoreBar score={72} />
          </View>

          <View className="elf__fail">
            <Svg src={BROKEN_IMG} width={32} height={32} />
            <View className="elf__fail-copy">
              <Text className="elf__fail-title">证据图片加载失败</Text>
              <Text className="elf__fail-desc">图片可能已过期，可重新打开报告</Text>
              <View className="elf__reload" onClick={onReload}>
                <Svg src={reloadSmall(C.accent)} width={13} height={13} />
                <Text className="elf__reload-text">重新加载此图</Text>
              </View>
            </View>
          </View>

          <View className="elf__conclusion">
            <Text className="elf__conclusion-text">拼角胶线宽度 0.8mm，略超优秀级标准（≤0.5mm），局部轻微不均匀，无明显阶梯或错位。</Text>
          </View>
        </View>

        <View className="elf__card elf__card--ok">
          <View className="elf__card-head">
            <View className="elf__card-title">
              <Text className="mono elf__card-code">D3</Text>
              <Text className="elf__card-label">喷涂润泽</Text>
            </View>
            <Text className="mono elf__card-score" style={{ color: gradeHex(85) }}>85</Text>
          </View>
          <View className="elf__card-bar">
            <ScoreBar score={85} />
          </View>
          <View className="elf__ok-strip" />
        </View>
      </View>
    </View>
  );
}
