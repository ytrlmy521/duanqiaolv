import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import Reshoot from "@/pages/reshoot";
import { completionApi } from "@/api/services";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";
import Taro from "@tarojs/taro";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  completionApi: {
    missingSlots: jest.fn(),
    resubmit: jest.fn()
  }
}));

beforeEach(() => {
  // Reset assessment store to no filled slots
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: [], imagesBySlot: {} });
  useOverlayStore.setState({ stack: [] });
  (Taro.navigateTo as jest.Mock).mockClear();
  (Taro.redirectTo as jest.Mock).mockClear();
  (completionApi.resubmit as jest.Mock).mockResolvedValue({});
});

it("lists missing slots and unlockable dimensions", async () => {
  (completionApi.missingSlots as jest.Mock).mockResolvedValue({
    missing_slots: ["SECTION"],
    unlock_dimensions: ["型材壁厚", "隔热条材质"],
    required_for_overall: []
  });
  render(<Reshoot />);
  await waitFor(() => expect(screen.getByText("型材壁厚")).toBeInTheDocument());
});

it("一键补拍 navigates to capture for first missing slot", async () => {
  (completionApi.missingSlots as jest.Mock).mockResolvedValue({
    missing_slots: ["SECTION", "DRAINAGE"],
    unlock_dimensions: ["型材壁厚"],
    required_for_overall: []
  });

  render(<Reshoot />);
  await waitFor(() => expect(screen.getByText("型材断面")).toBeInTheDocument());

  fireEvent.click(screen.getByText("一键补拍全部"));

  await waitFor(() => {
    expect(Taro.navigateTo).toHaveBeenCalledWith({
      url: "/pages/capture/index?slot=SECTION"
    });
  });
});

it("calls resubmit and redirects to measuring when all missing slots are filled", async () => {
  (completionApi.missingSlots as jest.Mock).mockResolvedValue({
    missing_slots: ["SECTION", "DRAINAGE"],
    unlock_dimensions: ["型材壁厚"],
    required_for_overall: []
  });

  // Pre-fill all the missing slots
  useAssessmentStore.setState({
    assessmentId: "as_1",
    filledSlots: ["SECTION", "DRAINAGE"],
    imagesBySlot: {}
  });

  render(<Reshoot />);

  await waitFor(() => {
    expect(completionApi.resubmit).toHaveBeenCalledWith("as_1");
  });
  await waitFor(() => {
    expect(Taro.redirectTo).toHaveBeenCalledWith({
      url: "/pages/measuring/index?id=as_1"
    });
  });
});

it("skip link calls Taro.navigateBack", async () => {
  (completionApi.missingSlots as jest.Mock).mockResolvedValue({
    missing_slots: ["SECTION"],
    unlock_dimensions: [],
    required_for_overall: []
  });

  render(<Reshoot />);
  await waitFor(() => expect(screen.getByText("型材断面")).toBeInTheDocument());

  fireEvent.click(screen.getByText("暂不补拍，查看当前报告"));
  expect(Taro.navigateBack).toHaveBeenCalled();
});

it("resubmit with newly unlocked dimensions opens NewVersionAlert", async () => {
  (completionApi.missingSlots as jest.Mock).mockResolvedValue({
    missing_slots: ["SECTION"],
    unlock_dimensions: ["型材壁厚"],
    required_for_overall: []
  });
  (completionApi.resubmit as jest.Mock).mockResolvedValue({
    assessment_id: "as_1",
    report_version: 2,
    state: "QUEUED",
    newly_unlocked_dimensions: ["D9_WALL_THICKNESS"],
    charged: false
  });
  useAssessmentStore.setState({
    assessmentId: "as_1",
    filledSlots: ["SECTION"],
    imagesBySlot: {}
  });

  render(<Reshoot />);

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("NewVersionAlert");
  });
});
