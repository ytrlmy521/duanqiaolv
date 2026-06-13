package com.chuangjian.api.engine.stage;

import com.chuangjian.api.engine.client.VlmClient;
import com.chuangjian.api.engine.client.VlmDtos;
import com.chuangjian.api.engine.config.VlmProperties;
import com.chuangjian.api.engine.model.AuthenticityResult;
import com.chuangjian.api.engine.prompt.PromptPack;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class AuthenticityChecker {

    private final VlmClient vlmClient;
    private final PromptPack promptPack;
    private final VlmProperties vlmProperties;

    public AuthenticityChecker(VlmClient vlmClient, PromptPack promptPack, VlmProperties vlmProperties) {
        this.vlmClient = vlmClient;
        this.promptPack = promptPack;
        this.vlmProperties = vlmProperties;
    }

    public AuthenticityResult execute(List<String> imageRefs) {
        if (imageRefs.isEmpty()) {
            return new AuthenticityResult("uncertain", "low");
        }
        VlmDtos.VlmResponse response = vlmClient.invoke(promptPack.authenticity(imageRefs, vlmProperties.getModel()));
        JsonNode output = response.output();
        return new AuthenticityResult(
                output.path("verdict").asText("uncertain"),
                output.path("confidence").asText("low"));
    }
}
