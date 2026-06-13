package com.chuangjian.api.engine.model;

import java.util.List;

public record DimensionScore(
        String dimension,
        String label,
        String status,
        ScoreRange scoreRange,
        String confidence,
        double variance,
        String matchedTier,
        boolean challengerFlag,
        String abstainReason,
        List<EvidenceBox> evidenceBoxes) {
}
