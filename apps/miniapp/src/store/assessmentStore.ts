import { create } from "zustand";

export type Slot = "OVERALL" | "CORNER" | "HARDWARE" | "SECTION" | "DRAINAGE" | "SEAL";

interface AssessmentState {
  assessmentId: string | null;
  filledSlots: Slot[];
  setAssessment: (id: string) => void;
  addSlot: (slot: Slot) => void;
}

export const useAssessmentStore = create<AssessmentState>((set) => ({
  assessmentId: null,
  filledSlots: [],
  setAssessment: (id) =>
    set({
      assessmentId: id,
      filledSlots: []
    }),
  addSlot: (slot) =>
    set((state) => ({
      filledSlots: state.filledSlots.includes(slot) ? state.filledSlots : [...state.filledSlots, slot]
    }))
}));
