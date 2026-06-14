import Taro from "@tarojs/taro";
import { uploadToOss } from "@/adapters/upload";

describe("uploadToOss (PostObject)", () => {
  beforeEach(() => jest.clearAllMocks());

  it("posts multipart form-data to host and returns object_key", async () => {
    (Taro.uploadFile as jest.Mock).mockResolvedValue({ statusCode: 204 });
    const credential = {
      objectKey: "images/2026/06/15/a-1.jpg",
      host: "https://bucket.oss-cn-shanghai.aliyuncs.com",
      ossAccessKeyId: "AK",
      policy: "POLICY_B64",
      signature: "SIG",
      contentType: "image/jpeg"
    };
    const key = await uploadToOss(credential, "/tmp/a.jpg");
    expect(key).toBe("images/2026/06/15/a-1.jpg");
    const call = (Taro.uploadFile as jest.Mock).mock.calls[0][0];
    expect(call.url).toBe(credential.host);
    expect(call.filePath).toBe("/tmp/a.jpg");
    expect(call.name).toBe("file");
    expect(call.formData).toMatchObject({
      key: credential.objectKey,
      OSSAccessKeyId: "AK",
      policy: "POLICY_B64",
      Signature: "SIG",
      "Content-Type": "image/jpeg",
      success_action_status: "200"
    });
  });

  it("throws on non-2xx", async () => {
    (Taro.uploadFile as jest.Mock).mockResolvedValue({ statusCode: 403 });
    await expect(
      uploadToOss(
        { objectKey: "k", host: "https://h", ossAccessKeyId: "AK", policy: "P", signature: "S", contentType: "image/jpeg" },
        "/tmp/a.jpg"
      )
    ).rejects.toThrow();
  });
});
