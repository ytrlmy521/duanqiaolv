import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi } from "@/api/services";
import { ApiError } from "@/api/http";
import { camera } from "@/adapters/camera";
import { uploadOne } from "@/services/imagePipeline";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { MetaLabel } from "@/components/MetaLabel";
import { WinGlyph } from "@/components/WinGlyph";
import { Svg } from "@/components/Svg";
import { ring, plus, check } from "@/components/icons";
import { C } from "@/styles/palette";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";
import "./index.scss";

const REQUIRED = ["OVERALL", "CORNER", "HARDWARE"] as const;
const SLOT_LABELS = [
  { code: "OVERALL", label: "整窗正面", req: true },
  { code: "CORNER", label: "拼角特写", req: true },
  { code: "HARDWARE", label: "执手五金", req: true },
  { code: "SECTION", label: "型材断面", req: false },
  { code: "DRAINAGE", label: "排水区域", req: false },
  { code: "SEAL", label: "胶条转角", req: false }
] as const;

/**
 * 证据采集页（设计稿 Screen2）：槽位网格，每格可拍摄或从相册上传。
 *
 * 执行步骤：
 * 1. 从 assessmentStore 读取 assessmentId、filledSlots，计算必拍完成度。
 * 2. 拍摄 chip 点击 → Taro.navigateTo 跳转至 capture 页，携带 slot query 参数。
 * 3. 上传 chip 点击 → camera.chooseFromAlbum() → 逐张调用 uploadOne（不传 slot，
 *    交由后端 detectSlot 识别图位）。
 * 4. 开始测量 CTA → assessmentApi.submit(assessmentId)：
 *    - 成功 → navigateTo measuring 页；
 *    - ApiError QUALITY_REJECTED (422) → 打开 QualityReject 弹层；
 *    - ApiError MIN_EVIDENCE_UNMET (422) → 打开 ReshootList 弹层；
 *    - 其他错误 → 向上抛出（由全局 http 拦截器处理）。
 */
export default function Collect() {
  const assessmentId = useAssessmentStore((state) => state.assessmentId);
  const filledSlots = useAssessmentStore((state) => state.filledSlots);
  const imagesBySlot = useAssessmentStore((state) => state.imagesBySlot);
  const removeSlotImage = useAssessmentStore((state) => state.removeSlotImage);
  const requiredDone = REQUIRED.filter((slot) => filledSlots.includes(slot)).length;
  const ready = requiredDone === REQUIRED.length;
  const remaining = REQUIRED.length - requiredDone;

  /** 跳转至拍摄页，携带图位参数 */
  const onShoot = (slotCode: string): void => {
    void Taro.navigateTo({ url: `/pages/capture/index?slot=${slotCode}` });
  };

  /** 相册上传：选图后逐张调用 uploadOne（不传 slot，由 detectSlot 识别）；任何非 ApiError 异常打开 UploadFail */
  const onUpload = async (): Promise<void> => {
    if (!assessmentId) return;
    try {
      const paths = await camera.chooseFromAlbum();
      for (const localPath of paths) {
        await uploadOne({ assessmentId, localPath });
      }
    } catch (err) {
      // ApiError 已由 http.ts 拦截器打开全局弹层，此处不重复打开 UploadFail
      if (!(err instanceof ApiError)) {
        useOverlayStore.getState().open("UploadFail");
      }
    }
  };

  const openSlotAction = (slotCode: typeof SLOT_LABELS[number]["code"]): void => {
    const image = imagesBySlot[slotCode];
    if (!assessmentId || !image?.imageId) {
      return;
    }

    useOverlayStore.getState().open("ImgSlotAction", {
      onReplace: () => {
        useOverlayStore.getState().close();
        void Taro.navigateTo({ url: `/pages/capture/index?slot=${slotCode}` });
      },
      onDelete: async () => {
        await assessmentApi.deleteImage(assessmentId, image.imageId as string);
        removeSlotImage(slotCode);
        useOverlayStore.getState().close();
      }
    });
  };

  /** 提交评测：处理质量相关的 ApiError，其他错误向上传播 */
  const onStart = async (): Promise<void> => {
    if (!ready || !assessmentId) {
      return;
    }
    try {
      await assessmentApi.submit(assessmentId);
      Taro.navigateTo({ url: `/pages/measuring/index?id=${assessmentId}` });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "QUALITY_REJECTED") {
          // reshoot_hint 展示待 QualityReject 组件增强后再接
          useOverlayStore.getState().open("QualityReject");
          return;
        }
        if (err.code === "MIN_EVIDENCE_UNMET") {
          useOverlayStore.getState().open("ReshootList", {
            onReshootAll: () => {
              useOverlayStore.getState().close();
              void Taro.navigateTo({ url: `/pages/reshoot/index?id=${assessmentId}` });
            }
          });
          return;
        }
      }
      throw err;
    }
  };

  return (
    <View className="collect">
      <StatusBar />
      <NavBar
        title="证据采集"
        sub={`6 个角度 · 已采集 ${filledSlots.length}`}
        back
        right={
          <Text
            className="collect__nav-help"
            onClick={() => useOverlayStore.getState().open("Disclaimer")}
          >
            说明
          </Text>
        }
      />

      <View className="collect__summary">
        <View className="collect__ring">
          <Svg src={ring(requiredDone, REQUIRED.length)} width={44} height={44} />
          <Text className="mono collect__ring-num">{`${requiredDone}/${REQUIRED.length}`}</Text>
        </View>
        <View className="collect__summary-copy">
          <Text className="collect__summary-title">{`必拍角度还差 ${remaining} 项`}</Text>
          <Text className="collect__summary-desc">每个角度可拍摄或上传多张，取最清晰的一张参与测量</Text>
        </View>
      </View>

      <View className="collect__list">
        <MetaLabel>采集清单</MetaLabel>
        <View className="collect__grid">
          {SLOT_LABELS.map((slot) => {
            const filled = filledSlots.includes(slot.code);
            return (
              <View
                className={`collect__slot ${filled ? "collect__slot--filled" : "collect__slot--empty"}`}
                key={slot.code}
                onClick={filled ? () => openSlotAction(slot.code) : undefined}
              >
                {filled ? (
                  <>
                    <View className="collect__thumb">
                      <WinGlyph />
                      <View className="collect__check">
                        <Svg src={check("#fff")} width={11} height={8} />
                      </View>
                    </View>
                    <View className="collect__slot-foot">
                      <Text className="collect__slot-label">{slot.label}</Text>
                      <Text className="mono collect__slot-add">＋ 添加</Text>
                    </View>
                  </>
                ) : (
                  <View className="collect__slot-empty-body">
                    <View className="collect__plus">
                      <Svg src={plus(C.text2)} width={18} height={18} />
                    </View>
                    <Text className="collect__slot-label">{slot.label}</Text>
                    <Text className={`mono collect__slot-flag ${slot.req ? "collect__slot-flag--req" : ""}`}>
                      {slot.req ? "必拍" : "可选"}
                    </Text>
                    <View className="collect__slot-actions">
                      <Text className="mono collect__slot-chip" onClick={() => onShoot(slot.code)}>拍摄</Text>
                      <Text className="mono collect__slot-chip" onClick={() => void onUpload()}>上传</Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      <View className="collect__footer">
        <View
          className={`collect__cta ${ready ? "collect__cta--ready" : ""}`}
          onClick={() => void onStart()}
        >
          <Text>{ready ? "开始测量分析" : `还需补齐 ${remaining} 个必拍角度`}</Text>
        </View>
      </View>
    </View>
  );
}
