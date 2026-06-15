import { useEffect } from "react";
import { View, Text } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";
import { goBack } from "@/utils/navigation";
import { useAssessmentPolling } from "@/hooks/useAssessmentPolling";
import { StatusBar } from "@/components/StatusBar";
import { NavBar } from "@/components/NavBar";
import { MetaLabel } from "@/components/MetaLabel";
import { Svg } from "@/components/Svg";
import { scanWindow, check } from "@/components/icons";
import { C } from "@/styles/palette";
import "./index.scss";

/**
 * 把后端 phase 字段映射为设计稿三态：已完成 / 进行中 / 待测。
 */
function chipState(phase: string): "done" | "active" | "pending" {
  if (phase === "done" || phase === "completed" || phase === "完成") return "done";
  if (phase === "active" || phase === "measuring" || phase === "running" || phase === "测量中") return "active";
  return "pending";
}

/**
 * 测量分析中（设计稿 Screen4）：精密仪表取景 + 扫描线 + 维度逐项点亮。
 *
 * 还原要点：窗形测量图与 azure 扫描线、「正在测量」MetaLabel、确定性进度条、
 * 维度芯片三态（已完成打勾 / 进行中脉冲 / 待测灰）。轮询与就绪跳转逻辑保留不变。
 */
export default function Measuring() {
  const routeId = Taro.useRouter().params.id as string | undefined;
  const assessmentId = routeId ?? useAssessmentStore.getState().assessmentId ?? "pending";
  const polling = useAssessmentPolling(assessmentId);

  useEffect(() => {
    if (polling.resultReady) {
      Taro.redirectTo({ url: `/pages/report/index?id=${assessmentId}` });
    }
  }, [assessmentId, polling.resultReady]);

  useEffect(() => {
    if (polling.state === "QUEUED" && useOverlayStore.getState().top()?.kind !== "Queued") {
      useOverlayStore.getState().open("Queued", {
        onLeave: () => {
          useOverlayStore.getState().close();
          goBack();
        },
        onStay: () => {
          useOverlayStore.getState().close();
        }
      });
    }
  }, [polling.state]);

  useEffect(() => {
    if (polling.state === "FAILED") {
      useOverlayStore.getState().open("AnalysisFail", {
        onRetry: () => {
          useOverlayStore.getState().close();
          goBack();
        }
      });
    }
  }, [polling.state]);

  return (
    <View className="measuring">
      <StatusBar />
      <NavBar title="测量分析中" />

      <View className="measuring__body">
        <View className="measuring__scan">
          <Svg src={scanWindow()} width={150} height={150} />
          <View className="measuring__scan-line" />
        </View>

        <View className="measuring__meta">
          <MetaLabel tick>正在测量</MetaLabel>
        </View>
        <Text className="measuring__title">逐项核验拼角与喷涂工艺</Text>
        <View className="measuring__eta">
          <Text className="mono measuring__eta-label">预计剩余</Text>
          <Text className="mono measuring__eta-value">00:12</Text>
        </View>

        <View className="measuring__progress">
          <View className="measuring__progress-head">
            <Text className="mono measuring__progress-label">多维交叉测量</Text>
            <Text className="mono measuring__progress-pct">{`${polling.progress}%`}</Text>
          </View>
          <View className="measuring__progress-track">
            <View className="measuring__progress-fill" style={{ width: `${polling.progress}%` }} />
          </View>
        </View>

        <View className="measuring__chips">
          {polling.dimensions.map((dimension) => {
            const st = chipState(dimension.phase);
            return (
              <View className={`measuring__chip measuring__chip--${st}`} key={dimension.label}>
                {st === "done" ? <Svg src={check(C.green)} width={9} height={7} /> : null}
                {st === "active" ? <View className="measuring__chip-pulse" /> : null}
                <Text className="mono measuring__chip-text">{dimension.label}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}
