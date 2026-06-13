import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Collect from "@/pages/collect";
import { useAssessmentStore } from "@/store/assessmentStore";
import { assessmentApi } from "@/api/services";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  assessmentApi: {
    submit: jest.fn()
  }
}));

it("enables 开始测量 only when required slots filled", async () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL", "CORNER", "HARDWARE"] });
  (assessmentApi.submit as jest.Mock).mockResolvedValue({ state: "QUEUED" });
  render(<Collect />);
  fireEvent.click(screen.getByText("开始测量分析"));
  await waitFor(() => expect(assessmentApi.submit).toHaveBeenCalledWith("as_1"));
});

it("shows remaining count when required slots missing", () => {
  useAssessmentStore.setState({ assessmentId: "as_1", filledSlots: ["OVERALL"] });
  render(<Collect />);
  expect(screen.getByText(/还需补齐 2 个必拍角度/)).toBeInTheDocument();
});
