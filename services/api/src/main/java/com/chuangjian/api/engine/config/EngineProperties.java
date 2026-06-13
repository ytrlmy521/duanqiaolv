package com.chuangjian.api.engine.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "engine")
public class EngineProperties {

    private int selfConsistencyRuns = 3;

    private int highScoreChallengeThreshold = 80;

    private double lowConfidenceVariance = 80.0d;

    private double mediumConfidenceVariance = 25.0d;
}
