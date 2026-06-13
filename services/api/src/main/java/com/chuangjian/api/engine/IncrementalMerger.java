package com.chuangjian.api.engine;

import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.EvidenceBox;
import com.chuangjian.api.engine.model.MergeResult;
import com.chuangjian.api.engine.model.ScoreRange;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 补全重算快照合并器。
 *
 * <p>执行步骤：
 * <ol>
 *   <li>解析上一版报告维度快照并建立维度码索引</li>
 *   <li>对已评维度沿用旧快照，对原弃权维度接纳本次新结果</li>
 *   <li>返回合并后的维度分与本次真正新解锁的维度集合</li>
 * </ol>
 */
@Component
public class IncrementalMerger {

    private final ObjectMapper objectMapper;

    public IncrementalMerger(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    /**
     * 合并上一版报告快照与本次全量重跑结果。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>解析 priorReportJson 中的 dimensions 节点</li>
     *   <li>遍历本次维度结果并优先固化旧 scored 维度</li>
     *   <li>识别原 abstained 且本次 scored 的维度作为 newlyUnlocked</li>
     * </ol>
     *
     * @param freshScores 本次全量重跑维度分
     * @param priorReportJson 上一版报告 JSON
     * @return 合并结果
     */
    public MergeResult merge(List<DimensionScore> freshScores, String priorReportJson) {
        Map<String, JsonNode> priorByCode = parsePrior(priorReportJson);
        List<DimensionScore> mergedScores = new ArrayList<>();
        List<String> newlyUnlockedDimensions = new ArrayList<>();
        for (DimensionScore freshScore : freshScores) {
            JsonNode prior = priorByCode.get(freshScore.dimension());
            boolean priorScored = prior != null && "scored".equals(prior.path("status").asText());
            if (priorScored) {
                mergedScores.add(reconstruct(prior));
                continue;
            }
            mergedScores.add(freshScore);
            boolean priorAbstained = prior != null && "abstained".equals(prior.path("status").asText());
            if (priorAbstained && "scored".equals(freshScore.status())) {
                newlyUnlockedDimensions.add(freshScore.dimension());
            }
        }
        return new MergeResult(mergedScores, newlyUnlockedDimensions);
    }

    private Map<String, JsonNode> parsePrior(String priorReportJson) {
        Map<String, JsonNode> priorByCode = new LinkedHashMap<>();
        try {
            JsonNode dimensions = objectMapper.readTree(priorReportJson).path("dimensions");
            for (JsonNode dimension : dimensions) {
                priorByCode.put(dimension.path("dimension").asText(), dimension);
            }
        } catch (Exception exception) {
            throw new IllegalStateException("解析上一版报告失败", exception);
        }
        return priorByCode;
    }

    private DimensionScore reconstruct(JsonNode node) {
        JsonNode range = node.path("score_range");
        ScoreRange scoreRange = range.isMissingNode() || range.isNull()
                ? null
                : new ScoreRange(range.path("min").asInt(), range.path("median").asInt(), range.path("max").asInt());
        List<EvidenceBox> evidenceBoxes = new ArrayList<>();
        for (JsonNode box : node.path("evidence_boxes")) {
            List<Integer> bbox = new ArrayList<>();
            box.path("bbox").forEach(coordinate -> bbox.add(coordinate.asInt()));
            evidenceBoxes.add(new EvidenceBox(
                    box.path("image_id").asText(),
                    bbox,
                    box.path("note").asText("")));
        }
        return new DimensionScore(
                node.path("dimension").asText(),
                node.path("label").asText(),
                node.path("status").asText(),
                scoreRange,
                node.path("confidence").asText(null),
                node.path("variance").asDouble(0.0d),
                node.path("matched_tier").asText(null),
                node.path("challenger_flag").asBoolean(false),
                node.path("abstain_reason").isNull() ? null : node.path("abstain_reason").asText(null),
                evidenceBoxes);
    }
}
