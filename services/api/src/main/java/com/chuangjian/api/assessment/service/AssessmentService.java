package com.chuangjian.api.assessment.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.chuangjian.api.assessment.dto.AssessmentResubmitVO;
import com.chuangjian.api.assessment.dto.AssessmentStatusVO;
import com.chuangjian.api.assessment.dto.AssessmentVO;
import com.chuangjian.api.assessment.dto.CollectProgressVO;
import com.chuangjian.api.assessment.dto.CreateAssessmentRequest;
import com.chuangjian.api.assessment.dto.ImageRegistrationVO;
import com.chuangjian.api.assessment.dto.MissingSlotsVO;
import com.chuangjian.api.assessment.exception.QualityRejectedException;
import com.chuangjian.api.assessment.dto.RegisterImageRequest;
import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentArtifact;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.assessment.mapper.AssessmentArtifactMapper;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.billing.config.RateLimitProperties;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.common.IdGenerator;
import com.chuangjian.api.infra.AssessmentQueueClient;
import com.chuangjian.api.infra.OssStsService;
import com.chuangjian.api.infra.RateLimiter;
import com.chuangjian.api.quota.service.QuotaService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Slf4j
@Service
public class AssessmentService {

    private static final List<String> REQUIRED_SLOTS = List.of("OVERALL", "CORNER", "HARDWARE", "SECTION", "DRAINAGE", "SEAL");
    private static final Set<String> MIN_FULL_EVIDENCE = Set.of("OVERALL", "CORNER", "HARDWARE");
    private static final Set<String> ACTIVE_STAGES = Set.of("QUEUED", "QUALITY_GATE", "MEASURING", "AGGREGATING");
    private static final String STATUS_DIMENSIONS = "status_dimensions";

    private final AssessmentMapper assessmentMapper;
    private final AssessmentImageMapper assessmentImageMapper;
    private final AssessmentArtifactMapper assessmentArtifactMapper;
    private final OssStsService ossStsService;
    private final AssessmentQueueClient assessmentQueueClient;
    private final QuotaService quotaService;
    private final ObjectMapper objectMapper;
    private final RateLimiter rateLimiter;
    private final RateLimitProperties rateLimitProperties;
    private final MissingSlotDeriver missingSlotDeriver;
    private final SlotDetectionService slotDetectionService;
    private final ImageQualityService imageQualityService;

    public AssessmentService(
            AssessmentMapper assessmentMapper,
            AssessmentImageMapper assessmentImageMapper,
            AssessmentArtifactMapper assessmentArtifactMapper,
            OssStsService ossStsService,
            AssessmentQueueClient assessmentQueueClient,
            QuotaService quotaService,
            ObjectMapper objectMapper,
            RateLimiter rateLimiter,
            RateLimitProperties rateLimitProperties,
            MissingSlotDeriver missingSlotDeriver,
            SlotDetectionService slotDetectionService,
            ImageQualityService imageQualityService
    ) {
        this.assessmentMapper = assessmentMapper;
        this.assessmentImageMapper = assessmentImageMapper;
        this.assessmentArtifactMapper = assessmentArtifactMapper;
        this.ossStsService = ossStsService;
        this.assessmentQueueClient = assessmentQueueClient;
        this.quotaService = quotaService;
        this.objectMapper = objectMapper;
        this.rateLimiter = rateLimiter;
        this.rateLimitProperties = rateLimitProperties;
        this.missingSlotDeriver = missingSlotDeriver;
        this.slotDetectionService = slotDetectionService;
        this.imageQualityService = imageQualityService;
    }

