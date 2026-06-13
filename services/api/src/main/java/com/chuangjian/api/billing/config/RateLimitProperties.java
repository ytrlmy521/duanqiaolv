package com.chuangjian.api.billing.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "ratelimit")
public class RateLimitProperties {

    private int smsPerHour = 5;

    private int anonPerHour = 10;

    private int submitPerHour = 10;

    private int submitConcurrentMax = 1;

    private int uploadPerHour = 60;

    private int maxImagesPerAssessment = 12;
}
