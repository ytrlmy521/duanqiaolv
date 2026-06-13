import { View, Text } from "@tarojs/components";
import "./index.scss";

export default function Capture({ initialHint = "" }: { initialHint?: string }) {
  return (
    <View className="capture">
      <View className="capture__top">
        <Text>拼角特写</Text>
      </View>
      {initialHint ? (
        <View className="capture__hint">
          <Text>{initialHint}</Text>
        </View>
      ) : null}
      <View className="capture__frame">
        <Text>将 45° 拼角对准取景框</Text>
      </View>
      <View className="capture__controls">
        <View className="capture__album">
          <Text>相册</Text>
        </View>
        <View className="capture__shutter" data-testid="shutter">
          <Text>拍摄</Text>
        </View>
        <View className="capture__flip">
          <Text>翻转</Text>
        </View>
      </View>
    </View>
  );
}
