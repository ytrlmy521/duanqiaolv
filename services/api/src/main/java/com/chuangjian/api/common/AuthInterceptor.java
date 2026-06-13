package com.chuangjian.api.common;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

@Component
public class AuthInterceptor implements HandlerInterceptor {

    private final TokenService tokenService;

    public AuthInterceptor(TokenService tokenService) {
        this.tokenService = tokenService;
    }

    /**
     * 在进入控制器前解析 Bearer Token。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取 Authorization 请求头并校验 Bearer 格式</li>
     *   <li>通过 TokenService 解析访问令牌</li>
     *   <li>将主体写入请求属性供后续控制器与服务读取</li>
     * </ol>
     *
     * @param request HTTP 请求
     * @param response HTTP 响应
     * @param handler 处理器
     * @return 是否继续执行
     * @throws BusinessException 如果请求未携带合法访问令牌
     */
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String authorization = request.getHeader("Authorization");
        if (authorization == null || !authorization.startsWith("Bearer ")) {
            throw new BusinessException(ErrorCode.LOGIN_REQUIRED);
        }
        AuthContext authContext = tokenService.parse(authorization.substring("Bearer ".length()));
        request.setAttribute(CurrentSubject.REQUEST_ATTRIBUTE, authContext);
        return true;
    }
}
