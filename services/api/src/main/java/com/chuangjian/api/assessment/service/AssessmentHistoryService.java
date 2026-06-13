package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.dto.AssessmentListItemVO;
import com.chuangjian.api.assessment.dto.AssessmentListPageVO;
import com.chuangjian.api.assessment.dto.AssessmentStatsVO;
import com.chuangjian.api.assessment.dto.AssessmentVO;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentArtifact;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.assessment.mapper.AssessmentArtifactMapper;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.assessment.mapper.ReportShareMapper;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 历史管理服务。
 *
 * <p>承载历史列表读取。列表读取在内存层解析 report JSON，
 * 以兼容 H2/PostgreSQL 差异，消费者历史量级小，采用全量拉取 + 内存筛选分页。
 */
@Slf4j
@Service
public class AssessmentHistoryService {

    private static final Set<String> ALLOWED_TIERS = Set.of("卓越", "良好", "一般", "较差");

    private final AssessmentMapper assessmentMapper;
    private final AssessmentImageMapper assessmentImageMapper;
    private final AssessmentArtifactMapper assessmentArtifactMapper;
    private final ReportShareMapper reportShareMapper;
    private final ReportSummaryExtractor summaryExtractor;
    private final AssessmentOwnership ownership;
    private final AssessmentService assessmentService;

    public AssessmentHistoryService(
            AssessmentMapper assessmentMapper,
            AssessmentImageMapper assessmentImageMapper,
            AssessmentArtifactMapper assessmentArtifactMapper,
            ReportShareMapper reportShareMapper,
            ReportSummaryExtractor summaryExtractor,
            AssessmentOwnership ownership,
            AssessmentService assessmentService
    ) {
        this.assessmentMapper = assessmentMapper;
        this.assessmentImageMapper = assessmentImageMapper;
        this.assessmentArtifactMapper = assessmentArtifactMapper;
        this.reportShareMapper = reportShareMapper;
        this.summaryExtractor = summaryExtractor;
        this.ownership = ownership;
        this.assessmentService = assessmentService;
    }

    /**
     * 查询当前主体历史列表。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>全量拉取当前主体名下评测并解析报告摘要</li>
     *   <li>按 tier 条件过滤后构造历史列表项</li>
     *   <li>按游标截取一页并返回 next_cursor</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param tier 档位筛选，可为空
     * @param cursor 游标，可为空
     * @param limit 每页条数
     * @return 历史列表分页结果
     */
    public AssessmentListPageVO list(AuthContext authContext, String tier, String cursor, int limit) {
        validateTier(tier);
        validateLimit(limit);
        List<Assessment> all = assessmentMapper.selectAllByOwner(authContext.subjectType(), authContext.subjectId());
        Map<String, Integer> imageCounts = buildImageCountMap(authContext);
        List<AssessmentListItemVO> filtered = new ArrayList<>();
        for (Assessment assessment : all) {
            ReportSummaryExtractor.Summary summary = summaryExtractor.extract(assessment);
            if (tier != null && !tier.isBlank() && !tier.equals(summary.tier())) {
                continue;
            }
            filtered.add(AssessmentListItemVO.builder()
                    .assessmentId(assessment.getAssessmentId())
                    .label(assessment.getLabel())
                    .reportType(summary.reportType())
                    .tier(summary.tier())
                    .score(summary.score())
                    .date(assessment.getCreatedAt())
                    .imgs(imageCounts.getOrDefault(assessment.getAssessmentId(), 0))
                    .build());
        }

        int start = cursor == null || cursor.isBlank() ? 0 : indexAfter(filtered, decodeCursor(cursor));
        int end = Math.min(start + limit, filtered.size());
        List<AssessmentListItemVO> page = new ArrayList<>(filtered.subList(start, end));
        String nextCursor = end < filtered.size() && !page.isEmpty() ? encodeCursor(page.get(page.size() - 1)) : null;
        return new AssessmentListPageVO(page, nextCursor);
    }

    /**
     * 游标载荷：created_at 毫秒 + assessment_id，用于稳定分页。
     *
     * @param millis 创建时间毫秒值
     * @param assessmentId 评测 ID
     */
    private record Cursor(long millis, String assessmentId) {
    }

