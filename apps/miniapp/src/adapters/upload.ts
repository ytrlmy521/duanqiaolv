import Taro from "@tarojs/taro";

export interface UploadCredentialAdapter {
  objectKey: string;
  uploadUrl: string;
}

/**
 * 通过直传凭证把文件上传到 OSS。
 *
 * @param credential 直传凭证
 * @param filePath 本地文件路径
 * @returns 上传后的 object key
 */
export async function uploadToOss(credential: UploadCredentialAdapter, filePath: string): Promise<string> {
  const result = await Taro.uploadFile({
    url: credential.uploadUrl,
    filePath,
    name: "file"
  });
  if (result.statusCode < 200 || result.statusCode >= 300) {
    throw new Error("OSS 上传失败");
  }
  return credential.objectKey;
}
