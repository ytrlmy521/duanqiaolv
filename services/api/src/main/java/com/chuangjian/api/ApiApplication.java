package com.chuangjian.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.retry.annotation.EnableRetry;

@EnableRetry
@SpringBootApplication
public class ApiApplication {

    /**
     * 启动后端 API 服务。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>装配 Spring Boot 自动配置与业务 Bean</li>
     *   <li>扫描各能力域 Mapper 以建立数据访问代理</li>
     *   <li>启动内嵌 Web 容器对外提供 HTTP 服务</li>
     * </ol>
     *
     * @param args 启动参数
     * @return 无返回值
     */
    public static void main(String[] args) {
        SpringApplication.run(ApiApplication.class, args);
    }
}
