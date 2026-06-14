import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { completionApi } from "@/api/services";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { WinGlyph } from "@/components/WinGlyph";
import { Svg } from "@/components/Svg";
import { unlockBox, check, camera } from "@/components/icons";
import { C } from "@/styles/palette";
import "./index.scss";

/** 补拍角度的中文释义与提示。 */
const SLOT_META: Record<string, { label: string; tip: string }> = {
  SECTION: { label: "型材断面", tip: "对准窗框侧面截面，距离约 30cm" },
  DRAINAGE: { label: "排水区域", tip: "拍摄窗框底部排水孔，确保完整入镜" },
  CORNER: { label: "拼角特写", tip: "正对 45° 拼角，保证缝隙清晰可见" },
  HARDWARE: { label: "执手五金", tip: "拍摄锁点与执手，看清品牌与做工" },
  SEAL: { label: "密封胶条", tip: "贴近窗扇边缘，拍清胶条与排水盖" },
  OVERALL: { label: "整窗正面", tip: "退后取整窗正面，四角入镜" }
};

/**
 * 补全检测（设计稿 Screen8）：正向激励头 + 缺失角度卡 + 一键补拍。
 *
 * 还原要点：石墨激励卡「可解锁 N 项评分 / 再补 N 个角度」、缺失角度卡（窗形图标 +
 * 角度名 + slot 编码 + 拍摄提示 + 解锁维度 azure 芯片）、azure 主 CTA 与跳过链接。
 * completionApi 拉取缺口与重新提交逻辑保持不变。
 */
export default function Reshoot() {
  const id = (Taro.useRouter().params.id as string) ?? "as_1";
  const [payload, setPayload] = useState<{
    missing_slots?: string[];
    unlock_dimensions?: string[];
    required_for_overall?: string[];
  }>({});

  useEffect(() => {
    void completionApi.missingSlots(id).then((result) => setPayload(result as typeof payload));
  }, [id]);

  const onResubmit = async () => {
    await completionApi.resubmit(id);
    Taro.navigateTo({ url: `/pages/measuring/index?id=${id}` });
  };

  const slots = payload.missing_slots ?? [];
  const unlocks = payload.unlock_dimensions ?? [];

  return (
    <View className="reshoot-page">
      <StatusBar />
      <NavBar title="补全检测" back />

      <View className="reshoot-page__hero">
        <View className="reshoot-page__hero-badge">
          <Svg src={unlockBox(C.accent)} width={18} height={18} />
          <Text className="mono reshoot-page__hero-badge-text">{`可解锁 ${unlocks.length} 项评分`}</Text>
        </View>
        <Text className="reshoot-page__hero-title">{`再补 ${slots.length} 个角度，让报告更完整`}</Text>
        <Text className="reshoot-page__hero-desc">当前为可选维度，补齐后将给出壁厚、隔热、排水的完整评分</Text>
      </View>

      <View className="reshoot-page__cards">
        {slots.map((slot) => {
          const meta = SLOT_META[slot] ?? { label: slot, tip: "按提示补拍该角度" };
          return (
            <View className="reshoot-page__card" key={slot}>
              <View className="reshoot-page__card-head">
                <View className="reshoot-page__card-glyph">
                  <WinGlyph />
                </View>
                <View className="reshoot-page__card-info">
                  <View className="reshoot-page__card-title-row">
                    <Text className="reshoot-page__card-label">{meta.label}</Text>
                    <Text className="mono reshoot-page__card-slot">{slot}</Text>
                  </View>
                  <Text className="reshoot-page__card-tip">{meta.tip}</Text>
                </View>
              </View>
              <View className="reshoot-page__card-unlocks">
                {unlocks.map((dimension) => (
                  <View className="reshoot-page__unlock" key={`${slot}-${dimension}`}>
                    <Svg src={check(C.accent)} width={11} height={8} />
                    <Text className="mono reshoot-page__unlock-text">{dimension}</Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>

      <View className="reshoot-page__footer">
        <View className="reshoot-page__cta" onClick={() => void onResubmit()}>
          <Svg src={camera("#fff")} width={19} height={19} />
          <Text className="reshoot-page__cta-text">一键补拍全部</Text>
        </View>
        <Text className="reshoot-page__skip">暂不补拍，查看当前报告</Text>
      </View>
    </View>
  );
}
