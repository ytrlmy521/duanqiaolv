export interface AnonymousSession {
  access_token: string;
  subject_type: "device" | "user";
}

export interface MeResponse {
  subject_type: "device" | "user";
  device_user_id?: string;
  user_id?: string;
  recent_assessments?: AssessmentListItem[];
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
  label: string;
  phase: string;
}

export interface AssessmentStatusResponse {
  state: string;
  progress?: number;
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
