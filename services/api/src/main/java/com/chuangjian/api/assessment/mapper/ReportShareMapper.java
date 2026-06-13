package com.chuangjian.api.assessment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.ReportShare;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ReportShareMapper extends BaseMapper<ReportShare> {

    @Delete("delete from report_share where assessment_id = #{assessmentId}")
    int deleteByAssessmentId(@Param("assessmentId") String assessmentId);
}
