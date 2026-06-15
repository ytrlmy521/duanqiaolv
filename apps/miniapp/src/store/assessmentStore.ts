import { create } from "zustand";

export type Slot = "OVERALL" | "CORNER" | "HARDWARE" | "SECTION" | "DRAINAGE" | "SEAL";

/** 单图位最新图片的缓存记录 */
export interface SlotImage {
  objectKey: string;
  imageId?: string;
}

interface AssessmentState {
  assessmentId: string | null;
  filledSlots: Slot[];
  /**
   * 各图位最新图片信息。
   * 同一图位重拍时直接覆盖，保留最新一张（MVP 决策）。
   */
  imagesBySlot: Partial<Record<Slot, SlotImage>>;
  setAssessment: (id: string) => void;
  addSlot: (slot: Slot) => void;
  /**
   * 更新指定图位的最新图片，并确保该图位出现在 filledSlots 中。
   *
   * 执行步骤：
   * 1. 用新 image 对象替换 imagesBySlot[slot]（不可变展开，不修改原 state）。
  * 2. 若 slot 尚不在 filledSlots 中，则追加到新数组末尾。
  * 3. 合并后写入 Zustand store，触发订阅更新。
  */
  setSlotImage: (slot: Slot, image: SlotImage) => void;
  removeSlotImage: (slot: Slot) => void;
}

export const useAssessmentStore = create<AssessmentState>((set) => ({
  assessmentId: null,
  filledSlots: [],
  imagesBySlot: {},
  setAssessment: (id) =>
    set({
      assessmentId: id,
      filledSlots: [],
      imagesBySlot: {}
    }),
  addSlot: (slot) =>
    set((state) => ({
      filledSlots: state.filledSlots.includes(slot) ? state.filledSlots : [...state.filledSlots, slot]
    })),
  setSlotImage: (slot, image) =>
    set((state) => ({
      imagesBySlot: { ...state.imagesBySlot, [slot]: image },
      filledSlots: state.filledSlots.includes(slot) ? state.filledSlots : [...state.filledSlots, slot]
    })),
  removeSlotImage: (slot) =>
    set((state) => {
      const nextImages = { ...state.imagesBySlot };
      delete nextImages[slot];
      return {
        imagesBySlot: nextImages,
        filledSlots: state.filledSlots.filter((filledSlot) => filledSlot !== slot)
      };
    })
}));
