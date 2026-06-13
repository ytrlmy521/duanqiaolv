package com.chuangjian.api.common;

import jakarta.servlet.http.HttpServletRequest;

public final class CurrentSubject {

    public static final String REQUEST_ATTRIBUTE = "current_subject";

    private CurrentSubject() {
    }

    /**
     * 从当前请求中读取鉴权主体。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>从请求属性中提取拦截器写入的主体对象</li>
     *   <li>校验对象类型与非空状态</li>
     *   <li>缺失时抛出未登录异常,存在时直接返回</li>
     * </ol>
     *
     * @param request HTTP 请求
     * @return 当前主体
     * @throws BusinessException 如果请求没有登录主体
     */
    public static AuthContext require(HttpServletRequest request) {
        Object subject = request.getAttribute(REQUEST_ATTRIBUTE);
        if (subject instanceof AuthContext authContext) {
            return authContext;
        }
        throw new BusinessException(ErrorCode.LOGIN_REQUIRED);
    }
}
