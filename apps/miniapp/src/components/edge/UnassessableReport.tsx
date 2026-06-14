import { View, Text } from "@tarojs/components";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { TabBar } from "@/components/TabBar";
import { MetaLabel } from "@/components/MetaLabel";
import { Btn } from "./ui";
import { Svg } from "@/components/Svg";
import { warning } from "@/components/icons";
import { C } from "@/styles/palette";
import "./UnassessableReport.scss";

const DOTS = `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="${C.text3}" stroke-width="1.7"/><path d="M9 9h.01M12 12h.01M15 15h.01" stroke="${C.text3}" stroke-width="2.5" stroke-linecap="round"/></svg>`;

const DIMS = ["型材诚意", "拼角工艺", "喷涂润泽", "五金品质", "密封胶条", "排水设计", "型材壁厚", "隔热条材", "整体比例"];

/**
 * 不可鉴定报告（设计稿 Screen_UnassessableReport）：全部维度弃权，无综合分。
 * 体现核心铁律——证据不足即弃权，不臆造。
 */
export function UnassessableReport({ onRecheck }: { onRecheck?: () => void }) {
  return (
    <View className="unassess">
      <StatusBar />
      <NavBar title="检测报告" sub="无法完成综合鉴定" back />

      <View className="unassess__body">
        <View className="unassess__hero">
          <View className="unassess__hero-box">
            <Svg src={DOTS} width={22} height={22} />
            <Text className="mono unassess__hero-dash">—</Text>
          </View>
          <View>
            <View className="unassess__hero-meta">
              <MetaLabel>综合评分</MetaLabel>
            </View>
            <Text className="unassess__hero-title">本次无法完成综合鉴定</Text>
            <Text className="unassess__hero-desc">所有维度均无足够证据，已全部弃权</Text>
          </View>
        </View>

        <View className="unassess__explain">
          <Svg src={warning(C.amber)} width={18} height={18} />
          <Text className="unassess__explain-text">可能原因：图片视角重叠导致特征区域不可见、所有图位识别置信度均低于阈值，或提交的照片均来自同一角度</Text>
        </View>

        <View className="unassess__list-head">
          <MetaLabel>全部 9 项维度弃权</MetaLabel>
        </View>
        <View className="unassess__list">
          {DIMS.map((d, i) => (
            <View className={i < DIMS.length - 1 ? "unassess__row unassess__row--div" : "unassess__row"} key={d}>
              <Text className="unassess__row-label">{d}</Text>
              <View className="unassess__row-bar" />
              <Text className="mono unassess__row-tag">弃权</Text>
            </View>
          ))}
        </View>
      </View>

      <View className="unassess__footer">
        <Btn variant="accent" onClick={onRecheck}>重新检测</Btn>
      </View>
      <TabBar active="scan" />
    </View>
  );
}
