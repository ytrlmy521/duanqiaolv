package com.chuangjian.api.assessment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.AssessmentArtifact;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

@Mapper
public interface AssessmentArtifactMapper extends BaseMapper<AssessmentArtifact> {

    @Select("""
            select artifact_id, assessment_id, artifact_type, artifact_key, payload, report_version, created_at
            from assessment_artifact
            where assessment_id = #{assessmentId}
            order by created_at asc
            """)
    List<AssessmentArtifact> selectByAssessmentId(@Param("assessmentId") String assessmentId);

    @Select("""
            select artifact_id, assessment_id, artifact_type, artifact_key, payload, report_version, created_at
            from assessment_artifact
            where assessment_id = #{assessmentId} and artifact_type = #{artifactType}
            order by created_at desc
            limit 1
            """)
    AssessmentArtifact selectLatestByType(@Param("assessmentId") String assessmentId, @Param("artifactType") String artifactType);
}
