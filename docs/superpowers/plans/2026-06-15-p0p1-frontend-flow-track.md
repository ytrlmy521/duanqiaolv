# P0/P1 Frontend Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect remaining P0/P1 miniapp screens to real API/store flows so home, upload, collect, measuring, report, and reshoot match the PRD and approved design.

**Architecture:** Keep the current Taro + React page structure and overlay system. Extend API types and services minimally, fix `imagePipeline.uploadOne()` so unknown slots are not cast into filled slots, then wire pages to use existing stores and overlays. This plan excludes phone SMS login UI and `MultiPickBest`.

**Tech Stack:** Taro 3.6, React 18, TypeScript, Zustand, Jest, Testing Library.

---

## File Structure

- Modify: `apps/miniapp/src/api/types.ts`
  - Add typed responses needed by upload, products-independent frontend flows, reports, and resubmit.
- Modify: `apps/miniapp/src/api/services.ts`
  - Add `assessmentApi.deleteImage`, `historyApi.list` typed usage improvements if needed, and keep billing wrappers for the billing plan.
- Modify: `apps/miniapp/src/services/imagePipeline.ts`
  - Add low-confidence guard: UNKNOWN or `requires_user_confirmation=true` returns pending result and does not write `filledSlots`.
- Modify: `apps/miniapp/src/pages/upload/index.tsx`
  - Replace prototype detect-only flow with create partial assessment, choose images, upload pipeline, low-confidence overlay, submit, and measuring navigation.
- Modify: `apps/miniapp/src/pages/home/index.tsx`
  - Replace static `RECENT` rendering with `/me` recent assessments and optional `/assessments` fallback.
- Modify: `apps/miniapp/src/pages/collect/index.tsx`
  - Add `ImgSlotAction` for filled slots and delete/replace behavior.
- Modify: `apps/miniapp/src/pages/measuring/index.tsx`
  - Add `QUEUED`, timeout, service down, and resume overlay triggers.
- Modify: `apps/miniapp/src/pages/reshoot/index.tsx`
  - Show `NewVersionAlert` when resubmit returns `newly_unlocked_dimensions`.
- Test: existing page tests under `apps/miniapp/src/pages/**/__tests__`.
- Test: `apps/miniapp/src/services/__tests__/imagePipeline.test.ts`.

## Task 1: Type and Service Surface Cleanup

**Files:**
- Modify: `apps/miniapp/src/api/types.ts`
- Modify: `apps/miniapp/src/api/services.ts`
- Test: `apps/miniapp/src/api/__tests__/services7b.test.ts`

- [ ] **Step 1: Write failing service tests**

Append to `apps/miniapp/src/api/__tests__/services7b.test.ts`:

```ts
import { assessmentApi, authApi, historyApi } from "@/api/services";
import { http } from "@/api/http";

jest.mock("@/api/http", () => ({
  http: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    del: jest.fn()
  }
}));

const mockedHttp = http as jest.Mocked<typeof http>;

describe("P0/P1 flow service wrappers", () => {
  beforeEach(() => jest.clearAllMocks());

  it("deletes an assessment image by assessment and image id", async () => {
    mockedHttp.del.mockResolvedValue(undefined as never);
    await assessmentApi.deleteImage("as_1", "img_1");
    expect(mockedHttp.del).toHaveBeenCalledWith("/assessments/as_1/images/img_1");
  });

  it("loads current user metadata for home recent assessments", async () => {
    mockedHttp.get.mockResolvedValue({ recent_assessments: [] } as never);
    await authApi.me();
    expect(mockedHttp.get).toHaveBeenCalledWith("/me");
  });

  it("falls back to history list endpoint without tier", async () => {
    mockedHttp.get.mockResolvedValue([] as never);
    await historyApi.list();
    expect(mockedHttp.get).toHaveBeenCalledWith("/assessments");
  });
});
```

- [ ] **Step 2: Run the test and verify it fails**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/api/__tests__/services7b.test.ts
```

Expected: FAIL because `assessmentApi.deleteImage` does not exist.

- [ ] **Step 3: Add minimal types and service wrapper**

In `apps/miniapp/src/api/types.ts`, add:

```ts
export interface DetectSlotResponse {
  slot: string;
  confidence: number;
  alternatives?: Array<{ slot: string; confidence: number }>;
  requires_user_confirmation?: boolean;
}

