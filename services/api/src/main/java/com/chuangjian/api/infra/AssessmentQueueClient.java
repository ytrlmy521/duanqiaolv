package com.chuangjian.api.infra;

import java.util.List;
import java.util.Map;

public interface AssessmentQueueClient {

    /**
     * 将评测消息写入异步队列。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>序列化 assessment 与 owner 信息</li>
     *   <li>写入队列中等待 worker 消费</li>
     *   <li>返回以便调用链继续更新状态</li>
     * </ol>
     *
     * @param payload 队列消息
     * @return 无返回值
     */
    void enqueue(Map<String, String> payload);

    /**
     * 读取当前待处理消息快照。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>访问底层队列或替身存储</li>
     *   <li>复制当前未消费消息集合</li>
     *   <li>返回给测试或监控逻辑使用</li>
     * </ol>
     *
     * @return 待处理消息列表
     */
    List<Map<String, String>> pendingRecords();
}
