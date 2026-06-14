import { View, Text } from "@tarojs/components";
import { StateScreen, GhostBtn, Btn } from "./ui";
import { Svg } from "@/components/Svg";
import { album, closeX } from "@/components/icons";
import { circleCheck } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./AuthFail.scss";

const SOFA = `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="40" viewBox="0 0 48 40" fill="none">
  <rect x="6" y="22" width="36" height="12" rx="4" fill="rgba(13,17,23,0.18)"/>
  <rect x="4" y="18" width="8" height="10" rx="3" fill="rgba(13,17,23,0.18)"/>
  <rect x="36" y="18" width="8" height="10" rx="3" fill="rgba(13,17,23,0.18)"/>
  <rect x="10" y="30" width="4" height="5" rx="1" fill="rgba(13,17,23,0.18)"/>
  <rect x="34" y="30" width="4" height="5" rx="1" fill="rgba(13,17,23,0.18)"/>
</svg>`;

const ACCEPTED = ["整窗正面（含窗框 + 玻璃）", "拼角 / 角部特写", "执手 / 五金件", "型材侧面截面"];

/**
 * 真实性校验失败（设计稿 Screen_AuthFail）：上传图非系统窗。
 * 失败缩略图 + 红 X 角标、可识别类型清单、移除/重新上传双 CTA。
 */
export function AuthFail({ onRemove, onReupload }: { onRemove?: () => void; onReupload?: () => void }) {
  return (
    <StateScreen navTitle="图片核验" back>
      <View className="authfail__thumb">
        <Svg src={SOFA} width={48} height={40} />
        <View className="authfail__thumb-x">
          <Svg src={closeX("#fff", 2)} width={12} height={12} />
        </View>
      </View>

      <View className="authfail__chip">
        <View className="authfail__chip-dot" />
        <Text className="mono authfail__chip-text">真实性校验未通过</Text>
      </View>
      <Text className="edge-title">未识别到系统窗</Text>
      <Text className="edge-desc">上传的图片未检测到铝合金系统窗 / 门窗结构。请确认图片内容，仅支持对实体门窗进行检测</Text>

      <View className="authfail__card">
        <Text className="mono authfail__card-label">可识别的图片类型</Text>
        {ACCEPTED.map((t) => (
          <View className="authfail__card-row" key={t}>
            <Svg src={circleCheck(C.green)} width={14} height={14} />
            <Text className="authfail__card-text">{t}</Text>
          </View>
        ))}
      </View>

      <View className="edge-btn-row">
        <GhostBtn onClick={onRemove}>移除此张</GhostBtn>
        <Btn variant="accent" icon={<Svg src={album("#fff")} width={17} height={17} />} onClick={onReupload}>
          重新上传
        </Btn>
      </View>
    </StateScreen>
  );
}
