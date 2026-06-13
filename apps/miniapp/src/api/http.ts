import Taro from "@tarojs/taro";
import { useAuthStore } from "@/store/authStore";

const BASE_URL = "http://localhost:4010";

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, status: number, message?: string) {
    super(message ?? code);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, data?: unknown): Promise<T> {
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
  throw new ApiError(body.code ?? "INTERNAL", response.statusCode, body.message);
}

export const http = {
  get: <T>(url: string) => request<T>("GET", url),
  post: <T>(url: string, data?: unknown) => request<T>("POST", url, data),
  patch: <T>(url: string, data?: unknown) => request<T>("PATCH", url, data),
  del: <T>(url: string) => request<T>("DELETE", url)
};
