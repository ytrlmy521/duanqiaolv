import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import Collect from "@/pages/collect";
import { useAssessmentStore } from "@/store/assessmentStore";
import { assessmentApi } from "@/api/services";
import { camera } from "@/adapters/camera";
import { uploadOne } from "@/services/imagePipeline";
import Taro from "@tarojs/taro";
import { useOverlayStore } from "@/store/overlayStore";
import { ApiError } from "@/api/http";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  assessmentApi: {
    submit: jest.fn(),
    deleteImage: jest.fn()
  }
}));
jest.mock("@/adapters/camera", () => ({
  camera: {
    context: jest.fn(),
    takePhoto: jest.fn(),
    chooseFromAlbum: jest.fn()
  }
}));
jest.mock("@/services/imagePipeline", () => ({
  uploadOne: jest.fn()
}));

beforeEach(() => {
  jest.clearAllMocks();
  useOverlayStore.setState({ stack: [] });
});

// ─── Existing tests (keep passing) ───────────────────────────────────────────

it("enables 开始测量 only when required slots filled", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL", "CORNER", "HARDWARE"] });
  (assessmentApi.submit as jest.Mock).mockResolvedValue({ state: "QUEUED" });
  (Taro.navigateTo as jest.Mock).mockResolvedValue({});
  render(<Collect />);
  fireEvent.click(screen.getByText("开始测量分析"));
  await waitFor(() => expect(assessmentApi.submit).toHaveBeenCalledWith("as_1"));
});

it("successful submit navigates to measuring with assessmentId in URL", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL", "CORNER", "HARDWARE"] });
  (assessmentApi.submit as jest.Mock).mockResolvedValue({ state: "QUEUED" });
  (Taro.navigateTo as jest.Mock).mockResolvedValue({});
  render(<Collect />);
  await act(async () => {
    fireEvent.click(screen.getByText("开始测量分析"));
  });
  await waitFor(() => {
    expect(Taro.navigateTo).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/pages/measuring/index?id=as_1" })
    );
  });
});

it("shows remaining count when required slots missing", () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL"] });
  render(<Collect />);
  expect(screen.getByText(/还需补齐 2 个必拍角度/)).toBeInTheDocument();
});

// ─── New wiring tests ─────────────────────────────────────────────────────────

it("clicking 拍摄 chip calls Taro.navigateTo with capture url containing slot code", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: [] });
  (Taro.navigateTo as jest.Mock).mockResolvedValue({});
  render(<Collect />);

  // Find the first 拍摄 chip (for OVERALL slot which is empty)
  const shootChips = screen.getAllByText("拍摄");
  fireEvent.click(shootChips[0]);

  expect(Taro.navigateTo).toHaveBeenCalledWith(
    expect.objectContaining({
      url: expect.stringContaining("/pages/capture/index?slot=")
    })
  );
});

it("clicking 拍摄 chip on CORNER slot navigates with slot=CORNER", () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: [] });
  (Taro.navigateTo as jest.Mock).mockResolvedValue({});
  render(<Collect />);

  const shootChips = screen.getAllByText("拍摄");
  // CORNER is index 1 in SLOT_LABELS order
  fireEvent.click(shootChips[1]);

  expect(Taro.navigateTo).toHaveBeenCalledWith(
    expect.objectContaining({
      url: expect.stringContaining("slot=CORNER")
    })
  );
});

it("uploadOne throwing ApiError does NOT open UploadFail in collect (http interceptor handles it)", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: [] });
  (camera.chooseFromAlbum as jest.Mock).mockResolvedValue(["/tmp/img.jpg"]);
  (uploadOne as jest.Mock).mockRejectedValue(new ApiError("UPLOAD_LIMIT_EXCEEDED", 429));

  render(<Collect />);

  const uploadChips = screen.getAllByText("上传");
  await act(async () => {
    fireEvent.click(uploadChips[0]);
  });

  // Stack must remain empty — http interceptor already opened UploadFail
  await waitFor(() => {
    expect(useOverlayStore.getState().stack).toHaveLength(0);
  });
});

