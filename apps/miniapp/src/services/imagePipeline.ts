import { assessmentApi, imageApi, uploadApi } from "@/api/services";
import { uploadToOss } from "@/adapters/upload";
import { useAssessmentStore, type Slot } from "@/store/assessmentStore";

/** 由本地文件扩展名推断 content_type（契约允许 jpeg/png/heic，缺省 jpeg）。 */
function inferContentType(localPath: string): string {
  const lower = localPath.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".heic")) return "image/heic";
  return "image/jpeg";
}

/** uploadOne 的入参 */
export interface UploadOneParams {
  assessmentId: string;
  localPath: string;
  /** 已知图位；缺省时由 VLM 自动识别 */
  slot?: Slot;
}

/** uploadOne 的返回值 */
export interface UploadOneResult {
  slot: Slot;
  objectKey: string;
  imageId: string | undefined;
  quality: {
    image_id: string;
    passed: boolean;
    hint?: string;
    failed_checks?: string[];
  };
}

/**
 * 单张图片上传流水线：OSS 直传 → 槽位识别（按需）→ 注册 → L1 质检。
 *
 * 执行步骤：
 * 1. 按 assessmentId 与推断的 content_type 调用 uploadCredential 获取 OSS 直传凭证，
 *    再通过 uploadToOss 将文件上传至 OSS，返回 objectKey。
 * 2. 若调用方未传入 slot，则调用 detectSlot 让 VLM 自动识别图位；否则直接使用传入值，不发请求。
 * 3. 调用 registerImage 将 objectKey 与 slot 绑定到评测记录，后端返回含 image_id 的 ImageRegistration 对象。
 * 4. 使用 image_id 调用 imageApi.qualityCheck 执行 L1 质检；质检失败（passed: false）属非阻断性结果，
 *    uploadOne 仍 resolve，由调用方决定是否提示用户重拍。
 * 5. 调用 setSlotImage 将图位最新图片写入 store，同时确保 filledSlots 包含该 slot。
 *
 * @param params - 评测 ID、本地文件路径、可选图位
 * @returns 解析后的图位、objectKey、imageId 与 L1 质检结果
 */
export async function uploadOne({ assessmentId, localPath, slot }: UploadOneParams): Promise<UploadOneResult> {
  // 步骤 1: 获取凭证并上传至 OSS（契约要求带 assessment_id 与 content_type）
  const cred = await assessmentApi.uploadCredential(
    assessmentId,
    inferContentType(localPath)
  );
  const objectKey = await uploadToOss(
    {
      objectKey: cred.object_key,
      host: cred.host,
      ossAccessKeyId: cred.oss_access_key_id,
      policy: cred.policy,
      signature: cred.signature,
      contentType: inferContentType(localPath)
    },
    localPath
  );

  // 步骤 2: 按需识别图位
  const resolvedSlot = slot ?? ((await uploadApi.detectSlot(objectKey)) as { slot: Slot }).slot;

  // 步骤 3: 注册图片（必须在质检之前）
  const registered = (await assessmentApi.registerImage(assessmentId, objectKey, resolvedSlot)) as { image_id?: string };
  const imageId = registered.image_id;

  // 步骤 4: L1 质检（非阻断，passed:false 时仍 resolve）
  const quality = imageId
    ? ((await imageApi.qualityCheck(imageId)) as { image_id: string; passed: boolean; hint?: string; failed_checks?: string[] })
    : { image_id: "", passed: true, failed_checks: [] };

  // 步骤 5: 写入 store
  useAssessmentStore.getState().setSlotImage(resolvedSlot, { objectKey, imageId });

  return { slot: resolvedSlot, objectKey, imageId, quality };
}
