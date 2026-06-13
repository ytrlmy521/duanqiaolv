package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import org.springframework.stereotype.Component;

import java.util.Objects;

/**
 * 评测归属校验组件。
 *
 * <p>统一封装「记录存在 + 属于当前主体」校验，供历史管理与分享服务复用，
 * 避免在多个 service 内重复 owner 比对逻辑。
 */
@Component
public class AssessmentOwnership {

    private final AssessmentMapper assessmentMapper;

    public AssessmentOwnership(AssessmentMapper assessmentMapper) {
        this.assessmentMapper = assessmentMapper;
    }

    /**
     * 加载并校验当前主体拥有的评测。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按 ID 加载评测，不存在抛 NOT_FOUND</li>
     *   <li>比对 owner_type 与 owner_id</li>
     *   <li>归属不符抛 FORBIDDEN，否则返回实体</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 归属校验通过的评测
     */
    public Assessment require(AuthContext authContext, String assessmentId) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        if (assessment == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        if (!Objects.equals(assessment.getOwnerType(), authContext.subjectType())
                || !Objects.equals(assessment.getOwnerId(), authContext.subjectId())) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return assessment;
    }
}
