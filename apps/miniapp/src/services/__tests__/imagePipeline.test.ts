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
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "a.jpg", upload_url: "https://oss" });
    (uploadToOss as jest.Mock).mockResolvedValue("a.jpg");
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_1" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({ image_id: "img_1", passed: true, failed_checks: [] });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg", slot: "CORNER" });

    expect(assessmentApi.uploadCredential).toHaveBeenCalledWith("as_1", "image/jpeg");
    expect(uploadApi.detectSlot).not.toHaveBeenCalled();
    expect(imageApi.qualityCheck).toHaveBeenCalledWith("img_1");
    expect(result.slot).toBe("CORNER");
    expect(result.quality.passed).toBe(true);
    expect(useAssessmentStore.getState().filledSlots).toContain("CORNER");
  });

  it("returns non-blocking L1 quality hint when passed is false", async () => {
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "b.jpg", upload_url: "https://oss" });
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
    (assessmentApi.uploadCredential as jest.Mock).mockResolvedValue({ object_key: "c.jpg", upload_url: "https://oss" });
    (uploadToOss as jest.Mock).mockResolvedValue("c.jpg");
    (uploadApi.detectSlot as jest.Mock).mockResolvedValue({ slot: "HARDWARE" });
    (assessmentApi.registerImage as jest.Mock).mockResolvedValue({ image_id: "img_3" });
    (imageApi.qualityCheck as jest.Mock).mockResolvedValue({ image_id: "img_3", passed: true, failed_checks: [] });

    const result = await uploadOne({ assessmentId: "as_1", localPath: "tmp.jpg" });

    expect(uploadApi.detectSlot).toHaveBeenCalledWith("c.jpg");
    expect(result.slot).toBe("HARDWARE");
  });
});
