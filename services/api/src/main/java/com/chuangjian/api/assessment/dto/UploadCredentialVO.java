package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

@Data
@Builder
public class UploadCredentialVO {

    @JsonProperty("object_key")
    private String objectKey;

    @JsonProperty("upload_url")
    private String uploadUrl;

    @JsonProperty("sts")
    private Map<String, Object> sts;

    @JsonProperty("expires_at")
    private OffsetDateTime expiresAt;

    @JsonProperty("max_size_bytes")
    private Long maxSizeBytes;

    @JsonProperty("allowed_content_types")
    private List<String> allowedContentTypes;
}
