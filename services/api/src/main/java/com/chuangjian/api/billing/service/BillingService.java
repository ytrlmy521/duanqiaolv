package com.chuangjian.api.billing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.chuangjian.api.billing.dto.CreateOrderRequest;
import com.chuangjian.api.billing.dto.OrderVO;
import com.chuangjian.api.billing.dto.ProductVO;
import com.chuangjian.api.billing.dto.WalletTxnVO;
import com.chuangjian.api.billing.entity.Product;
import com.chuangjian.api.billing.entity.PurchaseOrder;
import com.chuangjian.api.billing.mapper.ProductMapper;
import com.chuangjian.api.billing.mapper.PurchaseOrderMapper;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.common.IdGenerator;
import com.chuangjian.api.infra.PaymentClient;
import com.chuangjian.api.infra.PaymentDtos;
import com.chuangjian.api.quota.entity.WalletTxn;
import com.chuangjian.api.quota.mapper.WalletTxnMapper;
import com.chuangjian.api.quota.service.QuotaService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Slf4j
@Service
public class BillingService {

    private final ProductMapper productMapper;
    private final PurchaseOrderMapper purchaseOrderMapper;
    private final PaymentClient paymentClient;
    private final QuotaService quotaService;
    private final WalletTxnMapper walletTxnMapper;

    public BillingService(
            ProductMapper productMapper,
            PurchaseOrderMapper purchaseOrderMapper,
            PaymentClient paymentClient,
            QuotaService quotaService,
            WalletTxnMapper walletTxnMapper
    ) {
        this.productMapper = productMapper;
        this.purchaseOrderMapper = purchaseOrderMapper;
        this.paymentClient = paymentClient;
        this.quotaService = quotaService;
        this.walletTxnMapper = walletTxnMapper;
    }

    public List<ProductVO> listProducts() {
        return productMapper.selectList(new LambdaQueryWrapper<Product>()
                        .eq(Product::getActive, true)
                        .orderByAsc(Product::getSort))
                .stream()
                .map(product -> ProductVO.builder()
                        .productId(product.getProductId())
                        .title(product.getTitle())
                        .credits(product.getCredits())
                        .amountFen(product.getAmountFen())
                        .build())
                .toList();
    }

    @Transactional(rollbackFor = Exception.class)
    public OrderVO createOrder(AuthContext authContext, CreateOrderRequest request) {
        Product product = productMapper.selectById(request.getProductId());
        if (product == null || !Boolean.TRUE.equals(product.getActive())) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "商品不存在");
        }
        PurchaseOrder order = new PurchaseOrder();
        order.setOrderId(IdGenerator.next("ord_"));
        order.setOwnerType(authContext.subjectType());
        order.setOwnerId(authContext.subjectId());
        order.setProductId(product.getProductId());
        order.setChannel(request.getChannel());
        order.setAmountFen(product.getAmountFen());
        order.setCredits(product.getCredits());
        order.setStatus("created");
        order.setOutTradeNo(IdGenerator.next(channelPrefix(request.getChannel()) + "_trade_"));
        order.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        purchaseOrderMapper.insert(order);
        PaymentDtos.PayParams payParams = paymentClient.prepay(
                order.getChannel(),
                order.getOrderId(),
                order.getOutTradeNo(),
                order.getAmountFen());
        return OrderVO.builder()
                .orderId(order.getOrderId())
                .status(order.getStatus())
                .productId(order.getProductId())
                .channel(order.getChannel())
                .amountFen(order.getAmountFen())
                .credits(order.getCredits())
                .payParams(payParams)
                .build();
    }

    @Transactional(rollbackFor = Exception.class)
    public void handleCallback(String channel, String rawBody) {
        PaymentDtos.PaymentVerifyResult verifyResult = paymentClient.verify(channel, rawBody);
        if (!verifyResult.success()) {
            log.warn("支付回调未通过, channel={}, outTradeNo={}", channel, verifyResult.outTradeNo());
            return;
        }
        PurchaseOrder order = purchaseOrderMapper.selectOne(new LambdaQueryWrapper<PurchaseOrder>()
                .eq(PurchaseOrder::getOutTradeNo, verifyResult.outTradeNo()));
        if (order == null) {
            throw new BusinessException(ErrorCode.NOT_FOUND, "订单不存在");
        }
        if ("paid".equals(order.getStatus())) {
            return;
        }
        order.setStatus("paid");
        order.setPaidAt(OffsetDateTime.now(ZoneOffset.UTC));
        purchaseOrderMapper.updateById(order);
        quotaService.topUp(order.getOwnerType(), order.getOwnerId(), order.getCredits(), order.getOrderId());
    }

    public List<WalletTxnVO> listWalletTransactions(AuthContext authContext) {
        return walletTxnMapper.selectList(new LambdaQueryWrapper<WalletTxn>()
                        .eq(WalletTxn::getOwnerType, authContext.subjectType())
                        .eq(WalletTxn::getOwnerId, authContext.subjectId())
                        .orderByDesc(WalletTxn::getCreatedAt))
                .stream()
                .map(txn -> WalletTxnVO.builder()
                        .txnId(txn.getTxnId())
                        .type(txn.getType())
                        .amount(txn.getAmount())
                        .refAssessment(txn.getRefAssessment())
                        .createdAt(txn.getCreatedAt())
                        .build())
                .toList();
    }

    private String channelPrefix(String channel) {
        return switch (channel) {
            case "wechat" -> "wx";
            case "apple" -> "ios";
            case "alipay" -> "ali";
            default -> "pay";
        };
    }
}
