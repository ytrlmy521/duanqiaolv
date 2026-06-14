import { create } from "zustand";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  subjectType: "device" | "user" | null;
  isLoggedIn: boolean;
  freeRemaining: number;
  paidBalance: number;
  setSession: (session: { accessToken: string; refreshToken?: string | null; subjectType: "device" | "user" }) => void;
  setQuota: (quota: { freeRemaining: number; paidBalance: number }) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  refreshToken: null,
  subjectType: null,
  isLoggedIn: false,
  freeRemaining: 0,
  paidBalance: 0,
  setSession: ({ accessToken, refreshToken, subjectType }) =>
    set({
      accessToken,
      refreshToken: refreshToken ?? null,
      subjectType,
      isLoggedIn: subjectType === "user"
    }),
  setQuota: ({ freeRemaining, paidBalance }) =>
    set({
      freeRemaining,
      paidBalance
    })
}));