export interface QualityCheckResponse {
  image_id: string;
  passed: boolean;
  hint?: string;
  failed_checks?: string[];
}

export interface ImageRegistrationResponse {
  image_id?: string;
  slot?: string | null;
  upload_status?: string;
  quality_status?: string;
  detect_slot_status?: string;
  selected_for_measurement?: boolean;
}

export interface AssessmentSubmitResponse {
  assessment_id?: string;
  state: string;
  progress?: number;
  result_ready?: boolean;
}

export interface AssessmentResubmitResponse {
  assessment_id: string;
  state: string;
  charged: boolean;
  newly_unlocked_dimensions?: string[];
}
```

In `apps/miniapp/src/api/services.ts`, update imports and add:

```ts
  deleteImage: (assessmentId: string, imageId: string) =>
    http.del(`/assessments/${assessmentId}/images/${imageId}`),
```

inside `assessmentApi`.

- [ ] **Step 4: Run focused service tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/api/__tests__/services7b.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/api/types.ts apps/miniapp/src/api/services.ts apps/miniapp/src/api/__tests__/services7b.test.ts
git commit -m "feat(miniapp): add p0 p1 flow api wrappers"
```

## Task 2: Make imagePipeline Unknown-Slot Safe

**Files:**
- Modify: `apps/miniapp/src/services/imagePipeline.ts`
- Modify: `apps/miniapp/src/services/__tests__/imagePipeline.test.ts`

- [ ] **Step 1: Write failing imagePipeline tests**

Add tests to `apps/miniapp/src/services/__tests__/imagePipeline.test.ts`:

```ts
it("returns pending low-confidence result without registering or filling UNKNOWN slot", async () => {
  mockedAssessmentApi.uploadCredential.mockResolvedValue({
    object_key: "as_1/unknown.jpg",
    host: "https://oss.test",
    oss_access_key_id: "ak",
    policy: "policy",
    signature: "sig",
    expires_at: "2026-06-15T00:00:00Z",
    max_size_bytes: 10,
    allowed_content_types: ["image/jpeg"]
  });
  mockedUploadToOss.mockResolvedValue("as_1/unknown.jpg");
  mockedUploadApi.detectSlot.mockResolvedValue({
    slot: "UNKNOWN",
    confidence: 0.4,
    requires_user_confirmation: true
  });

  const result = await uploadOne({ assessmentId: "as_1", localPath: "local.jpg" });

  expect(result.status).toBe("needs_slot_confirmation");
  expect(mockedAssessmentApi.registerImage).not.toHaveBeenCalled();
  expect(useAssessmentStore.getState().filledSlots).not.toContain("UNKNOWN");
});

it("registers after caller provides a confirmed slot", async () => {
  mockedAssessmentApi.uploadCredential.mockResolvedValue({
    object_key: "as_1/random.jpg",
    host: "https://oss.test",
    oss_access_key_id: "ak",
    policy: "policy",
    signature: "sig",
    expires_at: "2026-06-15T00:00:00Z",
    max_size_bytes: 10,
    allowed_content_types: ["image/jpeg"]
  });
  mockedUploadToOss.mockResolvedValue("as_1/random.jpg");
  mockedAssessmentApi.registerImage.mockResolvedValue({ image_id: "img_1", slot: "SEAL" });
  mockedImageApi.qualityCheck.mockResolvedValue({ image_id: "img_1", passed: true, failed_checks: [] });

  const result = await uploadOne({ assessmentId: "as_1", localPath: "local.jpg", slot: "SEAL" });

  expect(result.status).toBe("registered");
  expect(mockedAssessmentApi.registerImage).toHaveBeenCalledWith("as_1", "as_1/random.jpg", "SEAL");
  expect(useAssessmentStore.getState().filledSlots).toContain("SEAL");
});
```