    /**
     * 创建新的评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按当前主体生成 assessment 聚合根</li>
     *   <li>初始化状态为 CREATED 与报告版本号</li>
     *   <li>落库后返回包含采集进度的评测视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param request 创建请求
     * @return 评测详情
     */
    @Transactional(rollbackFor = Exception.class)
    public AssessmentVO create(AuthContext authContext, CreateAssessmentRequest request) {
        Assessment assessment = new Assessment();
        assessment.setAssessmentId(IdGenerator.next("as_"));
        assessment.setOwnerType(authContext.subjectType());
        assessment.setOwnerId(authContext.subjectId());
        assessment.setMode(request.getMode());
        assessment.setState("CREATED");
        assessment.setLabel(request.getLabel());
        assessment.setReportVersion(0);
        assessment.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        assessmentMapper.insert(assessment);
        return toAssessmentVO(assessment);
    }

    /**
     * 查询评测详情与采集进度。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验当前主体是否拥有目标评测</li>
     *   <li>汇总图片槽位统计与缺口</li>
     *   <li>返回供采集页和历史页共用的详情结构</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 评测详情
     */
    public AssessmentVO get(AuthContext authContext, String assessmentId) {
        return toAssessmentVO(loadOwned(authContext, assessmentId));
    }

    /**
     * 签发上传凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验评测归属关系</li>
     *   <li>调用 OSS 凭证服务签发直传参数</li>
     *   <li>返回给客户端发起直传</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @param contentType 内容类型
     * @return 上传凭证
     */
    public UploadCredentialVO uploadCredential(AuthContext authContext, String assessmentId, String contentType) {
        loadOwned(authContext, assessmentId);
        return ossStsService.issueUploadCredential(assessmentId, contentType);
    }

    /**
     * 登记已上传图片。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验评测归属并确定图位</li>
     *   <li>创建图片记录并标记质检待处理</li>
     *   <li>必要时将评测状态推进到 COLLECTING</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @param request 图片登记请求
     * @return 图片登记结果
     */
    @Transactional(rollbackFor = Exception.class)
    public ImageRegistrationVO registerImage(AuthContext authContext, String assessmentId, RegisterImageRequest request) {
        Assessment assessment = loadOwned(authContext, assessmentId);
        if (!rateLimiter.tryAcquire("upload:owner:" + authContext.subjectId(),
                rateLimitProperties.getUploadPerHour(), 3600)) {
            throw new BusinessException(ErrorCode.UPLOAD_LIMIT_EXCEEDED);
        }
        if (assessmentImageMapper.selectByAssessmentId(assessmentId).size() >= rateLimitProperties.getMaxImagesPerAssessment()) {
            throw new BusinessException(ErrorCode.UPLOAD_LIMIT_EXCEEDED);
        }
        SlotDetectionService.DetectionResult detectionResult = request.getSlot() != null
                ? new SlotDetectionService.DetectionResult(request.getSlot(), 1.0d, List.of(), false)
                : slotDetectionService.detect(request.getObjectKey());
        String slot = detectionResult.slot();
        AssessmentImage assessmentImage = new AssessmentImage();
        assessmentImage.setImageId(IdGenerator.next("img_"));
        assessmentImage.setAssessmentId(assessmentId);
        assessmentImage.setSlot(slot);
        assessmentImage.setObjectKey(request.getObjectKey());
        assessmentImage.setUploadStatus("UPLOADED");
        assessmentImage.setQualityStatus("QUALITY_PENDING");
        assessmentImage.setDetectSlotStatus(detectionResult.requiresUserConfirmation() ? "SLOT_LOW_CONFIDENCE" : "SLOT_CONFIRMED");
        assessmentImage.setSelectedForMeasurement(!detectionResult.requiresUserConfirmation() && !"UNKNOWN".equals(slot));
        assessmentImage.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        assessmentImageMapper.insert(assessmentImage);
        if ("CREATED".equals(assessment.getState())) {
            assessment.setState("COLLECTING");
            assessmentMapper.updateById(assessment);
        }
        return ImageRegistrationVO.builder()
                .imageId(assessmentImage.getImageId())
                .slot("UNKNOWN".equals(slot) ? null : slot)
                .uploadStatus(assessmentImage.getUploadStatus())
                .qualityStatus(assessmentImage.getQualityStatus())
                .detectSlotStatus(assessmentImage.getDetectSlotStatus())
                .selectedForMeasurement(assessmentImage.getSelectedForMeasurement())
                .build();
    }

