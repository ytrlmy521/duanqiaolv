package com.chuangjian.api.infra;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Data
@Component
@ConfigurationProperties(prefix = "oss")
public class OssProperties {

    /** OSS 服务端点，例如 oss-cn-shanghai.aliyuncs.com。 */
    private String endpoint = "";

    /** OSS Bucket 名称。 */
    private String bucket = "";

    /** PostObject 签名用 RAM 用户 AccessKeyId。 */
    private String accessKeyId = "";

    /** PostObject 签名用 RAM 用户 AccessKeySecret。 */
    private String accessKeySecret = "";

    /** 上传凭证有效期（秒），默认十分钟。 */
    private int uploadExpireSeconds = 600;
}
