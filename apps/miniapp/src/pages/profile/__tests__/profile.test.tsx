import { render, fireEvent, act } from "@testing-library/react";
import Taro from "@tarojs/taro";
import ProfilePage from "../index";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";

jest.mock("@/components/TabBar", () => ({ TabBar: () => null }));

describe("ProfilePage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      accessToken: null,
      refreshToken: null,
      subjectType: null,
      isLoggedIn: false,
      freeRemaining: 3,
      paidBalance: 0
    });
    useOverlayStore.setState({ stack: [] });
  });

  it("shows login CTA when not logged in", () => {
    const { getByText } = render(<ProfilePage />);
    expect(getByText(/登录 \/ 注册/)).toBeTruthy();
  });

  it("navigates to login on CTA click", async () => {
    const { getByText } = render(<ProfilePage />);
    await act(async () => {
      fireEvent.click(getByText(/登录 \/ 注册/));
    });
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: "/pages/login/index" });
  });

  it("shows quota numbers", () => {
    useAuthStore.setState({
      freeRemaining: 2,
      paidBalance: 5,
      isLoggedIn: true,
      subjectType: "user",
      accessToken: "at",
      refreshToken: null
    });
    const { getByText } = render(<ProfilePage />);
    expect(getByText("2")).toBeTruthy();
    expect(getByText("5")).toBeTruthy();
  });

  it("opens PurchasePackage on buy click", async () => {
    const { getByText } = render(<ProfilePage />);
    await act(async () => {
      fireEvent.click(getByText("购买次数包"));
    });
    expect(useOverlayStore.getState().stack[0]?.kind).toBe("PurchasePackage");
  });

  it("shows device account label when subjectType is device", () => {
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "device",
      isLoggedIn: true,
      freeRemaining: 1,
      paidBalance: 0
    });
    const { getByText } = render(<ProfilePage />);
    expect(getByText("设备账号")).toBeTruthy();
  });

  it("shows 已登录 label when subjectType is user", () => {
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "user",
      isLoggedIn: true,
      freeRemaining: 1,
      paidBalance: 0
    });
    const { getByText } = render(<ProfilePage />);
    expect(getByText("已登录")).toBeTruthy();
  });
});
