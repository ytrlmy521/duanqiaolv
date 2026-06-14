import { render, act, fireEvent } from "@testing-library/react";
import Taro from "@tarojs/taro";
import LoginPage from "../index";
import { authApi } from "@/api/services";
import * as authAdapter from "@/adapters/auth";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";
import * as nav from "@/utils/navigation";

jest.mock("@tarojs/taro");
jest.mock("@/api/services", () => ({
  authApi: {
    login: jest.fn()
  }
}));
jest.mock("@/adapters/auth");
jest.mock("@/utils/navigation");

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({
    accessToken: null,
    refreshToken: null,
    subjectType: null,
    isLoggedIn: false,
    freeRemaining: 0,
    paidBalance: 0
  });
  useOverlayStore.setState({ stack: [] });
});

describe("LoginPage", () => {
  it("shows toast when login clicked without agreement", async () => {
    const { getByText } = render(<LoginPage />);
    await act(async () => {
      fireEvent.click(getByText("微信一键登录"));
    });
    expect(Taro.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: "请先同意用户协议" })
    );
    expect(authAdapter.getWechatLoginCode).not.toHaveBeenCalled();
  });

  it("calls login and setSession on success", async () => {
    (authAdapter.getWechatLoginCode as jest.Mock).mockResolvedValue("wx_code_abc");
    (authApi.login as jest.Mock).mockResolvedValue({
      access_token: "at_new",
      refresh_token: "rt_new",
      subject_type: "user",
      migrated: false
    });

    const { getByText } = render(<LoginPage />);
    // 勾选协议
    fireEvent.click(
      getByText("我已阅读并同意《用户协议》和《隐私政策》").parentElement!.firstChild as Element
    );
    await act(async () => {
      fireEvent.click(getByText("微信一键登录"));
    });

    expect(authAdapter.getWechatLoginCode).toHaveBeenCalled();
    expect(authApi.login).toHaveBeenCalledWith("wx_code_abc");
    expect(useAuthStore.getState().accessToken).toBe("at_new");
    expect(nav.goBack).toHaveBeenCalled();
  });

  it("opens DataMigration overlay when migrated is true", async () => {
    (authAdapter.getWechatLoginCode as jest.Mock).mockResolvedValue("wx_code_xyz");
    (authApi.login as jest.Mock).mockResolvedValue({
      access_token: "at",
      refresh_token: "rt",
      subject_type: "user",
      migrated: true
    });

    const { getByText } = render(<LoginPage />);
    fireEvent.click(
      getByText("我已阅读并同意《用户协议》和《隐私政策》").parentElement!.firstChild as Element
    );
    await act(async () => {
      fireEvent.click(getByText("微信一键登录"));
    });

    expect(useOverlayStore.getState().stack[0]?.kind).toBe("DataMigration");
  });
});
