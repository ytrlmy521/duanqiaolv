package com.chuangjian.api.infra;

public interface QuotaReservationStore {

    /**
     * 预留一次检测额度。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取当前主体已预留计数</li>
     *   <li>与可用额度比较决定是否可再预留</li>
     *   <li>成功时递增预留计数,失败时返回 false</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @param availableCredits 当前可用总额度
     * @return 是否预留成功
     */
    boolean tryReserve(String ownerType, String ownerId, int availableCredits);

    /**
     * 确认一次已完成的检测额度消耗。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>定位当前主体的预留计数键</li>
     *   <li>将预留计数安全减一</li>
     *   <li>保持计数不小于零</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @return 无返回值
     */
    void confirm(String ownerType, String ownerId);

    /**
     * 释放一次失败或取消的检测预留。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>定位预留计数键</li>
     *   <li>执行安全减一操作</li>
     *   <li>将结果裁剪到非负范围</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @return 无返回值
     */
    void release(String ownerType, String ownerId);

    /**
     * 查询当前主体已预留次数。
     *
     * <p>执行步骤：
     * <ol>
     *   <li>读取预留计数存储</li>
     *   <li>缺省时回退到零</li>
     *   <li>返回给配额快照或状态接口复用</li>
     * </ol>
     *
     * @param ownerType 主体类型
     * @param ownerId 主体标识
     * @return 已预留次数
     */
    int reservedCount(String ownerType, String ownerId);
}
