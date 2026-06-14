import { useState } from "react";
import { View, Text, Camera } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { Svg } from "@/components/Svg";
import { StatusBar } from "@/components/StatusBar";
import { closeX, bell, flipCamera, album, warning, check, viewfinderFrame, faintWindow } from "@/components/icons";
import { C } from "@/styles/palette";
import { camera } from "@/adapters/camera";
import { goBack } from "@/utils/navigation";
import { uploadOne } from "@/services/imagePipeline";
import { useAssessmentStore } from "@/store/assessmentStore";
import { useOverlayStore } from "@/store/overlayStore";
import { ApiError } from "@/api/http";
import type { Slot } from "@/store/assessmentStore";
import "./index.scss";

const SLOT_DISPLAY: Record<string, string> = {
  OVERALL: "整窗正面",
  CORNER: "拼角特写",
  HARDWARE: "执手五金",
  SECTION: "型材断面",
  DRAINAGE: "排水区域",
  SEAL: "胶条转角"
};

/**
 * 拍摄页（设计稿 Screen3）：深色取景界面，非阻塞质量提示。
 *
 * 还原要点：顶栏（关闭 / 居中标题+进度 / 提醒铃）、azure 四角取景框、
 * 中央对齐引导、已拍缩略图条、底部相册·快门·翻转三键。质量提示仅在有
 * 提示文案时浮现，且绝不禁用快门（非阻塞）。L1 质量不合格 → 更新页面
 * 内非阻塞提示；L2 质量拒绝（QUALITY_REJECTED 422）由 collect 页处理。
 *
 * 执行步骤：
 * 1. 读取路由参数 slot（可选），从 assessmentStore 读取 assessmentId。
 * 2. 快门点击 → camera.takePhoto → uploadOne → 若 passed:false 更新 hint 文案；
 *    任何非质量错误 → 打开 UploadFail 弹层。
 * 3. 相册按钮 → camera.chooseFromAlbum → 循环 uploadOne，同上错误处理。
 * 4. 关闭按钮 → Taro.navigateBack()。
 * 5. 翻转按钮 → 本地 facing 状态切换（camera 组件 devicePosition 消费）。
 *
 * @param initialHint 质量提示文案初始值；为空则不显示提示条。
 */
