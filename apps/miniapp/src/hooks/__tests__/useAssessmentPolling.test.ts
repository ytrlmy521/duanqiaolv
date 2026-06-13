import { renderHook, act, waitFor } from "@testing-library/react";
import { useAssessmentPolling } from "@/hooks/useAssessmentPolling";
import { assessmentApi } from "@/api/services";

jest.mock("@/api/services", () => ({
  assessmentApi: {
    status: jest.fn()
  }
}));

jest.useFakeTimers();

it("polls until result_ready then stops", async () => {
  (assessmentApi.status as jest.Mock)
    .mockResolvedValueOnce({
      state: "MEASURING",
      progress: 60,
      next_poll_ms: 1500,
      result_ready: false,
      dimensions: []
    })
    .mockResolvedValueOnce({
      state: "COMPLETED",
      progress: 100,
      result_ready: true,
      dimensions: []
    });

  const { result } = renderHook(() => useAssessmentPolling("as_1"));
  await waitFor(() => expect(result.current.progress).toBe(60));

  await act(async () => {
    jest.advanceTimersByTime(1500);
  });

  await waitFor(() => expect(result.current.resultReady).toBe(true));
  expect(assessmentApi.status).toHaveBeenCalledTimes(2);
});
