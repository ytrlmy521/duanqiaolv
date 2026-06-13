package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.VlmProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.retry.annotation.EnableRetry;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

@SpringJUnitConfig(GeminiVlmClientRetryTest.Config.class)
class GeminiVlmClientRetryTest {

    private static HttpServer server;
    private static final AtomicInteger attempts = new AtomicInteger();

    @Autowired
    private VlmClient client;

    @BeforeAll
    static void setUpServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/v1beta/models/test-model:generateContent", GeminiVlmClientRetryTest::handleRequest);
        server.start();
    }

    @AfterAll
    static void tearDownServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void retriesTwiceThenReturnsSuccessfulResponse() {
        attempts.set(0);

        VlmDtos.VlmResponse response = client.invoke(new VlmDtos.VlmRequest(
                "passA@v0.1",
                "test-model",
                0.2d,
                "sys",
                "user",
                Map.of()));

        assertThat(attempts.get()).isEqualTo(3);
        assertThat(response.output().path("ok").asBoolean()).isTrue();
    }

    private static void handleRequest(HttpExchange exchange) throws IOException {
        int attempt = attempts.incrementAndGet();
        if (attempt < 3) {
            byte[] errorBody = "{\"error\":\"temporary\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(500, errorBody.length);
            try (OutputStream outputStream = exchange.getResponseBody()) {
                outputStream.write(errorBody);
            }
            return;
        }

        byte[] body = """
                {"candidates":[{"content":{"parts":[{"text":"{\\"ok\\":true}"}]}}]}
                """.strip().getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(200, body.length);
        try (OutputStream outputStream = exchange.getResponseBody()) {
            outputStream.write(body);
        }
    }

    @EnableRetry
    @Configuration
    static class Config {

        @Bean
        GeminiVlmClient geminiVlmClient() {
            VlmProperties properties = new VlmProperties();
            properties.setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
            properties.setApiKey("test-key");
            properties.setPath("/v1beta/models/{model}:generateContent");
            return new GeminiVlmClient(properties, new ObjectMapper());
        }
    }
}
