package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
@Builder
public class CollectProgressVO {

    @JsonProperty("slot_counts")
    private Map<String, Integer> slotCounts;

    @JsonProperty("required_progress")
    private RequiredProgressVO requiredProgress;

    @Data
    @Builder
    public static class RequiredProgressVO {

        @JsonProperty("required_slots_total")
        private Integer requiredSlotsTotal;

        @JsonProperty("required_slots_completed")
        private Integer requiredSlotsCompleted;

        @JsonProperty("all_required_captured")
        private Boolean allRequiredCaptured;

        @JsonProperty("missing_slots")
        private List<String> missingSlots;
    }
}
