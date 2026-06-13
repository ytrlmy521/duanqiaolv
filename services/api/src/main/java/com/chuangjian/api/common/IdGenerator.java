package com.chuangjian.api.common;

import java.util.UUID;

public final class IdGenerator {

    private IdGenerator() {
    }

    /**
     * 生成带前缀的稳定业务主键。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>生成无连接符 UUID 随机串</li>
     *   <li>拼接业务前缀形成可读主键</li>
     *   <li>返回供聚合根或流水记录持久化使用</li>
     * </ol>
     *
     * @param prefix 业务前缀
     * @return 主键字符串
     */
    public static String next(String prefix) {
        return prefix + UUID.randomUUID().toString().replace("-", "");
    }
}
