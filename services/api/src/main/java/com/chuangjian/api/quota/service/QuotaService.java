package com.chuangjian.api.quota.service;

import com.chuangjian.api.common.AppProperties;
import com.chuangjian.api.common.BusinessException;
import com.chuangjian.api.common.ErrorCode;
import com.chuangjian.api.common.IdGenerator;
import com.chuangjian.api.infra.QuotaReservationStore;
import com.chuangjian.api.quota.dto.QuotaVO;
import com.chuangjian.api.quota.entity.QuotaAccount;
import com.chuangjian.api.quota.entity.WalletTxn;
import com.chuangjian.api.quota.mapper.QuotaAccountMapper;
import com.chuangjian.api.quota.mapper.WalletTxnMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;

@Slf4j
@Service
public class QuotaService {

    private final QuotaAccountMapper quotaAccountMapper;
    private final WalletTxnMapper walletTxnMapper;
    private final QuotaReservationStore quotaReservationStore;
    private final AppProperties appProperties;

    public QuotaService(
            QuotaAccountMapper quotaAccountMapper,
            WalletTxnMapper walletTxnMapper,
            QuotaReservationStore quotaReservationStore,
            AppProperties appProperties
    ) {
        this.quotaAccountMapper = quotaAccountMapper;
        this.walletTxnMapper = walletTxnMapper;
        this.quotaReservationStore = quotaReservationStore;
        this.appProperties = appProperties;
    }

    /**
     * 读取当前主体的配额快照。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>按主体加载或初始化配额账户</li>
     *   <li>在需要时执行自然月免费额度重置</li>
     *   <li>结合预留计数返回统一配额快照</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @return 配额快照
     */
    @Transactional(rollbackFor = Exception.class)
    public QuotaVO snapshot(String ownerType, String ownerId) {
        QuotaAccount quotaAccount = ensureAccount(ownerType, ownerId);
        return toQuotaVO(quotaAccount);
    }

    /**
     * 预留一次检测额度。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取最新可用免费与付费额度</li>
     *   <li>通过预留存储执行原子预占</li>
     *   <li>额度不足时抛出 QUOTA_EXCEEDED</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @param assessmentId 评测 ID
     * @return 配额快照
     * @throws BusinessException 如果额度不足
     */
    @Transactional(rollbackFor = Exception.class)
    public QuotaVO reserve(String ownerType, String ownerId, String assessmentId) {
        QuotaAccount quotaAccount = ensureAccount(ownerType, ownerId);
        int availableCredits = quotaAccount.getFreeRemaining() + quotaAccount.getPaidBalance();
        if (!quotaReservationStore.tryReserve(ownerType, ownerId, availableCredits)) {
            throw new BusinessException(ErrorCode.QUOTA_EXCEEDED);
        }
        saveWalletTxn(ownerType, ownerId, "reserve", 0, assessmentId);
        log.info("预占配额成功, ownerType={}, ownerId={}, assessmentId={}", ownerType, ownerId, assessmentId);
        return toQuotaVO(quotaAccount);
    }

    /**
     * 确认一次检测扣费。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取并校验当前配额账户</li>
     *   <li>优先扣减免费次数,不足时扣减付费余额</li>
     *   <li>确认预留并记录消费流水</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @param assessmentId 评测 ID
     * @return 无返回值
     */
    @Transactional(rollbackFor = Exception.class)
    public void confirm(String ownerType, String ownerId, String assessmentId) {
        QuotaAccount quotaAccount = ensureAccount(ownerType, ownerId);
        if (quotaAccount.getFreeRemaining() > 0) {
            quotaAccount.setFreeRemaining(quotaAccount.getFreeRemaining() - 1);
        } else if (quotaAccount.getPaidBalance() > 0) {
            quotaAccount.setPaidBalance(quotaAccount.getPaidBalance() - 1);
        } else {
            throw new BusinessException(ErrorCode.QUOTA_EXCEEDED);
        }
        quotaAccountMapper.updateByOwner(quotaAccount);
        quotaReservationStore.confirm(ownerType, ownerId);
        saveWalletTxn(ownerType, ownerId, "consume", -1, assessmentId);
    }

