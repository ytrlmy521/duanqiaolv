package com.chuangjian.api.engine.model;

import java.util.List;

public record Dimension(
        String code,
        String name,
        List<String> requiredSlots,
        List<String> observableFeatures,
        String rubric,
        double weight) {
}
