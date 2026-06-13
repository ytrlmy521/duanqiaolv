package com.chuangjian.api.engine.client;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.Map;

public final class VlmDtos {

    private VlmDtos() {
    }

    public record VlmRequest(
            String promptVersion,
            String model,
            double temperature,
            String systemPrompt,
            String userPrompt,
            Map<String, Object> metadata) {
    }

    public record VlmResponse(
            String promptVersion,
            String model,
            double temperature,
            JsonNode output) {
    }
}
