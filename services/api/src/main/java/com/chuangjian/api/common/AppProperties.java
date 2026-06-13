package com.chuangjian.api.common;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private String jwtSecret;

    private int freeMonthlyQuota = 3;

    private long uploadMaxSizeBytes = 10L * 1024 * 1024;

    private String shareBaseUrl = "https://s.chuangjian.example/";

    private int shareTtlDays = 7;

    private final Worker worker = new Worker();

    @Data
    public static class Worker {
        private boolean enabled = true;
    }
}
