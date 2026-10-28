import Slider from "@react-native-community/slider";
export default function Timeline({
  value,
  max,
  onSeek,
}: {
  value: number;
  max: number;
  onSeek: (value: number) => void;
}) {
  return (
    <Slider
      accessibilityLabel="재생 위치"
      value={value}
      minimumValue={0}
      maximumValue={max}
      onSlidingComplete={onSeek}
      minimumTrackTintColor="#fff"
      maximumTrackTintColor="#ffffff55"
      thumbTintColor="#fff"
      style={{ width: "100%", height: 44 }}
    />
  );
}
