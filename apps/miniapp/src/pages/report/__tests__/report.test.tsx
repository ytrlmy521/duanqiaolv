import { render, screen } from "@testing-library/react";
import Report from "@/pages/report";
import { reportApi } from "@/api/services";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  reportApi: {
    get: jest.fn()
  }
}));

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
});
