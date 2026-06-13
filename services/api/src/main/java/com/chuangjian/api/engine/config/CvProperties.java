package com.chuangjian.api.engine.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "cv")
public class CvProperties {

    private String baseUrl = "http://cv:8000";
}