    /**
     * 删除指定评测图片。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验评测归属关系</li>
     *   <li>删除目标图片记录</li>
     *   <li>让后续采集进度按最新图片集合重新计算</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @param imageId 图片 ID
     * @return 无返回值
     */
    @Transactional(rollbackFor = Exception.class)
    public void deleteImage(AuthContext authContext, String assessmentId, String imageId) {
        loadOwned(authContext, assessmentId);
        assessmentImageMapper.deleteById(imageId);
    }

    /**
     * 基于 object_key 执行槽位识别占位逻辑。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取对象键中的图位线索</li>
     *   <li>映射为稳定槽位枚举</li>
     *   <li>输出置信度和用户确认标记</li>
     * </ol>
     *
     * @param objectKey 对象键
     * @return 检测结果
     */
    public Map<String, Object> detectSlot(String objectKey) {
        SlotDetectionService.DetectionResult result = slotDetectionService.detect(objectKey);
        return Map.of(
                "slot", result.slot(),
                "confidence", result.confidence(),
                "alternatives", result.alternatives(),
                "requires_user_confirmation", result.requiresUserConfirmation()
        );
    }

    /**
     * 对单图执行即时质检占位逻辑。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取图片记录确认其存在</li>
     *   <li>返回通过态与空失败项列表</li>
     *   <li>供拍摄页即时门控链路复用</li>
     * </ol>
     *
     * @param imageId 图片 ID
     * @return 质检结果
     */
    public Map<String, Object> qualityCheck(String imageId) {
        AssessmentImage assessmentImage = assessmentImageMapper.selectById(imageId);
        if (assessmentImage == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        ImageQualityService.QualityResult qualityResult = imageQualityService.evaluate(assessmentImage.getObjectKey());
        assessmentImage.setQualityStatus(qualityResult.qualityStatus());
        assessmentImageMapper.updateById(assessmentImage);
        return Map.of(
                "image_id", imageId,
                "passed", qualityResult.passed(),
                "failed_checks", qualityResult.failedChecks(),
                "hint", qualityResult.hint()
        );
    }

    /**
     * 提交评测进入异步编排。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验图位最小证据是否满足</li>
     *   <li>预占一次配额并推进状态到 QUEUED</li>
     *   <li>写入异步队列等待 worker 后续消费</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 当前评测状态
     */
    @Transactional(rollbackFor = Exception.class)
    public AssessmentStatusVO submit(AuthContext authContext, String assessmentId) {
        Assessment assessment = loadOwned(authContext, assessmentId);
        if (ACTIVE_STAGES.contains(assessment.getState()) || "COMPLETED".equals(assessment.getState())) {
            return statusOf(assessment);
        }
        validateMinimalEvidence(assessment);
        long active = assessmentMapper.selectCount(new com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper<Assessment>()
                .eq(Assessment::getOwnerType, authContext.subjectType())
                .eq(Assessment::getOwnerId, authContext.subjectId())
                .in(Assessment::getState, ACTIVE_STAGES)
                .ne(Assessment::getAssessmentId, assessmentId));
        if (active >= rateLimitProperties.getSubmitConcurrentMax()) {
            throw new BusinessException(ErrorCode.CONCURRENT_LIMIT_EXCEEDED);
        }
        if (!rateLimiter.tryAcquire("submit:owner:" + authContext.subjectId(),
                rateLimitProperties.getSubmitPerHour(), 3600)) {
            throw new BusinessException(ErrorCode.RATE_LIMITED);
        }
        quotaService.reserve(authContext.subjectType(), authContext.subjectId(), assessmentId);
        assessment.setState("QUEUED");
        assessmentMapper.updateById(assessment);
        assessmentQueueClient.enqueue(Map.of(
                "assessment_id", assessmentId,
                "owner_type", authContext.subjectType(),
                "owner_id", authContext.subjectId()
        ));
        return statusOf(assessment);
    }

    /**
     * 查询异步评测状态。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验主体归属</li>
     *   <li>读取当前状态、预留态与是否完成</li>
     *   <li>返回轮询接口要求的状态视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 状态视图
     */
    public AssessmentStatusVO status(AuthContext authContext, String assessmentId) {
        return statusOf(loadOwned(authContext, assessmentId));
    }

    /**
     * 返回已落库报告。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验主体归属</li>
     *   <li>确认报告已就绪</li>
     *   <li>将 JSON 字符串反序列化后返回</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 报告对象
     */
    public Object report(AuthContext authContext, String assessmentId) {
        Assessment assessment = loadOwned(authContext, assessmentId);
        if (assessment.getReport() == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "报告尚未就绪");
        }
        try {
            return objectMapper.readValue(assessment.getReport(), Map.class);
        } catch (JsonProcessingException exception) {
            throw new BusinessException(ErrorCode.INTERNAL);
        }
    }

