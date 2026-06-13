package com.chuangjian.api.common;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.exceptions.JWTVerificationException;
import com.auth0.jwt.interfaces.DecodedJWT;
import com.auth0.jwt.interfaces.JWTVerifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

@Service
public class TokenService {

    private final Algorithm algorithm;
    private final JWTVerifier verifier;

    public TokenService(@Value("${app.jwt-secret}") String secret) {
        this.algorithm = Algorithm.HMAC256(secret);
        this.verifier = JWT.require(algorithm).build();
    }

    /**
     * 签发访问令牌。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>写入主体类型、主体 ID 与 token 用途声明</li>
     *   <li>设置访问令牌较短有效期</li>
     *   <li>使用 HMAC 密钥签名并返回 JWT 字符串</li>
     * </ol>
     *
     * @param subjectType 主体类型
     * @param subjectId 主体标识
     * @return 访问令牌
     */
    public String issueAccess(String subjectType, String subjectId) {
        return issue(subjectType, subjectId, "access", 7);
    }

    /**
     * 签发刷新令牌。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>写入主体信息与 refresh 用途声明</li>
     *   <li>设置较长的刷新有效期</li>
     *   <li>返回签名后的 JWT 字符串供续期使用</li>
     * </ol>
     *
     * @param subjectType 主体类型
     * @param subjectId 主体标识
     * @return 刷新令牌
     */
    public String issueRefresh(String subjectType, String subjectId) {
        return issue(subjectType, subjectId, "refresh", 30);
    }

    /**
     * 解析并校验访问令牌。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>验证签名、过期时间与基础结构</li>
     *   <li>校验 token 用途必须为 access</li>
     *   <li>提取主体类型与主体 ID 并返回上下文</li>
     * </ol>
     *
     * @param token JWT 字符串
     * @return 当前请求主体
     * @throws BusinessException 如果令牌无效或已过期
     */
    public AuthContext parse(String token) {
        DecodedJWT decodedJWT = verify(token);
        if (!"access".equals(decodedJWT.getClaim("token_use").asString())) {
            throw new BusinessException(ErrorCode.TOKEN_EXPIRED);
        }
        return new AuthContext(decodedJWT.getClaim("subject_type").asString(), decodedJWT.getSubject());
    }

    /**
     * 解析并校验刷新令牌。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>验证签名与有效期</li>
     *   <li>校验 token 用途必须为 refresh</li>
     *   <li>输出主体上下文供刷新流程继续签发新令牌</li>
     * </ol>
     *
     * @param token JWT 字符串
     * @return 刷新令牌对应主体
     * @throws BusinessException 如果令牌无效或已过期
     */
    public AuthContext parseRefresh(String token) {
        DecodedJWT decodedJWT = verify(token);
        if (!"refresh".equals(decodedJWT.getClaim("token_use").asString())) {
            throw new BusinessException(ErrorCode.TOKEN_EXPIRED);
        }
        return new AuthContext(decodedJWT.getClaim("subject_type").asString(), decodedJWT.getSubject());
    }

    private String issue(String subjectType, String subjectId, String tokenUse, int days) {
        Instant now = Instant.now();
        return JWT.create()
                .withSubject(subjectId)
                .withClaim("subject_type", subjectType)
                .withClaim("token_use", tokenUse)
                .withIssuedAt(Date.from(now))
                .withExpiresAt(Date.from(now.plus(days, ChronoUnit.DAYS)))
                .sign(algorithm);
    }

    private DecodedJWT verify(String token) {
        try {
            return verifier.verify(token);
        } catch (JWTVerificationException exception) {
            throw new BusinessException(ErrorCode.TOKEN_EXPIRED);
        }
    }
}
