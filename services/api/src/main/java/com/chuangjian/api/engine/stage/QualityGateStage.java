package com.chuangjian.api.engine.stage;

import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Component
public class QualityGateStage {

    private final CvClient cvClient;

    public QualityGateStage(CvClient cvClient) {
        this.cvClient = cvClient;
    }

    public QualityGateResult execute(List<AssessmentImage> images) {
        Map<String, CvDtos.CvQualityResult> qualityByImageId = new LinkedHashMap<>();
        Map<String, String> rejectHints = new LinkedHashMap<>();
        for (AssessmentImage image : images) {
            CvDtos.CvQualityResult result = cvClient.qualityCheck(image.getObjectKey());
            qualityByImageId.put(image.getImageId(), result);
            if (!result.passed()) {
                rejectHints.put(image.getSlot(), result.reshootHint());
            }
        }
        List<AssessmentImage> acceptedImages = images.stream()
                .filter(image -> qualityByImageId.get(image.getImageId()).passed())
                .collect(Collectors.toList());
        return new QualityGateResult(acceptedImages, qualityByImageId, rejectHints);
    }

    public record QualityGateResult(
            List<AssessmentImage> acceptedImages,
            Map<String, CvDtos.CvQualityResult> qualityByImageId,
            Map<String, String> rejectHints) {
    }
}
