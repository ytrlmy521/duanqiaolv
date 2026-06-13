package com.chuangjian.api.auth.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class TokenPairVO {

    @JsonProperty("access_token")
    private String accessToken;

    @JsonProperty("refresh_token")
    private String refreshToken;

    @JsonProperty("subject_type")
    private String subjectType;

    @JsonProperty("migrated")
    private Boolean migrated;

    @JsonProperty("device_user_id")
    private String deviceUserId;
}
