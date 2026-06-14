import { View, Text } from "@tarojs/components";
import { overlayRegistry } from "@/components/overlayRegistry";
import { useOverlayStore } from "@/store/overlayStore";
import "./index.scss";

/**
 * 全局弹层宿主（OverlayHost）：渲染栈顶弹层并提供保底关闭入口。
 *
 * 执行步骤：
 * 1. 从 overlayStore 读取栈顶条目（top()），若栈为空则返回 null，不渲染任何内容；
 * 2. 从 overlayRegistry 查找对应的适配器组件，将 store.close 作为 close prop 注入，
 *    同时展开 entry.props 让调用方的业务参数透传给底层组件；
 * 3. 根据 entry.dismissible（默认 true）决定是否渲染浮动 ✕ 关闭按钮——
 *    dismissible=false 时（如 NewVersionAlert 强制升级）隐藏 ✕，用户只能通过
 *    组件自身的业务按钮退出；Sheet 组件的遮罩层没有点击关闭逻辑，故 ✕ 是真实出口。
 *
 * 注意：宿主 wrapper（.overlay-host）不添加任何遮罩/背景，避免与 Sheet 的半透明
 * 遮罩叠加出现双层变暗效果，也避免阻挡全屏态组件的交互区域。
 *
 * @param props 无需外部 props，所有状态均来自 useOverlayStore。
 */
export function OverlayHost() {
  const stack = useOverlayStore((state) => state.stack);
  const close = useOverlayStore((state) => state.close);
  const entry = stack.length > 0 ? stack[stack.length - 1] : undefined;

  if (!entry) return null;

  const Component = overlayRegistry[entry.kind];
  const dismissible = entry.dismissible !== false;

  return (
    <View className="overlay-host">
      <Component close={close} {...(entry.props ?? {})} />
      {dismissible ? (
        <View
          className="overlay-host__close"
          data-testid="overlay-close"
          onClick={close}
        >
          <Text className="overlay-host__close-x">✕</Text>
        </View>
      ) : null}
    </View>
  );
}
