package com.chuangjian.api.engine.client;

import com.chuangjian.api.engine.config.CvProperties;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class HttpCvClientTest {

    private HttpServer server;
    private HttpCvClient client;

    @BeforeEach
    void setUp() throws Exception {
        server = HttpServer.create(new InetSocketAddress(0), 0);
        server.createContext("/quality-check", exchange -> {
            byte[] body = ("{\"image_id\":\"img_1\",\"passed\":true,"
                    + "\"checks\":{\"sharpness\":{\"score\":0.82,\"passed\":true},\"exposure\":\"ok\","
                    + "\"occlusion\":{\"detected\":false},\"subject_present\":true,\"resolution_ok\":true},"
                    + "\"action\":\"accept\",\"reshoot_hint\":\"\"}").getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.createContext("/measure", exchange -> {
            byte[] body = ("{\"image_id\":\"img_corner_1\",\"measurements\":"
                    + "{\"corner_glue_line_width_px\":9.6,\"corner_glue_line_width_mm\":0.8,\"step_misalignment_px\":2.1}}")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        CvProperties properties = new CvProperties();
        properties.setBaseUrl("http://localhost:" + server.getAddress().getPort());
        client = new HttpCvClient(properties);
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    @Test
    void qualityCheckParsesResponse() {
        CvDtos.CvQualityResult result = client.qualityCheck("k/OVERALL.jpg");
        assertThat(result.passed()).isTrue();
        assertThat(result.action()).isEqualTo("accept");
        assertThat(result.checks().sharpness().passed()).isTrue();
    }

    @Test
    void measureParsesMillimeterAndStep() {
        CvDtos.CvMeasureResult result = client.measure("k/CORNER.jpg", "CORNER");
        assertThat(result.measurements().cornerGlueLineWidthMm()).isEqualTo(0.8);
        assertThat(result.measurements().stepMisalignmentPx()).isEqualTo(2.1);
    }
}
