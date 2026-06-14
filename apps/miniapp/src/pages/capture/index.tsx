import { View, Text } from "@tarojs/components";
import { Svg } from "@/components/Svg";
import { StatusBar } from "@/components/StatusBar";
import { closeX, bell, flipCamera, album, warning, check, viewfinderFrame, faintWindow } from "@/components/icons";
import { C } from "@/styles/palette";
import "./index.scss";

/**
 * 拍摄页（设计稿 Screen3）：深色取景界面，非阻塞质量提示。
 *
 * 还原要点：顶栏（关闭 / 居中标题+进度 / 提醒铃）、azure 四角取景框、
 * 中央对齐引导、已拍缩略图条、底部相册·快门·翻转三键。质量提示仅在
 * 有 `initialHint` 时浮现，且绝不禁用快门（非阻塞）。
 *
 * @param initialHint 质量提示文案；为空则不显示提示条。
 */
export default function Capture({ initialHint = "" }: { initialHint?: string }) {
  return (
    <View className="capture">
      <StatusBar light />

      <View className="capture__top">
        <View className="capture__top-btn">
          <Svg src={closeX("#fff")} width={22} height={22} />
        </View>
        <View className="capture__top-center">
          <Text className="capture__top-title">拼角特写</Text>
          <Text className="mono capture__top-sub">CORNER · 2 / 6</Text>
        </View>
        <View className="capture__top-btn">
          <Svg src={bell("#fff")} width={22} height={22} />
        </View>
      </View>

      {initialHint ? (
        <View className="capture__toast">
          <Svg src={warning("#fff")} width={15} height={15} />
          <Text className="capture__toast-text">{initialHint}</Text>
        </View>
      ) : null}

      <View className="capture__frame">
        <Svg src={faintWindow()} width={200} height={200} className="capture__frame-window" />
        <Svg src={viewfinderFrame(C.accent)} width={220} height={240} className="capture__frame-marks" />
        <View className="capture__frame-guide">
          <View className="capture__frame-dot" />
          <Text className="capture__frame-guide-text">将 45° 拼角对准取景框</Text>
        </View>
      </View>

      <View className="capture__strip">
        {[1, 2].map((i) => (
          <View className="capture__thumb" key={i}>
            <View className="capture__thumb-check">
              <Svg src={check("#fff")} width={9} height={7} />
            </View>
          </View>
        ))}
        <View className="capture__thumb capture__thumb--more">
          <Text className="mono capture__thumb-more-text">+4</Text>
        </View>
      </View>

      <View className="capture__controls">
        <View className="capture__album">
          <Svg src={album("#fff")} width={20} height={20} />
        </View>
        <View className="capture__shutter" data-testid="shutter">
          <View className="capture__shutter-core" />
        </View>
        <View className="capture__flip">
          <Svg src={flipCamera("#fff")} width={22} height={22} />
        </View>
      </View>

      <Text className="mono capture__hint">左下角可从相册批量上传</Text>
    </View>
  );
}
