package com.chuangjian.api.auth.service;

import com.chuangjian.api.auth.dto.MeVO;
import com.chuangjian.api.auth.dto.RecentAssessmentSummaryVO;
import com.chuangjian.api.auth.dto.TokenPairVO;
import com.chuangjian.api.auth.entity.AppUser;
import com.chuangjian.api.auth.entity.DeviceUser;
import com.chuangjian.api.auth.mapper.AppUserMapper;
import com.chuangjian.api.auth.mapper.DeviceUserMapper;
import com.chuangjian.api.assessment.entity.Assessment;
import com.chuangjian.api.assessment.mapper.AssessmentImageMapper;
import com.chuangjian.api.assessment.mapper.AssessmentMapper;
import com.chuangjian.api.common.AuthContext;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.common.IdGenerator;
import com.chuangjian.api.common.TokenService;
import com.chuangjian.api.billing.config.RateLimitProperties;
import com.chuangjian.api.infra.RateLimiter;
import com.chuangjian.api.infra.WechatClient;
import com.chuangjian.api.quota.dto.QuotaVO;
import com.chuangjian.api.quota.service.QuotaService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
public class AuthService {

    private final TokenService tokenService;
    private final DeviceUserMapper deviceUserMapper;
    private final AppUserMapper appUserMapper;
    private final AssessmentMapper assessmentMapper;
    private final AssessmentImageMapper assessmentImageMapper;
    private final QuotaService quotaService;
    private final WechatClient wechatClient;
    private final RateLimiter rateLimiter;
    private final RateLimitProperties rateLimitProperties;

    public AuthService(
            TokenService tokenService,
            DeviceUserMapper deviceUserMapper,
            AppUserMapper appUserMapper,
            AssessmentMapper assessmentMapper,
            AssessmentImageMapper assessmentImageMapper,
            QuotaService quotaService,
            WechatClient wechatClient,
            RateLimiter rateLimiter,
            RateLimitProperties rateLimitProperties
    ) {
        this.tokenService = tokenService;
        this.deviceUserMapper = deviceUserMapper;
        this.appUserMapper = appUserMapper;
        this.assessmentMapper = assessmentMapper;
        this.assessmentImageMapper = assessmentImageMapper;
        this.quotaService = quotaService;
        this.wechatClient = wechatClient;
        this.rateLimiter = rateLimiter;
        this.rateLimitProperties = rateLimitProperties;
    }

    /**
     * 签发匿名设备态令牌。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>创建新的 device_user 记录</li>
     *   <li>为设备主体签发 access 与 refresh token</li>
     *   <li>返回带 device_user_id 的匿名凭证结果</li>
     * </ol>
     *
     * @return 匿名令牌对
     */
    @Transactional(rollbackFor = Exception.class)
    public TokenPairVO anonymous(String ip) {
        if (!rateLimiter.tryAcquire("anon:ip:" + ip, rateLimitProperties.getAnonPerHour(), 3600)) {
            throw new BusinessException(ErrorCode.RATE_LIMITED);
        }
        DeviceUser deviceUser = new DeviceUser();
        deviceUser.setDeviceUserId(IdGenerator.next("dev_"));
        deviceUser.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        deviceUserMapper.insert(deviceUser);
        quotaService.snapshot("device", deviceUser.getDeviceUserId());
        return buildTokenPair("device", deviceUser.getDeviceUserId(), false, deviceUser.getDeviceUserId());
    }

    /**
     * 执行统一登录并在需要时迁移设备态数据。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按 channel 决定使用手机或微信登录主路径</li>
     *   <li>查找或创建正式账号主体</li>
     *   <li>若携带设备态上下文则迁移评测归属与配额</li>
     * </ol>
     *
     * @param requestBody 登录请求
     * @param currentDevice 当前设备态主体,可为空
     * @return 正式账号令牌对
     */
    @Transactional(rollbackFor = Exception.class)
    public TokenPairVO login(Map<String, String> requestBody, AuthContext currentDevice) {
        String channel = requestBody.get("channel");
        AppUser appUser;
        if ("phone".equals(channel)) {
            appUser = loginByPhone(requestBody.get("phone"));
        } else if ("wechat".equals(channel)) {
            appUser = loginByWechat(requestBody.get("wechat_code"));
        } else {
            throw new IllegalArgumentException("不支持的登录渠道");
        }
        boolean migrated = currentDevice != null && "device".equals(currentDevice.subjectType());
        String deviceUserId = migrated ? migrateDeviceData(currentDevice.subjectId(), appUser.getUserId()) : ensureLinkedDevice(appUser.getUserId());
        quotaService.snapshot("user", appUser.getUserId());
        return buildTokenPair("user", appUser.getUserId(), migrated, deviceUserId);
    }

    /**
     * 使用刷新令牌换发新的凭证对。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>校验 refresh token 合法性</li>
     *   <li>按主体重新签发 access 与 refresh token</li>
     *   <li>返回新的令牌对给客户端覆盖本地缓存</li>
     * </ol>
     *
     * @param refreshToken 刷新令牌
     * @return 新的令牌对
     */
    public TokenPairVO refresh(String refreshToken) {
        AuthContext authContext = tokenService.parseRefresh(refreshToken);
        String deviceUserId = "device".equals(authContext.subjectType()) ? authContext.subjectId() : ensureLinkedDevice(authContext.subjectId());
        return buildTokenPair(authContext.subjectType(), authContext.subjectId(), false, deviceUserId);
    }

