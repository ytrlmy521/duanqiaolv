package com.chuangjian.api.common;

/**
 * 当前请求鉴权主体。
 *
 * @param subjectType 主体类型
 * @param subjectId 主体标识
 */
public record AuthContext(String subjectType, String subjectId) {
}
