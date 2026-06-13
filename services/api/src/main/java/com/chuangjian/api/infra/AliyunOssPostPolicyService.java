package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.common.AppProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;

@Slf4j
@Primary
@Component
public class AliyunOssPostPolicyService implements OssStsService {

    private static final DateTimeFormatter EXPIRES_AT_FORMAT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'");
    private static final DateTimeFormatter DATE_PATH_FORMAT =
            DateTimeFormatter.ofPattern("yyyy/MM/dd");

    private final OssProperties ossProperties;
    private final AppProperties appProperties;

    public AliyunOssPostPolicyService(OssProperties ossProperties, AppProperties appProperties) {
        this.ossProperties = ossProperties;
        this.appProperties = appProperties;
        log.info("OSS PostObject 服务已初始化, bucket={}, endpoint={}",
                ossProperties.getBucket(), ossProperties.getEndpoint());
    }

    /**
     * 生成 OSS PostObject 直传凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>基于 UTC 当前时间计算 policy 过期时间和图片目录路径</li>
     *   <li>构造只允许上传到 images/ 前缀的 policy，并做 Base64 编码</li>
     *   <li>使用 AccessKeySecret 对 policy 做 HMAC-SHA1 签名</li>
     *   <li>返回 host、objectKey、policy、signature 等直传字段</li>
     * </ol>
     */
    @Override
    public UploadCredentialVO issueUploadCredential(String assessmentId, String contentType) {
        try {
            ZonedDateTime now = ZonedDateTime.now(ZoneOffset.UTC);
            ZonedDateTime expiresAt = now.plusSeconds(ossProperties.getUploadExpireSeconds());
            long maxSizeBytes = appProperties.getUploadMaxSizeBytes();
            String policyJson = String.format(
                    "{\"expiration\":\"%s\",\"conditions\":[[\"content-length-range\",1,%d],[\"starts-with\",\"$key\",\"images/\"]]}",
                    expiresAt.format(EXPIRES_AT_FORMAT),
                    maxSizeBytes);
            String policy = Base64.getEncoder().encodeToString(policyJson.getBytes(StandardCharsets.UTF_8));
            String signature = sign(policy);
            String objectKey = buildObjectKey(now, assessmentId, contentType);

            return UploadCredentialVO.builder()
                    .objectKey(objectKey)
                    .host("https://" + ossProperties.getBucket() + "." + stripProtocol(ossProperties.getEndpoint()))
                    .ossAccessKeyId(ossProperties.getAccessKeyId())
                    .policy(policy)
                    .signature(signature)
                    .expiresAt(expiresAt.toOffsetDateTime())
                    .maxSizeBytes(maxSizeBytes)
                    .allowedContentTypes(List.of("image/jpeg", "image/png", "image/heic"))
                    .build();
        } catch (Exception exception) {
            throw new IllegalStateException("生成 OSS 上传凭证失败, assessmentId=" + assessmentId, exception);
        }
    }

    private String sign(String policy) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA1");
        mac.init(new SecretKeySpec(ossProperties.getAccessKeySecret().getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
        return Base64.getEncoder().encodeToString(mac.doFinal(policy.getBytes(StandardCharsets.UTF_8)));
    }

    private String buildObjectKey(ZonedDateTime now, String assessmentId, String contentType) {
        return "images/" + now.format(DATE_PATH_FORMAT) + "/" + assessmentId + "-"
                + System.currentTimeMillis() + "." + switch (contentType) {
            case "image/png" -> "png";
            case "image/heic" -> "heic";
            default -> "jpg";
        };
    }

    private String stripProtocol(String endpoint) {
        return endpoint.replace("https://", "").replace("http://", "");
    }
}
