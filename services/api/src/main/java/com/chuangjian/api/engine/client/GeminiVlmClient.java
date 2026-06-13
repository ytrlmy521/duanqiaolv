package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.VlmProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Component
@ConditionalOnMissingBean(VlmClient.class)
public class GeminiVlmClient implements VlmClient {

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final VlmProperties properties;

    public GeminiVlmClient(VlmProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder()
                .baseUrl(properties.getBaseUrl())
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + properties.getApiKey())
                .defaultHeader(HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE)
                .build();
    }

    @Override
    public VlmDtos.VlmResponse invoke(VlmDtos.VlmRequest request) {
        Map<String, Object> payload = Map.of(
                "model", request.model(),
                "temperature", request.temperature(),
                "response_format", Map.of("type", "json_object"),
                "messages", List.of(
                        Map.of("role", "system", "content", request.systemPrompt()),
                        Map.of("role", "user", "content", request.userPrompt())
                )
        );
        JsonNode root = restClient.post()
                .uri(properties.getPath())
                .body(payload)
                .retrieve()
                .body(JsonNode.class);
        JsonNode content = root.path("choices").path(0).path("message").path("content");
        JsonNode output = content.isTextual() ? parseContent(content.asText()) : content;
        return new VlmDtos.VlmResponse(request.promptVersion(), request.model(), request.temperature(), output);
    }

    private JsonNode parseContent(String content) {
        try {
            return objectMapper.readTree(content);
        } catch (Exception exception) {
            throw new IllegalStateException("vlm 返回内容不是合法 JSON", exception);
        }
    }
}
