package com.chuangjian.api.common;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final AuthInterceptor authInterceptor;

    public WebConfig(AuthInterceptor authInterceptor) {
        this.authInterceptor = authInterceptor;
    }

    /**
     * 注册需要鉴权的 API 拦截规则。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>挂载统一鉴权拦截器</li>
     *   <li>排除健康检查与公开认证接口</li>
     *   <li>让其余业务接口统一走 Bearer Token 校验</li>
     * </ol>
     *
     * @param registry 拦截器注册表
     * @return 无返回值
     */
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(authInterceptor)
                .addPathPatterns("/**")
                .excludePathPatterns("/health", "/auth/**", "/payments/callback/**");
    }
}
