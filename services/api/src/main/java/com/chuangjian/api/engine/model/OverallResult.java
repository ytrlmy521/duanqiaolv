package com.chuangjian.api.engine.model;

public record OverallResult(
        ScoreRange scoreRange,
        String tier,
        String confidence,
        boolean hardCapTriggered,
        String hardCapReason) {
}
