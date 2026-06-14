import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi, uploadApi } from "@/api/services";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { MetaLabel } from "@/components/MetaLabel";
import { WinGlyph } from "@/components/WinGlyph";
import { Svg } from "@/components/Svg";
import { infoCircle, uploadArrow, check, closeX, chevronRight } from "@/components/icons";
import { C } from "@/styles/palette";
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

/**
 * 随手上传 / 局部评测入口（设计稿 Screen2b）。
 *
 * 还原要点：说明 banner（仅评测看得到的）、虚线拖放区、已上传项（缩略图 +
 * 自动识别角度徽标 + 解锁维度绿芯片 / 低置信「无法识别」脉冲态）、本次可评测 vs
 * 待解锁锁定面板、墨色主 CTA。detectSlot 识别与 create("partial") 提交逻辑不变。
 *
 * @param initialFiles 预置待识别图片路径（测试与相册批量入口使用）。
 */
export default function Upload({ initialFiles = [] }: { initialFiles?: string[] }) {
  const [items, setItems] = useState<Array<{ path: string; slot: string; requires_user_confirmation?: boolean; confidence?: number }>>([]);

  useEffect(() => {
    let cancelled = false;
    const detect = async () => {
      const next = await Promise.all(
        initialFiles.map(async (filePath) => {
          const result = (await uploadApi.detectSlot(filePath)) as {
            slot: string;
            confidence: number;
            requires_user_confirmation?: boolean;
          };
          return {
            path: filePath,
            slot: result.slot,
            confidence: result.confidence,
            requires_user_confirmation: result.requires_user_confirmation
          };
        })
      );
      if (!cancelled) {
        setItems(next);
      }
    };
    if (initialFiles.length > 0) {
      void detect();
    }
    return () => {
      cancelled = true;
    };
  }, [initialFiles]);

  const onStart = async () => {
    const created = await assessmentApi.create("partial");
    Taro.navigateTo({ url: `/pages/report/index?id=${created.assessment_id}` });
  };

  const unlocked = Array.from(new Set(items.flatMap((item) => SLOT_DIMENSIONS[item.slot] ?? [])));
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

      <View className="upload-page__dropzone">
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
          const ok = !item.requires_user_confirmation;
          const detected = ok
            ? `${item.slot} · ${SLOT_LABELS[item.slot] ?? "已识别"}`
            : "无法识别";
          const dims = ok ? SLOT_DIMENSIONS[item.slot] ?? [] : [];
          return (
            <View className="upload-page__item" key={item.path}>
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
