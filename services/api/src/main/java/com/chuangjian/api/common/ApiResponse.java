package com.chuangjian.api.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ApiResponse {

    @JsonProperty("code")
    private String code;

    @JsonProperty("message")
    private String message;

    /**
     * 构造错误响应体。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取错误码枚举中的稳定 code</li>
     *   <li>优先使用调用方传入消息,否则回退到默认文案</li>
     *   <li>组装统一错误响应对象并返回</li>
     * </ol>
     *
     * @param errorCode 错误码
     * @param message 自定义错误文案
     * @return 统一错误响应
     */
    public static ApiResponse error(ErrorCode errorCode, String message) {
        ApiResponse response = new ApiResponse();
        response.setCode(errorCode.name());
        response.setMessage(message != null ? message : errorCode.getMessage());
        return response;
    }
}
