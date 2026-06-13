package com.chuangjian.api.engine.stage;

import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.engine.client.CvDtos;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.config.EngineProperties;
import com.chuangjian.api.engine.config.VlmProperties;
import com.chuangjian.api.engine.model.Dimension;
import com.chuangjian.api.engine.model.DimensionCatalog;
import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.EvidenceBox;
import com.chuangjian.api.engine.model.ScoreRange;
import com.chuangjian.api.engine.prompt.PromptPack;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Component
public class VlmScoringStage {

    private final VlmClient vlmClient;
    private final PromptPack promptPack;
    private final DimensionCatalog dimensionCatalog;
    private final EngineProperties engineProperties;
    private final VlmProperties vlmProperties;

    public VlmScoringStage(
            VlmClient vlmClient,
            PromptPack promptPack,
            DimensionCatalog dimensionCatalog,
            EngineProperties engineProperties,
            VlmProperties vlmProperties) {
        this.vlmClient = vlmClient;
        this.promptPack = promptPack;
        this.dimensionCatalog = dimensionCatalog;
        this.engineProperties = engineProperties;
        this.vlmProperties = vlmProperties;
    }

    public ScoringStageResult execute(
            List<AssessmentImage> acceptedImages,
            Map<String, CvDtos.CvMeasurements> measurementsBySlot) {
        Map<String, AssessmentImage> firstImageBySlot = acceptedImages.stream()
                .collect(Collectors.toMap(AssessmentImage::getSlot, image -> image, (left, right) -> left, LinkedHashMap::new));
        List<DimensionScore> scores = new ArrayList<>();
        List<Map<String, Object>> artifacts = new ArrayList<>();
        for (Dimension dimension : dimensionCatalog.all()) {
            if (!firstImageBySlot.keySet().containsAll(dimension.requiredSlots())) {
                scores.add(new DimensionScore(
                        dimension.code(),
                        dimension.name(),
                        "abstained",
                        null,
                        "low",
                        0.0d,
                        null,
                        false,
                        "missing_slots:" + missingSlots(dimension.requiredSlots(), firstImageBySlot.keySet()),
                        List.of()));
                continue;
            }
            AssessmentImage image = firstImageBySlot.get(dimension.requiredSlots().get(0));
            Map<String, Object> cvMeasurements = normalizeMeasurements(measurementsBySlot.get(image.getSlot()));
            VlmDtos.VlmResponse passA = vlmClient.invoke(promptPack.passA(
                    dimension,
                    image.getSlot(),
                    cvMeasurements,
                    List.of(image.getObjectKey()),
                    vlmProperties.getModel()));
            List<Map<String, Object>> passBOutputs = new ArrayList<>();
            List<Integer> numericScores = new ArrayList<>();
            for (int index = 0; index < engineProperties.getSelfConsistencyRuns(); index++) {
                VlmDtos.VlmResponse passB = vlmClient.invoke(promptPack.passB(
                        dimension,
                        Map.of("observations", passA.output().path("observations")),
                        cvMeasurements,
                        vlmProperties.getModel()));
                Map<String, Object> scoreMap = jsonObject(passB.output());
                passBOutputs.add(scoreMap);
                if ("scored".equals(passB.output().path("status").asText())) {
                    numericScores.add(passB.output().path("score").asInt());
                }
            }
            VlmDtos.VlmResponse passC = vlmClient.invoke(promptPack.passC(
                    Map.of("observations", passA.output().path("observations")),
                    passBOutputs,
                    vlmProperties.getModel()));
            boolean revoked = hasRevoked(passC.output(), dimension.code());
            JsonNode effectivePassB = bestScoredOutput(passBOutputs);
            if (effectivePassB == null || revoked) {
                scores.add(new DimensionScore(
                        dimension.code(),
                        dimension.name(),
                        "abstained",
                        null,
                        "low",
                        variance(numericScores),
                        null,
                        false,
                        revoked ? "hallucination_revoke" : "insufficient_observation",
                        List.of()));
                artifacts.add(Map.of(
                        "artifact_type", "dimension_trace",
                        "artifact_key", dimension.code(),
                        "payload", Map.of("passA", passA.output(), "passB", passBOutputs, "passC", passC.output())));
                continue;
            }
            int finalScore = effectivePassB.path("score").asInt();
            boolean challengerFlag = false;
            if (finalScore >= engineProperties.getHighScoreChallengeThreshold()) {
                VlmDtos.VlmResponse challenger = vlmClient.invoke(promptPack.challenger(
                        List.of(Map.of("dimension", dimension.code(), "score", finalScore, "facts", passA.output().path("observations"))),
                        vlmProperties.getModel()));
                JsonNode challenge = firstChallenge(challenger.output(), dimension.code());
                if (challenge != null && challenge.path("suggest_downgrade").asBoolean(false)) {
                    challengerFlag = true;
                    finalScore = Math.min(finalScore, challenge.path("suggested_score").asInt(finalScore));
                }
                artifacts.add(Map.of(
                        "artifact_type", "dimension_trace",
                        "artifact_key", dimension.code(),
                        "payload", Map.of("passA", passA.output(), "passB", passBOutputs, "passC", passC.output(), "challenger", challenger.output())));
            } else {
                artifacts.add(Map.of(
                        "artifact_type", "dimension_trace",
                        "artifact_key", dimension.code(),
                        "payload", Map.of("passA", passA.output(), "passB", passBOutputs, "passC", passC.output())));
            }
            scores.add(new DimensionScore(
                    dimension.code(),
                    dimension.name(),
                    "scored",
                    toRange(finalScore, variance(numericScores)),
                    confidenceOf(variance(numericScores), challengerFlag, passA.output().path("observations").size()),
                    variance(numericScores),
                    effectivePassB.path("matched_tier").asText(null),
                    challengerFlag,
                    null,
                    evidenceOf(image.getImageId(), passA.output().path("observations"))));
        }
        return new ScoringStageResult(scores, artifacts);
    }

