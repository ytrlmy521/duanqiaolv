package com.chuangjian.api.engine.model;

import java.util.List;

/**
 * 快照合并结果。
 *
 * <p>执行步骤：
 * <ol>
 *   <li>返回固化后的有效维度评分列表</li>
 *   <li>返回本次补全真正新解锁的维度码</li>
 *   <li>供聚合器与报告装配复用同一份合并结果</li>
 * </ol>
 *
 * @param mergedScores 合并后的有效维度评分
 * @param newlyUnlockedDimensions 本次新解锁维度码
 */
public record MergeResult(List<DimensionScore> mergedScores, List<String> newlyUnlockedDimensions) {
}
