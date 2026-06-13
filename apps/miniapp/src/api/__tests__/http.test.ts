import Taro from "@tarojs/taro";
import { http } from "@/api/http";
import { useAuthStore } from "@/store/authStore";

jest.mock("@tarojs/taro");

describe("http", () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: "at_x",
      subjectType: "device",
      isLoggedIn: false,
      freeRemaining: 0,
      paidBalance: 0
    });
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
