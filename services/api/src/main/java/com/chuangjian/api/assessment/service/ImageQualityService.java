package com.chuangjian.api.assessment.service;

import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;

@Service
public class ImageQualityService {

    private final Environment environment;

    public ImageQualityService(Environment environment) {
        this.environment = environment;
    }

    /**
     * 按环境执行即时质检。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>判断当前是否处于 local/test/mock 夹具环境</li>
     *   <li>夹具环境下按 object_key 关键字映射失败项</li>
     *   <li>非夹具环境在无 CV 支撑时返回未核验提示且不引入新枚举</li>
     * </ol>
     *
     * @param objectKey 上传对象键
     * @return 质检结果
     */
    public QualityResult evaluate(String objectKey) {
        if (!isFixtureProfile()) {
            return new QualityResult(false, List.of(), "图片质量暂无法核验, 请稍后重试", "QUALITY_PENDING");
        }
        String normalized = objectKey == null ? "" : objectKey.toUpperCase(Locale.ROOT);
        if (normalized.contains("BLUR")) {
            return new QualityResult(false, List.of("BLURRY"), "请保持画面清晰并重新拍摄", "QUALITY_REJECTED");
        }
        if (normalized.contains("DARK") || normalized.contains("UNDEREXPOSED")) {
            return new QualityResult(false, List.of("UNDEREXPOSED"), "请提高环境亮度后重新拍摄", "QUALITY_REJECTED");
        }
        if (normalized.contains("OCCLUDED")) {
            return new QualityResult(false, List.of("OCCLUDED"), "请移开遮挡物并完整拍摄窗体", "QUALITY_REJECTED");
        }
        if (normalized.contains("SUBJECT_MISSING") || normalized.contains("NONWINDOW")) {
            return new QualityResult(false, List.of("SUBJECT_MISSING"), "请确保画面包含待检测窗体主体", "QUALITY_REJECTED");
        }
        return new QualityResult(true, List.of(), "质量通过", "QUALITY_PASSED");
    }

    private boolean isFixtureProfile() {
        return environment.acceptsProfiles(Profiles.of("local", "test", "mock"));
    }

    public record QualityResult(
            boolean passed,
            List<String> failedChecks,
            String hint,
            String qualityStatus
    ) {
    }
}
