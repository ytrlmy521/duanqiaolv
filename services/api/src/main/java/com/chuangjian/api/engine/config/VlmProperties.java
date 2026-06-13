package com.chuangjian.api.engine.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "vlm")
public class VlmProperties {

    private String baseUrl = "https://openrouter.ai/api/v1";

    private String apiKey = "";

    private String model = "gemini-2.5-flash";

    private String path = "/chat/completions";
}
