import { View, Text } from "@tarojs/components";
import "./EvidenceImage.scss";

export function EvidenceImage({
  imageLabel,
  box
}: {
  imageLabel: string;
  box: { bbox: number[]; note: string };
}) {
  const [x, y, width, height] = box.bbox;
  return (
    <View className="evidence-image">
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
      <Text>{imageLabel}</Text>
      <Text>{box.note}</Text>
    </View>
  );
}
