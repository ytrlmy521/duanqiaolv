import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import Upload from "@/pages/upload";
import { assessmentApi } from "@/api/services";
import { uploadOne } from "@/services/imagePipeline";
import { camera } from "@/adapters/camera";
import Taro from "@tarojs/taro";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";

jest.mock("@tarojs/taro");
jest.mock("@/adapters/camera", () => ({
  camera: {
    chooseFromAlbum: jest.fn()
  }
}));
jest.mock("@/services/imagePipeline", () => ({
  uploadOne: jest.fn()
}));
jest.mock("@/api/services", () => ({
  assessmentApi: {
    create: jest.fn(),
    submit: jest.fn()
  }
}));

beforeEach(() => {
  jest.clearAllMocks();
  useOverlayStore.setState({ stack: [] });
  useAssessmentStore.setState({ assessmentId: null, filledSlots: [], imagesBySlot: {} });
  (camera.chooseFromAlbum as jest.Mock).mockResolvedValue(["/tmp/a.jpg"]);
  (assessmentApi.create as jest.Mock).mockResolvedValue({
    assessment_id: "as_partial",
    state: "CREATED"
  });
  (assessmentApi.submit as jest.Mock).mockResolvedValue({
    assessment_id: "as_partial",
    state: "QUEUED"
  });
  (Taro.navigateTo as jest.Mock).mockResolvedValue({});
});

it("ensures partial assessment, uploads selected files, and submits to measuring", async () => {
  (uploadOne as jest.Mock).mockResolvedValue({
    status: "registered",
    slot: "OVERALL",
    objectKey: "ok.jpg",
    imageId: "img_1",
    quality: { image_id: "img_1", passed: true, failed_checks: [] }
  });

  render(<Upload />);

  await act(async () => {
    fireEvent.click(screen.getByText(/点击选择 \/ 拖入图片/));
  });
  await act(async () => {
    fireEvent.click(screen.getByText("开始局部评测"));
  });

  await waitFor(() => expect(assessmentApi.create).toHaveBeenCalledWith("partial", undefined));
  expect(uploadOne).toHaveBeenCalledWith(
    expect.objectContaining({
      assessmentId: "as_partial",
      localPath: "/tmp/a.jpg"
    })
  );
  expect(assessmentApi.submit).toHaveBeenCalledWith("as_partial");
  expect(Taro.navigateTo).toHaveBeenCalledWith({
    url: "/pages/measuring/index?id=as_partial"
  });
});

it("opens LowConfAngle overlay when uploadOne returns pending detection", async () => {
  (uploadOne as jest.Mock).mockResolvedValue({
    status: "pending",
    objectKey: "pending.jpg",
    detection: {
      slot: "UNKNOWN",
      confidence: 0.4,
      requires_user_confirmation: true
    }
  });

  render(<Upload initialFiles={["/tmp/a.jpg"]} />);

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("LowConfAngle");
  });
});

it("manual confirmation from LowConfAngle registers chosen slot on retry", async () => {
  (uploadOne as jest.Mock)
    .mockResolvedValueOnce({
      status: "pending",
      objectKey: "pending.jpg",
      detection: {
        slot: "UNKNOWN",
        confidence: 0.4,
        requires_user_confirmation: true
      }
    })
    .mockResolvedValueOnce({
      status: "registered",
      slot: "CORNER",
      objectKey: "pending.jpg",
      imageId: "img_confirmed",
      quality: { image_id: "img_confirmed", passed: true, failed_checks: [] }
    });

  render(<Upload initialFiles={["/tmp/a.jpg"]} />);

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("LowConfAngle");
  });

  const onConfirm = useOverlayStore.getState().top()?.props?.onConfirm as () => void;
  await act(async () => {
    onConfirm();
  });

  await waitFor(() => {
    expect(uploadOne).toHaveBeenLastCalledWith(
      expect.objectContaining({
        assessmentId: "as_partial",
        localPath: "/tmp/a.jpg",
        slot: "CORNER",
        objectKey: "pending.jpg"
      })
    );
  });
});
