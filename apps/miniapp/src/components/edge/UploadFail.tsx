import { View, Text } from "@tarojs/components";
import { StateScreen, Btn } from "./ui";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { warning } from "@/components/icons";
import { C } from "@/styles/palette";
import "./UploadFail.scss";

const FILE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="3" y="2" width="14" height="16" rx="2" stroke="${C.text3}" stroke-width="1.5"/><path d="M7 7h6M7 10h4" stroke="${C.text3}" stroke-width="1.4" stroke-linecap="round"/></svg>`;

const FAILED = [
  { name: "IMG_8834.jpg", error: "文件超过上限（8 MB）", size: "12.3 MB" },
  { name: "screenshot.png", error: "截图不支持，请上传实拍", size: "1.1 MB" },
  { name: "window_cut.heic", error: "格式解析失败", size: "4.7 MB" }
];

/**
 * 上传失败（设计稿 Screen_UploadFail）：逐文件错误明细，可跳过或替换。
 */
export function UploadFail({ onSkipAll }: { onSkipAll?: () => void }) {
  return (
    <StateScreen
      navTitle="上传失败"
      back
      centered={false}
      footer={<Btn variant="accent" onClick={onSkipAll}>跳过全部，继续采集</Btn>}
    >
      <View className="ufail__banner">
        <Svg src={warning(C.red)} width={20} height={20} />
        <View className="ufail__banner-body">
          <Text className="ufail__banner-title">3 个文件未能上传</Text>
          <Text className="ufail__banner-desc">其余图片已正常上传，请处理以下文件后继续</Text>
        </View>
      </View>

      <View className="ufail__head">
        <MetaLabel>失败明细</MetaLabel>
      </View>

      {FAILED.map((f) => (
        <View className="ufail__card" key={f.name}>
          <View className="ufail__card-head">
            <View className="ufail__file-icon">
              <Svg src={FILE_ICON} width={18} height={18} />
            </View>
            <View className="ufail__file-info">
              <Text className="ufail__file-name">{f.name}</Text>
              <View className="ufail__file-meta">
                <Text className="mono ufail__file-error">{f.error}</Text>
                <Text className="mono ufail__file-size">{f.size}</Text>
              </View>
            </View>
          </View>
          <View className="ufail__card-actions">
            <View className="ufail__btn ufail__btn--ghost">
              <Text className="ufail__btn-text">跳过此文件</Text>
            </View>
            <View className="ufail__btn ufail__btn--accent">
              <Text className="ufail__btn-text ufail__btn-text--accent">选择替代文件</Text>
            </View>
          </View>
        </View>
      ))}
    </StateScreen>
  );
}
