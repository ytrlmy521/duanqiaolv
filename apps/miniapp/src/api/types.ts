export interface AnonymousSession {
  access_token: string;
  subject_type: "device" | "user";
}

export interface RecentAssessmentSummary {
  assessment_id: string;
  label: string;
  tier: "卓越" | "良好" | "一般" | "较差";
  score: number;
  date: string;
  imgs: number;
}

export interface MeResponse {
  subject_type: "device" | "user";
  device_user_id?: string;
  user_id?: string;
  recent_assessments?: RecentAssessmentSummary[];
}

export interface QuotaResponse {
  free_remaining: number;
  paid_balance: number;
}

export interface AssessmentCreateResponse {
  assessment_id: string;
  state: string;
}

export interface AssessmentStatusDimension {
  dimension?: string;
  label: string;
  phase: string;
}

export interface AssessmentStatusResponse {
  assessment_id?: string;
  state: string;
  current_stage?: string;
  progress?: number;
  eta_seconds?: number;
  next_poll_ms?: number;
  result_ready?: boolean;
  retryable?: boolean;
  dimensions?: AssessmentStatusDimension[];
}

export interface UploadCredential {
  object_key: string;
  host: string;
  oss_access_key_id: string;
  policy: string;
  signature: string;
  expires_at: string;
  max_size_bytes: number;
  allowed_content_types: string[];
}

export interface AssessmentListItem {
  assessment_id: string;
  label: string;
  report_type: "full" | "partial" | "unauthentic";
  date: string;
  imgs: number;
  tier?: string;
  score?: number;
}

export interface AssessmentListResponse {
  items: AssessmentListItem[];
}

export interface DetectSlotAlternative {
  slot: string;
  confidence: number;
}

export interface DetectSlotResponse {
  slot: string;
  confidence: number;
  requires_user_confirmation: boolean;
  alternatives?: DetectSlotAlternative[];
}

export interface ImageRegistrationResponse {
  image_id: string;
  slot: string | null;
  upload_status?: string;
  quality_status?: string;
  detect_slot_status?: string | null;
  selected_for_measurement?: boolean;
}

export interface QualityCheckResponse {
  image_id: string;
  passed: boolean;
  hint?: string;
  failed_checks?: string[];
}

export interface MissingSlotsResponse {
  missing_slots: string[];
  unlock_dimensions: string[];
  required_for_overall: string[];
}

export interface AssessmentSubmitResponse {
  assessment_id?: string;
  state: string;
  charged?: boolean;
}

export interface AssessmentResubmitResponse {
  assessment_id: string;
  report_version: number;
  state: string;
  newly_unlocked_dimensions: string[];
  charged: boolean;
}

export type PaymentChannel = "wechat" | "apple" | "alipay";

export interface BillingProduct {
  product_id: string;
  title: string;
  credits: number;
  amount_fen: number;
}

export interface BillingOrder {
  order_id: string;
  product_id: string;
  channel: PaymentChannel;
  amount_fen: number;
  status: "created" | "paid" | "refunded";
  credits: number;
  pay_params: Record<string, unknown> | { params: Record<string, unknown> };
}

export interface WalletTransaction {
  txn_id: string;
  type: "consume" | "purchase" | "refund" | "reserve" | "release";
  amount: number;
  ref_assessment?: string | null;
  created_at: string;
}

export interface MockPaymentCallbackPayload {
  out_trade_no: string;
  success: boolean;
}
