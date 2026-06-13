package com.chuangjian.api.auth.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.auth.entity.AppUser;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface AppUserMapper extends BaseMapper<AppUser> {

    @Select("""
            select user_id, phone, wechat_unionid, created_at
            from app_user
            where phone = #{phone}
            limit 1
            """)
    AppUser selectByPhone(@Param("phone") String phone);

    @Select("""
            select user_id, phone, wechat_unionid, created_at
            from app_user
            where wechat_unionid = #{unionId}
            limit 1
            """)
    AppUser selectByUnionId(@Param("unionId") String unionId);
}
