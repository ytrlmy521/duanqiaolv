# 代码 Review 检查清单

## 一、需求符合性检查（最高优先级）

| 检查项 | 说明 |
|--------|------|
| 对照 task.md/PRD | 逐项验证功能点是否全部实现 |
| 字段一致性 | 接口字段与需求文档定义一致 |
| 业务逻辑符合 | 实现逻辑与需求描述一致 |
| 无自由发挥 | 未经文档允许不得添加额外功能 |

## 二、代码质量检查

### 性能问题
| 检查项 | 错误示例 | 正确做法 |
|--------|----------|----------|
| N+1 查询 | 循环内 selectById | JOIN 或 association/collection |
| 循环内调用数据库 | for 中 mapper.select | 批量查询后 Map 关联 |
| 循环内调用远程服务 | for 中 httpClient.call | 批量接口或异步 |

### 异常处理
| 检查项 | 错误示例 | 正确做法 |
|--------|----------|----------|
| 吞异常 | catch (Exception e) {} | log.error + 抛业务异常 |
| return null | catch 中 return null | 抛异常或 Optional |
| finally return | finally { return x; } | 禁止 |

### 分层职责
| 检查项 | 错误示例 | 正确做法 |
|--------|----------|----------|
| Controller 含业务 | Controller 中写 if/else 判断 | 移到 Service |
| Controller 调 Mapper | controller 直接调 xxxMapper | 通过 Service 调用 |
| Service 操作 Request | service 中用 HttpServletRequest | Controller 提取后传参 |

## 三、规范检查

### 注解与命名
| 检查项 | 要求 |
|--------|------|
| 事务注解 | `@Transactional(rollbackFor = Exception.class)` |
| VO 字段 | `@JsonProperty("snake_case")` 蛇形命名 |
| DTO 命名 | XxxQueryDTO, XxxAddDTO, XxxVO |

### 注释与日志
| 检查项 | 要求 |
|--------|------|
| JavaDoc | public 方法必须有，含步骤描述 |
| 方法步骤 | `// 第一步：xxx` 格式 |
| 日志语言 | 中文 |
| 注释语言 | 中文 |

## 四、Review 输出格式

```markdown
## Review 报告

### 需求符合性检查（对照 task.md）
| 需求项 | 状态 | 说明 |
|--------|------|------|
| xxx | ✅/❌ | xxx |

### 代码质量检查
| 检查项 | 状态 | 位置 | 说明 |
|--------|------|------|------|
| N+1 查询 | ✅/⚠️/❌ | 文件:行号 | xxx |

### 规范检查
| 检查项 | 状态 | 位置 | 说明 |
|--------|------|------|------|
| JavaDoc | ✅/❌ | 文件:方法名 | xxx |

### 待处理项
1. xxx
2. xxx
```
