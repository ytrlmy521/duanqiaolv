package com.chuangjian.api.orchestration;

import com.chuangjian.api.assessment.service.AssessmentService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Map;

@Slf4j
@Component
public class AssessmentWorker {

    private final AssessmentService assessmentService;
    private final MockAssessmentEngine mockAssessmentEngine;

    public AssessmentWorker(AssessmentService assessmentService, MockAssessmentEngine mockAssessmentEngine) {
        this.assessmentService = assessmentService;
        this.mockAssessmentEngine = mockAssessmentEngine;
    }

    /**
     * 处理一条评测消息并推进状态机。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按 QUALITY_GATE → MEASURING → AGGREGATING 推进状态</li>
     *   <li>调用 mock 引擎生成报告 JSON</li>
     *   <li>完成评测并在异常时释放预留配额</li>
     * </ol>
     *
     * @param payload 队列消息
     * @return 无返回值
     */
    public void processOne(Map<String, String> payload) {
        String assessmentId = payload.get("assessment_id");
        String ownerType = payload.get("owner_type");
        String ownerId = payload.get("owner_id");
        try {
            assessmentService.advanceState(assessmentId, "QUALITY_GATE");
            assessmentService.advanceState(assessmentId, "MEASURING");
            assessmentService.advanceState(assessmentId, "AGGREGATING");
            String report = mockAssessmentEngine.buildMockReport(assessmentService.modeOf(assessmentId));
            assessmentService.complete(assessmentId, report, ownerType, ownerId);
            log.info("评测完成, assessmentId={}", assessmentId);
        } catch (Exception exception) {
            log.error("评测失败, assessmentId={}", assessmentId, exception);
            assessmentService.fail(assessmentId, ownerType, ownerId);
        }
    }
}
