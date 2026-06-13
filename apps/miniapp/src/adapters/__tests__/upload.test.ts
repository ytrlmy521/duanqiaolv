import Taro from "@tarojs/taro";
import { uploadToOss } from "@/adapters/upload";

jest.mock("@tarojs/taro");

it("uploads file to credential url and returns object_key", async () => {
  (Taro.uploadFile as jest.Mock).mockResolvedValue({ statusCode: 200 });
  const key = await uploadToOss({ objectKey: "as_1/x.jpg", uploadUrl: "https://oss/put" }, "/tmp/a.jpg");
  expect(Taro.uploadFile).toHaveBeenCalled();
  expect(key).toBe("as_1/x.jpg");
});
