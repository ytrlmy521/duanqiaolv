import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi } from "@/api/services";
import { camera } from "@/adapters/camera";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { MetaLabel } from "@/components/MetaLabel";
import { WinGlyph } from "@/components/WinGlyph";
import { Svg } from "@/components/Svg";
import { infoCircle, uploadArrow, check, closeX, chevronRight } from "@/components/icons";
import { C } from "@/styles/palette";
import {
  uploadOne,
  type UploadOnePendingResult,
  type UploadOneRegisteredResult
} from "@/services/imagePipeline";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";
import "./index.scss";

const SLOT_LABELS: Record<string, string> = {
  OVERALL: "整窗正面",
  CORNER: "拼角特写",
  HARDWARE: "执手五金",
  SECTION: "型材断面",
  DRAINAGE: "排水区域",
  SEAL: "密封胶条"
};

const SLOT_DIMENSIONS: Record<string, string[]> = {
  OVERALL: ["型材诚意", "整体比例", "喷涂润泽"],
  CORNER: ["拼角工艺"],
  HARDWARE: ["五金品质"],
  SECTION: ["型材壁厚", "隔热条材质"],
  DRAINAGE: ["排水设计"],
  SEAL: ["密封胶条"]
};

const ALL_DIMENSIONS = ["型材壁厚", "隔热条材质", "拼角工艺", "喷涂润泽", "五金品质", "密封胶条", "排水设计", "整体比例", "型材诚意"];

interface UploadedItem {
  path: string;
  slot?: string;
  imageId?: string;
  objectKey: string;
  requires_user_confirmation?: boolean;
  confidence?: number;
}

