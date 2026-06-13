package com.chuangjian.api.infra;

import com.chuangjian.api.assessment.dto.UploadCredentialVO;
import com.chuangjian.api.common.AppProperties;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;

@Component
public class MockOssStsService implements OssStsService {

    private static final DateTimeFormatter DATE_PATH = DateTimeFormatter.ofPattern("yyyy/MM/dd");

    private final AppProperties appProperties;

    public MockOssStsService(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    @Override
    public UploadCredentialVO issueUploadCredential(String assessmentId, String contentType) {
        String datePath = LocalDate.now().format(DATE_PATH);
        return UploadCredentialVO.builder()
                .objectKey("images/" + datePath + "/" + assessmentId + "-mock.jpg")
                .host("https://oss.example.com")
                .ossAccessKeyId("MOCK_AK")
                .policy("MOCK_POLICY_BASE64")
                .signature("MOCK_SIGNATURE")
                .expiresAt(OffsetDateTime.now(ZoneOffset.UTC).plusMinutes(10))
                .maxSizeBytes(appProperties.getUploadMaxSizeBytes())
                .allowedContentTypes(List.of("image/jpeg", "image/png", "image/heic"))
                .build();
    }
}
