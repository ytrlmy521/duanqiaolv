import type {
  AnonymousSession,
  AssessmentListResponse,
  AssessmentCreateResponse,
  AssessmentResubmitResponse,
  AssessmentSubmitResponse,
  AssessmentStatusResponse,
  BillingOrder,
  BillingProduct,
  DetectSlotResponse,
  ImageRegistrationResponse,
  MeResponse,
  MissingSlotsResponse,
  MockPaymentCallbackPayload,
  PaymentChannel,
  QualityCheckResponse,
  QuotaResponse,
  UploadCredential,
  WalletTransaction
} from "@/api/types";
import { http } from "@/api/http";

export const authApi = {
  anonymous: () => http.post<AnonymousSession>("/auth/anonymous"),
  me: () => http.get<MeResponse>("/me"),
  login: (wechatCode: string) =>
    http.post<{
      access_token: string;
      refresh_token: string;
      subject_type: "device" | "user";
      migrated?: boolean;
    }>("/auth/login", { channel: "wechat", wechat_code: wechatCode }),
  refresh: (refreshToken: string) =>
    http.post<{
      access_token: string;
      refresh_token: string;
      subject_type: "device" | "user";
    }>("/auth/refresh", { refresh_token: refreshToken })
};

export const quotaApi = {
  get: () => http.get<QuotaResponse>("/quota")
};

export const assessmentApi = {
  create: (mode: "full" | "partial", label?: string) =>
    http.post<AssessmentCreateResponse>("/assessments", { mode, label }),
  uploadCredential: (assessmentId: string, contentType: string) =>
    http.get<UploadCredential>(
      `/upload-credential?assessment_id=${encodeURIComponent(assessmentId)}&content_type=${encodeURIComponent(contentType)}`
    ),
  registerImage: (assessmentId: string, objectKey: string, slot: string) =>
    http.post<ImageRegistrationResponse>(`/assessments/${assessmentId}/images`, { object_key: objectKey, slot }),
  deleteImage: (assessmentId: string, imageId: string) =>
    http.del<void>(`/assessments/${assessmentId}/images/${imageId}`),
  submit: (id: string) => http.post<AssessmentSubmitResponse>(`/assessments/${id}/submit`),
  status: (id: string) => http.get<AssessmentStatusResponse>(`/assessments/${id}/status`)
};

export const reportApi = {
  get: (id: string, detail: "summary" | "full" = "summary") =>
    http.get(`/assessments/${id}/report?detail=${detail}`),
  share: (id: string) => http.post(`/assessments/${id}/report:share`)
};

export const historyApi = {
  list: (tier?: string) =>
    http.get<AssessmentListResponse>(`/assessments${tier ? `?tier=${encodeURIComponent(tier)}` : ""}`),
  stats: () => http.get("/assessments:stats"),
  rename: (id: string, label: string) => http.patch(`/assessments/${id}`, { label }),
  remove: (id: string) => http.del(`/assessments/${id}`)
};

export const completionApi = {
  missingSlots: (id: string) => http.get<MissingSlotsResponse>(`/assessments/${id}/missing-slots`),
  resubmit: (id: string) => http.post<AssessmentResubmitResponse>(`/assessments/${id}/resubmit`)
};

export const uploadApi = {
  detectSlot: (objectKey: string) => http.post<DetectSlotResponse>("/images:detect-slot", { object_key: objectKey })
};

export const imageApi = {
  qualityCheck: (imageId: string) => http.post<QualityCheckResponse>(`/images/${imageId}/quality-check`)
};

export const billingApi = {
  products: () => http.get<BillingProduct[]>("/products"),
  createOrder: (productId: string, channel: PaymentChannel) =>
    http.post<BillingOrder>("/orders", {
      product_id: productId,
      channel
    }),
  walletTransactions: () => http.get<WalletTransaction[]>("/wallet/transactions"),
  mockPaymentCallback: (
    channel: PaymentChannel,
    payload: MockPaymentCallbackPayload
  ) => http.post(`/payments/callback/${channel}`, payload)
};
