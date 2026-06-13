package com.chuangjian.api.engine.stage;

import com.chuangjian.api.assessment.entity.AssessmentImage;
import com.chuangjian.api.engine.client.CvClient;
import com.chuangjian.api.engine.client.CvDtos;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class CvMeasurementStage {

    private final CvClient cvClient;

    public CvMeasurementStage(CvClient cvClient) {
        this.cvClient = cvClient;
    }

    public MeasurementStageResult execute(List<AssessmentImage> acceptedImages) {
        Map<String, CvDtos.CvMeasureResult> measurementsByImageId = new LinkedHashMap<>();
        Map<String, CvDtos.CvMeasurements> measurementsBySlot = new LinkedHashMap<>();
        for (AssessmentImage image : acceptedImages) {
            if (Boolean.FALSE.equals(image.getSelectedForMeasurement()) || "UNKNOWN".equals(image.getSlot())) {
                continue;
            }
            CvDtos.CvMeasureResult result = cvClient.measure(image.getObjectKey(), image.getSlot());
            measurementsByImageId.put(image.getImageId(), result);
            measurementsBySlot.put(image.getSlot(), result.measurements());
        }
        return new MeasurementStageResult(measurementsByImageId, measurementsBySlot);
    }

    public record MeasurementStageResult(
            Map<String, CvDtos.CvMeasureResult> measurementsByImageId,
            Map<String, CvDtos.CvMeasurements> measurementsBySlot) {
    }
}
