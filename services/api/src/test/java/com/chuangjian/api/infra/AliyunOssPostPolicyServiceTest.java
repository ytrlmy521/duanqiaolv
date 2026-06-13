package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.common.AppProperties;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;

class AliyunOssPostPolicyServiceTest {

    private AliyunOssPostPolicyService buildService() {
        OssProperties ossProperties = new OssProperties();
        ossProperties.setEndpoint("oss-cn-shanghai.aliyuncs.com");
        ossProperties.setBucket("chuangjian-dev");
        ossProperties.setAccessKeyId("LTAI_TEST_AK");
        ossProperties.setAccessKeySecret("TEST_SECRET");
        ossProperties.setUploadExpireSeconds(600);
        return new AliyunOssPostPolicyService(ossProperties, new AppProperties());
    }

    @Test
    void issueCredentialFillsAllFields() {
        UploadCredentialVO credential = buildService().issueUploadCredential("assess-001", "image/jpeg");

        assertThat(credential.getObjectKey()).startsWith("images/");
        assertThat(credential.getHost()).isEqualTo("https://chuangjian-dev.oss-cn-shanghai.aliyuncs.com");
        assertThat(credential.getOssAccessKeyId()).isEqualTo("LTAI_TEST_AK");
        assertThat(credential.getPolicy()).isNotBlank();
        assertThat(credential.getSignature()).isNotBlank();
        assertThat(credential.getExpiresAt()).isNotNull();
        assertThat(credential.getMaxSizeBytes()).isEqualTo(10485760L);
        assertThat(credential.getAllowedContentTypes()).contains("image/jpeg");

        String policyJson = new String(Base64.getDecoder().decode(credential.getPolicy()), StandardCharsets.UTF_8);
        assertThat(policyJson).contains("expiration");
        assertThat(policyJson).contains("content-length-range");
        assertThat(policyJson).contains("images/");
        assertThat(credential.getObjectKey()).matches("images/\\d{4}/\\d{2}/\\d{2}/assess-001-\\d+\\.jpg");
    }

    @Test
    void signatureIsValidBase64HmacSha1() {
        UploadCredentialVO credential = buildService().issueUploadCredential("assess-002", "image/png");
        byte[] decoded = Base64.getDecoder().decode(credential.getSignature());
        assertThat(decoded).hasSize(20);
    }

    @Test
    void differentAssessmentIdsProduceDifferentKeys() {
        AliyunOssPostPolicyService service = buildService();
        String keyA = service.issueUploadCredential("assess-A", "image/jpeg").getObjectKey();
        String keyB = service.issueUploadCredential("assess-B", "image/jpeg").getObjectKey();

        assertThat(keyA).startsWith("images/").contains("assess-A");
        assertThat(keyB).startsWith("images/").contains("assess-B");
    }
}
