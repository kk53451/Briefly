// Fabric's shadow tree does not track synchronous animated transforms. Android
// presses must hit-test the actual view, including while a sheet is moving.
export { Pressable, type PressableProps } from "react-native-gesture-handler";
