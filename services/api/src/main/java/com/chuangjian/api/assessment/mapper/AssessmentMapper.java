package com.chuangjian.api.assessment.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.assessment.entity.Assessment;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

import java.util.List;
import java.util.Map;

@Mapper
public interface AssessmentMapper extends BaseMapper<Assessment> {

    @Update("""
            update assessment
            set owner_type = #{newOwnerType}, owner_id = #{newOwnerId}
            where owner_type = #{oldOwnerType} and owner_id = #{oldOwnerId}
            """)
    int reassignOwner(
            @Param("oldOwnerType") String oldOwnerType,
            @Param("oldOwnerId") String oldOwnerId,
            @Param("newOwnerType") String newOwnerType,
            @Param("newOwnerId") String newOwnerId
    );

    @Select("""
            select assessment_id, owner_type, owner_id, mode, state, label, report_version, report, created_at, completed_at
            from assessment
            where owner_type = #{ownerType} and owner_id = #{ownerId}
            order by created_at desc
            limit 3
            """)
    List<Assessment> selectRecentByOwner(@Param("ownerType") String ownerType, @Param("ownerId") String ownerId);

    @Select("""
            select assessment_id, owner_type, owner_id, mode, state, label, report_version, report, created_at, completed_at
            from assessment
            where owner_type = #{ownerType} and owner_id = #{ownerId}
            order by created_at desc, assessment_id desc
            """)
    List<Assessment> selectAllByOwner(@Param("ownerType") String ownerType, @Param("ownerId") String ownerId);

    @Select("""
            select a.assessment_id as assessment_id, count(i.image_id) as imgs
            from assessment a
            left join assessment_image i on i.assessment_id = a.assessment_id
            where a.owner_type = #{ownerType} and a.owner_id = #{ownerId}
            group by a.assessment_id
            """)
    List<Map<String, Object>> selectImageCountsByOwner(@Param("ownerType") String ownerType, @Param("ownerId") String ownerId);
}