    /**
     * 返回评测当前缺图位视图。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验评测归属，确保当前主体可访问目标评测</li>
     *   <li>读取已登记图片并提取当前已有图位集合</li>
     *   <li>调用缺图位推导器生成响应视图</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 缺图位视图
     */
    public MissingSlotsVO missingSlots(AuthContext authContext, String assessmentId) {
        loadOwned(authContext, assessmentId);
        Set<String> presentSlots = assessmentImageMapper.selectByAssessmentId(assessmentId).stream()
                .map(AssessmentImage::getSlot)
                .collect(java.util.stream.Collectors.toSet());
        return missingSlotDeriver.derive(presentSlots);
    }

    /**
     * 补全后发起增量重算。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验主体归属与评测存在</li>
     *   <li>重置状态到 QUEUED 但不再预占配额</li>
     *   <li>写入异步队列等待 worker 再次处理</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @param assessmentId 评测 ID
     * @return 重算回执
     */
    @Transactional(rollbackFor = Exception.class)
    public AssessmentResubmitVO resubmit(AuthContext authContext, String assessmentId) {
        Assessment assessment = loadOwned(authContext, assessmentId);
        Set<String> presentSlots = assessmentImageMapper.selectByAssessmentId(assessmentId).stream()
                .map(AssessmentImage::getSlot)
                .collect(java.util.stream.Collectors.toSet());
        List<String> predictedUnlocked = assessment.getReport() == null
                ? List.of()
                : missingSlotDeriver.predictNewlyUnlocked(assessment.getReport(), presentSlots);
        assessment.setState("QUEUED");
        assessmentMapper.updateById(assessment);
        assessmentQueueClient.enqueue(Map.of(
                "assessment_id", assessmentId,
                "owner_type", authContext.subjectType(),
                "owner_id", authContext.subjectId()
        ));
        return AssessmentResubmitVO.builder()
                .assessmentId(assessmentId)
                .reportVersion(assessment.getReportVersion() + 1)
                .state("QUEUED")
                .newlyUnlockedDimensions(predictedUnlocked)
                .charged(false)
                .build();
    }

