package com.chuangjian.api.common;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class HealthController {

    /**
     * 返回服务健康状态。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>接收健康检查请求</li>
     *   <li>构造固定的健康状态响应体</li>
     *   <li>返回 HTTP 200 供外部探活使用</li>
     * </ol>
     *
     * @return 健康状态结果
     */
    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }
}