    /**
     * 释放一次失败评测的配额预留。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>安全递减预留计数</li>
     *   <li>写入 release 流水留痕</li>
     *   <li>不修改免费与付费余额本身</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @param assessmentId 评测 ID
     * @return 无返回值
     */
    @Transactional(rollbackFor = Exception.class)
    public void release(String ownerType, String ownerId, String assessmentId) {
        quotaReservationStore.release(ownerType, ownerId);
        saveWalletTxn(ownerType, ownerId, "release", 0, assessmentId);
    }

    /**
     * 为当前主体充值付费余额。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取并初始化配额账户</li>
     *   <li>累加付费余额并落库</li>
     *   <li>写入 topup 流水作为唯一入账入口</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @param credits 充值次数
     * @param orderId 订单 ID
     */
    @Transactional(rollbackFor = Exception.class)
    public void topUp(String ownerType, String ownerId, int credits, String orderId) {
        QuotaAccount quotaAccount = ensureAccount(ownerType, ownerId);
        quotaAccount.setPaidBalance(quotaAccount.getPaidBalance() + credits);
        quotaAccountMapper.updateByOwner(quotaAccount);
        saveWalletTxn(ownerType, ownerId, "topup", credits, orderId);
    }

    /**
     * 读取当前主体已预留次数。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>访问预留存储</li>
     *   <li>读取当前计数</li>
     *   <li>返回给状态接口或测试断言复用</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @return 已预留次数
     */
    public int reservedCount(String ownerType, String ownerId) {
        return quotaReservationStore.reservedCount(ownerType, ownerId);
    }

    private QuotaAccount ensureAccount(String ownerType, String ownerId) {
        QuotaAccount quotaAccount = quotaAccountMapper.selectOneByOwner(ownerType, ownerId);
        if (quotaAccount == null) {
            quotaAccount = new QuotaAccount();
            quotaAccount.setOwnerType(ownerType);
            quotaAccount.setOwnerId(ownerId);
            quotaAccount.setFreeRemaining(appProperties.getFreeMonthlyQuota());
            quotaAccount.setFreeResetAt(nextMonthStartUtc());
            quotaAccount.setPaidBalance(0);
            quotaAccountMapper.insert(quotaAccount);
            return quotaAccount;
        }
        if (quotaAccount.getFreeResetAt().isBefore(OffsetDateTime.now(ZoneOffset.UTC))) {
            quotaAccount.setFreeRemaining(appProperties.getFreeMonthlyQuota());
            quotaAccount.setFreeResetAt(nextMonthStartUtc());
            quotaAccountMapper.updateByOwner(quotaAccount);
        }
        return quotaAccount;
    }

    private QuotaVO toQuotaVO(QuotaAccount quotaAccount) {
        return QuotaVO.builder()
                .freeRemaining(quotaAccount.getFreeRemaining())
                .freeResetAt(quotaAccount.getFreeResetAt())
                .paidBalance(quotaAccount.getPaidBalance())
                .reservedCount(quotaReservationStore.reservedCount(quotaAccount.getOwnerType(), quotaAccount.getOwnerId()))
                .build();
    }

    private OffsetDateTime nextMonthStartUtc() {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        return now.plusMonths(1).withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0).withNano(0);
    }

    private void saveWalletTxn(String ownerType, String ownerId, String type, int amount, String assessmentId) {
        WalletTxn walletTxn = new WalletTxn();
        walletTxn.setTxnId(IdGenerator.next("txn_"));
        walletTxn.setOwnerType(ownerType);
        walletTxn.setOwnerId(ownerId);
        walletTxn.setType(type);
        walletTxn.setAmount(amount);
        walletTxn.setRefAssessment(assessmentId);
        walletTxn.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));
        walletTxnMapper.insert(walletTxn);
    }
}