    /**
     * 推进评测状态机。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>加载目标评测记录</li>
     *   <li>覆盖新的状态值</li>
     *   <li>持久化留证供轮询接口读取</li>
     * </ol>
     *
     * @param assessmentId 评测 ID
     * @param state 新状态
     * @return 无返回值
     */
    @Transactional(rollbackFor = Exception.class)
    public void advanceState(String assessmentId, String state) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        assessment.setState(state);
        assessmentMapper.updateById(assessment);
    }

    public Assessment loadForWorker(String assessmentId) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        if (assessment == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        return assessment;
    }

    public List<AssessmentImage> loadImages(String assessmentId) {
        return assessmentImageMapper.selectByAssessmentId(assessmentId);
    }

    /**
     * 查询评测模式。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>加载目标评测</li>
     *   <li>读取其 full 或 partial 模式</li>
     *   <li>返回给 mock 引擎生成对应报告</li>
     * </ol>
     *
     * @param assessmentId 评测 ID
     * @return 评测模式
     */
    public String modeOf(String assessmentId) {
        return assessmentMapper.selectById(assessmentId).getMode();
    }

    /**
     * 写入报告并完成评测。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>保存报告 JSON 与完成时间</li>
     *   <li>递增报告版本号并置状态为 COMPLETED</li>
     *   <li>若存在预留配额则执行确认扣减</li>
     * </ol>
     *
     * @param assessmentId 评测 ID
     * @param report 报告 JSON
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @return 无返回值
     */
    @Transactional(rollbackFor = Exception.class)
    public void complete(String assessmentId, String report, String ownerType, String ownerId) {
        finish(assessmentId, "COMPLETED", report, ownerType, ownerId, true);
    }

    @Transactional(rollbackFor = Exception.class)
    public void blockAuthenticity(String assessmentId, String report, String ownerType, String ownerId) {
        finish(assessmentId, "BLOCKED_AUTHENTICITY", report, ownerType, ownerId, true);
    }

    @Transactional(rollbackFor = Exception.class)
    public void blockReshoot(String assessmentId, String ownerType, String ownerId) {
        finish(assessmentId, "BLOCKED_RESHOOT", null, ownerType, ownerId, false);
    }

    @Transactional(rollbackFor = Exception.class)
    public void saveArtifacts(String assessmentId, List<Map<String, Object>> artifacts, int reportVersion) {
        for (Map<String, Object> artifact : artifacts) {
            AssessmentArtifact entity = new AssessmentArtifact();
            entity.setArtifactId(IdGenerator.next("art_"));
            entity.setAssessmentId(assessmentId);
            entity.setArtifactType(String.valueOf(artifact.get("artifact_type")));
            entity.setArtifactKey(String.valueOf(artifact.get("artifact_key")));
            entity.setPayload(writeJson(artifact.get("payload")));
            entity.setReportVersion(reportVersion);
            entity.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
            assessmentArtifactMapper.insert(entity);
        }
    }

    @Transactional(rollbackFor = Exception.class)
    public void updateImageAnalysis(Map<String, String> qualityStatusByImageId, Map<String, Object> measurementsByImageId) {
        for (Map.Entry<String, String> entry : qualityStatusByImageId.entrySet()) {
            AssessmentImage image = assessmentImageMapper.selectById(entry.getKey());
            if (image == null) {
                continue;
            }
            image.setQualityStatus(entry.getValue());
            if (measurementsByImageId.containsKey(entry.getKey())) {
                image.setMeasurements(writeJson(measurementsByImageId.get(entry.getKey())));
            }
            assessmentImageMapper.updateById(image);
        }
    }

    private void finish(String assessmentId, String state, String report, String ownerType, String ownerId, boolean confirmQuota) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        assessment.setState(state);
        assessment.setReport(report);
        assessment.setReportVersion(assessment.getReportVersion() + 1);
        assessment.setCompletedAt(OffsetDateTime.now(ZoneOffset.UTC));
        assessmentMapper.updateById(assessment);
        if (confirmQuota && quotaService.reservedCount(ownerType, ownerId) > 0) {
            quotaService.confirm(ownerType, ownerId, assessmentId);
        } else if (!confirmQuota && quotaService.reservedCount(ownerType, ownerId) > 0) {
            quotaService.release(ownerType, ownerId, assessmentId);
        }
    }

    /**
     * 将评测置为失败并释放配额。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>更新状态为 FAILED</li>
     *   <li>若当前存在预留则执行释放</li>
     *   <li>保留失败记录供前端展示与排查</li>
     * </ol>
     *
     * @param assessmentId 评测 ID
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @return 无返回值
     */
    @Transactional(rollbackFor = Exception.class)
    public void fail(String assessmentId, String ownerType, String ownerId) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        assessment.setState("FAILED");
        assessmentMapper.updateById(assessment);
        if (quotaService.reservedCount(ownerType, ownerId) > 0) {
            quotaService.release(ownerType, ownerId, assessmentId);
        }
    }

    private Assessment loadOwned(AuthContext authContext, String assessmentId) {
        Assessment assessment = assessmentMapper.selectById(assessmentId);
        if (assessment == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND);
        }
        if (!assessment.getOwnerType().equals(authContext.subjectType()) || !assessment.getOwnerId().equals(authContext.subjectId())) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return assessment;
    }

    private AssessmentVO toAssessmentVO(Assessment assessment) {
        return AssessmentVO.builder()
                .assessmentId(assessment.getAssessmentId())
                .mode(assessment.getMode())
                .state(assessment.getState())
                .label(assessment.getLabel())
                .reportVersion(assessment.getReportVersion())
                .collectProgress(buildCollectProgress(assessment.getAssessmentId()))
                .createdAt(assessment.getCreatedAt())
                .completedAt(assessment.getCompletedAt())
                .build();
    }

    private CollectProgressVO buildCollectProgress(String assessmentId) {
        List<AssessmentImage> images = assessmentImageMapper.selectByAssessmentId(assessmentId);
        Map<String, Integer> slotCounts = new LinkedHashMap<>();
        for (String slot : REQUIRED_SLOTS) {
            slotCounts.put(slot, 0);
        }
        for (AssessmentImage image : images) {
            if (slotCounts.containsKey(image.getSlot())) {
                slotCounts.put(image.getSlot(), slotCounts.get(image.getSlot()) + 1);
            }
        }
        List<String> missingSlots = new ArrayList<>();
        int completed = 0;
        for (String slot : REQUIRED_SLOTS) {
            if (slotCounts.get(slot) > 0) {
                completed++;
            } else {
                missingSlots.add(slot);
            }
        }
        return CollectProgressVO.builder()
                .slotCounts(slotCounts)
                .requiredProgress(CollectProgressVO.RequiredProgressVO.builder()
                        .requiredSlotsTotal(REQUIRED_SLOTS.size())
                        .requiredSlotsCompleted(completed)
                        .allRequiredCaptured(missingSlots.isEmpty())
                        .missingSlots(missingSlots)
                        .build())
                .build();
    }

    private void validateMinimalEvidence(Assessment assessment) {
        List<AssessmentImage> images = assessmentImageMapper.selectByAssessmentId(assessment.getAssessmentId());
        Set<String> availableSlots = images.stream()
                .filter(image -> Boolean.TRUE.equals(image.getSelectedForMeasurement()))
                .filter(image -> "QUALITY_PASSED".equals(image.getQualityStatus()))
                .map(AssessmentImage::getSlot)
                .filter(Objects::nonNull)
                .filter(slot -> !"UNKNOWN".equals(slot))
                .collect(java.util.stream.Collectors.toSet());
        if ("full".equals(assessment.getMode()) && !availableSlots.containsAll(MIN_FULL_EVIDENCE)) {
            Set<String> missingRequiredSlots = MIN_FULL_EVIDENCE.stream()
                    .filter(slot -> !availableSlots.contains(slot))
                    .collect(java.util.stream.Collectors.toCollection(java.util.LinkedHashSet::new));
            List<AssessmentImage> rejectedImages = rejectedImagesForSlots(images, missingRequiredSlots);
            if (!rejectedImages.isEmpty()) {
                throw buildQualityRejected(assessment.getAssessmentId(), rejectedImages);
            }
            throw new BusinessException(ErrorCode.MIN_EVIDENCE_UNMET);
        }
        if ("partial".equals(assessment.getMode()) && availableSlots.isEmpty()) {
            List<AssessmentImage> rejectedImages = rejectedImagesForSlots(images, null);
            if (!rejectedImages.isEmpty()) {
                throw buildQualityRejected(assessment.getAssessmentId(), rejectedImages);
            }
            throw new BusinessException(ErrorCode.MIN_EVIDENCE_UNMET);
        }
    }

    private List<AssessmentImage> rejectedImagesForSlots(List<AssessmentImage> images, Set<String> requiredSlots) {
        return images.stream()
                .filter(image -> Boolean.TRUE.equals(image.getSelectedForMeasurement()))
                .filter(image -> "QUALITY_REJECTED".equals(image.getQualityStatus()))
                .filter(image -> image.getSlot() != null && !"UNKNOWN".equals(image.getSlot()))
                .filter(image -> requiredSlots == null || requiredSlots.contains(image.getSlot()))
                .toList();
    }

    private QualityRejectedException buildQualityRejected(String assessmentId, List<AssessmentImage> rejectedImages) {
        List<QualityRejectedException.QualityRejectedDetail> details = rejectedImages.stream()
                .map(this::toQualityRejectedDetail)
                .toList();
        List<String> blockedSlots = details.stream()
                .map(QualityRejectedException.QualityRejectedDetail::slot)
                .distinct()
                .toList();
        return new QualityRejectedException(assessmentId, blockedSlots, details);
    }

    private QualityRejectedException.QualityRejectedDetail toQualityRejectedDetail(AssessmentImage image) {
        ImageQualityService.QualityResult qualityResult = imageQualityService.evaluate(image.getObjectKey());
        return new QualityRejectedException.QualityRejectedDetail(
                image.getImageId(),
                image.getSlot(),
                qualityResult.failedChecks(),
                qualityResult.hint(),
                true
        );
    }

    private AssessmentStatusVO statusOf(Assessment assessment) {
        int progress = switch (assessment.getState()) {
            case "QUEUED" -> 10;
            case "QUALITY_GATE" -> 30;
            case "MEASURING" -> 60;
            case "AGGREGATING" -> 85;
            case "BLOCKED_RESHOOT", "BLOCKED_AUTHENTICITY" -> 100;
            case "COMPLETED" -> 100;
            case "FAILED" -> 100;
            default -> 0;
        };
        String quotaReservation = switch (assessment.getState()) {
            case "COMPLETED" -> "confirmed";
            case "BLOCKED_AUTHENTICITY" -> "confirmed";
            case "BLOCKED_RESHOOT", "FAILED" -> "released";
            default -> ACTIVE_STAGES.contains(assessment.getState()) ? "reserved" : null;
        };
        return AssessmentStatusVO.builder()
                .assessmentId(assessment.getAssessmentId())
                .state(assessment.getState())
                .currentStage(ACTIVE_STAGES.contains(assessment.getState()) ? assessment.getState() : null)
                .progress(progress)
                .etaSeconds(progress >= 100 ? 0 : 12)
                .nextPollMs(progress >= 100 ? null : 1500)
                .dimensions(readStatusDimensions(assessment.getAssessmentId()))
                .quotaReservation(quotaReservation)
                .resultReady(Set.of("COMPLETED", "BLOCKED_AUTHENTICITY").contains(assessment.getState()))
                .failureReason(switch (assessment.getState()) {
                    case "FAILED" -> "处理失败";
                    case "BLOCKED_RESHOOT" -> "照片质量不达标";
                    case "BLOCKED_AUTHENTICITY" -> "真实性存疑";
                    default -> null;
                })
                .retryable(Set.of("FAILED", "BLOCKED_RESHOOT").contains(assessment.getState()))
                .build();
    }

    private List<Map<String, String>> readStatusDimensions(String assessmentId) {
        AssessmentArtifact artifact = assessmentArtifactMapper.selectLatestByType(assessmentId, STATUS_DIMENSIONS);
        if (artifact == null) {
            return List.of();
        }
        try {
            return objectMapper.readValue(artifact.getPayload(), List.class);
        } catch (JsonProcessingException exception) {
            log.warn("状态维度反序列化失败, assessmentId={}", assessmentId, exception);
            return List.of();
        }
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("JSON 序列化失败", exception);
        }
    }
}