    private String missingSlots(List<String> requiredSlots, java.util.Set<String> availableSlots) {
        return requiredSlots.stream().filter(slot -> !availableSlots.contains(slot)).collect(Collectors.joining(","));
    }

    private Map<String, Object> normalizeMeasurements(CvDtos.CvMeasurements measurements) {
        if (measurements == null) {
            return Map.of();
        }
        Map<String, Object> normalized = new LinkedHashMap<>();
        if (measurements.visibleFrameToGlassRatio() != null) {
            normalized.put("visible_frame_to_glass_ratio", measurements.visibleFrameToGlassRatio());
        }
        if (measurements.cornerGlueLineWidthMm() != null) {
            normalized.put("corner_glue_line_width_mm", measurements.cornerGlueLineWidthMm());
        }
        if (measurements.cornerGlueLineWidthPx() != null) {
            normalized.put("corner_glue_line_width_px", measurements.cornerGlueLineWidthPx());
        }
        if (measurements.stepMisalignmentPx() != null) {
            normalized.put("step_misalignment_px", measurements.stepMisalignmentPx());
        }
        if (measurements.drainageOpenHolesDetected() != null) {
            normalized.put("drainage_open_holes_detected", measurements.drainageOpenHolesDetected());
        }
        if (measurements.balanceCapDetected() != null) {
            normalized.put("balance_cap_detected", measurements.balanceCapDetected());
        }
        return normalized;
    }

    private Map<String, Object> jsonObject(JsonNode node) {
        Map<String, Object> result = new LinkedHashMap<>();
        node.fields().forEachRemaining(entry -> result.put(entry.getKey(), scalar(entry.getValue())));
        return result;
    }

    private Object scalar(JsonNode node) {
        if (node.isTextual()) {
            return node.asText();
        }
        if (node.isNumber()) {
            return node.numberValue();
        }
        if (node.isBoolean()) {
            return node.asBoolean();
        }
        if (node.isArray()) {
            List<Object> list = new ArrayList<>();
            node.forEach(item -> list.add(scalar(item)));
            return list;
        }
        if (node.isObject()) {
            return jsonObject(node);
        }
        return null;
    }

    private boolean hasRevoked(JsonNode passCOutput, String dimensionCode) {
        for (JsonNode review : passCOutput.path("reviews")) {
            if (dimensionCode.equals(review.path("dimension").asText()) && "revoke".equals(review.path("action").asText())) {
                return true;
            }
        }
        return false;
    }

    private JsonNode bestScoredOutput(List<Map<String, Object>> passBOutputs) {
        Map<String, Object> selected = passBOutputs.stream()
                .filter(output -> Objects.equals("scored", output.get("status")))
                .findFirst()
                .orElse(null);
        if (selected == null) {
            return null;
        }
        return com.fasterxml.jackson.databind.json.JsonMapper.builder().build().valueToTree(selected);
    }

    private JsonNode firstChallenge(JsonNode challengerOutput, String dimensionCode) {
        for (JsonNode challenge : challengerOutput.path("challenges")) {
            if (dimensionCode.equals(challenge.path("dimension").asText())) {
                return challenge;
            }
        }
        return null;
    }

    private List<EvidenceBox> evidenceOf(String imageId, JsonNode observations) {
        List<EvidenceBox> evidenceBoxes = new ArrayList<>();
        for (JsonNode observation : observations) {
            if (!observation.path("visible").asBoolean(false)) {
                continue;
            }
            List<Integer> bbox = new ArrayList<>();
            for (JsonNode coordinate : observation.path("image_region")) {
                bbox.add(coordinate.asInt());
            }
            evidenceBoxes.add(new EvidenceBox(
                    imageId,
                    bbox.isEmpty() ? List.of(0, 0, 0, 0) : bbox,
                    observation.path("description").asText(observation.path("feature").asText("证据区域"))));
        }
        return evidenceBoxes.isEmpty() ? List.of(new EvidenceBox(imageId, List.of(0, 0, 0, 0), "无明确证据框")) : evidenceBoxes;
    }

    private ScoreRange toRange(int score, double variance) {
        int spread = variance >= engineProperties.getLowConfidenceVariance() ? 10 : variance >= engineProperties.getMediumConfidenceVariance() ? 6 : 4;
        return new ScoreRange(Math.max(0, score - spread), score, Math.min(100, score + spread));
    }

    private String confidenceOf(double variance, boolean challengerFlag, int observationCount) {
        if (observationCount <= 0 || challengerFlag || variance >= engineProperties.getLowConfidenceVariance()) {
            return "low";
        }
        if (variance >= engineProperties.getMediumConfidenceVariance()) {
            return "medium";
        }
        return "high";
    }

    private double variance(List<Integer> values) {
        if (values.size() <= 1) {
            return 0.0d;
        }
        double mean = values.stream().mapToDouble(Integer::doubleValue).average().orElse(0.0d);
        return values.stream()
                .mapToDouble(value -> Math.pow(value - mean, 2))
                .average()
                .orElse(0.0d);
    }

    public record ScoringStageResult(List<DimensionScore> dimensionScores, List<Map<String, Object>> artifacts) {
    }
}
