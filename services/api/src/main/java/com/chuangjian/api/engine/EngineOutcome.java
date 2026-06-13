package com.chuangjian.api.engine;

import java.util.List;
import java.util.Map;

public record EngineOutcome(
        String finalState,
        String reportJson,
        List<Map<String, Object>> artifacts,
        List<Map<String, String>> statusDimensions,
        Map<String, String> qualityStatusByImageId,
        Map<String, Object> measurementsByImageId,
        List<String> newlyUnlockedDimensions,
        String failureReason) {
}
