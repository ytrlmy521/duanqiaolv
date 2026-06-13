package com.chuangjian.api.engine;

import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.entity.AssessmentImage;

import java.util.List;

public record EngineInput(Assessment assessment, List<AssessmentImage> images) {
}
