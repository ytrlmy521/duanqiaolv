import Taro from "@tarojs/taro";
import { http, ApiError } from "@/api/http";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";

jest.mock("@tarojs/taro");

describe("http", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: "at_x",
      refreshToken: null,
      subjectType: "device",
      isLoggedIn: false,
      freeRemaining: 0,
      paidBalance: 0
    });
    useOverlayStore.setState({ stack: [] });
    (Taro.request as jest.Mock).mockReset();
  });

  it("injects bearer token and returns data on 200", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 200, data: { ok: true } });
    const data = await http.get<{ ok: boolean }>("/quota");
    expect((Taro.request as jest.Mock).mock.calls[0][0].header.Authorization).toBe("Bearer at_x");
    expect(data.ok).toBe(true);
  });

  it("throws ApiError with code on 4xx", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({ statusCode: 402, data: { code: "QUOTA_EXCEEDED" } });
    await expect(http.get("/quota")).rejects.toMatchObject({ code: "QUOTA_EXCEEDED", status: 402 });
  });
});

describe("http overlay mapping", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useOverlayStore.setState({ stack: [] });
  });

  it("opens LoginSheet for 401 and still throws", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 401,
      data: { code: "LOGIN_REQUIRED", message: "need login" }
    });
    await expect(http.get("/quota")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("LoginSheet");
  });

  it("opens QuotaExhausted for 402 QUOTA_EXCEEDED", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 402,
      data: { code: "QUOTA_EXCEEDED", message: "no quota" }
    });
    await expect(http.post("/assessments")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("QuotaExhausted");
  });

  it("opens ServiceDown for 500", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 500,
      data: { code: "INTERNAL", message: "boom" }
    });
    await expect(http.get("/quota")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("ServiceDown");
  });

  it("keeps QUALITY_REJECTED manual (no overlay)", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 422,
      data: { code: "QUALITY_REJECTED", message: "bad image", reshoot_hint: { slot: "CORNER" } }
    });
    await expect(http.post("/assessments/as_1/submit")).rejects.toMatchObject({ code: "QUALITY_REJECTED" });
    expect(useOverlayStore.getState().stack).toEqual([]);
  });

  it("keeps SMS_RATE_LIMITED manual (no overlay)", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 429,
      data: { code: "SMS_RATE_LIMITED", message: "slow down" }
    });
    await expect(http.post("/auth/sms")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().stack).toEqual([]);
  });

  it("opens RateLimited for 429 CONCURRENT_LIMIT_EXCEEDED", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 429,
      data: { code: "CONCURRENT_LIMIT_EXCEEDED", message: "too many" }
    });
    await expect(http.post("/assessments")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("RateLimited");
  });

  it("opens UploadFail for 429 UPLOAD_LIMIT_EXCEEDED", async () => {
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 429,
      data: { code: "UPLOAD_LIMIT_EXCEEDED", message: "upload limit" }
    });
    await expect(http.post("/assessments")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("UploadFail");
  });
});

describe("http silent token refresh", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      accessToken: "expired_at",
      refreshToken: "rt_valid",
      subjectType: "device",
      isLoggedIn: false,
      freeRemaining: 0,
      paidBalance: 0
    });
    useOverlayStore.setState({ stack: [] });
  });

  it("silently refreshes on 401 TOKEN_EXPIRED and replays request", async () => {
    (Taro.request as jest.Mock)
      // 第 1 次：原始请求返回 401 TOKEN_EXPIRED
      .mockResolvedValueOnce({ statusCode: 401, data: { code: "TOKEN_EXPIRED", message: "expired" } })
      // 第 2 次：/auth/refresh 成功
      .mockResolvedValueOnce({
        statusCode: 200,
        data: { access_token: "new_at", refresh_token: "new_rt", subject_type: "device" }
      })
      // 第 3 次：重放原请求成功
      .mockResolvedValueOnce({ statusCode: 200, data: { ok: true } });

    const data = await http.get<{ ok: boolean }>("/quota");
    expect(data.ok).toBe(true);
    // store 中应更新为新 token
    expect(useAuthStore.getState().accessToken).toBe("new_at");
    expect(useAuthStore.getState().refreshToken).toBe("new_rt");
    // 未弹出 LoginSheet
    expect(useOverlayStore.getState().stack).toEqual([]);
  });

  it("opens LoginSheet when TOKEN_EXPIRED but no refreshToken", async () => {
    useAuthStore.setState({ refreshToken: null });
    (Taro.request as jest.Mock).mockResolvedValue({
      statusCode: 401,
      data: { code: "TOKEN_EXPIRED", message: "expired" }
    });
    await expect(http.get("/quota")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("LoginSheet");
  });

  it("opens LoginSheet when TOKEN_EXPIRED and refresh itself fails", async () => {
    (Taro.request as jest.Mock)
      .mockResolvedValueOnce({ statusCode: 401, data: { code: "TOKEN_EXPIRED", message: "expired" } })
      .mockRejectedValueOnce(new Error("network error"));

    await expect(http.get("/quota")).rejects.toBeInstanceOf(ApiError);
    expect(useOverlayStore.getState().top()?.kind).toBe("LoginSheet");
  });
});
