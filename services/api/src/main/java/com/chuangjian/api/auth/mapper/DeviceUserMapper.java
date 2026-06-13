package com.chuangjian.api.auth.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.auth.entity.DeviceUser;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface DeviceUserMapper extends BaseMapper<DeviceUser> {

    @Select("""
            select device_user_id, migrated_to, created_at
            from device_user
            where migrated_to = #{userId}
            order by created_at desc
            limit 1
            """)
    DeviceUser selectLatestByMigratedUser(@Param("userId") String userId);
}
