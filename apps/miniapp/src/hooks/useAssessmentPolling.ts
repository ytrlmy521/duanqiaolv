import { useEffect, useRef, useState } from "react";
import { assessmentApi } from "@/api/services";
import type { AssessmentStatusDimension } from "@/api/types";

export interface PollingState {
  state?: string;
  progress: number;
  dimensions: AssessmentStatusDimension[];
  resultReady: boolean;
  retryable: boolean;
}

/**
 * 轮询评测状态，驱动测量分析中页面。
 *
 * 执行步骤：
 * 1. 首次进入时立即请求一次状态
 * 2. 根据服务端返回的 next_poll_ms 继续递归轮询
 * 3. 报告就绪或失败时停止轮询
 *
 * @param assessmentId 评测任务 ID
 * @returns 当前轮询状态
 */
export function useAssessmentPolling(assessmentId: string): PollingState {
  const [state, setState] = useState<PollingState>({
    progress: 0,
    dimensions: [],
    resultReady: false,
    retryable: false
  });
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    let cancelled = false;

    // 第一步：定义轮询函数
    const poll = async () => {
      const next = await assessmentApi.status(assessmentId);
      if (cancelled) {
        return;
      }

      // 第二步：根据服务端状态更新本地页面
      setState({
        state: next.state,
        progress: next.progress ?? 0,
        dimensions: next.dimensions ?? [],
        resultReady: Boolean(next.result_ready),
        retryable: Boolean(next.retryable)
      });

      // 第三步：未完成时继续轮询
      if (next.result_ready || next.state === "FAILED") {
        return;
      }
      timer.current = setTimeout(poll, next.next_poll_ms ?? 1500);
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [assessmentId]);

  return state;
}
