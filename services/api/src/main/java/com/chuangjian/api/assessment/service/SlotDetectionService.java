package com.chuangjian.api.assessment.service;

import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;

@Service
public class SlotDetectionService {

    private static final List<String> FIXTURE_SLOTS = List.of("OVERALL", "CORNER", "HARDWARE", "SECTION", "DRAINAGE", "SEAL");
    private final Environment environment;

    public SlotDetectionService(Environment environment) {
        this.environment = environment;
    }

    /**
     * 按环境执行槽位识别。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>判断当前是否处于 local/test/mock 夹具环境</li>
     *   <li>夹具环境下按 object_key 关键字映射槽位</li>
     *   <li>非夹具环境统一返回 UNKNOWN 并要求人工确认</li>
     * </ol>
     *
     * @param objectKey 上传对象键
     * @return 槽位识别结果
     */
    public DetectionResult detect(String objectKey) {
        if (!isFixtureProfile()) {
            return new DetectionResult("UNKNOWN", 0.0d, List.of(), true);
        }
        String normalized = objectKey == null ? "" : objectKey.toUpperCase(Locale.ROOT);
        for (String slot : FIXTURE_SLOTS) {
            if (normalized.contains(slot)) {
                return new DetectionResult(slot, 0.92d, List.of(), false);
            }
        }
        return new DetectionResult("UNKNOWN", 0.4d, List.of(), true);
    }

    private boolean isFixtureProfile() {
        return environment.acceptsProfiles(Profiles.of("local", "test", "mock"));
    }

    public record DetectionResult(
            String slot,
            double confidence,
            List<String> alternatives,
            boolean requiresUserConfirmation
    ) {
    }
}
