package com.chuangjian.api.assessment.controller;

import com.chuangjian.api.assessment.dto.AssessmentListPageVO;
import com.chuangjian.api.assessment.dto.AssessmentStatsVO;
import com.chuangjian.api.assessment.dto.AssessmentResubmitVO;
import com.chuangjian.api.assessment.dto.RenameAssessmentRequest;
import com.chuangjian.api.assessment.dto.AssessmentStatusVO;
import com.chuangjian.api.assessment.dto.AssessmentVO;
import com.chuangjian.api.assessment.dto.CreateAssessmentRequest;
import com.chuangjian.api.assessment.dto.ImageRegistrationVO;
import com.chuangjian.api.assessment.dto.MissingSlotsVO;
import com.chuangjian.api.assessment.dto.RegisterImageRequest;
import com.chuangjian.api.assessment.dto.ReportShareVO;
import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.assessment.service.AssessmentHistoryService;
import com.chuangjian.api.assessment.service.AssessmentService;
import com.chuangjian.api.assessment.service.ReportShareService;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.CurrentSubject;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class AssessmentController {

    private final AssessmentService assessmentService;
    private final AssessmentHistoryService assessmentHistoryService;
    private final ReportShareService reportShareService;

    public AssessmentController(
            AssessmentService assessmentService,
            AssessmentHistoryService assessmentHistoryService,
            ReportShareService reportShareService
    ) {
        this.assessmentService = assessmentService;
        this.assessmentHistoryService = assessmentHistoryService;
        this.reportShareService = reportShareService;
    }

    /**
     * 查询历史列表。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>按 tier 与游标条件查询一页历史</li>
     *   <li>返回列表项与下一页游标</li>
     * </ol>
     *
     * @param tier 档位筛选
     * @param cursor 游标
     * @param limit 每页条数
     * @param request HTTP 请求
     * @return 历史列表分页结果
     */
    @GetMapping("/assessments")
    public AssessmentListPageVO list(
            @RequestParam(value = "tier", required = false) String tier,
            @RequestParam(value = "cursor", required = false) String cursor,
            @RequestParam(value = "limit", required = false, defaultValue = "20") int limit,
            HttpServletRequest request
    ) {
        return assessmentHistoryService.list(CurrentSubject.require(request), tier, cursor, limit);
    }

    /**
     * 创建新的评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前登录主体</li>
     *   <li>校验 mode 并创建评测</li>
     *   <li>返回初始化后的评测详情</li>
     * </ol>
     *
     * @param request HTTP 请求
     * @param createRequest 创建请求
     * @return 评测详情
     */
    @PostMapping("/assessments")
    @ResponseStatus(HttpStatus.CREATED)
    public AssessmentVO create(HttpServletRequest request, @Valid @RequestBody CreateAssessmentRequest createRequest) {
        AuthContext authContext = CurrentSubject.require(request);
        return assessmentService.create(authContext, createRequest);
    }

    /**
     * 查询评测详情。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验评测归属</li>
     *   <li>返回详情与采集进度</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 评测详情
     */
    @GetMapping("/assessments/{id}")
    public AssessmentVO get(@PathVariable("id") String id, HttpServletRequest request) {
        return assessmentService.get(CurrentSubject.require(request), id);
    }

    /**
     * 获取上传凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取 assessment_id 与 content_type</li>
     *   <li>校验评测归属</li>
     *   <li>返回直传凭证结构</li>
     * </ol>
     *
     * @param assessmentId 评测 ID
     * @param contentType 内容类型
     * @param request HTTP 请求
     * @return 上传凭证
     */
    @GetMapping("/upload-credential")
    public UploadCredentialVO uploadCredential(
            @RequestParam("assessment_id") String assessmentId,
            @RequestParam("content_type") String contentType,
            HttpServletRequest request
    ) {
        return assessmentService.uploadCredential(CurrentSubject.require(request), assessmentId, contentType);
    }

    /**
     * 登记已上传图片。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体与评测 ID</li>
     *   <li>登记对象键及图位信息</li>
     *   <li>返回图片登记结果</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param registerImageRequest 登记请求
     * @param request HTTP 请求
     * @return 图片登记结果
     */
    @PostMapping("/assessments/{id}/images")
    public ImageRegistrationVO registerImage(
            @PathVariable("id") String id,
            @Valid @RequestBody RegisterImageRequest registerImageRequest,
            HttpServletRequest request
    ) {
        return assessmentService.registerImage(CurrentSubject.require(request), id, registerImageRequest);
    }

    /**
     * 删除指定图片记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体与目标评测</li>
     *   <li>删除指定图片记录</li>
     *   <li>返回 204 表示删除成功</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param imageId 图片 ID
     * @param request HTTP 请求
     * @return 无返回值
     */
    @DeleteMapping("/assessments/{id}/images/{imageId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteImage(@PathVariable("id") String id, @PathVariable("imageId") String imageId, HttpServletRequest request) {
        assessmentService.deleteImage(CurrentSubject.require(request), id, imageId);
    }

    /**
     * 执行随手拍槽位识别。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>接收 object_key 请求参数</li>
     *   <li>调用占位识别逻辑</li>
     *   <li>返回图位、置信度与确认标记</li>
     * </ol>
     *
     * @param requestBody 请求体
     * @return 槽位识别结果
     */
    @PostMapping("/images:detect-slot")
    public Map<String, Object> detectSlot(@RequestBody Map<String, String> requestBody) {
        return assessmentService.detectSlot(requestBody.get("object_key"));
    }

    /**
     * 执行单图即时质检。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>定位目标图片</li>
     *   <li>执行占位质检逻辑</li>
     *   <li>返回通过态与提示信息</li>
     * </ol>
     *
     * @param id 图片 ID
     * @return 单图质检结果
     */
    @PostMapping("/images/{id}/quality-check")
    public Map<String, Object> qualityCheck(@PathVariable("id") String id) {
        return assessmentService.qualityCheck(id);
    }

    /**
     * 提交评测进入异步编排。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验最小证据并预占配额</li>
     *   <li>将评测写入异步队列并返回当前状态</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 当前评测状态
     */
    @PostMapping("/assessments/{id}/submit")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public AssessmentStatusVO submit(@PathVariable("id") String id, HttpServletRequest request) {
        return assessmentService.submit(CurrentSubject.require(request), id);
    }

    /**
     * 查询异步评测状态。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验评测归属</li>
     *   <li>返回轮询所需状态视图</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 状态视图
     */
    @GetMapping("/assessments/{id}/status")
    public AssessmentStatusVO status(@PathVariable("id") String id, HttpServletRequest request) {
        return assessmentService.status(CurrentSubject.require(request), id);
    }

    /**
     * 触发补全后的增量重算。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>重置评测状态并入队</li>
     *   <li>返回新的报告版本预告</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 重算结果
     */
    @PostMapping("/assessments/{id}/resubmit")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public AssessmentResubmitVO resubmit(@PathVariable("id") String id, HttpServletRequest request) {
        return assessmentService.resubmit(CurrentSubject.require(request), id);
    }

    /**
     * 返回评测缺图位与可解锁维度。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体与目标评测 ID</li>
     *   <li>调用服务层推导当前缺图位视图</li>
     *   <li>返回缺失图位、解锁维度与升级提示</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 缺图位视图
     */
    @GetMapping("/assessments/{id}/missing-slots")
    public MissingSlotsVO missingSlots(@PathVariable("id") String id, HttpServletRequest request) {
        return assessmentService.missingSlots(CurrentSubject.require(request), id);
    }

    /**
     * 获取已生成报告。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验评测归属与报告就绪状态</li>
     *   <li>返回落库报告 JSON 的对象形态</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 报告对象
     */
    @GetMapping("/assessments/{id}/report")
    public Object report(@PathVariable("id") String id, HttpServletRequest request) {
        return assessmentService.report(CurrentSubject.require(request), id);
    }

    /**
     * 历史聚合统计。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>统计总数、平均分与待补拍数</li>
     *   <li>返回顶部统计条所需摘要</li>
     * </ol>
     *
     * @param request HTTP 请求
     * @return 聚合统计
     */
    @GetMapping("/assessments:stats")
    public AssessmentStatsVO stats(HttpServletRequest request) {
        return assessmentHistoryService.stats(CurrentSubject.require(request));
    }

    /**
     * 重命名评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验请求体并更新名称</li>
     *   <li>返回更新后的评测详情</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param renameRequest 重命名请求
     * @param request HTTP 请求
     * @return 评测详情
     */
    @PatchMapping("/assessments/{id}")
    public AssessmentVO rename(
            @PathVariable("id") String id,
            @Valid @RequestBody RenameAssessmentRequest renameRequest,
            HttpServletRequest request) {
        return assessmentHistoryService.rename(CurrentSubject.require(request), id, renameRequest.getLabel());
    }

    /**
     * 删除评测记录。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验归属并联动清理关联数据</li>
     *   <li>返回 204 表示删除成功</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     */
    @DeleteMapping("/assessments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable("id") String id, HttpServletRequest request) {
        assessmentHistoryService.delete(CurrentSubject.require(request), id);
    }

    /**
     * 生成报告分享凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>提取当前主体</li>
     *   <li>校验报告就绪并签发分享凭证</li>
     *   <li>返回分享链接与过期时间</li>
     * </ol>
     *
     * @param id 评测 ID
     * @param request HTTP 请求
     * @return 分享凭证
     */
    @PostMapping("/assessments/{id}/report:share")
    public ReportShareVO shareReport(@PathVariable("id") String id, HttpServletRequest request) {
        return reportShareService.share(CurrentSubject.require(request), id);
    }
}
