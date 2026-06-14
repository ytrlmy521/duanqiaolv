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
- `apps/miniapp/src/components/overlayRegistry.tsx` - shared `kind -> component` registry reused by `OverlayHost` and `dev-catalog`.
- `apps/miniapp/src/services/imagePipeline.ts` - upload/quality/detect/register pipeline.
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
- `apps/miniapp/src/pages/dev-catalog/index.tsx` - import shared overlay registry instead of local-only factories.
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
- Modify: `apps/miniapp/src/pages/dev-catalog/index.tsx`

- [ ] **Step 1: Write the failing host test**

```tsx
import { render, fireEvent, screen } from "@testing-library/react";
import { useOverlayStore } from "@/store/overlayStore";
import { OverlayHost } from "@/components/OverlayHost";

describe("OverlayHost", () => {
  beforeEach(() => {
    useOverlayStore.getState().closeAll();
  });

  it("renders the top overlay and closes it", () => {
    useOverlayStore.getState().open("Disclaimer");
    render(<OverlayHost />);
    expect(screen.getByText("免责声明")).toBeTruthy();
    fireEvent.click(screen.getByTestId("overlay-backdrop"));
    expect(useOverlayStore.getState().stack).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run the failing host test**

Run: `cd apps/miniapp && npm test -- OverlayHost.test.tsx`

Expected: FAIL because `OverlayHost` does not exist.

- [ ] **Step 3: Create `overlayRegistry.tsx`**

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

export const overlayRegistry: Record<OverlayKind, ComponentType<Record<string, unknown>>> = {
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
};
```

- [ ] **Step 4: Create `OverlayHost`**

```tsx
import { View } from "@tarojs/components";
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
  return (
    <View className="overlay-host">
      <View
        className="overlay-host__backdrop"
        data-testid="overlay-backdrop"
        onClick={() => {
          if (entry.dismissible !== false) close();
        }}
      />
      <Component onClose={close} {...(entry.props ?? {})} />
    </View>
  );
}
```

- [ ] **Step 5: Mount the host in `app.tsx`**

Wrap the existing app content with the root host pattern:

```tsx
import { OverlayHost } from "@/components/OverlayHost";

function App({ children }: PropsWithChildren) {
  return (
    <>
      {children}
      <OverlayHost />
    </>
  );
}
```

- [ ] **Step 6: Verify host and existing catalog tests**

Run: `cd apps/miniapp && npm test -- OverlayHost.test.tsx`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/miniapp/src/components/overlayRegistry.tsx apps/miniapp/src/components/OverlayHost apps/miniapp/src/app.tsx apps/miniapp/src/pages/dev-catalog/index.tsx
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
    await expect(http.post("/images/foo/quality-check")).rejects.toMatchObject({ code: "QUALITY_REJECTED" });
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
  if (error.status === 401 && error.code === "LOGIN_REQUIRED") overlay.open("LoginSheet");
  if (error.status === 402 && error.code === "QUOTA_EXCEEDED") overlay.open("QuotaExhausted");
  if (error.status === 429 && error.code === "CONCURRENT_LIMIT_EXCEEDED") {
    overlay.open("RateLimited", { title: "有任务进行中" });
  }
  if (error.status === 429 && error.code === "RATE_LIMITED") overlay.open("RateLimited");
  if (error.status === 429 && error.code === "UPLOAD_LIMIT_EXCEEDED") overlay.open("UploadFail");
  if (error.status >= 500) overlay.open("ServiceDown");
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

  it("uploads known slot without detectSlot", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "a.jpg", upload_url: "https://oss" });
    (uploadToOss as jest.Mock).mockResolvedValue("a.jpg");
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({ status: "QUALITY_PASSED" });
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_1" });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg", slot: "CORNER" });

    expect(uploadApi.detectSlot).not.toHaveBeenCalled();
    expect(result.slot).toBe("CORNER");
    expect(useAssessmentStore.getState().filledSlots).toContain("CORNER");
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
  qualityCheck: (objectKey: string) => http.post("/images/quality-check", { object_key: objectKey })
};
```

If the OpenAPI path is generated as `/images/{id}/quality-check`, use the contract path exactly and pass the available `image_id` or object key according to the schema before implementation.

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
  await imageApi.qualityCheck(objectKey);
  const resolvedSlot = slot ?? ((await uploadApi.detectSlot(objectKey)) as { slot: Slot }).slot;
  const registered = (await assessmentApi.registerImage(assessmentId, objectKey, resolvedSlot)) as { image_id?: string };
  useAssessmentStore.getState().setSlotImage(resolvedSlot, { objectKey, imageId: registered.image_id });
  return { slot: resolvedSlot, objectKey, imageId: registered.image_id };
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

Add cases that click the shutter and album buttons, mock `takePhoto`, `chooseImage`, and `uploadOne`, then assert `uploadOne` receives `{ assessmentId, localPath, slot }`. Add a close-button case that asserts `Taro.navigateBack` is called.

- [ ] **Step 2: Run capture tests and confirm failure**

Run: `cd apps/miniapp && npm test -- capture.test.tsx`

Expected: FAIL because buttons are static.

- [ ] **Step 3: Wire capture page**

Use `Taro.getCurrentInstance().router?.params.slot` as `Slot`, read `assessmentId` from `assessmentStore`, call the camera adapter for shutter, call `Taro.chooseImage` for album, and call `uploadOne`. Catch `ApiError("QUALITY_REJECTED")` and open `QualityReject`; catch generic upload errors and open `UploadFail`.

- [ ] **Step 4: Add collect slot action tests**

Mock `Taro.navigateTo`, `Taro.chooseImage`, and `uploadOne`. Click a slot shoot chip and assert navigation to `/pages/capture/index?slot=CORNER`. Click upload and assert `uploadOne` is called without slot so `detectSlot` can run.

- [ ] **Step 5: Wire collect page**

Slot shoot chip calls `navigateTo`. Slot upload chip calls `chooseImage` and `uploadOne({ assessmentId, localPath })`. Submit catches `MIN_EVIDENCE_UNMET` and opens `ReshootList`, while other global errors remain handled by `http.ts`.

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

Add an explicit more button on each card. Keep card tap for report navigation. Use `event.stopPropagation()` on the more button so it does not open the report.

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

**Placeholder scan:**
- No `TBD` or unspecified future tasks. Where exact contract path may differ for quality check, Task 4 explicitly requires checking and using `contracts/openapi.yaml` before implementation.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-06-14-frontend-wiring-track.md`. Two execution options:

1. **Subagent-Driven (recommended)** - Dispatch a fresh subagent per task and review between tasks.
2. **Inline Execution** - Execute tasks in this session using executing-plans, with checkpoints.

Which approach?
