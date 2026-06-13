package com.chuangjian.api.infra;

import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;
import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.client.VlmDtos;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import java.util.Map;

@TestConfiguration
class RedisInfraITConfig {

    @Bean
    @Primary
    CvClient cvClient() {
        return new CvClient() {
            @Override
            public CvDtos.CvQualityResult qualityCheck(String imageRef) {
                return new CvDtos.CvQualityResult(
                        imageRef,
                        true,
                        new CvDtos.QualityChecks(
                                new CvDtos.Sharpness(0.9d, true),
                                "ok",
                                new CvDtos.Occlusion(false),
                                true,
                                true),
                        "accept",
                        "");
            }

            @Override
            public CvDtos.CvMeasureResult measure(String imageRef, String slot) {
                return new CvDtos.CvMeasureResult(
                        imageRef,
                        new CvDtos.CvMeasurements(null, null, null, null, null, null));
            }
        };
    }

    @Bean
    @Primary
    VlmClient vlmClient(ObjectMapper objectMapper) {
        return request -> new VlmDtos.VlmResponse(
                request.promptVersion(),
                request.model(),
                request.temperature(),
                objectMapper.valueToTree(Map.of("ok", true)));
    }
}
