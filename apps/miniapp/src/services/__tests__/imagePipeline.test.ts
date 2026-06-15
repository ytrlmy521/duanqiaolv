import { uploadOne } from "@/services/imagePipeline";
import { assessmentApi, imageApi, uploadApi } from "@/api/services";
import { uploadToOss } from "@/adapters/upload";
import { useAssessmentStore } from "@/store/assessmentStore";

jest.mock("@/api/services");
jest.mock("@/adapters/upload");

describe("imagePipeline", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAssessmentStore.getState().setAssessment("as_1");
  });

  it("uploads known slot without detectSlot and runs L1 quality after register", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "a.jpg", host: "https://oss", oss_access_key_id: "AK", policy: "P", signature: "S", expires_at: "2026-06-15T12:00:00.000Z", max_size_bytes: 10485760, allowed_content_types: ["image/jpeg"] });
    (uploadToOss as jest.Mock).mockResolvedValue("a.jpg");
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_1" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({ image_id: "img_1", passed: true, failed_checks: [] });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg", slot: "CORNER" });

    expect(result.status).toBe("registered");
    if (result.status !== "registered") {
      throw new Error("expected registered result");
    }
    expect(assessmentApi.uploadCredential).toHaveBeenCalledWith("as_1", "image/jpeg");
    expect(uploadApi.detectSlot).not.toHaveBeenCalled();
    expect(imageApi.qualityCheck).toHaveBeenCalledWith("img_1");
    expect(result.slot).toBe("CORNER");
    expect(result.quality.passed).toBe(true);
    expect(useAssessmentStore.getState().filledSlots).toContain("CORNER");
  });

  it("returns non-blocking L1 quality hint when passed is false", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "b.jpg", host: "https://oss", oss_access_key_id: "AK", policy: "P", signature: "S", expires_at: "2026-06-15T12:00:00.000Z", max_size_bytes: 10485760, allowed_content_types: ["image/jpeg"] });
    (uploadToOss as jest.Mock).mockResolvedValue("b.jpg");
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_2" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({
      image_id: "img_2", passed: false, hint: "光线偏暗, 可重拍提升识别稳定性", failed_checks: ["LOW_LIGHT"]
    });

    await expect(uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg", slot: "CORNER" })).resolves.toMatchObject({
      quality: { passed: false, hint: "光线偏暗, 可重拍提升识别稳定性" }
    });
  });

  it("detects slot when slot is not provided", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "c.jpg", host: "https://oss", oss_access_key_id: "AK", policy: "P", signature: "S", expires_at: "2026-06-15T12:00:00.000Z", max_size_bytes: 10485760, allowed_content_types: ["image/jpeg"] });
    (uploadToOss as jest.Mock).mockResolvedValue("c.jpg");
    (uploadApi.detectSlot as jest.Mock).mockResolvedValue({ slot: "HARDWARE" });
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_3" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({ image_id: "img_3", passed: true, failed_checks: [] });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg" });

    expect(result.status).toBe("registered");
    if (result.status !== "registered") {
      throw new Error("expected registered result");
    }
    expect(uploadApi.detectSlot).toHaveBeenCalledWith("c.jpg");
    expect(result.slot).toBe("HARDWARE");
  });

  it("returns pending result for UNKNOWN slot and does not register or write store", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "d.jpg", host: "https://oss", oss_access_key_id: "AK", policy: "P", signature: "S", expires_at: "2026-06-15T12:00:00.000Z", max_size_bytes: 10485760, allowed_content_types: ["image/jpeg"] });
    (uploadToOss as jest.Mock).mockResolvedValue("d.jpg");
    (uploadApi.detectSlot as jest.Mock).mockResolvedValue({
      slot: "UNKNOWN",
      confidence: 0.41,
      requires_user_confirmation: true
    });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg" });

    expect(result).toMatchObject({
      status: "pending",
      objectKey: "d.jpg",
      detection: {
        slot: "UNKNOWN",
        requires_user_confirmation: true
      }
    });
    expect(assessmentApi.registerImage).not.toHaveBeenCalled();
    expect(imageApi.qualityCheck).not.toHaveBeenCalled();
    expect(useAssessmentStore.getState().filledSlots).toEqual([]);
  });

  it("registers after manual slot confirmation and writes store", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "e.jpg", host: "https://oss", oss_access_key_id: "AK", policy: "P", signature: "S", expires_at: "2026-06-15T12:00:00.000Z", max_size_bytes: 10485760, allowed_content_types: ["image/jpeg"] });
    (uploadToOss as jest.Mock).mockResolvedValue("e.jpg");
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_5", slot: "SEAL" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({ image_id: "img_5", passed: true, failed_checks: [] });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg", slot: "SEAL" });

    expect(result.status).toBe("registered");
    expect(result).toMatchObject({
      status: "registered",
      slot: "SEAL",
      imageId: "img_5"
    });
    expect(useAssessmentStore.getState().imagesBySlot.SEAL).toMatchObject({
      objectKey: "e.jpg",
      imageId: "img_5"
    });
  });
});
