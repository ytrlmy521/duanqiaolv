package com.chuangjian.api.engine.client;

/** CV 服务接缝：质检与确定性测量。 */
public interface CvClient {

    CvDtos.CvQualityResult qualityCheck(String imageRef);

    CvDtos.CvMeasureResult measure(String imageRef, String slot);
}
