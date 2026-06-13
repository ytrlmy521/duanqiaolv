import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi, uploadApi } from "@/api/services";
import "./index.scss";

const SLOT_DIMENSIONS: Record<string, string[]> = {
  OVERALL: ["型材诚意", "整体比例", "喷涂润泽"],
  CORNER: ["拼角工艺"],
  HARDWARE: ["五金品质"],
  SECTION: ["型材壁厚", "隔热条材质"],
  DRAINAGE: ["排水设计"],
  SEAL: ["密封胶条"]
};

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

  return (
    <View className="upload-page">
      <Text className="upload-page__banner">有几张传几张，仅评测看得到的</Text>
      <View className="upload-page__dropzone">
        <Text>点击选择 / 拖入图片</Text>
      </View>
      <View className="upload-page__list">
        {items.map((item) => (
          <View className="upload-page__item" key={item.path}>
            <Text>{item.requires_user_confirmation ? "需手动确认角度" : item.slot}</Text>
            <Text>
              {item.requires_user_confirmation
                ? "无法识别"
                : `${Math.round((item.confidence ?? 0) * 100)}%`}
            </Text>
          </View>
        ))}
      </View>
      <View className="upload-page__dims">
        {unlocked.map((dimension) => (
          <Text key={dimension}>{dimension}</Text>
        ))}
      </View>
      <View className="upload-page__cta" onClick={() => void onStart()}>
        <Text>开始局部评测</Text>
      </View>
    </View>
  );
}
