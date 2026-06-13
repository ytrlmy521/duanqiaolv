package com.chuangjian.api.billing.controller;

import com.chuangjian.api.billing.dto.CreateOrderRequest;
import com.chuangjian.api.billing.dto.OrderVO;
import com.chuangjian.api.billing.dto.ProductVO;
import com.chuangjian.api.billing.dto.WalletTxnVO;
import com.chuangjian.api.billing.service.BillingService;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.CurrentSubject;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class BillingController {

    private final BillingService billingService;

    public BillingController(BillingService billingService) {
        this.billingService = billingService;
    }

    @GetMapping("/products")
    public List<ProductVO> products() {
        return billingService.listProducts();
    }

    @PostMapping("/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderVO createOrder(@Valid @RequestBody CreateOrderRequest requestBody, HttpServletRequest request) {
        AuthContext authContext = CurrentSubject.require(request);
        return billingService.createOrder(authContext, requestBody);
    }

    @PostMapping("/payments/callback/{channel}")
    public String paymentCallback(@PathVariable String channel, @RequestBody String rawBody) {
        billingService.handleCallback(channel, rawBody);
        return "ok";
    }

    @GetMapping("/wallet/transactions")
    public List<WalletTxnVO> walletTransactions(HttpServletRequest request) {
        return billingService.listWalletTransactions(CurrentSubject.require(request));
    }
}
