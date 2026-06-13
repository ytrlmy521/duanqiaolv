package com.chuangjian.api.engine;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentImage;

import java.util.List;

/**
 * 评测引擎输入。
 *
 * <p>执行步骤：
 * <ol>
 *   <li>携带当前评测实体供报告装配使用</li>
 *   <li>携带已登记图片供质量、测量、评分阶段消费</li>
 *   <li>在补全重算时附带上一版报告快照走增量合并路径</li>
 * </ol>
 *
 * @param assessment 当前评测
 * @param images 当前图片列表
 * @param priorReportJson 上一版报告 JSON，首次提交时为空
 */
public record EngineInput(Assessment assessment, List<AssessmentImage> images, String priorReportJson) {

    /**
     * 构造首次评测输入。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>接收当前评测实体</li>
     *   <li>接收当前图片列表</li>
     *   <li>默认 priorReportJson 为空走全量评测路径</li>
     * </ol>
     *
     * @param assessment 当前评测
     * @param images 当前图片列表
     */
    public EngineInput(Assessment assessment, List<AssessmentImage> images) {
        this(assessment, images, null);
    }
}