- [ ] **Step 2: Run the tests and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/services/__tests__/imagePipeline.test.ts
```

Expected: FAIL because current pipeline casts detect result to `Slot` and always registers.

- [ ] **Step 3: Add pending result type and guard**

In `apps/miniapp/src/services/imagePipeline.ts`, update `UploadOneResult`:

```ts
export type UploadOneResult =
  | {
      status: "registered";
      slot: Slot;
      objectKey: string;
      imageId: string | undefined;
      quality: { image_id: string; passed: boolean; hint?: string; failed_checks?: string[] };
    }
  | {
      status: "needs_slot_confirmation";
      objectKey: string;
      detectedSlot: "UNKNOWN" | string;
      confidence?: number;
      requiresUserConfirmation: true;
      localPath: string;
    };
```

Replace the detect/register section with:

```ts
  let resolvedSlot = slot;
  if (!resolvedSlot) {
    const detected = (await uploadApi.detectSlot(objectKey)) as {
      slot: string;
      confidence?: number;
      requires_user_confirmation?: boolean;
    };
    if (detected.slot === "UNKNOWN" || detected.requires_user_confirmation) {
      return {
        status: "needs_slot_confirmation",
        objectKey,
        detectedSlot: detected.slot,
        confidence: detected.confidence,
        requiresUserConfirmation: true,
        localPath
      };
    }
    resolvedSlot = detected.slot as Slot;
  }

  const registered = (await assessmentApi.registerImage(assessmentId, objectKey, resolvedSlot)) as { image_id?: string };
```

Keep `setSlotImage()` only in the registered branch and return `status: "registered"`.

- [ ] **Step 4: Run imagePipeline tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/services/__tests__/imagePipeline.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/services/imagePipeline.ts apps/miniapp/src/services/__tests__/imagePipeline.test.ts
git commit -m "fix(miniapp): keep unknown slot images out of filled slots"
```

## Task 3: Home Recent Assessments From API

**Files:**
- Modify: `apps/miniapp/src/pages/home/index.tsx`
- Modify: `apps/miniapp/src/pages/home/__tests__/home.test.tsx`

- [ ] **Step 1: Write failing home tests**

Add to `home.test.tsx`:

```tsx
it("renders recent assessments from /me instead of static fixtures", async () => {
  mockedAuthApi.me.mockResolvedValue({
    subject_type: "device",
    recent_assessments: [
      {
        assessment_id: "as_real",
        label: "真实检测",
        report_type: "full",
        date: "06-15",
        imgs: 3,
        tier: "优秀",
        score: 91
      }
    ]
  });

  render(<Home />);

  expect(await screen.findByText("真实检测")).toBeInTheDocument();
  expect(screen.queryByText("客厅推拉主窗")).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/home/__tests__/home.test.tsx
```

Expected: FAIL because current page renders static `RECENT`.

- [ ] **Step 3: Load recent assessments**

In `home/index.tsx`, import `useEffect`, `useState`, `authApi`, `historyApi`, and `AssessmentListItem`. Replace `RECENT` rendering with state:

```tsx
const [recent, setRecent] = useState<AssessmentListItem[]>([]);

useEffect(() => {
  let cancelled = false;
  const loadRecent = async () => {
    try {
      const me = await authApi.me();
      const rows = me.recent_assessments && me.recent_assessments.length > 0
        ? me.recent_assessments
        : ((await historyApi.list()) as AssessmentListItem[]).slice(0, 2);
      if (!cancelled) setRecent(rows);
    } catch {
      if (!cancelled) setRecent([]);
    }
  };
  void loadRecent();
  return () => {
    cancelled = true;
  };
}, []);
```

Render `recent.map((item) => <View className="home__recent-item" key={item.assessment_id}>{item.label}</View>)`; keep the existing card visual body when applying the edit. If empty, render:

```tsx
<Text className="home__recent-empty">暂无检测记录</Text>
```

