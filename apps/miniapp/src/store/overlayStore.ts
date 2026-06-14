/**
 * 全局弹层（Overlay/Popup）栈式状态管理 Store
 *
 * 执行步骤：
 * 1. open(kind, props?, options?)  → 将新弹层条目压入 stack 栈顶，实现入栈展示；
 *    `dismissible` 默认为 true，表示用户可主动关闭；传入 options.dismissible=false 可锁定。
 * 2. close()                       → 移除 stack 最后一个条目（弹出栈顶），返回前一层弹层；
 *    采用不可变方式：slice(0, -1) 生成新数组，原 state 不被修改。
 * 3. closeAll()                    → 将 stack 重置为空数组，一次性清空所有弹层；
 *    用于场景跳转、强制退出等需要彻底关闭所有弹层的情况。
 */

import { create } from "zustand";

/** 系统支持的所有弹层类型枚举 */
export type OverlayKind =
  | "LoginSheet"
  | "QuotaExhausted"
  | "QualityReject"
  | "RateLimited"
  | "ServiceDown"
  | "AnalysisFail"
  | "Timeout"
  | "UploadFail"
  | "ShareSheet"
  | "RenameRecord"
  | "DeleteConfirm"
  | "DeletePrivacy"
  | "PurchasePackage"
  | "PaymentResult"
  | "LowConfAngle"
  | "ReshootList"
  | "GuestLimits"
  | "Disclaimer"
  | "DataMigration"
  | "AuthFail"
  | "EvidenceLoadFail"
  | "ImgSlotAction"
  | "L2HardReject"
  | "MultiWindowWarn"
  | "NewVersionAlert"
  | "Queued"
  | "StateResume"
  | "UnassessableReport";

/** 弹层栈中单个条目的数据结构 */
export interface OverlayEntry {
  /** 弹层类型 */
  kind: OverlayKind;
  /** 传递给弹层组件的自定义参数 */
  props?: Record<string, unknown>;
  /** 是否允许用户主动关闭，默认 true */
  dismissible?: boolean;
}

export interface OverlayState {
  /** 当前弹层栈，栈顶为最后一个元素 */
  stack: OverlayEntry[];
  /** 返回当前栈顶弹层，若栈为空则返回 undefined */
  top: () => OverlayEntry | undefined;
  /** 将弹层压入栈顶 */
  open: (
    kind: OverlayKind,
    props?: Record<string, unknown>,
    options?: { dismissible?: boolean }
  ) => void;
  /** 弹出栈顶弹层 */
  close: () => void;
  /** 清空所有弹层 */
  closeAll: () => void;
}

export const useOverlayStore = create<OverlayState>((set, get) => ({
  stack: [],

  top: () => {
    const stack = get().stack;
    return stack.length > 0 ? stack[stack.length - 1] : undefined;
  },

  open: (kind, props, options) =>
    set((state) => ({
      stack: [
        ...state.stack,
        { kind, props, dismissible: options?.dismissible ?? true }
      ]
    })),

  close: () => set((state) => ({ stack: state.stack.slice(0, -1) })),

  closeAll: () => set({ stack: [] })
}));
