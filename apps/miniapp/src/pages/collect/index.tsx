import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { assessmentApi } from "@/api/services";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { MetaLabel } from "@/components/MetaLabel";
import { WinGlyph } from "@/components/WinGlyph";
import { Svg } from "@/components/Svg";
import { ring, plus, check } from "@/components/icons";
import { C } from "@/styles/palette";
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
  const remaining = REQUIRED.length - requiredDone;

  const onStart = async () => {
    if (!ready || !assessmentId) {
      return;
    }
    await assessmentApi.submit(assessmentId);
    Taro.navigateTo({ url: "/pages/measuring/index" });
  };

  return (
    <View className="collect">
      <StatusBar />
      <NavBar
        title="证据采集"
        sub={`6 个角度 · 已采集 ${filledSlots.length}`}
        back
        right={<Text className="collect__nav-help">说明</Text>}
      />

      <View className="collect__summary">
        <View className="collect__ring">
          <Svg src={ring(requiredDone, REQUIRED.length)} width={44} height={44} />
          <Text className="mono collect__ring-num">{`${requiredDone}/${REQUIRED.length}`}</Text>
        </View>
        <View className="collect__summary-copy">
          <Text className="collect__summary-title">{`必拍角度还差 ${remaining} 项`}</Text>
          <Text className="collect__summary-desc">每个角度可拍摄或上传多张，取最清晰的一张参与测量</Text>
        </View>
      </View>

      <View className="collect__list">
        <MetaLabel>采集清单</MetaLabel>
        <View className="collect__grid">
          {SLOT_LABELS.map((slot) => {
            const filled = filledSlots.includes(slot.code);
            return (
              <View
                className={`collect__slot ${filled ? "collect__slot--filled" : "collect__slot--empty"}`}
                key={slot.code}
              >
                {filled ? (
                  <>
                    <View className="collect__thumb">
                      <WinGlyph />
                      <View className="collect__check">
                        <Svg src={check("#fff")} width={11} height={8} />
                      </View>
                    </View>
                    <View className="collect__slot-foot">
                      <Text className="collect__slot-label">{slot.label}</Text>
                      <Text className="mono collect__slot-add">＋ 添加</Text>
                    </View>
                  </>
                ) : (
                  <View className="collect__slot-empty-body">
                    <View className="collect__plus">
                      <Svg src={plus(C.text2)} width={18} height={18} />
                    </View>
                    <Text className="collect__slot-label">{slot.label}</Text>
                    <Text className={`mono collect__slot-flag ${slot.req ? "collect__slot-flag--req" : ""}`}>
                      {slot.req ? "必拍" : "可选"}
                    </Text>
                    <View className="collect__slot-actions">
                      <Text className="mono collect__slot-chip">拍摄</Text>
                      <Text className="mono collect__slot-chip">上传</Text>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </View>

      <View className="collect__footer">
        <View
          className={`collect__cta ${ready ? "collect__cta--ready" : ""}`}
          onClick={() => void onStart()}
        >
          <Text>{ready ? "开始测量分析" : `还需补齐 ${remaining} 个必拍角度`}</Text>
        </View>
      </View>
    </View>
  );
}
