import Taro from "@tarojs/taro";

export interface OssPostCredential {
  objectKey: string;
  host: string;
  ossAccessKeyId: string;
  policy: string;
  signature: string;
  contentType: string;
}

/**
 * 通过 OSS PostObject 直传文件。
 *
 * 执行步骤：
 * 1. 组装 PostObject 表单字段（key/OSSAccessKeyId/policy/Signature/Content-Type）。
 * 2. Taro.uploadFile 以 multipart/form-data POST 到 host，文件字段名 file。
 * 3. 校验状态码 2xx，返回 objectKey。
 */
export async function uploadToOss(credential: OssPostCredential, filePath: string): Promise<string> {
  const result = await Taro.uploadFile({
    url: credential.host,
    filePath,
    name: "file",
    formData: {
      key: credential.objectKey,
      OSSAccessKeyId: credential.ossAccessKeyId,
      policy: credential.policy,
      Signature: credential.signature,
      "Content-Type": credential.contentType,
      success_action_status: "200"
    }
  });
  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw new Error(`OSS 上传失败: ${result.statusCode}`);
  }
  return credential.objectKey;
}
