import { Modal, type ModalProps } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

// Android Modals have their own native window, outside the application's
// gesture root. Keep all modal controls in a root belonging to that window.
export function AppModal({ children, ...props }: ModalProps) {
  return <Modal {...props}>
    <GestureHandlerRootView style={{ flex: 1 }}>{children}</GestureHandlerRootView>
  </Modal>;
}
