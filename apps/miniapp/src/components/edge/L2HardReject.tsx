import { View, Text } from "@tarojs/components";
import { Svg } from "@/components/Svg";
import { bigBan } from "@/components/edgeIcons";
import { C } from "@/styles/palette";
import "./L2HardReject.scss";

const STATS: Array<[string, string, string]> = [
  ["OVERALL", "整窗正面", "0.09"],
  ["CORNER", "拼角特写", "0.14"],
  ["HARDWARE", "执手五金", "0.11"]
];

/**
 * L2 硬打回（设计稿 Screen_L2HardReject）：全部图位均不达最低质量门槛，全屏暗色。
 */
export function L2HardReject({ onReshoot, onUpload, onCancel }: { onReshoot?: () => void; onUpload?: () => void; onCancel?: () => void }) {
  return (
    <View className="l2reject">
      <View className="l2reject__statusbar">
        <Text className="mono l2reject__time">9:41</Text>
      </View>
      <View className="l2reject__nav">
        <Text className="l2reject__nav-title">图片质量检查</Text>
      </View>

      <View className="l2reject__body">
        <View className="l2reject__icon">
          <Svg src={bigBan(C.red, 32)} width={32} height={32} />
        </View>
        <Text className="mono l2reject__kicker">L2 · 硬打回</Text>
        <Text className="l2reject__title">全部图片未达最低质量门槛</Text>
        <Text className="l2reject__desc">所有提交的图片清晰度均低于 L2 下限（0.40），无法启动测量。请重新拍摄</Text>

        <View className="l2reject__table">
          <View className="l2reject__thead">
            <Text className="mono l2reject__thead-l">图位</Text>
            <Text className="mono l2reject__thead-r">清晰度 / 阈值 0.40</Text>
          </View>
          {STATS.map(([code, name, val], i) => (
            <View className={i < STATS.length - 1 ? "l2reject__row l2reject__row--div" : "l2reject__row"} key={code}>
              <View className="l2reject__row-l">
                <Text className="l2reject__row-name">{name}</Text>
                <Text className="mono l2reject__row-code">{code}</Text>
              </View>
              <Text className="mono l2reject__row-val">{val}</Text>
            </View>
          ))}
        </View>

        <View className="l2reject__actions">
          <View className="l2reject__cta" onClick={onReshoot}>
            <Text className="l2reject__cta-text">重新拍摄全部图位</Text>
          </View>
          <View className="l2reject__ghost" onClick={onUpload}>
            <Text className="l2reject__ghost-text">上传其他照片</Text>
          </View>
          <View className="l2reject__cancel" onClick={onCancel}>
            <Text className="l2reject__cancel-text">取消本次检测</Text>
          </View>
        </View>
      </View>
    </View>
  );
}
