package com.chuangjian.api.engine;

import com.chuangjian.api.engine.model.DimensionScore;
import com.chuangjian.api.engine.model.EvidenceBox;
import com.chuangjian.api.engine.model.MergeResult;
import com.chuangjian.api.engine.model.ScoreRange;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class IncrementalMergerTest {

    private final IncrementalMerger merger = new IncrementalMerger(new ObjectMapper());

    @Test
    void preservesPriorScoredDimensionsAndOnlyUnlocksNewScores() {
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D4\",\"status\":\"scored\","
                + "\"score_range\":{\"min\":66,\"median\":70,\"max\":74},\"confidence\":\"high\","
                + "\"variance\":1.0,\"matched_tier\":\"良好\",\"challenger_flag\":false,\"abstain_reason\":null,\"evidence_boxes\":[]},"
                + "{\"dimension\":\"D9\",\"status\":\"abstained\",\"abstain_reason\":\"missing_slots:SECTION\",\"evidence_boxes\":[]}]}";
        List<DimensionScore> fresh = List.of(scored("D4", 88), scored("D9", 66));

        MergeResult result = merger.merge(fresh, priorReport);

        DimensionScore d4 = result.mergedScores().stream().filter(s -> s.dimension().equals("D4")).findFirst().orElseThrow();
        DimensionScore d9 = result.mergedScores().stream().filter(s -> s.dimension().equals("D9")).findFirst().orElseThrow();
        assertThat(d4.scoreRange().median()).isEqualTo(70);
        assertThat(d9.scoreRange().median()).isEqualTo(66);
        assertThat(result.newlyUnlockedDimensions()).containsExactly("D9");
    }

    @Test
    void priorAbstainedStaysAbstainedWhenStillUnscorable() {
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D9\",\"status\":\"abstained\","
                + "\"abstain_reason\":\"missing_slots:SECTION\",\"evidence_boxes\":[]}]}";
        List<DimensionScore> fresh = List.of(abstained("D9"));

        MergeResult result = merger.merge(fresh, priorReport);

        assertThat(result.newlyUnlockedDimensions()).isEmpty();
        assertThat(result.mergedScores().get(0).status()).isEqualTo("abstained");
    }

    private DimensionScore scored(String dimension, int median) {
        return new DimensionScore(
                dimension,
                dimension,
                "scored",
                new ScoreRange(median - 4, median, median + 4),
                "high",
                1.0d,
                "良好",
                false,
                null,
                List.of(new EvidenceBox("img-1", List.of(1, 2, 3, 4), "evidence")));
    }

    private DimensionScore abstained(String dimension) {
        return new DimensionScore(
                dimension,
                dimension,
                "abstained",
                null,
                null,
                0.0d,
                null,
                false,
                "missing_slots:SECTION",
                List.of());
    }
}
