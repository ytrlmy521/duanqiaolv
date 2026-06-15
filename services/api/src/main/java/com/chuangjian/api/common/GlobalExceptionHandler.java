package com.chuangjian.api.common;

import com.chuangjian.api.assessment.dto.QualityRejectedResponse;
import com.chuangjian.api.assessment.exception.QualityRejectedException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    /**
     * 处理业务异常并映射为稳定错误响应。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>记录错误码与业务上下文日志</li>
     *   <li>根据错误码读取对应 HTTP 状态</li>
     *   <li>返回统一错误体,避免泄漏内部细节</li>
     * </ol>
     *
     * @param exception 业务异常
     * @return 标准错误响应
     */
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiResponse> handleBusiness(BusinessException exception) {
        log.warn("业务异常, code={}, message={}", exception.getErrorCode().name(), exception.getMessage());
        return ResponseEntity.status(exception.getErrorCode().getStatus())
                .body(ApiResponse.error(exception.getErrorCode(), exception.getMessage()));
    }

    /**
     * 处理提交阶段的质量打回异常并返回契约要求的结构化响应。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>记录被阻断的 assessment 与 blocked slots</li>
     *   <li>将领域异常明细映射为响应 VO</li>
     *   <li>返回 422 供前端直接渲染补拍引导</li>
     * </ol>
     *
     * @param exception 质量打回异常
     * @return 契约定义的 422 响应
     */
    @ExceptionHandler(QualityRejectedException.class)
    public ResponseEntity<QualityRejectedResponse> handleQualityRejected(QualityRejectedException exception) {
        log.warn("提交质量打回, assessmentId={}, blockedSlots={}", exception.getAssessmentId(), exception.getBlockedSlots());
        return ResponseEntity.status(ErrorCode.QUALITY_REJECTED.getStatus())
                .body(QualityRejectedResponse.builder()
                        .code(ErrorCode.QUALITY_REJECTED.name())
                        .assessmentId(exception.getAssessmentId())
                        .blockedSlots(exception.getBlockedSlots())
                        .details(exception.getDetails().stream()
                                .map(detail -> QualityRejectedResponse.QualityRejectedDetailVO.builder()
                                        .imageId(detail.imageId())
                                        .slot(detail.slot())
                                        .failedChecks(detail.failedChecks())
                                        .reshootHint(detail.reshootHint())
                                        .canRetry(detail.canRetry())
                                        .build())
                                .toList())
                        .build());
    }

    /**
     * 处理常见参数异常并返回 400。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>识别校验失败或参数缺失异常</li>
     *   <li>记录精简错误日志辅助排查</li>
     *   <li>返回 BAD_REQUEST 错误码统一响应</li>
     * </ol>
     *
     * @param exception 参数异常
     * @return 标准错误响应
     */
    @ExceptionHandler({MethodArgumentNotValidException.class, MissingServletRequestParameterException.class, IllegalArgumentException.class})
    public ResponseEntity<ApiResponse> handleBadRequest(Exception exception) {
        log.warn("参数异常, message={}", exception.getMessage());
        return ResponseEntity.status(ErrorCode.BAD_REQUEST.getStatus())
                .body(ApiResponse.error(ErrorCode.BAD_REQUEST, exception.getMessage()));
    }

    /**
     * 处理未捕获异常。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>记录完整异常堆栈便于故障定位</li>
     *   <li>统一回退到 INTERNAL 错误码</li>
     *   <li>返回不含内部堆栈的 500 响应</li>
     * </ol>
     *
     * @param exception 未捕获异常
     * @return 标准错误响应
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiResponse> handleOther(Exception exception) {
        log.error("未捕获异常", exception);
        return ResponseEntity.status(ErrorCode.INTERNAL.getStatus())
                .body(ApiResponse.error(ErrorCode.INTERNAL, null));
    }
}
