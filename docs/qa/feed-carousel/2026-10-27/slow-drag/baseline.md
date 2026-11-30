# Slow-drag baseline

Measured the existing Expo web export at `http://127.0.0.1:8780/feed`, 375 × 812, normal motion. This is browser evidence, not a native-device measurement.

`baseline.json` records 36 scenarios:

- Mouse and Chromium touch input, next and previous directions.
- Title drags of 8, 16, 24, 40, 60, and 120 px over 1.2 seconds.
- Image, body, and Read-button drags of 60 px over 2 seconds.

## Findings

1. Next-card mouse dragging does not move at 8 px. At 16–120 px, the card tracks the complete displacement 1:1. Releases below 60 px cancel; 60 and 120 px commit. The activation threshold is 12 px in the inspected source.
2. Previous-card dragging starts with the returning card offscreen. At mouse distances 16/24/40/60/120 px, its visible viewport width is 0/1.98/17.98/37.98/97.98 px. Overlap with the current card is 0/0/0/8.48/68.48 px. Thus the first roughly 51.5 px do not affect the current card's visible face. The current card remains stationary, as required by the approved reverse behavior.
3. Starting a slow mouse drag from Read leaves the card stationary and opens the current article on release, in both directions. Touch from Read also leaves the card stationary but does not navigate. Image and body starts work.
4. CDP touch dispatch returns before the next animation paint. Immediate snapshots sometimes show the preceding step (e.g. 100 px after dispatching the final 120 px event); this is not evidence of a persistent 20 px tracking deficit. The regression tests wait 50 ms after the held gesture before measuring.

The six `baseline-previous-*.png` files show the held mouse gesture before release. No crop, scale, or visual alteration was applied.
