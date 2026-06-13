package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.common.AppProperties;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Component
public class MockOssStsService implements OssStsService {

    private final AppProperties appProperties;

    public MockOssStsService(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Override
    public UploadCredentialVO issueUploadCredential(String assessmentId, String contentType) {
        return UploadCredentialVO.builder()
                .objectKey(assessmentId + "/upload-" + System.currentTimeMillis() + ".jpg")
                .uploadUrl("https://oss.example.com/mock-put")
                .sts(null)
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusMinutes(10))
                .maxSizeBytes(appProperties.getUploadMaxSizeBytes())
                .allowedContentTypes(List.of("image/jpeg", "image/png", "image/heic"))
                .build();
    }
}
