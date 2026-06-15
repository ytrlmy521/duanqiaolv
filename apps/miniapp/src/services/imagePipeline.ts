import type { DetectSlotResponse, QualityCheckResponse } from "@/api/types";
import { assessmentApi, imageApi, uploadApi } from "@/api/services";
import { uploadToOss } from "@/adapters/upload";
import { useAssessmentStore, type Slot } from "@/store/assessmentStore";

function inferContentType(localPath: string): string {
  const lower = localPath.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".heic")) return "image/heic";
  return "image/jpeg";
}

export interface UploadOneParams {
  assessmentId: string;
  localPath: string;
  objectKey?: string;
  slot?: Slot;
}

export interface UploadOnePendingResult {
  status: "pending";
  localPath: string;
  objectKey: string;
  detection: DetectSlotResponse;
}

export interface UploadOneRegisteredResult {
  status: "registered";
  slot: Slot;
  localPath: string;
  objectKey: string;
  imageId: string | undefined;
  quality: QualityCheckResponse;
}

export type UploadOneResult = UploadOnePendingResult | UploadOneRegisteredResult;

async function uploadSourceFile(params: UploadOneParams): Promise<string> {
  if (params.objectKey) {
    return params.objectKey;
  }

  const contentType = inferContentType(params.localPath);
  const cred = await assessmentApi.uploadCredential(params.assessmentId, contentType);
  return uploadToOss(
    {
      objectKey: cred.object_key,
      host: cred.host,
      ossAccessKeyId: cred.oss_access_key_id,
      policy: cred.policy,
      signature: cred.signature,
      contentType
    },
    params.localPath
  );
}

async function registerUploadedImage(
  assessmentId: string,
  localPath: string,
  objectKey: string,
  slot: Slot
): Promise<UploadOneRegisteredResult> {
  const registered = await assessmentApi.registerImage(assessmentId, objectKey, slot);
  const imageId = registered.image_id;
  const confirmedSlot = (registered.slot ?? slot) as Slot;
  const quality = imageId
    ? await imageApi.qualityCheck(imageId)
    : { image_id: "", passed: true, failed_checks: [] };

  useAssessmentStore.getState().setSlotImage(confirmedSlot, { objectKey, imageId });

  return {
    status: "registered",
    slot: confirmedSlot,
    localPath,
    objectKey,
    imageId,
    quality
  };
}

export async function uploadOne(params: UploadOneParams): Promise<UploadOneResult> {
  const objectKey = await uploadSourceFile(params);

  if (params.slot) {
    return registerUploadedImage(params.assessmentId, params.localPath, objectKey, params.slot);
  }

  const detection = await uploadApi.detectSlot(objectKey);
  if (detection.slot === "UNKNOWN" || detection.requires_user_confirmation) {
    return {
      status: "pending",
      localPath: params.localPath,
      objectKey,
      detection
    };
  }

  return registerUploadedImage(
    params.assessmentId,
    params.localPath,
    objectKey,
    detection.slot as Slot
  );
}
