package com.chuangjian.api.assessment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.AssessmentImage;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface AssessmentImageMapper extends BaseMapper<AssessmentImage> {

    @Select("""
            select image_id, assessment_id, slot, object_key, upload_status, quality_status, detect_slot_status, selected_for_measurement, measurements, created_at
            from assessment_image
            where assessment_id = #{assessmentId}
            order by created_at asc
            """)
    List<AssessmentImage> selectByAssessmentId(@Param("assessmentId") String assessmentId);

    @Select("""
            select count(*)
            from assessment_image
            where assessment_id = #{assessmentId}
            """)
    Integer countByAssessmentId(@Param("assessmentId") String assessmentId);
}
