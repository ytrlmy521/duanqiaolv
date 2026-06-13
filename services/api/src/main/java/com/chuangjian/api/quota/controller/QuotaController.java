package com.chuangjian.api.quota.controller;

import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.CurrentSubject;
import com.chuangjian.api.quota.dto.QuotaVO;
import com.chuangjian.api.quota.service.QuotaService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class QuotaController {

    private final QuotaService quotaService;

    public QuotaController(QuotaService quotaService) {
        this.quotaService = quotaService;
    }

    /**
     * 返回当前主体配额快照。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>从请求中提取当前登录主体</li>
     *   <li>读取免费、付费与预留计数快照</li>
     *   <li>返回给前端余额展示与提交前校验复用</li>
     * </ol>
     *
     * @param request HTTP 请求
     * @return 配额快照
     */
    @GetMapping("/quota")
    public QuotaVO quota(HttpServletRequest request) {
        AuthContext authContext = CurrentSubject.require(request);
        return quotaService.snapshot(authContext.subjectType(), authContext.subjectId());
    }
}
