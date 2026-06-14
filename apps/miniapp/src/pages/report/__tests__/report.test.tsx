import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import Report from "@/pages/report";
import { reportApi } from "@/api/services";
import { useOverlayStore } from "@/store/overlayStore";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  reportApi: {
    get: jest.fn(),
    share: jest.fn()
  }
}));

beforeEach(() => {
  useOverlayStore.setState({ stack: [] });
  (reportApi.share as jest.Mock).mockResolvedValue({ share_url: "https://s/x" });
});

it("renders full report with score", async () => {
  (reportApi.get as jest.Mock).mockResolvedValue({
    report_type: "full",
    overall: { score_range: { median: 79 }, tier: "良好", confidence: "high" },
    dimensions: [],
    disclaimer: "本结果为辅助参考。"
  });
  render(<Report />);
  expect(await screen.findByText("79")).toBeInTheDocument();
  expect(screen.getByText("良好")).toBeInTheDocument();
});

it("renders unauthentic notice without score", async () => {
  (reportApi.get as jest.Mock).mockResolvedValue({
    report_type: "unauthentic",
    consumer_message: "我们无法确认这是实物照片",
    disclaimer: "x"
  });
  render(<Report />);
  expect(await screen.findByText(/无法鉴定真实性|无法确认这是实物照片/)).toBeInTheDocument();
  expect(screen.queryByTestId("overall-score")).toBeNull();
  expect(screen.queryByTestId("share-btn")).toBeNull();
});

it("clicking share calls reportApi.share and opens ShareSheet overlay", async () => {
  (reportApi.get as jest.Mock).mockResolvedValue({
    report_type: "full",
    overall: { score_range: { median: 79 }, tier: "良好", confidence: "high" },
    dimensions: [],
    disclaimer: "本结果为辅助参考。"
  });

  render(<Report />);
  // Wait for report to load
  await screen.findByText("79");

  // Click the share button (data-testid="share-btn")
  const shareBtn = screen.getByTestId("share-btn");
  await act(async () => {
    fireEvent.click(shareBtn);
  });

  await waitFor(() => {
    expect(reportApi.share).toHaveBeenCalledWith("as_1");
  });
  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("ShareSheet");
  });
});

it("clicking share on partial report calls reportApi.share and opens ShareSheet overlay", async () => {
  (reportApi.get as jest.Mock).mockResolvedValue({
    report_type: "partial",
    label: "客厅窗",
    dimensions: [{ label: "型材壁厚", status: "scored", score_range: { median: 78 } }],
    completeness: { missing_slots: ["OVERALL"] }
  });

  render(<Report />);
  await screen.findByText("型材壁厚");

  const shareBtn = screen.getByTestId("share-btn");
  await act(async () => {
    fireEvent.click(shareBtn);
  });

  await waitFor(() => {
    expect(reportApi.share).toHaveBeenCalledWith("as_1");
  });
  await waitFor(() => {
    expect(useOverlayStore.getState().top()?.kind).toBe("ShareSheet");
  });
});
