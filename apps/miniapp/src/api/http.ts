import Taro from "@tarojs/taro";
import { useAuthStore } from "@/store/authStore";
import { useOverlayStore } from "@/store/overlayStore";

// 构建期由 config/index.js defineConstants 注入；缺省指向开发机局域网 IP
// （真机与电脑同网段可达 Prism Mock）。需切换用 TARO_APP_API_BASE 覆盖。
const BASE_URL = process.env.TARO_APP_API_BASE || "http://10.0.63.34:8880";

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, status: number, message?: string) {
    super(message ?? code);
    this.code = code;
    this.status = status;
  }
}

/**
 * 把可无上下文处理的错误码直接映射到全局弹窗；其余交由调用方按页面上下文处理。
 *
 * 执行步骤：
 * 1. 检查 HTTP 状态码：401 → LoginSheet（无需区分 LOGIN_REQUIRED / TOKEN_EXPIRED，MVP 统一降级登录）；
 * 2. 检查 4xx 业务码：402 QUOTA_EXCEEDED → QuotaExhausted；
 *    429 CONCURRENT_LIMIT_EXCEEDED / RATE_LIMITED → RateLimited；
 *    429 UPLOAD_LIMIT_EXCEEDED → UploadFail；
 * 3. 检查 5xx：status >= 500 → ServiceDown；其余（如 422 QUALITY_REJECTED、SMS_RATE_LIMITED）不触发弹层，
 *    由页面按业务上下文自行处理。
 */
function openGlobalOverlay(error: ApiError): void {
  const overlay = useOverlayStore.getState();
  if (error.status === 401) overlay.open("LoginSheet");
  else if (error.status === 402 && error.code === "QUOTA_EXCEEDED") overlay.open("QuotaExhausted");
  else if (error.status === 429 && (error.code === "CONCURRENT_LIMIT_EXCEEDED" || error.code === "RATE_LIMITED")) overlay.open("RateLimited");
  else if (error.status === 429 && error.code === "UPLOAD_LIMIT_EXCEEDED") overlay.open("UploadFail");
  else if (error.status >= 500) overlay.open("ServiceDown");
}

async function request<T>(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, data?: unknown, _isRetry = false): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const response = await Taro.request({
    url: `${BASE_URL}${url}`,
    method,
    data,
    header: {
      "content-type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
  });

  if (response.statusCode >= 200 && response.statusCode < 300) {
    return response.data as T;
  }

  const body = (response.data ?? {}) as { code?: string; message?: string };
  const error = new ApiError(body.code ?? "INTERNAL", response.statusCode, body.message);

  // 静默续期：仅在 401 TOKEN_EXPIRED 且非重试请求时尝试刷新
  if (error.status === 401 && error.code === "TOKEN_EXPIRED" && !_isRetry) {
    const { refreshToken, setSession } = useAuthStore.getState();
    if (refreshToken) {
      try {
        const refreshResp = await Taro.request({
          url: `${BASE_URL}/auth/refresh`,
          method: "POST",
          header: { "content-type": "application/json" },
          data: { refresh_token: refreshToken }
        });
        if (refreshResp.statusCode >= 200 && refreshResp.statusCode < 300) {
          const tp = refreshResp.data as { access_token: string; refresh_token: string; subject_type: "device" | "user" };
          setSession({
            accessToken: tp.access_token,
            refreshToken: tp.refresh_token,
            subjectType: tp.subject_type
          });
          // 重放原请求一次，标记为 isRetry 防止无限循环
          return request<T>(method, url, data, true);
        }
      } catch (_) {
        // refresh 请求本身失败，降级走 LoginSheet
      }
    }
  }

  openGlobalOverlay(error);
  throw error;
}

export const http = {
  get: <T>(url: string) => request<T>("GET", url),
  post: <T>(url: string, data?: unknown) => request<T>("POST", url, data),
  patch: <T>(url: string, data?: unknown) => request<T>("PATCH", url, data),
  del: <T>(url: string) => request<T>("DELETE", url)
};
