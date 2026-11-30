# Home and feed: iteration 1

Compared the frozen fresh Figma PNGs with the actual 375 × 812 app captures, using the unmodified mimikyu compare.py default threshold 30. Full images were compared: Korean text, replacement fonts, requested arrows, and the intentionally empty web OS-status area remain in the score.

| Screen | Overall | Lowest region |
| --- | ---: | ---: |
| home-hot-featured | 91.1% | 86.8% |
| home-hot-grid | 90.9% | 86.5% |
| home-recent-timeline | 87.7% | 84.6% |
| home-world | 89.2% | 77.7% |
| home-sports | 92.8% | 90.0% |
| search-trending | 94.7% | 86.9% |
| feed-for-you | 90.2% | 82.0% |
| feed-following | 89.0% | 78.9% |

## Bounded corrections prepared after this capture

1. Sports selected topic: expected x151 from I8201:27845;1346:14918, actual DOM x353, delta +202px. RN Web ignored the initial contentOffset. Apply scrollTo(x202) after content layout.
2. First recent article summary: expected glyph box x40/y244/w319 from 8201:26250, actual text layout x24/y220/w351 with 16px internal horizontal padding. Reserve the source 48px title box and move horizontal padding to margin; expected y is restored by +24px.
3. Feed body: 8201:27060 expects x36/w311. Actual DOM x36/w303, delta -8px. Use left 24px/right 16px inset (compact back card left21.6/right14.4).
4. Sports league logos: I8201:27811;1895:2702 expects radius30 on 44×44. Actual image radius0. Restore the source radius so rectangular logo assets display in circular clips.
5. Read action accessibility: the actual app exposed 2 matching read buttons (front active + disabled decorative back). Only the front action should be actionable. Remove the back button role and hide decorative layers from the accessibility tree.

## Verification status

The first browser run passed search/article matching and mobile horizontal-versus-vertical touch tests. The combined arrows/swipe/keyboard/article test passed all movement assertions but failed because it found 2 read controls. The source fix above needs the root-owned re-export, then the unchanged strict locator plus an explicit one-button assertion must pass. No browser results from the previous bundle are represented as verification of this new source.

## Remaining observed differences

- Reference English and Plus Jakarta Sans/Playfair Display versus requested Korean and existing Pretendard/Editorial Korean fonts. For example, the record-card body text box is 384px high in Figma versus 264px in the first app DOM capture. The 255px clipped reading region is preserved, but line breaks and the dimmed-text transition do not pixel-match.
- The first recommendation extends to y750.66 under its source rotation. The app clips the page at y722, so its lower-right edge does not overlap the navigation as the reference does. Shared shell/navigation layering owns this remaining integration difference.
- The reference includes OS status icons and home indicator. The application intentionally uses the native OS and reserves blank space on web instead of drawing fake iOS controls.
- Requested 44px previous/next buttons are deliberate additions, included in the comparison score.

The 99% overall/per-region gates and zero-mismatch structural gate are not met. This is an iteration report, not a fidelity completion claim.
