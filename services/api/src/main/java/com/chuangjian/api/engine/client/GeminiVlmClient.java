package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.VlmProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.apache.hc.client5.http.config.RequestConfig;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.http.MediaType;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.retry.annotation.Backoff;
import org.springframework.retry.annotation.Retryable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Google AI 原生格式 VLM 客户端，对接 yunwu.ai 代理。
 *
 * <p>协议：POST /v1beta/models/{model}:generateContent，鉴权头 x-goog-api-key。
 * 请求体为 Google AI native format（contents + systemInstruction + generationConfig），
 * 响应解析 candidates[0].content.parts[0].text。
 */
@Slf4j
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
                .defaultHeader("x-goog-api-key", properties.getApiKey())
                .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                .requestFactory(buildRequestFactory())
                .build();
        log.info("VLM 客户端初始化, baseUrl={}, model={}", properties.getBaseUrl(), properties.getModel());
    }

    /**
     * 调用 Google AI generateContent 接口。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>将 systemPrompt 转为 systemInstruction.parts，userPrompt 转为 contents[user].parts</li>
     *   <li>path 中的 {model} 替换为请求中的 model 字段，POST 到代理网关</li>
     *   <li>解析 candidates[0].content.parts[0].text，若为字符串则再解析为 JSON</li>
     * </ol>
     */
    @Override
    @Retryable(
            retryFor = RestClientException.class,
            maxAttempts = 3,
            backoff = @Backoff(delay = 500, multiplier = 2.0))
    public VlmDtos.VlmResponse invoke(VlmDtos.VlmRequest request) {
        log.debug("VLM 请求, promptVersion={}, model={}", request.promptVersion(), request.model());

        Map<String, Object> payload = buildPayload(request);
        String path = properties.getPath().replace("{model}", request.model());

        JsonNode root = restClient.post()
                .uri(path)
                .body(payload)
                .retrieve()
                .body(JsonNode.class);

        JsonNode textNode = root.path("candidates").path(0)
                .path("content").path("parts").path(0).path("text");
        JsonNode output = textNode.isTextual() ? parseJson(textNode.asText()) : textNode;

        return new VlmDtos.VlmResponse(request.promptVersion(), request.model(), request.temperature(), output);
    }

    private Map<String, Object> buildPayload(VlmDtos.VlmRequest request) {
        var payload = new java.util.LinkedHashMap<String, Object>();

        if (request.systemPrompt() != null && !request.systemPrompt().isBlank()) {
            payload.put("system_instruction",
                    Map.of("parts", List.of(Map.of("text", request.systemPrompt()))));
        }

        payload.put("contents", List.of(
                Map.of("role", "user",
                       "parts", List.of(Map.of("text", request.userPrompt())))));

        payload.put("generationConfig", Map.of(
                "temperature", request.temperature(),
                "responseMimeType", "application/json"));

        return payload;
    }

    private JsonNode parseJson(String text) {
        try {
            return objectMapper.readTree(text);
        } catch (Exception e) {
            throw new IllegalStateException("VLM 返回内容不是合法 JSON: " + text.substring(0, Math.min(100, text.length())), e);
        }
    }

    private static HttpComponentsClientHttpRequestFactory buildRequestFactory() {
        RequestConfig requestConfig = RequestConfig.custom()
                .setConnectionRequestTimeout(5, TimeUnit.SECONDS)
                .setResponseTimeout(45, TimeUnit.SECONDS)
                .build();
        CloseableHttpClient httpClient = HttpClients.custom()
                .setDefaultRequestConfig(requestConfig)
                .build();
        return new HttpComponentsClientHttpRequestFactory(httpClient);
    }
}
