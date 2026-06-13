import { useEffect, useState } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { completionApi } from "@/api/services";
import "./index.scss";

export default function Reshoot() {
  const id = (Taro.useRouter().params.id as string) ?? "as_1";
  const [payload, setPayload] = useState<{
    missing_slots?: string[];
    unlock_dimensions?: string[];
    required_for_overall?: string[];
  }>({});

  useEffect(() => {
    void completionApi.missingSlots(id).then((result) => setPayload(result as typeof payload));
  }, [id]);

  const onResubmit = async () => {
    await completionApi.resubmit(id);
    Taro.navigateTo({ url: `/pages/measuring/index?id=${id}` });
  };

  return (
    <View className="reshoot-page">
      <Text className="reshoot-page__headline">{`可解锁 ${(payload.unlock_dimensions ?? []).length} 项评分`}</Text>
      <View className="reshoot-page__cards">
        {(payload.missing_slots ?? []).map((slot) => (
          <View className="reshoot-page__card" key={slot}>
            <Text>{slot}</Text>
            {(payload.unlock_dimensions ?? []).map((dimension) => (
              <Text key={`${slot}-${dimension}`}>{dimension}</Text>
            ))}
          </View>
        ))}
      </View>
      <View className="reshoot-page__cta" onClick={() => void onResubmit()}>
        <Text>一键补拍全部</Text>
      </View>
    </View>
  );
}
