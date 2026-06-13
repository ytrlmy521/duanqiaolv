package com.chuangjian.api.auth.dto;

import com.chuangjian.api.quota.dto.QuotaVO;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class MeVO {

    @JsonProperty("subject_type")
    private String subjectType;

    @JsonProperty("device_user_id")
    private String deviceUserId;

    @JsonProperty("user_id")
    private String userId;

    @JsonProperty("phone_masked")
    private String phoneMasked;

    @JsonProperty("wechat_bound")
    private Boolean wechatBound;

    @JsonProperty("quota")
    private QuotaVO quota;

    @JsonProperty("recent_assessments")
    private List<RecentAssessmentSummaryVO> recentAssessments;
}
