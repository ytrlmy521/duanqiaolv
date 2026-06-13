package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * 历史列表分页响应。对应契约 listAssessments 200 响应体。
 */
@JsonInclude(JsonInclude.Include.ALWAYS)
public record AssessmentListPageVO(
        @JsonProperty("items") List<AssessmentListItemVO> items,
        @JsonProperty("next_cursor") String nextCursor
) {
}
