/**
 * 全局弹层注册表（overlayRegistry）
 *
 * 执行步骤：
 * 1. 从 @/components/edge 导入全部 28 个弹层组件；
 * 2. 为每个组件创建适配器（Adapter），将通用 close 回调映射到该组件的「取消/离开」回调上；
 * 3. 对无内置关闭控件的组件（MultiWindowWarn / PurchasePackage / ReshootList /
 *    UnassessableReport），显式丢弃 close，让 OverlayHost 的浮动 ✕ 负责关闭；
 *    其中 onReshootAll / onRecheck 属于业务前向动作，由调用方通过 props 注入，不得
 *    与关闭语义混淆。
 */

import type { ComponentType } from "react";
import type { OverlayKind } from "@/store/overlayStore";
import { useOverlayStore } from "@/store/overlayStore";
import { openPurchaseFlow } from "@/services/billingFlow";
import {
  AnalysisFail,
  AuthFail,
  DataMigration,
  DeleteConfirm,
  DeletePrivacy,
  Disclaimer,
  EvidenceLoadFail,
  GuestLimits,
  ImgSlotAction,
  L2HardReject,
  LoginSheet,
  LowConfAngle,
  MultiWindowWarn,
  NewVersionAlert,
  PaymentResult,
  PurchasePackage,
  QualityReject,
  Queued,
  QuotaExhausted,
  RateLimited,
  RenameRecord,
  ReshootList,
  ServiceDown,
  ShareSheet,
  StateResume,
  Timeout,
  UnassessableReport,
  UploadFail
} from "@/components/edge";

type OverlayAdapterProps = Record<string, unknown> & { close: () => void };

export const overlayRegistry: Record<
  OverlayKind,
  ComponentType<OverlayAdapterProps>
> = {
  AnalysisFail: ({ close, ...props }) => (
    <AnalysisFail onRetry={close} {...props} />
  ),
  AuthFail: ({ close, ...props }) => (
    <AuthFail onRemove={close} {...props} />
  ),
  DataMigration: ({ close, ...props }) => (
    <DataMigration onDiscard={close} {...props} />
  ),
  DeleteConfirm: ({ close, ...props }) => (
    <DeleteConfirm onCancel={close} {...props} />
  ),
  DeletePrivacy: ({ close, ...props }) => (
    <DeletePrivacy onBack={close} {...props} />
  ),
  Disclaimer: ({ close, ...props }) => (
    <Disclaimer onAgree={close} {...props} />
  ),
  EvidenceLoadFail: ({ close, ...props }) => (
    <EvidenceLoadFail onReload={close} {...props} />
  ),
  GuestLimits: ({ close, ...props }) => (
    <GuestLimits onContinue={close} {...props} />
  ),
  ImgSlotAction: ({ close, ...props }) => (
    <ImgSlotAction onCancel={close} {...props} />
  ),
  L2HardReject: ({ close, ...props }) => (
    <L2HardReject onCancel={close} {...props} />
  ),
  LoginSheet: ({ close, ...props }) => (
    <LoginSheet onGuest={close} {...props} />
  ),
  LowConfAngle: ({ close, ...props }) => (
    <LowConfAngle onRemove={close} {...props} />
  ),
  // 无内置关闭控件 — 通过 OverlayHost 浮动 ✕ 关闭
  MultiWindowWarn: ({ close: _close, ...props }) => (
    <MultiWindowWarn {...props} />
  ),
  NewVersionAlert: ({ close, ...props }) => (
    <NewVersionAlert onKeepOld={close} {...props} />
  ),
  PaymentResult: ({ close, ...props }) => (
    <PaymentResult onHome={close} {...props} />
  ),
  // onBuy 是业务动作；无取消控件，通过 OverlayHost 浮动 ✕ 关闭
  PurchasePackage: ({ close: _close, ...props }) => (
    <PurchasePackage {...props} />
  ),
  QualityReject: ({ close, ...props }) => (
    <QualityReject onRetry={close} {...props} />
  ),
  Queued: ({ close, ...props }) => (
    <Queued onLeave={close} {...props} />
  ),
  QuotaExhausted: ({ close, ...props }) => (
    <QuotaExhausted onWait={close} onUpgrade={() => void openPurchaseFlow()} {...props} />
  ),
  RateLimited: ({ close, ...props }) => (
    <RateLimited onOk={close} {...props} />
  ),
  RenameRecord: ({ close, ...props }) => (
    <RenameRecord onCancel={close} {...props} />
  ),
  // onReshootAll 是前向业务动作，由调用方通过 props 注入；通过 OverlayHost 浮动 ✕ 关闭
  ReshootList: ({ close: _close, ...props }) => (
    <ReshootList {...props} />
  ),
  ServiceDown: ({ close, ...props }) => (
    <ServiceDown onRetryLater={close} {...props} />
  ),
  ShareSheet: ({ close, ...props }) => (
    <ShareSheet onCancel={close} {...props} />
  ),
  StateResume: ({ close, ...props }) => (
    <StateResume onLeave={close} {...props} />
  ),
  Timeout: ({ close, ...props }) => (
    <Timeout onRetry={close} {...props} />
  ),
  // onRecheck 是前向业务动作，由调用方通过 props 注入；浮动 ✕ 不映射到业务回调
  UnassessableReport: ({ close: _close, ...props }) => (
    <UnassessableReport {...props} />
  ),
  UploadFail: ({ close, ...props }) => (
    <UploadFail onSkipAll={close} {...props} />
  )
};