    /**
     * 发送短信验证码（带防刷限流）。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按手机号与 IP 双键限流</li>
     *   <li>超阈值抛 SMS_RATE_LIMITED</li>
     *   <li>放行则触发验证码下发（MVP 占位）</li>
     * </ol>
     *
     * @param phone 手机号
     * @param ip 客户端 IP
     */
    public void sendSmsCode(String phone, String ip) {
        int limit = rateLimitProperties.getSmsPerHour();
        if (!rateLimiter.tryAcquire("sms:phone:" + phone, limit, 3600)
                || !rateLimiter.tryAcquire("sms:ip:" + ip, limit, 3600)) {
            throw new BusinessException(ErrorCode.SMS_RATE_LIMITED);
        }
        // MVP:占位,不真实下发短信
    }

    /**
     * 返回当前主体信息与最近评测摘要。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>根据主体类型查询设备或账号基础信息</li>
     *   <li>拼装配额快照与最近评测列表</li>
     *   <li>返回给首页和个人中心复用</li>
     * </ol>
     *
     * @param authContext 当前主体
     * @return 当前主体信息
     */
    @Transactional(rollbackFor = Exception.class)
    public MeVO me(AuthContext authContext) {
        QuotaVO quotaVO = quotaService.snapshot(authContext.subjectType(), authContext.subjectId());
        List<RecentAssessmentSummaryVO> recentAssessments = buildRecentAssessments(authContext.subjectType(), authContext.subjectId());
        if ("device".equals(authContext.subjectType())) {
            return MeVO.builder()
                    .subjectType("device")
                    .deviceUserId(authContext.subjectId())
                    .wechatBound(false)
                    .quota(quotaVO)
                    .recentAssessments(recentAssessments)
                    .build();
        }
        AppUser appUser = appUserMapper.selectById(authContext.subjectId());
        String deviceUserId = ensureLinkedDevice(authContext.subjectId());
        return MeVO.builder()
                .subjectType("user")
                .deviceUserId(deviceUserId)
                .userId(appUser.getUserId())
                .phoneMasked(maskPhone(appUser.getPhone()))
                .wechatBound(appUser.getWechatUnionid() != null)
                .quota(quotaVO)
                .recentAssessments(recentAssessments)
                .build();
    }

    private AppUser loginByPhone(String phone) {
        AppUser appUser = appUserMapper.selectByPhone(phone);
        if (appUser != null) {
            return appUser;
        }
        AppUser created = new AppUser();
        created.setUserId(IdGenerator.next("usr_"));
        created.setPhone(phone);
        created.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        appUserMapper.insert(created);
        return created;
    }

    private AppUser loginByWechat(String wechatCode) {
        String unionId = wechatClient.exchangeUnionId(wechatCode);
        AppUser appUser = appUserMapper.selectByUnionId(unionId);
        if (appUser != null) {
            return appUser;
        }
        AppUser created = new AppUser();
        created.setUserId(IdGenerator.next("usr_"));
        created.setWechatUnionid(unionId);
        created.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        appUserMapper.insert(created);
        return created;
    }

    private String migrateDeviceData(String deviceUserId, String userId) {
        DeviceUser deviceUser = deviceUserMapper.selectById(deviceUserId);
        if (deviceUser != null) {
            deviceUser.setMigratedTo(userId);
            deviceUserMapper.updateById(deviceUser);
        }
        assessmentMapper.reassignOwner("device", deviceUserId, "user", userId);
        return deviceUserId;
    }

    private String ensureLinkedDevice(String userId) {
        DeviceUser latest = deviceUserMapper.selectLatestByMigratedUser(userId);
        if (latest != null) {
            return latest.getDeviceUserId();
        }
        DeviceUser deviceUser = new DeviceUser();
        deviceUser.setDeviceUserId(IdGenerator.next("dev_"));
        deviceUser.setMigratedTo(userId);
        deviceUser.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        deviceUserMapper.insert(deviceUser);
        return deviceUser.getDeviceUserId();
    }

    private TokenPairVO buildTokenPair(String subjectType, String subjectId, boolean migrated, String deviceUserId) {
        return TokenPairVO.builder()
                .accessToken(tokenService.issueAccess(subjectType, subjectId))
                .refreshToken(tokenService.issueRefresh(subjectType, subjectId))
                .subjectType(subjectType)
                .migrated(migrated)
                .deviceUserId(deviceUserId)
                .build();
    }

    private String maskPhone(String phone) {
        if (phone == null || phone.length() < 7) {
            return null;
        }
        return phone.substring(0, 3) + "****" + phone.substring(phone.length() - 4);
    }

    private List<RecentAssessmentSummaryVO> buildRecentAssessments(String ownerType, String ownerId) {
        List<Assessment> assessments = assessmentMapper.selectRecentByOwner(ownerType, ownerId);
        List<RecentAssessmentSummaryVO> results = new ArrayList<>();
        for (Assessment assessment : assessments) {
            Integer imageCount = assessmentImageMapper.countByAssessmentId(assessment.getAssessmentId());
            results.add(RecentAssessmentSummaryVO.builder()
                    .assessmentId(assessment.getAssessmentId())
                    .label(assessment.getLabel())
                    .tier("COMPLETED".equals(assessment.getState()) ? "良好" : null)
                    .score("COMPLETED".equals(assessment.getState()) ? 79 : null)
                    .date(assessment.getCreatedAt())
                    .imgs(imageCount == null ? 0 : imageCount)
                    .build());
        }
        return results;
    }
}