export default function Upload({ initialFiles = [] }: { initialFiles?: string[] }) {
  const assessmentId = useAssessmentStore((state) => state.assessmentId);
  const setAssessment = useAssessmentStore((state) => state.setAssessment);
  const [items, setItems] = useState<UploadedItem[]>([]);

  const ensureAssessment = async (): Promise<string> => {
    if (assessmentId) {
      return assessmentId;
    }
    const created = await assessmentApi.create("partial", undefined);
    setAssessment(created.assessment_id);
    return created.assessment_id;
  };

  const appendRegistered = (result: UploadOneRegisteredResult) => {
    setItems((prev) => [
      ...prev,
      {
        path: result.localPath,
        slot: result.slot,
        imageId: result.imageId,
        objectKey: result.objectKey
      }
    ]);
  };

  const openManualConfirm = async (
    currentAssessmentId: string,
    pending: UploadOnePendingResult,
    localPath: string
  ) => {
    useOverlayStore.getState().open("LowConfAngle", {
      onConfirm: async (slot: string) => {
        useOverlayStore.getState().close();
        const confirmed = await uploadOne({
          assessmentId: currentAssessmentId,
          localPath: pending.localPath || localPath,
          objectKey: pending.objectKey,
          slot: (slot || "CORNER") as Parameters<typeof uploadOne>[0]["slot"]
        });
        if (confirmed.status === "registered") {
          appendRegistered(confirmed);
        }
      },
      onRemove: () => {
        useOverlayStore.getState().close();
      }
    });
  };

  const processFiles = async (paths: string[]) => {
    if (paths.length === 0) {
      return;
    }
    const currentAssessmentId = await ensureAssessment();
    for (const localPath of paths) {
      const result = await uploadOne({ assessmentId: currentAssessmentId, localPath });
      if (result.status === "pending") {
        setItems((prev) => [
          ...prev,
          {
            path: result.localPath || localPath,
            objectKey: result.objectKey,
            slot: result.detection.slot,
            confidence: result.detection.confidence,
            requires_user_confirmation: result.detection.requires_user_confirmation
          }
        ]);
        await openManualConfirm(currentAssessmentId, result, localPath);
      } else {
        appendRegistered(result);
      }
    }
  };

  useEffect(() => {
    if (initialFiles.length > 0) {
      void processFiles(initialFiles);
    }
  }, [initialFiles]);

  const onPickFiles = async () => {
    const paths = await camera.chooseFromAlbum();
    await processFiles(paths);
  };

  const onStart = async () => {
    const currentAssessmentId = await ensureAssessment();
    await assessmentApi.submit(currentAssessmentId);
    Taro.navigateTo({ url: `/pages/measuring/index?id=${currentAssessmentId}` });
  };

  const unlocked = Array.from(new Set(items.flatMap((item) => SLOT_DIMENSIONS[item.slot ?? ""] ?? [])));
  const locked = ALL_DIMENSIONS.filter((dimension) => !unlocked.includes(dimension));

  return (
    <View className="upload-page">
      <StatusBar />
      <NavBar
        title="随手上传"
        sub="系统自动识别角度"
        back
        right={<Text className="upload-page__nav-right">切换全面检测</Text>}
      />

      <View className="upload-page__banner">
        <View className="upload-page__banner-icon">
          <Svg src={infoCircle(C.accent)} width={18} height={18} />
        </View>
        <View className="upload-page__banner-body">
          <Text className="upload-page__banner-title">有几张传几张，仅评测看得到的</Text>
          <Text className="upload-page__banner-desc">系统自动识别每张图的角度，只对有证据的维度出分，其余诚实弃权</Text>
        </View>
      </View>

      <View className="upload-page__dropzone" onClick={() => void onPickFiles()}>
        <View className="upload-page__dropzone-icon">
          <Svg src={uploadArrow(C.text2)} width={20} height={20} />
        </View>
        <View className="upload-page__dropzone-body">
          <Text className="upload-page__dropzone-title">点击选择 / 拖入图片</Text>
          <Text className="upload-page__dropzone-sub">支持一次上传多张，JPG · PNG · HEIC</Text>
        </View>
      </View>

      <View className="upload-page__list">
        <View className="upload-page__list-head">
          <MetaLabel>{`已上传 ${items.length} 张`}</MetaLabel>
          <Text className="upload-page__add">＋ 继续添加</Text>
        </View>

        {items.map((item, index) => {
          const ok = !item.requires_user_confirmation && Boolean(item.slot) && item.slot !== "UNKNOWN";
          const detected = ok
            ? `${item.slot} · ${SLOT_LABELS[item.slot ?? ""] ?? "已识别"}`
            : "无法识别";
          const dims = ok ? SLOT_DIMENSIONS[item.slot ?? ""] ?? [] : [];
          return (
            <View className="upload-page__item" key={`${item.path}-${index}`}>
              <View className="upload-page__thumb">
                <WinGlyph />
                <Text className="mono upload-page__thumb-idx">{index + 1}</Text>
              </View>
              <View className="upload-page__item-body">
                <View className={ok ? "upload-page__badge upload-page__badge--ok" : "upload-page__badge"}>
                  {ok ? (
                    <View className="upload-page__badge-check">
                      <Svg src={check("#fff")} width={7} height={6} />
                    </View>
                  ) : (
                    <View className="upload-page__badge-pulse" />
                  )}
                  <Text className="mono upload-page__badge-text">{detected}</Text>
                </View>
                {dims.length > 0 ? (
                  <View className="upload-page__item-dims">
                    {dims.map((dimension) => (
                      <Text className="mono upload-page__dim-chip" key={dimension}>{`✓ ${dimension}`}</Text>
                    ))}
                  </View>
                ) : null}
              </View>
              <View className="upload-page__item-remove">
                <Svg src={closeX(C.text3, 1.5)} width={16} height={16} />
              </View>
            </View>
          );
        })}

        <View className="upload-page__coverage">
          <View className="upload-page__coverage-head">
            <MetaLabel>本次可评测维度</MetaLabel>
          </View>
          <View className="upload-page__coverage-row">
            {unlocked.map((dimension) => (
              <Text className="mono upload-page__cov-chip upload-page__cov-chip--on" key={dimension}>{dimension}</Text>
            ))}
          </View>
          <View className="upload-page__coverage-row">
            {locked.map((dimension) => (
              <Text className="mono upload-page__cov-chip upload-page__cov-chip--off" key={dimension}>{`🔒 ${dimension}`}</Text>
            ))}
          </View>
        </View>
      </View>

      <View className="upload-page__footer">
        <View className="upload-page__cta" onClick={() => void onStart()}>
          <Svg src={check("#fff")} width={18} height={14} />
          <Text className="upload-page__cta-text">开始局部评测</Text>
        </View>
        <View className="upload-page__switch">
          <Text className="upload-page__switch-text">切换为全面检测</Text>
          <Text className="upload-page__switch-sub">（3 角度解锁综合总分）</Text>
          <Svg src={chevronRight(C.text3)} width={6} height={11} />
        </View>
      </View>
    </View>
  );
}
