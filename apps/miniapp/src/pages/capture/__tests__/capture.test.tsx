import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import Capture from "@/pages/capture";
import { camera } from "@/adapters/camera";
import { uploadOne } from "@/services/imagePipeline";
import Taro from "@tarojs/taro";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";
import { ApiError } from "@/api/http";

jest.mock("@/adapters/camera", () => ({
  camera: {
    context: jest.fn(() => ({ takePhoto: jest.fn() })),
    takePhoto: jest.fn(),
    chooseFromAlbum: jest.fn()
  }
}));

jest.mock("@/services/imagePipeline", () => ({
  uploadOne: jest.fn()
}));

// @tarojs/taro is already mapped to test/taroMock.ts via jest.config.js

beforeEach(() => {
  jest.clearAllMocks();
  useOverlayStore.setState({ stack: [] });
  useAssessmentStore.setState({ assessmentId: "as_test", filledSlots: [], imagesBySlot: {} });
  // Default mock: getCurrentInstance returns route with slot param
  (Taro as unknown as Record<string, jest.Mock>).getCurrentInstance = jest.fn(() => ({
    router: { params: { slot: "CORNER" } }
  }));
});

// ─── Existing tests (keep passing) ───────────────────────────────────────────

it("shutter stays enabled even when quality hint shown", () => {
  render(<Capture initialHint="光线偏暗，靠近窗户可提升清晰度" />);
  expect(screen.getByText(/光线偏暗/)).toBeInTheDocument();
  const shutter = screen.getByTestId("shutter");
  expect(shutter).not.toHaveAttribute("disabled");
  fireEvent.click(shutter);
});

// ─── New wiring tests ─────────────────────────────────────────────────────────

it("shutter click calls uploadOne with assessmentId, localPath, and slot from route", async () => {
  (camera.takePhoto as jest.Mock).mockResolvedValue("/tmp/photo.jpg");
  (uploadOne as jest.Mock).mockResolvedValue({
    slot: "CORNER",
    objectKey: "ok.jpg",
    imageId: "img_1",
    quality: { image_id: "img_1", passed: true }
  });

  render(<Capture />);
  await act(async () => {
    fireEvent.click(screen.getByTestId("shutter"));
  });

  await waitFor(() => {
    expect(uploadOne).toHaveBeenCalledWith(
      expect.objectContaining({
        assessmentId: "as_test",
        localPath: "/tmp/photo.jpg",
        slot: "CORNER"
      })
    );
  });
});

it("uploadOne resolving with quality.passed===false shows hint and shutter is still present", async () => {
  (camera.takePhoto as jest.Mock).mockResolvedValue("/tmp/photo.jpg");
  (uploadOne as jest.Mock).mockResolvedValue({
    slot: "CORNER",
    objectKey: "ok.jpg",
    imageId: "img_1",
    quality: { image_id: "img_1", passed: false, hint: "图片模糊请重拍" }
  });

  render(<Capture />);
  await act(async () => {
    fireEvent.click(screen.getByTestId("shutter"));
  });

  await waitFor(() => {
    expect(screen.getByText(/图片模糊请重拍/)).toBeInTheDocument();
  });

  // Shutter still present — L1 quality is NON-BLOCKING
  expect(screen.getByTestId("shutter")).toBeInTheDocument();
});

it("uploadOne resolving with quality.passed===false and no hint shows fallback text", async () => {
  (camera.takePhoto as jest.Mock).mockResolvedValue("/tmp/photo.jpg");
  (uploadOne as jest.Mock).mockResolvedValue({
    slot: "CORNER",
    objectKey: "ok.jpg",
    imageId: "img_1",
    quality: { image_id: "img_1", passed: false }
  });

  render(<Capture />);
  await act(async () => {
    fireEvent.click(screen.getByTestId("shutter"));
  });

  await waitFor(() => {
    expect(screen.getByText(/照片质量不足，建议重拍/)).toBeInTheDocument();
  });

  // QualityReject overlay NOT opened (only for L2)
  expect(useOverlayStore.getState().stack).toHaveLength(0);
});

it("uploadOne throwing a generic error opens UploadFail overlay", async () => {
  (camera.takePhoto as jest.Mock).mockResolvedValue("/tmp/photo.jpg");
  (uploadOne as jest.Mock).mockRejectedValue(new Error("OSS network failure"));

  render(<Capture />);
  await act(async () => {
    fireEvent.click(screen.getByTestId("shutter"));
  });

  await waitFor(() => {
    const top = useOverlayStore.getState().top();
    expect(top?.kind).toBe("UploadFail");
  });
});

it("close button calls Taro.navigateBack", async () => {
  render(<Capture />);
  fireEvent.click(screen.getByTestId("close-btn"));
  expect(Taro.navigateBack).toHaveBeenCalled();
});

// ─── Fix 1: ApiError does NOT double-open UploadFail ─────────────────────────

it("uploadOne throwing an ApiError does NOT open UploadFail (http interceptor already handled it)", async () => {
  (camera.takePhoto as jest.Mock).mockResolvedValue("/tmp/photo.jpg");
  (uploadOne as jest.Mock).mockRejectedValue(new ApiError("UPLOAD_LIMIT_EXCEEDED", 429));

  render(<Capture />);
  await act(async () => {
    fireEvent.click(screen.getByTestId("shutter"));
  });

  // Overlay stack must remain empty — http.ts interceptor opens UploadFail,
  // the page must NOT open a second one.
  await waitFor(() => {
    expect(useOverlayStore.getState().stack).toHaveLength(0);
  });
});

// ─── Fix 2: title and sub derived from route slot ────────────────────────────

it("title shows 型材断面 when route slot is SECTION", async () => {
  (Taro as unknown as Record<string, jest.Mock>).getCurrentInstance = jest.fn(() => ({
    router: { params: { slot: "SECTION" } }
  }));

  render(<Capture />);
  expect(screen.getByText("型材断面")).toBeInTheDocument();
});

it("title shows 整窗正面 when route slot is OVERALL", async () => {
  (Taro as unknown as Record<string, jest.Mock>).getCurrentInstance = jest.fn(() => ({
    router: { params: { slot: "OVERALL" } }
  }));

  render(<Capture />);
  expect(screen.getByText("整窗正面")).toBeInTheDocument();
});

it("title falls back to 拍摄 when no slot in route", async () => {
  (Taro as unknown as Record<string, jest.Mock>).getCurrentInstance = jest.fn(() => ({
    router: { params: {} }
  }));

  render(<Capture />);
  expect(screen.getByText("拍摄")).toBeInTheDocument();
});

it("album button calls uploadOne for each chosen file without slot arg", async () => {
  (camera.chooseFromAlbum as jest.Mock).mockResolvedValue(["/tmp/a.jpg", "/tmp/b.jpg"]);
  (uploadOne as jest.Mock).mockResolvedValue({
    slot: "OVERALL",
    objectKey: "ok.jpg",
    imageId: "img_2",
    quality: { image_id: "img_2", passed: true }
  });

  render(<Capture />);
  const albumBtn = document.querySelector(".capture__album");
  await act(async () => {
    fireEvent.click(albumBtn!);
  });

  await waitFor(() => {
    expect(uploadOne).toHaveBeenCalledTimes(2);
    // album upload passes slot from route (CORNER in this test)
    expect(uploadOne).toHaveBeenCalledWith(
      expect.objectContaining({ localPath: "/tmp/a.jpg", slot: "CORNER" })
    );
  });
});