- [ ] **Step 4: Run home tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/home/__tests__/home.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/pages/home/index.tsx apps/miniapp/src/pages/home/__tests__/home.test.tsx
git commit -m "feat(miniapp): load home recent assessments from api"
```

## Task 4: Upload Page Real Partial Assessment Flow

**Files:**
- Modify: `apps/miniapp/src/pages/upload/index.tsx`
- Modify: `apps/miniapp/src/pages/upload/__tests__/upload.test.tsx`

- [ ] **Step 1: Write failing upload test**

Add to `upload.test.tsx`:

```tsx
it("creates partial assessment, uploads selected images, and submits to measuring", async () => {
  mockedAssessmentApi.create.mockResolvedValue({ assessment_id: "as_partial", state: "CREATED" });
  mockedUploadOne.mockResolvedValue({
    status: "registered",
    slot: "OVERALL",
    objectKey: "as_partial/OVERALL.jpg",
    imageId: "img_1",
    quality: { image_id: "img_1", passed: true, failed_checks: [] }
  });
  mockedAssessmentApi.submit.mockResolvedValue({ state: "QUEUED" });
  mockedCamera.chooseFromAlbum.mockResolvedValue(["local.jpg"]);

  render(<Upload />);
  fireEvent.click(screen.getByText("点击选择 / 拖入图片"));
  await screen.findByText(/OVERALL/);
  fireEvent.click(screen.getByText("开始局部评测"));

  await waitFor(() => {
    expect(mockedAssessmentApi.create).toHaveBeenCalledWith("partial");
    expect(mockedUploadOne).toHaveBeenCalledWith({ assessmentId: "as_partial", localPath: "local.jpg" });
    expect(mockedAssessmentApi.submit).toHaveBeenCalledWith("as_partial");
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: "/pages/measuring/index?id=as_partial" });
  });
});

