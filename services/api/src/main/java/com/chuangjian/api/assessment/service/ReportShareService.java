package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.dto.ReportShareVO;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.ReportShare;
import com.chuangjian.api.assessment.mapper.ReportShareMapper;
import com.chuangjian.api.common.AppProperties;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.common.IdGenerator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

/**
 * 报告分享服务。
 *
 * <p>为已就绪报告签发只读公开分享凭证并落库，删除评测时联动失效由历史服务调用 mapper 清理。
 */
@Slf4j
@Service
public class ReportShareService {

    private static final String PERMISSION_PUBLIC_READONLY = "public_readonly";

    private final AssessmentOwnership ownership;
    private final ReportShareMapper reportShareMapper;
    private final AppProperties appProperties;

    public ReportShareService(
            AssessmentOwnership ownership,
            ReportShareMapper reportShareMapper,
            AppProperties appProperties
    ) {
        this.ownership = ownership;
        this.reportShareMapper = reportShareMapper;
        this.appProperties = appProperties;
    }

    /**
     * 为评测报告生成分享凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验记录归属并确认报告已就绪（report 字段非空）</li>
     *   <li>生成 share_id、过期时间与公开只读权限并落库</li>
     *   <li>拼接分享链接返回凭证视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 分享凭证
     */
    @Transactional(rollbackFor = Exception.class)
    public ReportShareVO share(AuthContext authContext, String assessmentId) {
        Assessment assessment = ownership.require(authContext, assessmentId);
        if (assessment.getReport() == null || assessment.getReport().isBlank()) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "报告尚未就绪");
        }
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        ReportShare reportShare = new ReportShare();
        reportShare.setShareId(IdGenerator.next("sh_"));
        reportShare.setAssessmentId(assessmentId);
        reportShare.setOwnerType(authContext.subjectType());
        reportShare.setOwnerId(authContext.subjectId());
        reportShare.setPermission(PERMISSION_PUBLIC_READONLY);
        reportShare.setExpiresAt(now.plusDays(appProperties.getShareTtlDays()));
        reportShare.setCreatedAt(now);
        reportShareMapper.insert(reportShare);
        log.info("生成报告分享凭证, assessmentId={}, shareId={}", assessmentId, reportShare.getShareId());
        return ReportShareVO.builder()
                .shareId(reportShare.getShareId())
                .shareUrl(appProperties.getShareBaseUrl() + reportShare.getShareId())
                .expiresAt(reportShare.getExpiresAt())
                .permission(PERMISSION_PUBLIC_READONLY)
                .build();
    }
}
