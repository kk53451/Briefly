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
    <>
      <style>{`
    .briefly-timeline { appearance: none; background: transparent; }
    .briefly-timeline::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: #ffffff66; }
    .briefly-timeline::-moz-range-track { height: 4px; border-radius: 2px; background: #ffffff66; }
    .briefly-timeline::-webkit-slider-thumb { appearance: none; height: 12px; width: 12px; margin-top: -4px; border: 0; border-radius: 50%; background: white; }
    .briefly-timeline::-moz-range-thumb { height: 12px; width: 12px; border: 0; border-radius: 50%; background: white; }
    .briefly-timeline:focus-visible { outline: 2px solid white; outline-offset: 2px; }
  `}</style>
      <input
        className="briefly-timeline"
        aria-label="재생 위치"
        type="range"
        min={0}
        max={max}
        step={0.1}
        value={value}
        // A range emits both input and change. Seek once per input so a delayed
        // audio status cannot restore the old controlled value before change.
        onInput={(event) => onSeek(Number(event.currentTarget.value))}
        style={{ width: "100%", height: 44, margin: 0, cursor: "pointer", position: "relative", zIndex: 1 }}
      />
    </>
  );
}