it("clicking 上传 chip calls uploadOne WITHOUT a slot arg so detectSlot can run", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: [] });
  (camera.chooseFromAlbum as jest.Mock).mockResolvedValue(["/tmp/img.jpg"]);
  (uploadOne as jest.Mock).mockResolvedValue({
    slot: "OVERALL",
    objectKey: "ok.jpg",
    imageId: "img_1",
    quality: { image_id: "img_1", passed: true }
  });

  render(<Collect />);

  const uploadChips = screen.getAllByText("上传");
  await act(async () => {
    fireEvent.click(uploadChips[0]);
  });

  await waitFor(() => {
    expect(uploadOne).toHaveBeenCalledWith(
      expect.objectContaining({
        assessmentId: "as_1",
        localPath: "/tmp/img.jpg"
      })
    );
    // slot must NOT be passed so detectSlot can run
    expect(uploadOne).not.toHaveBeenCalledWith(
      expect.objectContaining({ slot: expect.anything() })
    );
  });
});

it("submit returning ApiError QUALITY_REJECTED opens QualityReject overlay", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL", "CORNER", "HARDWARE"] });
  const err = new ApiError("QUALITY_REJECTED", 422, "quality rejected");
  (assessmentApi.submit as jest.Mock).mockRejectedValue(err);

  render(<Collect />);
  await act(async () => {
    fireEvent.click(screen.getByText("开始测量分析"));
  });

  await waitFor(() => {
    const top = useOverlayStore.getState().top();
    expect(top?.kind).toBe("QualityReject");
  });
});

it("submit returning ApiError MIN_EVIDENCE_UNMET opens ReshootList overlay with onReshootAll callback", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL", "CORNER", "HARDWARE"] });
  const err = new ApiError("MIN_EVIDENCE_UNMET", 422, "not enough evidence");
  (assessmentApi.submit as jest.Mock).mockRejectedValue(err);

  render(<Collect />);
  await act(async () => {
    fireEvent.click(screen.getByText("开始测量分析"));
  });

  await waitFor(() => {
    const top = useOverlayStore.getState().top();
    expect(top?.kind).toBe("ReshootList");
    // Fix 6: ReshootList must receive onReshootAll so its CTA is not dead
    expect(typeof top?.props?.onReshootAll).toBe("function");
  });
});

it("ReshootList onReshootAll navigates to reshoot page with assessmentId", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL", "CORNER", "HARDWARE"] });
  const err = new ApiError("MIN_EVIDENCE_UNMET", 422, "not enough evidence");
  (assessmentApi.submit as jest.Mock).mockRejectedValue(err);
  (Taro.navigateTo as jest.Mock).mockResolvedValue({});

  render(<Collect />);
  await act(async () => {
    fireEvent.click(screen.getByText("开始测量分析"));
  });

  await waitFor(() => {
    const top = useOverlayStore.getState().top();
    expect(top?.kind).toBe("ReshootList");
  });

  // Invoke the injected callback directly
  const onReshootAll = useOverlayStore.getState().top()?.props?.onReshootAll as () => void;
  act(() => onReshootAll());

  await waitFor(() => {
    expect(Taro.navigateTo).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/pages/reshoot/index?id=as_1" })
    );
  });
});

it("clicking a filled slot opens ImgSlotAction overlay", async () => {
  useAssessmentStore.setState({
    assessmentId: "as_1",
    filledSlots: ["OVERALL"],
    imagesBySlot: { OVERALL: { objectKey: "overall.jpg", imageId: "img_overall" } }
  });

  render(<Collect />);
  fireEvent.click(screen.getByText("整窗正面"));

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("ImgSlotAction");
  });
});

it("ImgSlotAction onDelete removes image via api and updates store", async () => {
  useAssessmentStore.setState({
    assessmentId: "as_1",
    filledSlots: ["OVERALL"],
    imagesBySlot: { OVERALL: { objectKey: "overall.jpg", imageId: "img_overall" } }
  });
  (assessmentApi.deleteImage as jest.Mock).mockResolvedValue({});

  render(<Collect />);
  fireEvent.click(screen.getByText("整窗正面"));

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("ImgSlotAction");
  });

  const onDelete = useOverlayStore.getState().top()?.props?.onDelete as () => Promise<void>;
  await act(async () => {
    await onDelete();
  });

  expect(assessmentApi.deleteImage).toHaveBeenCalledWith("as_1", "img_overall");
  expect(useAssessmentStore.getState().imagesBySlot.OVERALL).toBeUndefined();
  expect(useAssessmentStore.getState().filledSlots).toEqual([]);
});

it("clicking 说明 opens Disclaimer overlay", () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: [] });
  render(<Collect />);
  fireEvent.click(screen.getByText("说明"));
  expect(useOverlayStore.getState().top()?.kind).toBe("Disclaimer");
});
