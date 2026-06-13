import { create } from "zustand";

interface AuthState {
  accessToken: string | null;
  subjectType: "device" | "user" | null;
  isLoggedIn: boolean;
  freeRemaining: number;
  paidBalance: number;
  setSession: (session: { accessToken: string; subjectType: "device" | "user" }) => void;
  setQuota: (quota: { freeRemaining: number; paidBalance: number }) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  subjectType: null,
  isLoggedIn: false,
  freeRemaining: 0,
  paidBalance: 0,
  setSession: ({ accessToken, subjectType }) =>
    set({
      accessToken,
      subjectType,
      isLoggedIn: subjectType === "user"
    }),
  setQuota: ({ freeRemaining, paidBalance }) =>
    set({
      freeRemaining,
      paidBalance
    })
}));