it("opens LowConfAngle and waits for manual confirmation for unknown slots", async () => {
  mockedAssessmentApi.create.mockResolvedValue({ assessment_id: "as_partial", state: "CREATED" });
  mockedCamera.chooseFromAlbum.mockResolvedValue(["unknown.jpg"]);
  mockedUploadOne.mockResolvedValue({
    status: "needs_slot_confirmation",
    objectKey: "as_partial/unknown.jpg",
    detectedSlot: "UNKNOWN",
    requiresUserConfirmation: true,
    localPath: "unknown.jpg"
  });

  render(<Upload />);
  fireEvent.click(screen.getByText("点击选择 / 拖入图片"));

  await waitFor(() => {
    expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("LowConfAngle");
  });
  expect(screen.queryByText(/UNKNOWN ·/)).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/upload/__tests__/upload.test.tsx
```

Expected: FAIL because current upload page does not call `uploadOne()` or submit to measuring.

- [ ] **Step 3: Implement upload flow**

In `upload/index.tsx`:

- Import `camera`, `uploadOne`, `useOverlayStore`, and `useAssessmentStore`.
- Replace `detectSlot(initialFiles)` with `ensureAssessment()` and `handleFiles(paths)`.
- Use this handler:

```tsx
const ensureAssessment = async () => {
  if (assessmentId) return assessmentId;
  const created = await assessmentApi.create("partial");
  setAssessment(created.assessment_id);
  setAssessmentId(created.assessment_id);
  return created.assessment_id;
};

const handleFiles = async (paths: string[]) => {
  const id = await ensureAssessment();
  for (const localPath of paths) {
    const result = await uploadOne({ assessmentId: id, localPath });
    if (result.status === "needs_slot_confirmation") {
      useOverlayStore.getState().open("LowConfAngle", {
        onConfirm: async (slot: string) => {
          useOverlayStore.getState().close();
          const confirmed = await uploadOne({ assessmentId: id, localPath: result.localPath, slot: slot as Slot });
          if (confirmed.status === "registered") appendRegistered(confirmed);
        },
        onRemove: () => useOverlayStore.getState().close()
      });
      continue;
    }
    appendRegistered(result);
  }
};
```

The helper `appendRegistered` must only accept `status === "registered"` results and update the visible list.

Change dropzone click and “继续添加” click to:

```tsx
const paths = await camera.chooseFromAlbum();
await handleFiles(paths);
```

Change CTA to:

```tsx
const onStart = async () => {
  if (!assessmentId || items.length === 0) return;
  await assessmentApi.submit(assessmentId);
  Taro.navigateTo({ url: `/pages/measuring/index?id=${assessmentId}` });
};
```

- [ ] **Step 4: Run upload tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/upload/__tests__/upload.test.tsx src/services/__tests__/imagePipeline.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/pages/upload/index.tsx apps/miniapp/src/pages/upload/__tests__/upload.test.tsx
git commit -m "feat(miniapp): connect upload page to partial assessment flow"
```

## Task 5: Collect Filled Slot Actions

**Files:**
- Modify: `apps/miniapp/src/pages/collect/index.tsx`
- Modify: `apps/miniapp/src/pages/collect/__tests__/collect.test.tsx`
- Modify: `apps/miniapp/src/store/assessmentStore.ts`

- [ ] **Step 1: Write failing collect test**

Add:

```tsx
it("opens slot action for filled slot and deletes image", async () => {
  useAssessmentStore.getState().setAssessment("as_1");
  useAssessmentStore.getState().setSlotImage("OVERALL", { objectKey: "k", imageId: "img_1" });
  mockedAssessmentApi.deleteImage.mockResolvedValue(undefined);

  render(<Collect />);
  fireEvent.click(screen.getByText("＋ 添加"));

  await waitFor(() => expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("ImgSlotAction"));
  const props = useOverlayStore.getState().stack.at(-1)?.props as { onDelete: () => Promise<void> };
  await props.onDelete();

  expect(mockedAssessmentApi.deleteImage).toHaveBeenCalledWith("as_1", "img_1");
  expect(useAssessmentStore.getState().filledSlots).not.toContain("OVERALL");
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/collect/__tests__/collect.test.tsx
```

Expected: FAIL because filled slot `＋ 添加` does not open `ImgSlotAction`.

- [ ] **Step 3: Add store helper and collect overlay wiring**

In `assessmentStore.ts`, add action:

```ts
removeSlotImage: (slot: Slot) => void;
```

Implementation:

```ts
removeSlotImage: (slot) =>
  set((state) => ({
    imagesBySlot: Object.fromEntries(Object.entries(state.imagesBySlot).filter(([key]) => key !== slot)),
    filledSlots: state.filledSlots.filter((item) => item !== slot)
  })),
```

In `collect/index.tsx`, when a filled slot action is clicked:

```tsx
const onFilledSlotAction = (slotCode: Slot) => {
  const image = useAssessmentStore.getState().imagesBySlot[slotCode];
  useOverlayStore.getState().open("ImgSlotAction", {
    onReplace: () => {
      useOverlayStore.getState().close();
      void onUpload(slotCode);
    },
    onDelete: async () => {
      if (assessmentId && image?.imageId) {
        await assessmentApi.deleteImage(assessmentId, image.imageId);
      }
      useAssessmentStore.getState().removeSlotImage(slotCode);
      useOverlayStore.getState().close();
    }
  });
};
```

Update `onUpload(slot?: Slot)` so filled replacement passes the selected slot into `uploadOne({ assessmentId, localPath, slot })`.

- [ ] **Step 4: Run collect and store tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/collect/__tests__/collect.test.tsx src/store/__tests__/authStore.test.ts
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/pages/collect/index.tsx apps/miniapp/src/pages/collect/__tests__/collect.test.tsx apps/miniapp/src/store/assessmentStore.ts
git commit -m "feat(miniapp): add collect slot replace and delete actions"
```

## Task 6: Measuring and Reshoot Edge State Wiring

**Files:**
- Modify: `apps/miniapp/src/pages/measuring/index.tsx`
- Modify: `apps/miniapp/src/pages/measuring/__tests__/measuring.test.tsx`
- Modify: `apps/miniapp/src/pages/reshoot/index.tsx`
- Modify: `apps/miniapp/src/pages/reshoot/__tests__/reshoot.test.tsx`

- [ ] **Step 1: Write failing tests**

Add measuring test:

```tsx
it("opens queued overlay after long queued state", async () => {
  jest.useFakeTimers();
  mockedUseAssessmentPolling.mockReturnValue({ state: "QUEUED", progress: 10, dimensions: [], resultReady: false });
  render(<Measuring />);
  jest.advanceTimersByTime(15001);
  expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("Queued");
  jest.useRealTimers();
});
```

Add reshoot test:

```tsx
it("opens NewVersionAlert when resubmit unlocks new dimensions", async () => {
  mockedCompletionApi.missingSlots.mockResolvedValue({ missing_slots: ["SEAL"], unlock_dimensions: ["密封胶条"] });
  mockedCompletionApi.resubmit.mockResolvedValue({
    assessment_id: "as_1",
    state: "QUEUED",
    charged: false,
    newly_unlocked_dimensions: ["密封胶条"]
  });
  useAssessmentStore.getState().setSlotImage("SEAL", { objectKey: "k", imageId: "img_1" });

  render(<Reshoot />);

  await waitFor(() => expect(useOverlayStore.getState().stack.at(-1)?.kind).toBe("NewVersionAlert"));
});
```

- [ ] **Step 2: Run and verify failure**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/measuring/__tests__/measuring.test.tsx src/pages/reshoot/__tests__/reshoot.test.tsx
```

Expected: FAIL because queued timeout and NewVersionAlert are not wired.

- [ ] **Step 3: Implement edge triggers**

In `measuring/index.tsx`, add:

```tsx
useEffect(() => {
  if (polling.state !== "QUEUED") return undefined;
  const timer = setTimeout(() => {
    useOverlayStore.getState().open("Queued", {
      onLeave: () => {
        useOverlayStore.getState().close();
        goBack();
      }
    });
  }, 15000);
  return () => clearTimeout(timer);
}, [polling.state]);
```

In `reshoot/index.tsx`, after `completionApi.resubmit(id)`:

```tsx
const result = (await completionApi.resubmit(id)) as {
  newly_unlocked_dimensions?: string[];
};
if (result.newly_unlocked_dimensions && result.newly_unlocked_dimensions.length > 0) {
  useOverlayStore.getState().open("NewVersionAlert", {
    dimensions: result.newly_unlocked_dimensions,
    onViewNew: () => {
      useOverlayStore.getState().close();
      Taro.redirectTo({ url: `/pages/measuring/index?id=${id}` });
    }
  });
  return;
}
Taro.redirectTo({ url: `/pages/measuring/index?id=${id}` });
```

- [ ] **Step 4: Run focused tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand src/pages/measuring/__tests__/measuring.test.tsx src/pages/reshoot/__tests__/reshoot.test.tsx
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/miniapp/src/pages/measuring/index.tsx apps/miniapp/src/pages/measuring/__tests__/measuring.test.tsx apps/miniapp/src/pages/reshoot/index.tsx apps/miniapp/src/pages/reshoot/__tests__/reshoot.test.tsx
git commit -m "feat(miniapp): wire measuring and reshoot edge states"
```

## Task 7: Full Frontend Verification

**Files:**
- Modify only files changed in previous tasks.

- [ ] **Step 1: Run all miniapp tests**

Run:

```bash
cd apps/miniapp
npm test -- --runInBand
```

Expected: PASS.

- [ ] **Step 2: Build WeApp output**

Run:

```bash
cd apps/miniapp
npm run build:weapp
```

Expected: PASS. If Taro emits only the known `punycode` deprecation warning, continue.

- [ ] **Step 3: Confirm generated files are not staged**

Run:

```bash
git status --short
```

Expected: `.swc/`, `project.private.config.json`, `.design-canvas.state.json`, and `.thumbnail` remain unstaged if present.

- [ ] **Step 4: Commit verification fixes if needed**

If Step 1 or 2 required code fixes, commit those exact files:

```bash
git add apps/miniapp/src
git commit -m "fix(miniapp): stabilize p0 p1 frontend flow"
```

If no code changed, do not create a commit.

## Self-Review

- Spec coverage: covers upload real flow, home recent data, collect delete/replace, measuring queued edge, and reshoot new-version alert.
- Placeholder scan: no forbidden placeholder terms remain in task steps.
- Type consistency: `UploadOneResult.status` is introduced before page tests rely on it.
