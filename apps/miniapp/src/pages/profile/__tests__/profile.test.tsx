import { render, fireEvent, act } from "@testing-library/react";
import Taro from "@tarojs/taro";
import ProfilePage from "../index";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";
import * as billingFlow from "@/services/billingFlow";

jest.mock("@/components/TabBar", () => ({ TabBar: () => null }));
jest.mock("@/services/billingFlow", () => ({
  openPurchaseFlow: jest.fn(),
  loadWalletTransactions: jest.fn()
}));

async function renderPage() {
  let screen!: ReturnType<typeof render>;
  await act(async () => {
    screen = render(<ProfilePage />);
    await Promise.resolve();
  });
  return screen;
}

describe("ProfilePage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (billingFlow.loadWalletTransactions as jest.Mock).mockResolvedValue([]);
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

  it("shows login CTA when not logged in", async () => {
    const { getByText } = await renderPage();
    expect(getByText(/登录 \/ 注册/)).toBeTruthy();
  });

  it("navigates to login on CTA click", async () => {
    const { getByText } = await renderPage();
    await act(async () => {
      fireEvent.click(getByText(/登录 \/ 注册/));
    });
    expect(Taro.navigateTo).toHaveBeenCalledWith({ url: "/pages/login/index" });
  });

  it("shows quota numbers", async () => {
    useAuthStore.setState({
      freeRemaining: 2,
      paidBalance: 5,
      isLoggedIn: true,
      subjectType: "user",
      accessToken: "at",
      refreshToken: null
    });
    const { getByText } = await renderPage();
    expect(getByText("2")).toBeTruthy();
    expect(getByText("5")).toBeTruthy();
  });

  it("opens PurchasePackage on buy click", async () => {
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "user",
      isLoggedIn: true,
      freeRemaining: 3,
      paidBalance: 0
    });
    const { getByText } = await renderPage();
    await act(async () => {
      fireEvent.click(getByText("购买次数包"));
    });
    expect(billingFlow.openPurchaseFlow).toHaveBeenCalledTimes(1);
  });

  it("shows device account label when subjectType is device", async () => {
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "device",
      isLoggedIn: true,
      freeRemaining: 1,
      paidBalance: 0
    });
    const { getByText } = await renderPage();
    expect(getByText("设备账号")).toBeTruthy();
  });

  it("shows 已登录 label when subjectType is user", async () => {
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "user",
      isLoggedIn: true,
      freeRemaining: 1,
      paidBalance: 0
    });
    const { getByText } = await renderPage();
    expect(getByText("已登录")).toBeTruthy();
  });

  it("renders wallet transactions after load", async () => {
    (billingFlow.loadWalletTransactions as jest.Mock).mockResolvedValue([
      { txn_id: "txn_1", type: "purchase", amount: 10, created_at: "2026-06-15T10:00:00Z" }
    ]);
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "user",
      isLoggedIn: true,
      freeRemaining: 1,
      paidBalance: 10
    });

    const { findByText } = await renderPage();
    expect(await findByText("购买 +10")).toBeTruthy();
  });

  it("opens GuestLimits entry for device visitors", async () => {
    useAuthStore.setState({
      accessToken: "token",
      refreshToken: null,
      subjectType: "device",
      isLoggedIn: false,
      freeRemaining: 1,
      paidBalance: 0
    });

    const { getByText } = await renderPage();
    await act(async () => {
      fireEvent.click(getByText("游客权益说明"));
    });

    expect(useOverlayStore.getState().top()?.kind).toBe("GuestLimits");
  });
});
