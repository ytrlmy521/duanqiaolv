package com.chuangjian.api.billing.entity;

import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.Data;

@Data
@TableName("product")
public class Product {

    @TableId
    private String productId;

    private String title;

    private Integer credits;

    private Integer amountFen;

    private Boolean active;

    private Integer sort;
}
