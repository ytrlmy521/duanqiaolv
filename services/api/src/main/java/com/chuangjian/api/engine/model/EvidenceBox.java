package com.chuangjian.api.engine.model;

import java.util.List;

public record EvidenceBox(String imageId, List<Integer> bbox, String note) {
}
