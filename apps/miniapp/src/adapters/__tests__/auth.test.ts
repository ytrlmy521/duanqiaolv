import Taro from "@tarojs/taro";
import { getWechatLoginCode } from "@/adapters/auth";

jest.mock("@tarojs/taro");

describe("getWechatLoginCode", () => {
  beforeEach(() => jest.clearAllMocks());

  it("returns code from Taro.login", async () => {
    (Taro.login as jest.Mock).mockResolvedValue({ code: "wx_code_123" });
    await expect(getWechatLoginCode()).resolves.toBe("wx_code_123");
  });

  it("throws when Taro.login returns no code", async () => {
    (Taro.login as jest.Mock).mockResolvedValue({ code: "" });
    await expect(getWechatLoginCode()).rejects.toThrow("微信登录未返回 code");
  });
});
