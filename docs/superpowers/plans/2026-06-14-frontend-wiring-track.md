# Frontend Wiring Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the existing Taro miniapp screens and 29 edge-state overlays into real PRD and contract-driven user flows.

**Architecture:** Add a global overlay stack and root host, keep all platform operations behind adapters, and centralize image acquisition in `imagePipeline`. HTTP errors are split into global auto overlays and page-context manual handling, so quality rejection, authenticity failure, and idempotency conflict can preserve business context.

**Tech Stack:** Taro 3 + React 18 + TypeScript + Zustand + Sass + Jest + existing Taro mocks.

---

## File Structure

**Create:**
- `apps/miniapp/src/store/overlayStore.ts` - Zustand overlay stack store.
- `apps/miniapp/src/store/__tests__/overlayStore.test.ts` - overlay stack tests.
- `apps/miniapp/src/components/OverlayHost/index.tsx` - root overlay renderer.
- `apps/miniapp/src/components/OverlayHost/__tests__/OverlayHost.test.tsx` - host rendering tests.
- `apps/miniapp/src/components/overlayRegistry.tsx` - shared `kind -> adapter` registry used by `OverlayHost`; adapters map each edge component's real close props to `overlay.close`.
- `apps/miniapp/src/services/imagePipeline.ts` - upload/detect/register/quality pipeline.
- `apps/miniapp/src/services/__tests__/imagePipeline.test.ts` - pipeline tests.

**Modify:**
- `apps/miniapp/src/app.tsx` - mount `OverlayHost`.
- `apps/miniapp/src/api/http.ts` - auto overlay mapping and manual throw split.
- `apps/miniapp/src/api/services.ts` - add `imageApi.qualityCheck` and billing API wrappers if missing.
- `apps/miniapp/src/store/assessmentStore.ts` - add latest image metadata and optional reshoot queue.
- `apps/miniapp/src/pages/capture/index.tsx` - wire shutter, album, close, flip, slot mode.
- `apps/miniapp/src/pages/collect/index.tsx` - wire slot shoot/upload chips and submit errors.
- `apps/miniapp/src/pages/history/index.tsx` - add card more button, rename/delete overlays.
- `apps/miniapp/src/pages/report/index.tsx` - wire share and report-context errors.
- `apps/miniapp/src/pages/reshoot/index.tsx` - wire reshoot queue and resubmit.
- Existing page tests under `apps/miniapp/src/pages/**/__tests__/*.test.tsx`.

---

## Task 1: Overlay Store

**Files:**
- Create: `apps/miniapp/src/store/overlayStore.ts`
- Create: `apps/miniapp/src/store/__tests__/overlayStore.test.ts`

- [ ] **Step 1: Write the failing store tests**

```ts
import { useOverlayStore } from "@/store/overlayStore";

describe("overlayStore", () => {
  beforeEach(() => {
    useOverlayStore.getState().closeAll();
  });

  it("opens and closes overlays as a stack", () => {
    useOverlayStore.getState().open("LoginSheet");
    useOverlayStore.getState().open("PurchasePackage", { source: "quota" });
    expect(useOverlayStore.getState().stack).toHaveLength(2);
    expect(useOverlayStore.getState().top()?.kind).toBe("PurchasePackage");
    useOverlayStore.getState().close();
    expect(useOverlayStore.getState().top()?.kind).toBe("LoginSheet");
  });

  it("clears all overlays", () => {
    useOverlayStore.getState().open("LoginSheet");
    useOverlayStore.getState().closeAll();
    expect(useOverlayStore.getState().stack).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the failing test**

Run: `cd apps/miniapp && npm test -- overlayStore.test.ts`

Expected: FAIL because `@/store/overlayStore` does not exist.

- [ ] **Step 3: Implement `overlayStore`**

```ts
import { create } from "zustand";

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

export interface OverlayEntry {
  kind: OverlayKind;
  props?: Record<string, unknown>;
  dismissible?: boolean;
}

