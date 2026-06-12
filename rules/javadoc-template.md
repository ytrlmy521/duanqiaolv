# JavaDoc 注释规范

## 标准模板

```java
/**
 * [一句话描述方法核心功能]
 *
 * <p>执行步骤：
 * <ol>
 *   <li>[步骤1简要描述]</li>
 *   <li>[步骤2简要描述]</li>
 *   <li>[步骤3简要描述]</li>
 * </ol>
 *
 * <p>[可选：技术实现细节、事务行为、锁机制等说明]
 *
 * @param [参数名] [参数含义]
 * @return [返回值说明]
 * @throws [异常类型] 如果[触发条件]
 */
```

## 完整示例

```java
/**
 * 根据订单ID处理退款申请。
 *
 * <p>执行步骤：
 * <ol>
 *   <li>校验订单状态是否允许退款</li>
 *   <li>创建退款记录并持久化</li>
 *   <li>调用支付网关发起退款请求</li>
 *   <li>更新退款状态并返回结果</li>
 * </ol>
 *
 * <p>事务行为：整个流程在同一事务中执行，任一步骤失败将回滚。
 *
 * @param orderId 订单ID
 * @return 退款处理结果
 * @throws BusinessException 如果订单不存在或状态不允许退款
 */
@Transactional(rollbackFor = Exception.class)
public RefundResultVO processRefund(Long orderId) {
    log.info("开始处理退款申请, orderId={}", orderId);

    // 第一步：校验订单状态
    Order order = orderMapper.selectById(orderId);
    if (order == null) {
        log.error("订单不存在, orderId={}", orderId);
        throw new BusinessException("订单不存在");
    }

    // 第二步：创建退款记录
    Refund refund = createRefundRecord(order);

    // 第三步：调用支付网关
    PaymentGatewayResult result = paymentGateway.refund(order.getPaymentId(), refund.getAmount());

    // 第四步：更新退款状态
    updateRefundStatus(refund, result);

    log.info("退款处理完成, orderId={}, refundId={}", orderId, refund.getId());
    return buildRefundResultVO(refund);
}
```

## 要求

1. **所有 public/protected 方法**必须有 JavaDoc
2. **功能描述**：首行简洁描述方法做什么
3. **执行步骤**：多步骤方法必须列出步骤（≥3步）
4. **参数说明**：每个参数必须有 @param
5. **返回值**：必须有 @return
6. **异常**：可能抛出的异常必须有 @throws
7. **语言**：全部使用中文
