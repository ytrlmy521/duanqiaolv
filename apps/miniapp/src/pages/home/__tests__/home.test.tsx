import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Taro from "@tarojs/taro";
import Home from "@/pages/home";
import { assessmentApi, authApi, historyApi } from "@/api/services";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  assessmentApi: {
    create: jest.fn()
  },
  authApi: {
    me: jest.fn()
  },
  historyApi: {
    list: jest.fn()
  }
}));

beforeEach(() => {
  jest.clearAllMocks();
  (authApi.me as jest.Mock).mockResolvedValue({ recent_assessments: [] });
  (historyApi.list as jest.Mock).mockResolvedValue({ items: [] });
});

it("tapping 拍照检测 creates full assessment and navigates to collect", async () => {
  (assessmentApi.create as jest.Mock).mockResolvedValue({ assessment_id: "as_1", state: "CREATED" });
  render(<Home />);
  fireEvent.click(screen.getByText("拍照检测"));
  await waitFor(() => expect(assessmentApi.create).toHaveBeenCalledWith("full", undefined));
  expect(Taro.navigateTo).toHaveBeenCalledWith({ url: "/pages/collect/index" });
});

it("does not render the DEV catalog entry in production", () => {
  (assessmentApi.create as jest.Mock).mockResolvedValue({ assessment_id: "as_1", state: "CREATED" });
  render(<Home />);
  expect(screen.queryByText(/DEV/)).toBeNull();
});

it("renders recent assessments from /me instead of static fixtures", async () => {
  (authApi.me as jest.Mock).mockResolvedValue({
    recent_assessments: [
      {
        assessment_id: "as_recent",
        label: "阳台平开窗",
        tier: "良好",
        score: 81,
        date: "2026-06-15T09:00:00.000Z",
        imgs: 5
      }
    ]
  });

  render(<Home />);

  await waitFor(() => expect(screen.getByText("阳台平开窗")).toBeInTheDocument());
  expect(screen.queryByText("客厅推拉主窗")).toBeNull();
});

it("falls back to /assessments when /me recent_assessments is missing", async () => {
  (authApi.me as jest.Mock).mockResolvedValue({ subject_type: "device" });
  (historyApi.list as jest.Mock).mockResolvedValue({
    items: [
      {
        assessment_id: "as_fallback",
        label: "次卧外开窗",
        tier: "一般",
        score: 66,
        date: "2026-06-14T10:00:00.000Z",
        imgs: 4,
        report_type: "full"
      }
    ]
  });

  render(<Home />);

  await waitFor(() => expect(historyApi.list).toHaveBeenCalledWith(undefined));
  expect(screen.getByText("次卧外开窗")).toBeInTheDocument();
});

it("shows empty state when recent loading fails", async () => {
  (authApi.me as jest.Mock).mockRejectedValue(new Error("boom"));
  (historyApi.list as jest.Mock).mockRejectedValue(new Error("boom"));

  render(<Home />);

  await waitFor(() => expect(screen.getByText(/暂无检测记录/)).toBeInTheDocument());
});
