package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.model.DimensionCatalog;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.OverallResult;
import com.chuangjian.api.engine.model.ScoreRange;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class Aggregator {

    private final DimensionCatalog dimensionCatalog;

    public Aggregator(DimensionCatalog dimensionCatalog) {
        this.dimensionCatalog = dimensionCatalog;
    }

    public OverallResult aggregate(List<DimensionScore> scores) {
        List<DimensionScore> scored = scores.stream()
                .filter(score -> "scored".equals(score.status()) && score.scoreRange() != null)
                .toList();
        if (scored.isEmpty()) {
            return null;
        }
        double activeWeight = scored.stream()
                .mapToDouble(score -> dimensionCatalog.byCode(score.dimension()).weight())
                .sum();
        double weightedMin = 0;
        double weightedMedian = 0;
        double weightedMax = 0;
        boolean hardCapTriggered = false;
        String hardCapReason = null;
        String confidence = "high";
        for (DimensionScore score : scored) {
            double normalizedWeight = dimensionCatalog.byCode(score.dimension()).weight() / activeWeight;
            weightedMin += score.scoreRange().min() * normalizedWeight;
            weightedMedian += score.scoreRange().median() * normalizedWeight;
            weightedMax += score.scoreRange().max() * normalizedWeight;
            if ("low".equals(score.confidence())) {
                confidence = "low";
            } else if ("medium".equals(score.confidence()) && !"low".equals(confidence)) {
                confidence = "medium";
            }
            if ("D4".equals(score.dimension()) && score.scoreRange().median() < 50) {
                hardCapTriggered = true;
                hardCapReason = "corner_joint_defect";
            }
            if ("D6".equals(score.dimension()) && score.scoreRange().median() < 55) {
                hardCapTriggered = true;
                hardCapReason = "drainage_design_defect";
            }
            if ("D5".equals(score.dimension()) && score.scoreRange().median() < 45) {
                hardCapTriggered = true;
                hardCapReason = "seal_strip_defect";
            }
        }
        int min = round(weightedMin);
        int median = round(weightedMedian);
        int max = round(weightedMax);
        if (hardCapTriggered) {
            min = Math.min(min, 60);
            median = Math.min(median, 60);
            max = Math.min(max, 60);
        }
        return new OverallResult(new ScoreRange(min, median, max), tierOf(median), confidence, hardCapTriggered, hardCapReason);
    }

    private int round(double value) {
        return (int) Math.round(value);
    }

    private String tierOf(int median) {
        if (median >= 85) {
            return "卓越";
        }
        if (median >= 70) {
            return "良好";
        }
        if (median >= 60) {
            return "一般";
        }
        return "较差";
    }
}
