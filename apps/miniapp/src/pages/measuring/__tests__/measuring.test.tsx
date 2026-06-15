import { render, waitFor, act } from "@testing-library/react";
import Measuring from "@/pages/measuring";
import { useAssessmentPolling } from "@/hooks/useAssessmentPolling";
import { useOverlayStore } from "@/store/overlayStore";
import Taro from "@tarojs/taro";

jest.mock("@/hooks/useAssessmentPolling");
jest.mock("@tarojs/taro");

const mockPolling = useAssessmentPolling as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  useOverlayStore.setState({ stack: [] });
  // Default: measuring in progress
  mockPolling.mockReturnValue({
    state: "MEASURING",
    progress: 50,
    dimensions: [],
    resultReady: false,
    retryable: false
  });
  // Default router params include an id
  (Taro.useRouter as jest.Mock).mockReturnValue({ params: { id: "as_1" } });
});

// Fix 4: measuring reads assessmentId from URL
it("reads assessmentId from route params and passes it to useAssessmentPolling", () => {
  (Taro.useRouter as jest.Mock).mockReturnValue({ params: { id: "as_from_url" } });
  render(<Measuring />);
  expect(mockPolling).toHaveBeenCalledWith("as_from_url");
});

// Fix 7: FAILED state opens AnalysisFail overlay
it("when polling state is FAILED, opens AnalysisFail overlay", async () => {
  mockPolling.mockReturnValue({
    state: "FAILED",
    progress: 30,
    dimensions: [],
    resultReady: false,
    retryable: true
  });

  await act(async () => {
    render(<Measuring />);
  });

  await waitFor(() => {
    const top = useOverlayStore.getState().top();
    expect(top?.kind).toBe("AnalysisFail");
  });
});

it("AnalysisFail onRetry closes overlay and navigates back", async () => {
  mockPolling.mockReturnValue({
    state: "FAILED",
    progress: 30,
    dimensions: [],
    resultReady: false,
    retryable: true
  });

  await act(async () => {
    render(<Measuring />);
  });

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("AnalysisFail");
  });

  // Invoke the onRetry callback injected into the overlay
  const onRetry = useOverlayStore.getState().top()?.props?.onRetry as () => void;
  act(() => onRetry());

  // Overlay should be closed and navigateBack called
  expect(useOverlayStore.getState().stack).toHaveLength(0);
  expect(Taro.navigateBack).toHaveBeenCalled();
});

it("when polling state is QUEUED, opens Queued overlay without auto leaving page", async () => {
  mockPolling.mockReturnValue({
    state: "QUEUED",
    progress: 5,
    dimensions: [],
    resultReady: false,
    retryable: false
  });

  await act(async () => {
    render(<Measuring />);
  });

  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("Queued");
  });
  expect(Taro.navigateBack).not.toHaveBeenCalled();
  expect(Taro.redirectTo).not.toHaveBeenCalled();
});

it("when resultReady, redirects to report page with assessmentId", async () => {
  mockPolling.mockReturnValue({
    state: "COMPLETED",
    progress: 100,
    dimensions: [],
    resultReady: true,
    retryable: false
  });
  (Taro.redirectTo as jest.Mock).mockResolvedValue({});

  await act(async () => {
    render(<Measuring />);
  });

  await waitFor(() => {
    expect(Taro.redirectTo).toHaveBeenCalledWith(
      expect.objectContaining({ url: "/pages/report/index?id=as_1" })
    );
  });
});
