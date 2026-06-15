import { useCallback, useEffect, useRef, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { completionApi } from "@/api/services";
import { useAssessmentStore, Slot } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";
import { goBack } from "@/utils/navigation";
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
 * 补全检测（设计稿 Screen8）：正向激励头 + 缺失角度卡 + 一键补拍队列。
 *
 * 还原要点：石墨激励卡「可解锁 N 项评分 / 再补 N 个角度」、缺失角度卡（窗形图标 +
 * 角度名 + slot 编码 + 拍摄提示 + 解锁维度 azure 芯片）、azure 主 CTA 与跳过链接。
 *
 * 补拍队列逻辑（执行步骤）：
 * 1. 页面加载后拉取 missing_slots；若所有 slot 已在 filledSlots 中，自动提交并跳转测量页。
 * 2. useDidShow 每次页面显示时重新评估：若还有未填 slot，导航到 capture 拍摄第一个；
 *    若全部填完，调用 completionApi.resubmit 并 redirectTo 测量页。
 * 3. 「一键补拍全部」手动触发同一评估逻辑。
 */
export default function Reshoot() {
  const id = (Taro.useRouter().params.id as string) ?? "as_1";
  const [payload, setPayload] = useState<{
    missing_slots?: string[];
    unlock_dimensions?: string[];
    required_for_overall?: string[];
  }>({});

  const filledSlots = useAssessmentStore((state) => state.filledSlots);
  const isNavigatingRef = useRef(false);

  /**
   * 评估补拍队列状态：决定下一步行为。
   *
   * 执行步骤：
   * 1. 接收 missingSlots（来自 API）与 currentFilled（来自 store）。
   * 2. 若 missingSlots 为空（尚未加载），不执行任何导航，等待 payload 加载。
   * 3. 若正在导航中（isNavigatingRef），跳过避免重复触发。
   * 4. 计算 remaining = missingSlots 中不在 currentFilled 的 slots。
   * 5. 若有 remaining，设置导航守卫，navigateTo capture 并传入第一个 slot 与 mode=reshoot。
   * 6. 若无 remaining（全部已填），resubmit 后 redirectTo 测量页（不受导航守卫限制）。
   */
  const evaluateQueue = useCallback(async (missingSlots: string[], currentFilled: Slot[]) => {
    if (missingSlots.length === 0) return;
    if (isNavigatingRef.current) return;

    const remaining = missingSlots.filter((slot) => !currentFilled.includes(slot as Slot));

    if (remaining.length > 0) {
      isNavigatingRef.current = true;
      Taro.navigateTo({ url: `/pages/capture/index?slot=${remaining[0]}` });
    } else {
      try {
        const result = await completionApi.resubmit(id);
        if ((result.newly_unlocked_dimensions ?? []).length > 0) {
          useOverlayStore.getState().open("NewVersionAlert", {
            onView: () => {
              useOverlayStore.getState().close();
              Taro.redirectTo({ url: `/pages/measuring/index?id=${id}` });
            }
          });
          return;
        }
        Taro.redirectTo({ url: `/pages/measuring/index?id=${id}` });
      } catch {
        // http 拦截器已处理通用错误提示
      }
    }
  }, [id]);

  // 首次加载 payload 后，若所有 slots 均已填则直接提交
  const payloadRef = useRef(payload);
  payloadRef.current = payload;

  useEffect(() => {
    void completionApi.missingSlots(id).then((result) => {
      const loaded = result as typeof payload;
      setPayload(loaded);
      // 加载完成后立即评估（适配已填完全部 slot 的情况）
      const currentFilled = useAssessmentStore.getState().filledSlots;
      void evaluateQueue(loaded.missing_slots ?? [], currentFilled);
    });
  }, [id, evaluateQueue]);

  // didShow：每次页面显示时重新评估（从 capture 页返回后）
  Taro.useDidShow(() => {
    isNavigatingRef.current = false;
    const missingSlots = payloadRef.current.missing_slots ?? [];
    const currentFilled = useAssessmentStore.getState().filledSlots;
    void evaluateQueue(missingSlots, currentFilled);
  });

  const slots = payload.missing_slots ?? [];
  const unlocks = payload.unlock_dimensions ?? [];

  const onStartQueue = () => {
    const currentFilled = useAssessmentStore.getState().filledSlots;
    void evaluateQueue(slots, currentFilled);
  };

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
        <View className="reshoot-page__cta" onClick={onStartQueue}>
          <Svg src={camera("#fff")} width={19} height={19} />
          <Text className="reshoot-page__cta-text">一键补拍全部</Text>
        </View>
        <Text className="reshoot-page__skip" onClick={goBack}>
          暂不补拍，查看当前报告
        </Text>
      </View>
    </View>
  );
}
