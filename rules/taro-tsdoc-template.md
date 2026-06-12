# TSDoc 注释规范（前端）

## 标准模板

```tsx
/**
 * [一句话描述组件/hook/函数核心功能]
 *
 * 执行步骤（多步逻辑时）：
 * 1. [步骤1]
 * 2. [步骤2]
 * 3. [步骤3]
 *
 * @param [参数名] [参数含义]
 * @returns [返回值说明]
 */
```

## 完整示例（hook）

```tsx
/**
 * 轮询评测状态，驱动「测量分析中」页面。
 *
 * 执行步骤：
 * 1. 以 assessmentId 调 getAssessmentStatus
 * 2. 按返回的 next_poll_ms 定时重拉，进度单调更新
 * 3. result_ready 为真时停止轮询并拉取报告
 * 4. state 为 FAILED 时停止并暴露可重试标志
 *
 * @param assessmentId 评测任务 ID
 * @returns 当前状态、进度、维度点亮列表、是否可重试
 */
export function useAssessmentPolling(assessmentId: string): AssessmentPollingState {
  // 第一步：本地维护轮询状态
  const [status, setStatus] = useState<AssessmentStatus | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    // 第二步：递归轮询，间隔由服务端下发
    const poll = async () => {
      const next = await getAssessmentStatus(assessmentId);
      setStatus(next);
      if (next.result_ready || next.state === 'FAILED') return;
      timer = setTimeout(poll, next.next_poll_ms ?? 1500);
    };
    poll();

    // 第三步：卸载时清理定时器
    return () => clearTimeout(timer);
  }, [assessmentId]);

  return {
    state: status?.state,
    progress: status?.progress ?? 0,
    dimensions: status?.dimensions ?? [],
    retryable: status?.retryable ?? false,
  };
}
```

## 完整示例（service）

```tsx
/**
 * 获取评测报告（完整/局部/不可鉴定三态）。
 *
 * @param id 评测任务 ID
 * @param detail summary | full
 * @returns 报告对象，report_type 决定前端渲染形态
 */
export async function getReport(id: string, detail: 'summary' | 'full' = 'summary'): Promise<Report> {
  return http.get(`/assessments/${id}/report`, { params: { detail } });
}
```

## 要求

1. **所有导出的组件/hook/service 函数**必须有 TSDoc
2. **功能描述**：首行一句话
3. **执行步骤**：多步逻辑（如轮询、表单提交）必须列步骤（≥3 步）
4. **参数**：`@param` 给语义（类型由 TS 给）
5. **返回值**：`@returns`
6. **方法内步骤**：用 `// 第一步：xxx` 标注
7. **语言**：全部使用中文
