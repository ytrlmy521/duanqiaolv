package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;

public interface OssStsService {

    /**
     * 为指定评测签发上传凭证。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>根据评测 ID 与内容类型确定对象键前缀</li>
     *   <li>生成一次性上传地址与过期时间</li>
     *   <li>返回供客户端直传 OSS 使用的凭证结构</li>
     * </ol>
     *
     * @param assessmentId 评测 ID
     * @param contentType 内容类型
     * @return 上传凭证
     */
    UploadCredentialVO issueUploadCredential(String assessmentId, String contentType);
}
