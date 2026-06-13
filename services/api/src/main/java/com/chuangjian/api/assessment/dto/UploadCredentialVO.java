package com.chuangjian.api.assessment.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Builder;
import lombok.Data;

import java.time.OffsetDateTime;
import java.util.List;

@Data
@Builder
public class UploadCredentialVO {

    @JsonProperty("object_key")
    private String objectKey;

    /** OSS PostObject 直传端点，例如 https://bucket.oss-cn-shanghai.aliyuncs.com */
    @JsonProperty("host")
    private String host;

    /** 表单字段 OSSAccessKeyId：签名用的 RAM 用户 AK */
    @JsonProperty("oss_access_key_id")
    private String ossAccessKeyId;

    /** 表单字段 policy：Base64(Policy JSON) */
    @JsonProperty("policy")
    private String policy;

    /** 表单字段 Signature：Base64(HMAC-SHA1(policy)) */
    @JsonProperty("signature")
    private String signature;

    @JsonProperty("expires_at")
    private OffsetDateTime expiresAt;

    @JsonProperty("max_size_bytes")
    private Long maxSizeBytes;

    @JsonProperty("allowed_content_types")
    private List<String> allowedContentTypes;
}
