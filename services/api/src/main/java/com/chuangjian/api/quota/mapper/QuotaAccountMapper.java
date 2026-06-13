package com.chuangjian.api.quota.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.chuangjian.api.quota.entity.QuotaAccount;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface QuotaAccountMapper extends BaseMapper<QuotaAccount> {

    @Select("""
            select owner_type, owner_id, free_remaining, free_reset_at, paid_balance
            from quota_account
            where owner_type = #{ownerType} and owner_id = #{ownerId}
            """)
    QuotaAccount selectOneByOwner(@Param("ownerType") String ownerType, @Param("ownerId") String ownerId);

    @Update("""
            update quota_account
            set free_remaining = #{freeRemaining},
                free_reset_at = #{freeResetAt},
                paid_balance = #{paidBalance}
            where owner_type = #{ownerType} and owner_id = #{ownerId}
            """)
    int updateByOwner(QuotaAccount quotaAccount);
}