interface OverlayState {
  stack: OverlayEntry[];
  top: () => OverlayEntry | undefined;
  open: (kind: OverlayKind, props?: Record<string, unknown>, options?: { dismissible?: boolean }) => void;
  close: () => void;
  closeAll: () => void;
}

export const useOverlayStore = create<OverlayState>((set, get) => ({
  stack: [],
  top: () => get().stack.at(-1),
  open: (kind, props, options) =>
    set((state) => ({
      stack: [...state.stack, { kind, props, dismissible: options?.dismissible ?? true }]
    })),
  close: () =>
    set((state) => ({
      stack: state.stack.slice(0, -1)
    })),
  closeAll: () => set({ stack: [] })
}));
```

- [ ] **Step 4: Verify the store test passes**

Run: `cd apps/miniapp && npm test -- overlayStore.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/store/overlayStore.ts apps/miniapp/src/store/__tests__/overlayStore.test.ts
git commit -m "feat(miniapp): add overlay stack store"
```

---

## Task 2: Overlay Host and Registry

**Files:**
- Create: `apps/miniapp/src/components/overlayRegistry.tsx`
- Create: `apps/miniapp/src/components/OverlayHost/index.tsx`
- Create: `apps/miniapp/src/components/OverlayHost/__tests__/OverlayHost.test.tsx`
- Modify: `apps/miniapp/src/app.tsx`

- [ ] **Step 0: Verify real close-callback props before writing the registry**

The registry adapter (Step 3) maps each component's existing callback to `overlay.close`. Callback names MUST come from the actual export signatures in `apps/miniapp/src/components/edge/*.tsx`, not from assumption. Run:

```bash
cd apps/miniapp/src/components/edge && grep -nE "export function" *.tsx
```

The following table was verified against the current source on 2026-06-14 — re-confirm it still holds before coding:

| Component | Real props | close mapping |
|---|---|---|
| AnalysisFail | onRetry, onContact | onRetry → close |
| AuthFail | onRemove, onReupload | onRemove → close |
| DataMigration | onMigrate, onDiscard | onDiscard → close |
| DeleteConfirm | onConfirm, onCancel | onCancel → close |
| DeletePrivacy | onBack | onBack → close |
| Disclaimer | onAgree | onAgree → close |
| EvidenceLoadFail | onReload | onReload → close |
| GuestLimits | onLogin, onContinue | onContinue → close |
| ImgSlotAction | onReplace, onDelete, onCancel | onCancel → close |
| L2HardReject | onReshoot, onUpload, onCancel | onCancel → close |
| LoginSheet | onWechatLogin, onGuest | onGuest → close |
| LowConfAngle | onConfirm, onRemove | onRemove → close |
| NewVersionAlert | onView, onKeepOld | onKeepOld → close |
| PaymentResult | onHome, onStart | onHome → close |
| QualityReject | onRetry, onViewGuide | onRetry → close |
| Queued | onLeave, onStay (ahead) | onLeave → close |
| QuotaExhausted | onUpgrade, onWait | onWait → close |
| RateLimited | onOk, onBuy (countdown) | onOk → close |
| RenameRecord | onSave, onCancel (current) | onCancel → close |
| ServiceDown | onRetryLater, onNotify | onRetryLater → close |
| ShareSheet | onCancel | onCancel → close |
| StateResume | onWait, onLeave | onLeave → close |
| Timeout | onRetry, onContact | onRetry → close |
| **UnassessableReport** | **onRecheck only** | **business action, NOT close → rely on floating ✕** |
| UploadFail | onSkipAll | onSkipAll → close |
| **MultiWindowWarn** | **(no props, no close control)** | **no internal close → rely on floating ✕** |
| **PurchasePackage** | **onBuy only (no cancel)** | **no internal close → rely on floating ✕** |
| **ReshootList** | **onReshootAll only** | **business action, NOT close → rely on floating ✕** |

The four bold rows (`MultiWindowWarn`, `PurchasePackage`, `ReshootList`, `UnassessableReport`) have no internal close/cancel control. They are closed by the floating ✕ added in Step 4. `ReshootList.onReshootAll` and `UnassessableReport.onRecheck` are forward business actions, NOT close — the adapter does NOT map them to `close`; the caller passes the real business callback via `props` when opening from a real flow.

- [ ] **Step 1: Write the failing host test**

```tsx
import { render, fireEvent, screen } from "@testing-library/react";
import { useOverlayStore } from "@/store/overlayStore";
import { OverlayHost } from "@/components/OverlayHost";

describe("OverlayHost", () => {
  beforeEach(() => {
    useOverlayStore.getState().closeAll();
  });

  it("closes via the component's own button", () => {
    useOverlayStore.getState().open("Disclaimer");
    render(<OverlayHost />);
    expect(screen.getByText("我已了解，开始检测")).toBeTruthy();
    fireEvent.click(screen.getByText("我已了解，开始检测"));
    expect(useOverlayStore.getState().stack).toHaveLength(0);
  });

  it("closes a no-exit overlay via the floating close affordance", () => {
    useOverlayStore.getState().open("PurchasePackage");
    render(<OverlayHost />);
    fireEvent.click(screen.getByTestId("overlay-close"));
    expect(useOverlayStore.getState().stack).toHaveLength(0);
  });

  it("hides the floating close when dismissible is false", () => {
    useOverlayStore.getState().open("NewVersionAlert", {}, { dismissible: false });
    render(<OverlayHost />);
    expect(screen.queryByTestId("overlay-close")).toBeNull();
  });
});
```

- [ ] **Step 2: Run the failing host test**

Run: `cd apps/miniapp && npm test -- OverlayHost.test.tsx`

Expected: FAIL because `OverlayHost` does not exist.

- [ ] **Step 3: Create `overlayRegistry.tsx` with close-prop adapters**

```tsx
import type { ComponentType } from "react";
import type { OverlayKind } from "@/store/overlayStore";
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

type OverlayAdapterProps = Record<string, unknown> & {
  close: () => void;
};

export const overlayRegistry: Record<OverlayKind, ComponentType<OverlayAdapterProps>> = {
  AnalysisFail: ({ close, ...props }) => <AnalysisFail onRetry={close} {...props} />,
  AuthFail: ({ close, ...props }) => <AuthFail onRemove={close} {...props} />,
  DataMigration: ({ close, ...props }) => <DataMigration onDiscard={close} {...props} />,
  DeleteConfirm: ({ close, ...props }) => <DeleteConfirm onCancel={close} {...props} />,
  DeletePrivacy: ({ close, ...props }) => <DeletePrivacy onBack={close} {...props} />,
  Disclaimer: ({ close, ...props }) => <Disclaimer onAgree={close} {...props} />,
  EvidenceLoadFail: ({ close, ...props }) => <EvidenceLoadFail onReload={close} {...props} />,
  GuestLimits: ({ close, ...props }) => <GuestLimits onContinue={close} {...props} />,
  ImgSlotAction: ({ close, ...props }) => <ImgSlotAction onCancel={close} {...props} />,
  L2HardReject: ({ close, ...props }) => <L2HardReject onCancel={close} {...props} />,
  LoginSheet: ({ close, ...props }) => <LoginSheet onGuest={close} {...props} />,
  LowConfAngle: ({ close, ...props }) => <LowConfAngle onRemove={close} {...props} />,
  // No internal close control — closed by the floating ✕ in OverlayHost.
  MultiWindowWarn: ({ close: _close, ...props }) => <MultiWindowWarn {...props} />,
  NewVersionAlert: ({ close, ...props }) => <NewVersionAlert onKeepOld={close} {...props} />,
  PaymentResult: ({ close, ...props }) => <PaymentResult onHome={close} {...props} />,
  // onBuy is the business action; cancel has no control, so close via the floating ✕.
  PurchasePackage: ({ close: _close, ...props }) => <PurchasePackage {...props} />,
  QualityReject: ({ close, ...props }) => <QualityReject onRetry={close} {...props} />,
  Queued: ({ close, ...props }) => <Queued onLeave={close} {...props} />,
  QuotaExhausted: ({ close, ...props }) => <QuotaExhausted onWait={close} {...props} />,
  RateLimited: ({ close, ...props }) => <RateLimited onOk={close} {...props} />,
  RenameRecord: ({ close, ...props }) => <RenameRecord onCancel={close} {...props} />,
  // onReshootAll is the forward business action, NOT a close. Caller passes the
  // real callback via props; closing goes through the floating ✕.
  ReshootList: ({ close: _close, ...props }) => <ReshootList {...props} />,
  ServiceDown: ({ close, ...props }) => <ServiceDown onRetryLater={close} {...props} />,
  ShareSheet: ({ close, ...props }) => <ShareSheet onCancel={close} {...props} />,
  StateResume: ({ close, ...props }) => <StateResume onLeave={close} {...props} />,
  Timeout: ({ close, ...props }) => <Timeout onRetry={close} {...props} />,
  // onRecheck is the forward business action, NOT a close. Caller passes the
  // real callback via props; closing goes through the floating ✕.
  UnassessableReport: ({ close: _close, ...props }) => <UnassessableReport {...props} />,
  UploadFail: ({ close, ...props }) => <UploadFail onSkipAll={close} {...props} />
};
```

This registry must stay aligned with the actual props in `apps/miniapp/src/components/edge/*.tsx` (Step 0 table). Components without an explicit cancel/close control (`MultiWindowWarn`, `PurchasePackage`, `ReshootList`, `UnassessableReport`) drop the injected `close` from their props and are closed by the floating ✕ in Step 4. Forward business actions (`onReshootAll`, `onRecheck`, `PurchasePackage.onBuy`) are supplied by the caller via `props`.

- [ ] **Step 4: Create `OverlayHost` with a floating close affordance (no full-screen backdrop)**

`OverlayHost` does not render a full-screen backdrop (that would double-darken Sheet overlays and make full-screen states unclickable). Instead it renders a single lightweight floating ✕ above the component so every overlay has a guaranteed close path. When `dismissible === false` the ✕ is hidden.

```tsx
import { View, Text } from "@tarojs/components";
import { overlayRegistry } from "@/components/overlayRegistry";
import { useOverlayStore } from "@/store/overlayStore";
import "./index.scss";

export function OverlayHost() {
  const entry = useOverlayStore((state) => state.top());
  const close = useOverlayStore((state) => state.close);
  if (!entry) {
    return null;
  }
  const Component = overlayRegistry[entry.kind];
  const dismissible = entry.dismissible !== false;
  return (
    <View className="overlay-host">
      <Component close={close} {...(entry.props ?? {})} />
      {dismissible ? (
        <View className="overlay-host__close" data-testid="overlay-close" onClick={close}>
          <Text className="overlay-host__close-x">✕</Text>
        </View>
      ) : null}
    </View>
  );
}
```

Add `apps/miniapp/src/components/OverlayHost/index.scss`: `.overlay-host__close` is `position: fixed`, top-right, above overlay content (`z-index` higher than Sheet/StateScreen), with a tap target of at least 44px. The wrapper `.overlay-host` must not introduce its own scrim.

- [ ] **Step 5: Mount the host in `app.tsx`**

Keep the existing `Taro.useLaunch` bootstrap exactly as-is. Do not replace the function body from a snippet. Make only these two edits in `apps/miniapp/src/app.tsx`:

1. Add the import:

```tsx
import { OverlayHost } from "@/components/OverlayHost";
```

2. Change the existing return block from returning only `{children}` to:

```tsx
return (
  <>
    {children}
    <OverlayHost />
  </>
);
```

- [ ] **Step 6: Verify host test**

Run: `cd apps/miniapp && npm test -- OverlayHost.test.tsx`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/miniapp/src/components/overlayRegistry.tsx apps/miniapp/src/components/OverlayHost apps/miniapp/src/app.tsx
git commit -m "feat(miniapp): mount global overlay host"
```

---

## Task 3: HTTP Error Mapping

**Files:**
- Modify: `apps/miniapp/src/api/http.ts`
- Modify: `apps/miniapp/src/api/__tests__/http.test.ts`

- [ ] **Step 1: Extend `http.test.ts` with auto and manual mapping cases**

```ts
import Taro from "@tarojs/taro";
import { http, ApiError } from "@/api/http";
import { useOverlayStore } from "@/store/overlayStore";

describe("http overlay mapping", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useOverlayStore.getState().closeAll();
  });

  it("opens LoginSheet for LOGIN_REQUIRED and still throws", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 401,
      data: { code: "LOGIN_REQUIRED", message: "need login" }
    });
    await expect(http.get("/quota")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("LoginSheet");
  });

  it("keeps QUALITY_REJECTED manual", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 422,
      data: { code: "QUALITY_REJECTED", message: "bad image", reshoot_hint: { slot: "CORNER" } }
    });
    await expect(http.post("/assessments/as_1/submit")).rejects.toMatchObject({ code: "QUALITY_REJECTED" });
    expect(useOverlayStore.getState().stack).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the failing tests**

Run: `cd apps/miniapp && npm test -- http.test.ts`

Expected: FAIL because the interceptor does not open overlays.

- [ ] **Step 3: Implement mapping in `http.ts`**

Add a small helper:

```ts
import { useOverlayStore } from "@/store/overlayStore";

function openGlobalOverlay(error: ApiError) {
  const overlay = useOverlayStore.getState();
  // 401 不区分 LOGIN_REQUIRED / TOKEN_EXPIRED：MVP 无 refresh 端点，统一降级登录弹层。
  if (error.status === 401) overlay.open("LoginSheet");
  else if (error.status === 402 && error.code === "QUOTA_EXCEEDED") overlay.open("QuotaExhausted");
  // CONCURRENT_LIMIT_EXCEEDED 与 RATE_LIMITED 共用 RateLimited；文案变体延后（组件暂只接受 countdown，不接受 title）。
  else if (error.status === 429 && (error.code === "CONCURRENT_LIMIT_EXCEEDED" || error.code === "RATE_LIMITED")) overlay.open("RateLimited");
  else if (error.status === 429 && error.code === "UPLOAD_LIMIT_EXCEEDED") overlay.open("UploadFail");
  else if (error.status >= 500) overlay.open("ServiceDown");
}
```

After constructing `ApiError`, call `openGlobalOverlay(error)` and then throw the same error. Do not open overlays for `QUALITY_REJECTED`, `MIN_EVIDENCE_UNMET`, `AUTHENTICITY_FAILED`, `IDEMPOTENT_CONFLICT`, or `SMS_RATE_LIMITED`.

- [ ] **Step 4: Verify the tests pass**

Run: `cd apps/miniapp && npm test -- http.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/api/http.ts apps/miniapp/src/api/__tests__/http.test.ts
git commit -m "feat(miniapp): map global API errors to overlays"
```

---

## Task 4: Image Pipeline

**Files:**
- Create: `apps/miniapp/src/services/imagePipeline.ts`
- Create: `apps/miniapp/src/services/__tests__/imagePipeline.test.ts`
- Modify: `apps/miniapp/src/api/services.ts`
- Modify: `apps/miniapp/src/store/assessmentStore.ts`

- [ ] **Step 1: Write failing pipeline tests**

```ts
import { uploadOne } from "@/services/imagePipeline";
import { assessmentApi, imageApi, uploadApi } from "@/api/services";
import { uploadToOss } from "@/adapters/upload";
import { useAssessmentStore } from "@/store/assessmentStore";

jest.mock("@/api/services");
jest.mock("@/adapters/upload");

describe("imagePipeline", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAssessmentStore.getState().setAssessment("as_1");
  });

  it("uploads known slot without detectSlot and runs L1 quality after register", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "a.jpg", upload_url: "https://oss" });
    (uploadToOss as jest.Mock).mockResolvedValue("a.jpg");
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_1" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({ image_id: "img_1", passed: true, failed_checks: [] });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg", slot: "CORNER" });

    expect(uploadApi.detectSlot).not.toHaveBeenCalled();
    expect(imageApi.qualityCheck).toHaveBeenCalledWith("img_1");
    expect(result.slot).toBe("CORNER");
    expect(result.quality.passed).toBe(true);
    expect(useAssessmentStore.getState().filledSlots).toContain("CORNER");
  });

  it("returns non-blocking L1 quality hint when passed is false", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "b.jpg", upload_url: "https://oss" });
    (uploadToOss as jest.Mock).mockResolvedValue("b.jpg");
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_2" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({
      image_id: "img_2",
      passed: false,
      hint: "光线偏暗, 可重拍提升识别稳定性",
      failed_checks: ["LOW_LIGHT"]
    });

    await expect(uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg", slot: "CORNER" })).resolves.toMatchObject({
      quality: { passed: false, hint: "光线偏暗, 可重拍提升识别稳定性" }
    });
  });
});
```

- [ ] **Step 2: Run the failing pipeline test**

Run: `cd apps/miniapp && npm test -- imagePipeline.test.ts`

Expected: FAIL because `imagePipeline` and `imageApi.qualityCheck` do not exist.

- [ ] **Step 3: Add service wrapper**

In `apps/miniapp/src/api/services.ts` add:

```ts
export const imageApi = {
  qualityCheck: (imageId: string) => http.post(`/images/${imageId}/quality-check`)
};
```

- [ ] **Step 4: Extend `assessmentStore` for latest image metadata**

Add a map while preserving existing `filledSlots` API:

```ts
imagesBySlot: Partial<Record<Slot, { objectKey: string; imageId?: string }>>;
setSlotImage: (slot: Slot, image: { objectKey: string; imageId?: string }) => void;
```

`setSlotImage` should replace the existing value for the same slot and call `addSlot(slot)`.

- [ ] **Step 5: Implement `imagePipeline.uploadOne`**

```ts
import { assessmentApi, imageApi, uploadApi } from "@/api/services";
import { uploadToOss } from "@/adapters/upload";
import { useAssessmentStore, type Slot } from "@/store/assessmentStore";

export interface UploadOneParams {
  assessmentId: string;
  localPath: string;
  slot?: Slot;
}

export async function uploadOne({ assessmentId, localPath, slot }: UploadOneParams) {
  const credential = await assessmentApi.uploadCredential();
  const objectKey = await uploadToOss(
    { objectKey: credential.object_key, uploadUrl: credential.upload_url },
    localPath
  );
  const resolvedSlot = slot ?? ((await uploadApi.detectSlot(objectKey)) as { slot: Slot }).slot;
  const registered = (await assessmentApi.registerImage(assessmentId, objectKey, resolvedSlot)) as { image_id?: string };
  const imageId = registered.image_id;
  const quality = imageId
    ? ((await imageApi.qualityCheck(imageId)) as { image_id: string; passed: boolean; hint?: string; failed_checks?: string[] })
    : { image_id: "", passed: true, failed_checks: [] };
  useAssessmentStore.getState().setSlotImage(resolvedSlot, { objectKey, imageId });
  return { slot: resolvedSlot, objectKey, imageId, quality };
}
```

- [ ] **Step 6: Verify pipeline tests**

Run: `cd apps/miniapp && npm test -- imagePipeline.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/miniapp/src/services/imagePipeline.ts apps/miniapp/src/services/__tests__/imagePipeline.test.ts apps/miniapp/src/api/services.ts apps/miniapp/src/store/assessmentStore.ts
git commit -m "feat(miniapp): add image upload pipeline"
```

---

## Task 5: Capture and Collect Wiring

**Files:**
- Modify: `apps/miniapp/src/pages/capture/index.tsx`
- Modify: `apps/miniapp/src/pages/capture/__tests__/capture.test.tsx`
- Modify: `apps/miniapp/src/pages/collect/index.tsx`
- Modify: `apps/miniapp/src/pages/collect/__tests__/collect.test.tsx`

- [ ] **Step 1: Add tests for capture actions**

Add cases that click the shutter and album buttons, mock `takePhoto`, `chooseImage`, and `uploadOne`, then assert `uploadOne` receives `{ assessmentId, localPath, slot }`. Add a close-button case that asserts `Taro.navigateBack` is called. Add a L1 quality case where `uploadOne` resolves with `{ quality: { passed:false, hint:"..." } }` and assert the existing non-blocking hint text updates while the shutter remains enabled.

- [ ] **Step 2: Run capture tests and confirm failure**

Run: `cd apps/miniapp && npm test -- capture.test.tsx`

Expected: FAIL because buttons are static.

- [ ] **Step 3: Wire capture page**

Use `Taro.getCurrentInstance().router?.params.slot` as `Slot`, read `assessmentId` from `assessmentStore`, call the camera adapter for shutter, call `Taro.chooseImage` for album, and call `uploadOne`. When `uploadOne` returns `quality.passed === false`, update the capture page's existing non-blocking hint state. Do not open `QualityReject` from capture. Catch generic upload errors and open `UploadFail`.

- [ ] **Step 4: Add collect slot action tests**

Mock `Taro.navigateTo`, `Taro.chooseImage`, and `uploadOne`. Click a slot shoot chip and assert navigation to `/pages/capture/index?slot=CORNER`. Click upload and assert `uploadOne` is called without slot so `detectSlot` can run.

- [ ] **Step 5: Wire collect page**

Slot shoot chip calls `navigateTo`. Slot upload chip calls `chooseImage` and `uploadOne({ assessmentId, localPath })`. If L1 quality returns `passed:false`, show a non-blocking hint near the relevant slot and keep the image registered. Submit catches `QUALITY_REJECTED` and opens `QualityReject` with `reshoot_hint`; it catches `MIN_EVIDENCE_UNMET` and opens `ReshootList`; other global errors remain handled by `http.ts`.

- [ ] **Step 6: Verify page tests**

Run: `cd apps/miniapp && npm test -- capture.test.tsx collect.test.tsx`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/miniapp/src/pages/capture apps/miniapp/src/pages/collect
git commit -m "feat(miniapp): wire capture and collect image actions"
```

---

## Task 6: Report, History, Reshoot, and Secondary Overlays

**Files:**
- Modify: `apps/miniapp/src/pages/report/index.tsx`
- Modify: `apps/miniapp/src/pages/report/__tests__/report.test.tsx`
- Modify: `apps/miniapp/src/pages/history/index.tsx`
- Modify: `apps/miniapp/src/pages/history/__tests__/history.test.tsx`
- Modify: `apps/miniapp/src/pages/reshoot/index.tsx`
- Modify: `apps/miniapp/src/pages/reshoot/__tests__/reshoot.test.tsx`
- Modify: `apps/miniapp/src/api/services.ts`

- [ ] **Step 1: Add report share tests**

Mock `reportApi.share`, click the share button, assert `ShareSheet` opens with `share_url`. Add a failure case for evidence load that opens `EvidenceLoadFail` if the report fetch fails after retry.

- [ ] **Step 2: Wire report share**

Call `reportApi.share(id)` from the report page share action and open `ShareSheet`. Keep `AUTHENTICITY_FAILED` in the report three-state path, not as a global overlay.

- [ ] **Step 3: Add history more-action tests**

Click the new more button on a history card. Assert `RenameRecord` opens for rename, `DeleteConfirm` opens for delete, confirm calls `historyApi.rename` or `historyApi.remove`, and delete success opens `DeletePrivacy`.

- [ ] **Step 4: Wire history more button**

Add an explicit more button on each card. Keep card tap for report navigation. In Taro/WeApp, verify event bubbling in the test or use the platform catch event form for the more button; do not rely on React-style event propagation APIs unless the test proves they prevent the card tap in the WeApp runtime.

- [ ] **Step 5: Add reshoot queue tests**

Mock `completionApi.missingSlots`, `Taro.navigateTo`, and `completionApi.resubmit`. Assert “一键补拍” navigates to the first missing slot, and all slots complete triggers `resubmit` then measuring navigation.

- [ ] **Step 6: Wire reshoot flow**

Store a small `reshootQueue` in `assessmentStore` or local page state. Start with `missing_slots`, navigate one slot at a time to `capture?slot=&mode=reshoot`, and call `completionApi.resubmit(id)` after all required slots are filled.

- [ ] **Step 7: Verify secondary flow tests**

Run: `cd apps/miniapp && npm test -- report.test.tsx history.test.tsx reshoot.test.tsx`

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add apps/miniapp/src/pages/report apps/miniapp/src/pages/history apps/miniapp/src/pages/reshoot apps/miniapp/src/api/services.ts
git commit -m "feat(miniapp): wire report history and reshoot overlays"
```

---

## Task 7: Full Verification and Docs

**Files:**
- Modify: `README.md`
- Modify: `apps/miniapp/README.md`
- Modify: `docs/DEVELOPMENT.md`

- [ ] **Step 1: Run frontend tests**

Run: `cd apps/miniapp && npm test`

Expected: PASS for all Jest tests.

- [ ] **Step 2: Run WeApp build**

Run: `cd apps/miniapp && npm run build:weapp`

Expected: build succeeds and writes `dist`.

- [ ] **Step 3: Update frontend docs**

Document the day-to-day loop:

```bash
cd apps/miniapp
npm run dev:weapp
```

Document that WeChat DevTools imports `apps/miniapp/dist` while Taro watch keeps it updated.

- [ ] **Step 4: Commit docs and verification notes**

```bash
git add README.md apps/miniapp/README.md docs/DEVELOPMENT.md
git commit -m "docs(miniapp): document frontend wiring workflow"
```

---

## Self-Review

**Spec coverage:**
- 全局弹窗管理器 -> Task 1, Task 2.
- 错误码到弹窗映射 -> Task 3.
- 采集、拍摄、补拍取图管线 -> Task 4, Task 5, Task 6.
- 分享、重命名、删除、购买入口 -> Task 6, with payment overlay hooks available through overlay stack.
- Prism mock oriented verification -> Task 7 keeps tests and build local; manual Prism flow can be added during execution if contracts are running.

**Intentional MVP gaps:**
- `MultiPickBest` delayed; same slot replaces latest image.
- Real payment success and WeChat payment params depend on backend mock/client readiness.
- `TOKEN_EXPIRED` refresh requires confirmed backend refresh contract; execution should degrade to `LoginSheet` if refresh is absent.
- Real OSS credential fields (`host/policy/signature/...`) are external-dependency work; this track keeps the current simplified frontend adapter for Prism mock.
- `dev-catalog` keeps its own local factory table for now and does not reuse `overlayRegistry`; the two tables coexist intentionally to avoid bundling the dev-only preview into the production overlay path. Consolidate later if desired.
- `MultiWindowWarn` is not actively triggered from any MVP flow (its option list has no wired actions); it remains registered for `dev-catalog` parity and the catalog/floating-✕ path only.

**Close-path correctness (N2 fix):**
- `OverlayHost` provides a single floating ✕ rather than a full-screen backdrop, so overlays without an internal cancel control (`MultiWindowWarn`, `PurchasePackage`, `ReshootList`, `UnassessableReport`) can still be dismissed. `Sheet`'s scrim has no click-to-close logic, so this affordance is the guaranteed exit. `dismissible:false` hides it for forced states.

**Placeholder scan:**
- No unspecified future tasks remain in the execution steps. Quality check now uses the contract path `POST /images/{id}/quality-check` after image registration.
- Registry close-callback names are verified against source in Task 2 Step 0; re-confirm before coding.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-14-frontend-wiring-track.md`. Two execution options:

1. **Subagent-Driven (recommended)** - Dispatch a fresh subagent per task and review between tasks.
2. **Inline Execution** - Execute tasks in this session using executing-plans, with checkpoints.

Which approach?