    private int indexAfter(List<AssessmentListItemVO> items, Cursor cursor) {
        for (int index = 0; index < items.size(); index++) {
            AssessmentListItemVO item = items.get(index);
            long millis = item.date().toInstant().toEpochMilli();
            String assessmentId = item.assessmentId();
            if (millis < cursor.millis() || (millis == cursor.millis() && assessmentId.compareTo(cursor.assessmentId()) < 0)) {
                return index;
            }
        }
        return items.size();
    }

    private String encodeCursor(AssessmentListItemVO item) {
        String raw = item.date().toInstant().toEpochMilli() + ":" + item.assessmentId();
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }

    private Cursor decodeCursor(String cursor) {
        try {
            String raw = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8);
            int separatorIndex = raw.indexOf(':');
            if (separatorIndex <= 0 || separatorIndex >= raw.length() - 1) {
                throw new BusinessException(ErrorCode.BAD_REQUEST, "cursor 格式非法");
            }
            return new Cursor(Long.parseLong(raw.substring(0, separatorIndex)), raw.substring(separatorIndex + 1));
        } catch (BusinessException exception) {
            throw exception;
        } catch (RuntimeException exception) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "cursor 格式非法");
        }
    }

    private void validateTier(String tier) {
        if (tier != null && (tier.isBlank() || !ALLOWED_TIERS.contains(tier))) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "tier 仅支持 卓越/良好/一般/较差");
        }
    }

    private void validateLimit(int limit) {
        if (limit < 1 || limit > 100) {
            throw new BusinessException(ErrorCode.BAD_REQUEST, "limit 必须在 1 到 100 之间");
        }
    }

    private Map<String, Integer> buildImageCountMap(AuthContext authContext) {
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (Map<String, Object> row : assessmentMapper.selectImageCountsByOwner(authContext.subjectType(), authContext.subjectId())) {
            String assessmentId = String.valueOf(row.get("assessment_id"));
            Number imageCount = (Number) row.get("imgs");
            counts.put(assessmentId, imageCount == null ? 0 : imageCount.intValue());
        }
        return counts;
    }

    /**
     * 聚合当前主体历史统计。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>全量拉取 owner 名下评测并解析报告摘要</li>
     *   <li>累计总数、综合分均值与待补拍（partial）数</li>
     *   <li>无任何综合分时 avg_score 返回 null</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @return 聚合统计
     */
    public AssessmentStatsVO stats(AuthContext authContext) {
        List<Assessment> all = assessmentMapper.selectAllByOwner(authContext.subjectType(), authContext.subjectId());
        int total = all.size();
        int pendingReshoot = 0;
        long scoreSum = 0;
        int scoreCount = 0;
        for (Assessment assessment : all) {
            ReportSummaryExtractor.Summary summary = summaryExtractor.extract(assessment);
            if ("partial".equals(summary.reportType())) {
                pendingReshoot++;
            }
            if (summary.score() != null) {
                scoreSum += summary.score();
                scoreCount++;
            }
        }
        Integer avgScore = scoreCount == 0 ? null : Math.round((float) scoreSum / scoreCount);
        return new AssessmentStatsVO(total, avgScore, pendingReshoot);
    }

    /**
     * 重命名评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验记录归属于当前主体</li>
     *   <li>更新展示名称并落库</li>
     *   <li>复用详情查询返回最新评测视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @param label 新名称
     * @return 评测详情
     */
    @Transactional(rollbackFor = Exception.class)
    public AssessmentVO rename(AuthContext authContext, String assessmentId, String label) {
        Assessment assessment = ownership.require(authContext, assessmentId);
        assessment.setLabel(label);
        assessmentMapper.updateById(assessment);
        return assessmentService.get(authContext, assessmentId);
    }

    /**
     * 删除评测记录并联动隐私清理。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验记录归属于当前主体</li>
     *   <li>删除关联图片、中间产物与分享凭证</li>
     *   <li>删除评测主记录，确保删除后不可再访问</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     */
    @Transactional(rollbackFor = Exception.class)
    public void delete(AuthContext authContext, String assessmentId) {
        ownership.require(authContext, assessmentId);
        assessmentImageMapper.delete(new LambdaQueryWrapper<AssessmentImage>()
                .eq(AssessmentImage::getAssessmentId, assessmentId));
        assessmentArtifactMapper.delete(new LambdaQueryWrapper<AssessmentArtifact>()
                .eq(AssessmentArtifact::getAssessmentId, assessmentId));
        reportShareMapper.deleteByAssessmentId(assessmentId);
        assessmentMapper.deleteById(assessmentId);
        log.info("删除评测并联动清理, assessmentId={}", assessmentId);
    }
}
