package com.chuangjian.api.infra;

import org.springframework.stereotype.Component;

@Component
public class MockWechatClient implements WechatClient {

    @Override
    public String exchangeUnionId(String wechatCode) {
        return "wx_" + wechatCode;
    }
}
