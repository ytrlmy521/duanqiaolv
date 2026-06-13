package com.chuangjian.api.auth.controller;

import com.chuangjian.api.auth.dto.MeVO;
import com.chuangjian.api.auth.dto.RefreshTokenRequest;
import com.chuangjian.api.auth.dto.TokenPairVO;
import com.chuangjian.api.auth.service.AuthService;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class AuthController {

    private final AuthService authService;
    private final TokenService tokenService;

    public AuthController(AuthService authService, TokenService tokenService) {
        this.authService = authService;
        this.tokenService = tokenService;
    }

    /**
     * 签发匿名设备态凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>创建 device_user 主体</li>
     *   <li>生成 access 与 refresh token</li>
     *   <li>返回匿名试用所需主体信息</li>
     * </ol>
     *
     * @return 匿名令牌对
     */
    @PostMapping("/auth/anonymous")
    public TokenPairVO anonymous(HttpServletRequest request) {
        return authService.anonymous(request.getRemoteAddr());
    }

    /**
     * 处理统一登录请求。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取 phone 或 wechat 登录载荷</li>
     *   <li>若请求头携带设备 token 则解析迁移上下文</li>
     *   <li>调用登录服务完成账号生成、迁移与签发令牌</li>
     * </ol>
     *
     * @param requestBody 登录请求体
     * @param authorization 可选设备态授权头
     * @return 正式账号令牌对
     */
    @PostMapping("/auth/login")
    public TokenPairVO login(
            @RequestBody Map<String, String> requestBody,
            @RequestHeader(value = "Authorization", required = false) String authorization
    ) {
        AuthContext authContext = null;
        if (authorization != null && authorization.startsWith("Bearer ")) {
            authContext = tokenService.parse(authorization.substring("Bearer ".length()));
        }
        return authService.login(requestBody, authContext);
    }

    /**
     * 使用刷新令牌换发新凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>接收 refresh_token 请求体</li>
     *   <li>校验刷新令牌并识别主体</li>
     *   <li>返回新的 access 与 refresh token</li>
     * </ol>
     *
     * @param request 刷新请求
     * @return 新的令牌对
     */
    @PostMapping("/auth/refresh")
    public TokenPairVO refresh(@Valid @RequestBody RefreshTokenRequest request) {
        return authService.refresh(request.getRefreshToken());
    }

    /**
     * 发送短信验证码占位接口。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>接收手机号与验证码挑战参数</li>
     *   <li>在骨架阶段不做真实短信下发</li>
     *   <li>返回空响应供前端继续联调登录流程</li>
     * </ol>
     *
     * @param requestBody 请求体
     * @return 无返回值
     */
    @PostMapping("/auth/sms-code")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void smsCode(@RequestBody Map<String, String> requestBody, HttpServletRequest request) {
        authService.sendSmsCode(requestBody.get("phone"), request.getRemoteAddr());
    }

    /**
     * 返回当前主体档案与配额概览。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>从鉴权拦截器读取当前主体</li>
     *   <li>查询主体档案、绑定信息与配额快照</li>
     *   <li>返回给个人页与首页卡片复用</li>
     * </ol>
     *
     * @param request HTTP 请求
     * @return 当前主体档案
     */
    @GetMapping("/me")
    public MeVO me(HttpServletRequest request) {
        return authService.me((AuthContext) request.getAttribute("current_subject"));
    }
}
