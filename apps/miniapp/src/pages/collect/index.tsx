import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi } from "@/api/services";
import { MetaLabel } from "@/components/MetaLabel";
import { NavBar } from "@/components/NavBar";
import { useAssessmentStore } from "@/store/assessmentStore";
import "./index.scss";

const REQUIRED = ["OVERALL", "CORNER", "HARDWARE"] as const;
const SLOT_LABELS = [
  { code: "OVERALL", label: "整窗正面", req: true },
  { code: "CORNER", label: "拼角特写", req: true },
  { code: "HARDWARE", label: "执手五金", req: true },
  { code: "SECTION", label: "型材断面", req: false },
  { code: "DRAINAGE", label: "排水区域", req: false },
  { code: "SEAL", label: "胶条转角", req: false }
] as const;

export default function Collect() {
  const assessmentId = useAssessmentStore((state) => state.assessmentId);
  const filledSlots = useAssessmentStore((state) => state.filledSlots);
  const requiredDone = REQUIRED.filter((slot) => filledSlots.includes(slot)).length;
  const ready = requiredDone === REQUIRED.length;

  const onStart = async () => {
    if (!ready || !assessmentId) {
      return;
    }
    await assessmentApi.submit(assessmentId);
    Taro.navigateTo({ url: "/pages/measuring/index" });
  };

  return (
    <View className="collect">
      <NavBar title="证据采集" sub={`6 个角度 · 已采集 ${filledSlots.length}`} back />
      <View className="collect__summary">
        <Text>{`必拍角度还差 ${REQUIRED.length - requiredDone} 项`}</Text>
      </View>
      <MetaLabel>采集清单</MetaLabel>
      <View className="collect__grid">
        {SLOT_LABELS.map((slot) => {
          const filled = filledSlots.includes(slot.code);
          return (
            <View className={`collect__slot ${filled ? "collect__slot--filled" : ""}`} key={slot.code}>
              <Text>{slot.label}</Text>
              <Text>{slot.req ? "必拍" : "可选"}</Text>
            </View>
          );
        })}
      </View>
      <View className={`collect__cta ${ready ? "collect__cta--ready" : ""}`} onClick={() => void onStart()}>
        <Text>{ready ? "开始测量分析" : `还需补齐 ${REQUIRED.length - requiredDone} 个必拍角度`}</Text>
      </View>
    </View>
  );
}
