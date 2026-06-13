package com.chuangjian.api.assessment;

import com.chuangjian.api.assessment.dto.MissingSlotsVO;
import com.chuangjian.api.assessment.service.MissingSlotDeriver;
import com.chuangjian.api.engine.model.DimensionCatalog;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class MissingSlotDeriverTest {

    private final MissingSlotDeriver deriver = new MissingSlotDeriver(new DimensionCatalog());

    @Test
    void minEvidenceLeavesOptionalSlotsMissingAndUnlockable() {
        MissingSlotsVO vo = deriver.derive(Set.of("OVERALL", "CORNER", "HARDWARE"));
        assertThat(vo.getRequiredForOverall()).isEmpty();
        assertThat(vo.getMissingSlots()).contains("SECTION", "SEAL", "DRAINAGE");
        assertThat(vo.getUnlockDimensions()).containsExactlyInAnyOrder("D6_DRAINAGE", "D9_WALL_THICKNESS", "D9_THERMAL_BREAK");
        assertThat(vo.getOptionalImprovements()).contains("SECTION", "SEAL", "DRAINAGE");
    }

    @Test
    void missingMinSlotsListedAsRequiredForOverall() {
        MissingSlotsVO vo = deriver.derive(Set.of("OVERALL"));
        assertThat(vo.getRequiredForOverall()).containsExactlyInAnyOrder("CORNER", "HARDWARE");
    }

    @Test
    void predictsNewlyUnlockedFromPriorAbstained() {
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D9\",\"status\":\"abstained\",\"abstain_reason\":\"missing_slots:SECTION\"},"
                + "{\"dimension\":\"D4\",\"status\":\"scored\"}]}";
        List<String> unlocked = deriver.predictNewlyUnlocked(
                priorReport,
                Set.of("OVERALL", "CORNER", "HARDWARE", "SECTION"));
        assertThat(unlocked).containsExactly("D9_WALL_THICKNESS", "D9_THERMAL_BREAK");
    }

    @Test
    void doesNotPredictUnlockForHallucinationAbstention() {
        String priorReport = "{\"dimensions\":[{\"dimension\":\"D4\",\"status\":\"abstained\",\"abstain_reason\":\"hallucination_revoke\"}]}";
        List<String> unlocked = deriver.predictNewlyUnlocked(
                priorReport,
                Set.of("OVERALL", "CORNER", "HARDWARE"));
        assertThat(unlocked).isEmpty();
    }
}