export default function Capture({ initialHint = "" }: { initialHint?: string }) {
  // 路由参数：slot 从 URL query 读取（collect → capture 跳转时携带）
  const routeSlot = Taro.getCurrentInstance().router?.params?.slot as Slot | undefined;

  const assessmentId = useAssessmentStore((state) => state.assessmentId);
  const filledCount = useAssessmentStore((state) => state.filledSlots.length);

  // 由路由 slot 推导顶栏标题与进度副标
  const slotTitle = SLOT_DISPLAY[routeSlot ?? ""] ?? "拍摄";
  const slotSub = `${routeSlot ?? ""} · 已采集 ${filledCount}`;

  // 内部 hint 状态：由 initialHint prop 初始化，上传后可更新
  const [hint, setHint] = useState<string>(initialHint);
  // facing 绑定到 <Camera devicePosition>，由 onFlip 切换前后摄像头
  const [facing, setFacing] = useState<"back" | "front">("back");

  /** 单次上传流程：拍摄/相册 → uploadOne → 处理质量结果 */
  async function handleUpload(localPath: string): Promise<void> {
    try {
      const res = await uploadOne({
        assessmentId: assessmentId ?? "",
        localPath,
        slot: routeSlot
      });
      if (!res.quality.passed) {
        setHint(res.quality.hint ?? "照片质量不足，建议重拍");
      }
    } catch (err) {
      // ApiError 已由 http.ts 拦截器打开全局弹层，此处不重复打开 UploadFail
      if (!(err instanceof ApiError)) {
        useOverlayStore.getState().open("UploadFail");
      }
    }
  }

  /** 快门：拍照后上传；整条链路包裹在 try/catch，任何异常打开 UploadFail */
  const onShutter = async (): Promise<void> => {
    try {
      const ctx = camera.context();
      const path = await camera.takePhoto(ctx);
      await handleUpload(path);
    } catch (err) {
      // camera 操作（takePhoto/context）不会抛出 ApiError，可直接打开 UploadFail
      if (!(err instanceof ApiError)) {
        useOverlayStore.getState().open("UploadFail");
      }
    }
  };

  /**
   * 相册：批量选图后逐张上传；整条链路包裹在 try/catch，任何异常打开 UploadFail。
   * 注意：用户在相册取消选图时也会走到 catch，MVP 阶段暂不区分"取消"与"真实错误"，
   * 均弹 UploadFail；真机 cancel-vs-error 的细化处理待后续迭代。
   */
  const onAlbum = async (): Promise<void> => {
    try {
      const paths = await camera.chooseFromAlbum();
      for (const p of paths) {
        await handleUpload(p);
      }
    } catch (err) {
      // camera 操作（chooseFromAlbum）不会抛出 ApiError，可直接打开 UploadFail
      if (!(err instanceof ApiError)) {
        useOverlayStore.getState().open("UploadFail");
      }
    }
  };

  /** 关闭：安全返回上一页（栈底回退首页） */
  const onClose = (): void => {
    goBack();
  };

  /** 翻转：切换前后摄像头状态（供 Camera 组件 devicePosition 消费） */
  const onFlip = (): void => {
    setFacing((prev) => (prev === "back" ? "front" : "back"));
  };

  /** 相机错误（未授权 / 设备不可用）：非阻塞提示，不禁用界面 */
  const onCameraError = (): void => {
    setHint("无法打开相机，请在右上角菜单授予相机权限后重试");
  };

  return (
    <View className="capture">
      <StatusBar light />

      <View className="capture__top">
        <View className="capture__top-btn" data-testid="close-btn" onClick={onClose}>
          <Svg src={closeX("#fff")} width={22} height={22} />
        </View>
        <View className="capture__top-center">
          <Text className="capture__top-title">{slotTitle}</Text>
          <Text className="mono capture__top-sub">{slotSub}</Text>
        </View>
        <View className="capture__top-btn">
          <Svg src={bell("#fff")} width={22} height={22} />
        </View>
      </View>

      {hint ? (
        <View className="capture__toast">
          <Svg src={warning("#fff")} width={15} height={15} />
          <Text className="capture__toast-text">{hint}</Text>
        </View>
      ) : null}

      <View className="capture__frame">
        <Camera
          className="capture__camera"
          devicePosition={facing}
          flash="off"
          onError={onCameraError}
        />
        <Svg src={faintWindow()} width={200} height={200} className="capture__frame-window" />
        <Svg src={viewfinderFrame(C.accent)} width={220} height={240} className="capture__frame-marks" />
        <View className="capture__frame-guide">
          <View className="capture__frame-dot" />
          <Text className="capture__frame-guide-text">将 45° 拼角对准取景框</Text>
        </View>
      </View>

      <View className="capture__strip">
        {[1, 2].map((i) => (
          <View className="capture__thumb" key={i}>
            <View className="capture__thumb-check">
              <Svg src={check("#fff")} width={9} height={7} />
            </View>
          </View>
        ))}
        <View className="capture__thumb capture__thumb--more">
          <Text className="mono capture__thumb-more-text">+4</Text>
        </View>
      </View>

      <View className="capture__controls">
        <View className="capture__album" onClick={() => void onAlbum()}>
          <Svg src={album("#fff")} width={20} height={20} />
        </View>
        <View className="capture__shutter" data-testid="shutter" onClick={() => void onShutter()}>
          <View className="capture__shutter-core" />
        </View>
        <View className="capture__flip" onClick={onFlip}>
          <Svg src={flipCamera("#fff")} width={22} height={22} />
        </View>
      </View>

      <Text className="mono capture__hint">左下角可从相册批量上传</Text>
    </View>
  );
}
