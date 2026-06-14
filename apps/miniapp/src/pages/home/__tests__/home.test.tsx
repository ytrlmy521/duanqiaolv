import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Taro from "@tarojs/taro";
import Home from "@/pages/home";
import { assessmentApi } from "@/api/services";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  assessmentApi: {
    create: jest.fn()
  }
}));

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
