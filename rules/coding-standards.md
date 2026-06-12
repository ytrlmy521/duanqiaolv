# Java 编码规范

## 分层职责（严格遵守）

| 层 | 职责 | 禁止 |
|---|------|------|
| Controller | 请求/响应处理、参数校验 | 业务逻辑、直接调用 Mapper |
| Service | 业务编排、事务管理 | 直接操作 HttpServletRequest |
| Mapper | 数据库操作 | 业务逻辑 |
| Entity/Domain | 纯数据类 | 业务逻辑 |

## 命名规范

### DTO/VO 命名
- 查询参数：`XxxQueryDTO`、`XxxParams`
- 新增请求：`XxxAddDTO`、`XxxRequest`
- 编辑请求：`XxxEditDTO`、`XxxUpdateRequest`
- 返回对象：`XxxVO`、`XxxResponse`、`XxxResult`

### VO 字段蛇形命名（强制）
```java
@Data
public class RefundResultVO {
    @JsonProperty("refund_id")
    private Long refundId;

    @JsonProperty("refund_status")
    private String refundStatus;
}
```

## 日志与注释（中文）

### 日志打印
```java
log.info("开始处理退款申请, orderId={}", orderId);
log.error("支付网关退款失败, orderId={}, reason={}", orderId, result.getMessage());
```

### 代码注释
```java
// 校验订单状态是否允许退款
// 第一步：查询订单信息
```

## 事务注解
```java
@Transactional(rollbackFor = Exception.class)
public void processRefund(Long orderId) { ... }
```

## 禁止事项

- ❌ StringBuilder 拼接 SQL/JSON/HTML
- ❌ 循环内调用数据库或远程服务
- ❌ catch 吞异常或 return null
- ❌ Thread.sleep() 用于业务逻辑
- ❌ finally 中 return
