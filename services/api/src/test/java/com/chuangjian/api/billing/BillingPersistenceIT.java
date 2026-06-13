package com.chuangjian.api.billing;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.AbstractApiIT;
import com.chuangjian.api.billing.entity.Product;
import com.chuangjian.api.billing.entity.PurchaseOrder;
import com.chuangjian.api.billing.mapper.ProductMapper;
import com.chuangjian.api.billing.mapper.PurchaseOrderMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;

class BillingPersistenceIT extends AbstractApiIT {

    @Autowired
    private ProductMapper productMapper;

    @Autowired
    private PurchaseOrderMapper purchaseOrderMapper;

    @Test
    void seedProductsExist() {
        assertThat(productMapper.selectCount(new LambdaQueryWrapper<Product>()
                .eq(Product::getActive, true))).isGreaterThanOrEqualTo(2);
    }

    @Test
    void orderRoundTrips() {
        PurchaseOrder order = new PurchaseOrder();
        order.setOrderId("ord_1");
        order.setOwnerType("device");
        order.setOwnerId("d_1");
        order.setProductId("p10");
        order.setChannel("wechat");
        order.setAmountFen(1990);
        order.setCredits(10);
        order.setStatus("created");
        order.setOutTradeNo("wx_trade_1");
        order.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        purchaseOrderMapper.insert(order);

        PurchaseOrder loaded = purchaseOrderMapper.selectById("ord_1");
        assertThat(loaded.getStatus()).isEqualTo("created");
        assertThat(loaded.getOutTradeNo()).isEqualTo("wx_trade_1");
    }
}
