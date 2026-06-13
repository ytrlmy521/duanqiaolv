package com.chuangjian.api.common;

import lombok.Getter;
import org.springframework.http.HttpStatus;

@Getter
public enum ErrorCode {
    LOGIN_REQUIRED(HttpStatus.UNAUTHORIZED, "请先登录"),
    TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, "登录已过期"),
    QUOTA_EXCEEDED(HttpStatus.PAYMENT_REQUIRED, "检测次数已用完"),
    FORBIDDEN(HttpStatus.FORBIDDEN, "无权访问"),
    NOT_FOUND(HttpStatus.NOT_FOUND, "资源不存在"),
    AUTHENTICITY_FAILED(HttpStatus.CONFLICT, "无法鉴定真实性"),
    QUALITY_REJECTED(HttpStatus.UNPROCESSABLE_ENTITY, "照片质量不达标"),
    MIN_EVIDENCE_UNMET(HttpStatus.UNPROCESSABLE_ENTITY, "必拍角度不足"),
    RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "操作过于频繁"),
    SMS_RATE_LIMITED(HttpStatus.TOO_MANY_REQUESTS, "短信发送过于频繁"),
    CONCURRENT_LIMIT_EXCEEDED(HttpStatus.TOO_MANY_REQUESTS, "进行中的评测已达上限"),
    UPLOAD_LIMIT_EXCEEDED(HttpStatus.TOO_MANY_REQUESTS, "上传过于频繁"),
    IDEMPOTENT_CONFLICT(HttpStatus.CONFLICT, "重复回调冲突"),
    BAD_REQUEST(HttpStatus.BAD_REQUEST, "请求参数错误"),
    INTERNAL(HttpStatus.INTERNAL_SERVER_ERROR, "服务异常");

    private final HttpStatus status;
    private final String message;

    ErrorCode(HttpStatus status, String message) {
        this.status = status;
        this.message = message;
    }
}
