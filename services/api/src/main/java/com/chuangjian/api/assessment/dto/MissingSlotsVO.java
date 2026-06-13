package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.List;

/**
 * GET /assessments/{id}/missing-slots 响应。
 */
@Data
@Builder
public class MissingSlotsVO {

    @JsonProperty("missing_slots")
    private List<String> missingSlots;

    @JsonProperty("unlock_dimensions")
    private List<String> unlockDimensions;

    @JsonProperty("required_for_overall")
    private List<String> requiredForOverall;

    @JsonProperty("optional_improvements")
    private List<String> optionalImprovements;
}
