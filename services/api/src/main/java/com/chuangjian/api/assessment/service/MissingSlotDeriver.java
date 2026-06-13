package com.chuangjian.api.assessment.service;

import com.chuangjian.api.assessment.dto.MissingSlotsVO;
import com.chuangjian.api.engine.model.Dimension;
import com.chuangjian.api.engine.model.DimensionCatalog;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 缺图位与可解锁维度推导器。
 */
@Component
public class MissingSlotDeriver {

    private static final Set<String> MIN_FULL_EVIDENCE = Set.of("OVERALL", "CORNER", "HARDWARE");
    private static final String MISSING_PREFIX = "missing_slots:";
    private static final Map<String, List<String>> UNLOCK_DIMENSION_KEYS = buildUnlockDimensionKeys();

    private final DimensionCatalog dimensionCatalog;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public MissingSlotDeriver(DimensionCatalog dimensionCatalog) {
        this.dimensionCatalog = dimensionCatalog;
    }

    /**
     * 推导当前图位集合的缺口视图。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>遍历维度目录，识别每个维度尚未满足的必需图位</li>
     *   <li>汇总缺失图位与可因补图而解锁的维度编码</li>
     *   <li>拆分综合分必需图位与可选改进图位后返回</li>
     * </ol>
     *
     * @param presentSlots 当前已有图位
     * @return 缺口视图
     */
    public MissingSlotsVO derive(Set<String> presentSlots) {
        Set<String> missingSlots = new LinkedHashSet<>();
        Set<String> unlockDimensions = new LinkedHashSet<>();
        for (Dimension dimension : dimensionCatalog.all()) {
            List<String> lacking = dimension.requiredSlots().stream()
                    .filter(slot -> !presentSlots.contains(slot))
                    .toList();
            if (!lacking.isEmpty()) {
                missingSlots.addAll(lacking);
                unlockDimensions.addAll(unlockDimensionKeys(dimension.code()));
            }
        }
        List<String> requiredForOverall = MIN_FULL_EVIDENCE.stream()
                .filter(slot -> !presentSlots.contains(slot))
                .toList();
        List<String> optionalImprovements = missingSlots.stream()
                .filter(slot -> !MIN_FULL_EVIDENCE.contains(slot))
                .toList();
        return MissingSlotsVO.builder()
                .missingSlots(new ArrayList<>(missingSlots))
                .unlockDimensions(new ArrayList<>(unlockDimensions))
                .requiredForOverall(requiredForOverall)
                .optionalImprovements(optionalImprovements)
                .build();
    }

    /**
     * 基于上一版报告预测本次补图后可新解锁的维度。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>解析上一版报告中的维度状态与弃权原因</li>
     *   <li>筛出因缺图位弃权且当前图位已补齐的维度</li>
     *   <li>返回预测的新解锁维度编码列表</li>
     * </ol>
     *
     * @param priorReportJson 上一版报告 JSON
     * @param presentSlots 当前已有图位
     * @return 预测新解锁维度编码
     */
    public List<String> predictNewlyUnlocked(String priorReportJson, Set<String> presentSlots) {
        Set<String> unlocked = new LinkedHashSet<>();
        try {
            JsonNode dimensions = objectMapper.readTree(priorReportJson).path("dimensions");
            for (JsonNode dimension : dimensions) {
                String code = dimension.path("dimension").asText();
                String reason = dimension.path("abstain_reason").asText("");
                boolean abstainedForSlots = "abstained".equals(dimension.path("status").asText())
                        && reason.startsWith(MISSING_PREFIX);
                if (abstainedForSlots && presentSlots.containsAll(dimensionCatalog.byCode(code).requiredSlots())) {
                    unlocked.addAll(unlockDimensionKeys(code));
                }
            }
        } catch (Exception exception) {
            throw new IllegalStateException("解析上一版报告失败", exception);
        }
        return new ArrayList<>(unlocked);
    }

    private List<String> unlockDimensionKeys(String dimensionCode) {
        return UNLOCK_DIMENSION_KEYS.getOrDefault(dimensionCode, List.of());
    }

    private static Map<String, List<String>> buildUnlockDimensionKeys() {
        Map<String, List<String>> mapping = new LinkedHashMap<>();
        mapping.put("D6", List.of("D6_DRAINAGE"));
        mapping.put("D9", List.of("D9_WALL_THICKNESS", "D9_THERMAL_BREAK"));
        return Map.copyOf(mapping);
    }
}
