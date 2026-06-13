package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.CvProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Component
@ConditionalOnMissingBean(CvClient.class)
public class HttpCvClient implements CvClient {

    private final RestClient restClient;

    public HttpCvClient(CvProperties properties) {
        this.restClient = RestClient.builder().baseUrl(properties.getBaseUrl()).build();
    }

    @Override
    public CvDtos.CvQualityResult qualityCheck(String imageRef) {
        return restClient.post()
                .uri("/quality-check")
                .body(Map.of("image_ref", imageRef))
                .retrieve()
                .body(CvDtos.CvQualityResult.class);
    }

    @Override
    public CvDtos.CvMeasureResult measure(String imageRef, String slot) {
        return restClient.post()
                .uri("/measure")
                .body(Map.of("image_ref", imageRef, "slot", slot))
                .retrieve()
                .body(CvDtos.CvMeasureResult.class);
    }
}
