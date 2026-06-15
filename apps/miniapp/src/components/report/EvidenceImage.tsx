import { useState } from "react";
import { View, Text, Image } from "@tarojs/components";
import { Svg } from "@/components/Svg";
import { evidencePhoto, magnifierDetail } from "@/components/icons";
import { useOverlayStore } from "@/store/overlayStore";
import "./EvidenceImage.scss";

/**
 * 证据图（设计稿 Screen6 ScoredCard）：灰底窗形线稿照片上高亮测量框，
 * 右上角放大镜呈现细节放大，并以红色虚线引线串联；左下角角度标签、
 * 右下角测量批注。
 *
 * 执行步骤：
 * 1. 铺底 evidencePhoto 线稿（aspectFill 覆盖容器）。
 * 2. 按 bbox 绝对定位红色高亮框（保留 testid 供测试断言坐标）。
 * 3. 叠加放大镜圆与引线、角度标签、批注。
 *
 * @param imageLabel 角度/编号标签（左下角胶囊）。
 * @param box 证据框：bbox=[x,y,w,h]（px）+ note 批注。
 */
export function EvidenceImage({
  imageLabel,
  box
}: {
  imageLabel: string;
  box: { bbox: number[]; note: string };
}) {
  const openOverlay = useOverlayStore((state) => state.open);
  const [loadFailed, setLoadFailed] = useState(false);
  const [x, y, width, height] = box.bbox;

  const handleLoadFail = () => {
    if (loadFailed) return;
    setLoadFailed(true);
    openOverlay("EvidenceLoadFail");
  };

  return (
    <View className="evidence-image">
      <Image
        src={`data:image/svg+xml,${encodeURIComponent(evidencePhoto())}`}
        mode="aspectFill"
        className="evidence-image__photo"
        onError={handleLoadFail}
      />
      <View className="evidence-image__leader" />
      <View
        data-testid="evidence-box"
        className="evidence-image__box"
        style={{
          left: `${x}px`,
          top: `${y}px`,
          width: `${width}px`,
          height: `${height}px`
        }}
      />
      <View className="evidence-image__mag">
        <Svg src={magnifierDetail()} width={70} height={70} mode="aspectFill" className="evidence-image__mag-img" />
      </View>
      <View className="evidence-image__label">
        <Text className="mono evidence-image__label-text">{imageLabel}</Text>
      </View>
      <View className="evidence-image__note">
        <Text className="evidence-image__note-text">{box.note}</Text>
      </View>
    </View>
  );
}
