package com.chuangjian.api.engine.client;

public interface VlmClient {

    VlmDtos.VlmResponse invoke(VlmDtos.VlmRequest request);
}
