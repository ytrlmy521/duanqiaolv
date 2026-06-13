package com.chuangjian.api.infra;

public interface WechatClient {

    /**
     * 根据微信授权码换取 unionId。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>接收前端传入的 wechat_code</li>
     *   <li>调用微信侧能力或占位实现完成换取</li>
     *   <li>返回稳定 unionId 供账号绑定与登录使用</li>
     * </ol>
     *
     * @param wechatCode 微信授权码
     * @return 微信 unionId
     */
    String exchangeUnionId(String wechatCode);
}
