package com.chuangjian.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.assertj.core.api.Assertions.assertThat;

class MigrationIT extends AbstractApiIT {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void tablesCreatedByFlyway() {
        Integer count = jdbcTemplate.queryForObject(
                "select count(*) from information_schema.tables where table_name in " +
                        "('device_user','app_user','assessment','assessment_image','quota_account','wallet_txn')",
                Integer.class
        );
        assertThat(count).isEqualTo(6);
    }
}
