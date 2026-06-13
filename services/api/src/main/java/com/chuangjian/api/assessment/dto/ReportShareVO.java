package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;

import java.time.OffsetDateTime;

/**
 * 报告分享凭证响应。对应契约 ReportShare。
 */
@Builder
public record ReportShareVO(
        @JsonProperty("share_id") String shareId,
        @JsonProperty("share_url") String shareUrl,
        @JsonProperty("expires_at") OffsetDateTime expiresAt,
        @JsonProperty("permission") String permission
) {
}
