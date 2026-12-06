# iOS design on the phone

On a phone the CRM is built the way an iPhone app is, in THE LAB's look
(black, one blue, Barlow Condensed caps titles, as on thelabfsj.ca). Colours
follow the All-blue brand kit: LAB Blue `#2a64f5` for every action, light blue
`#7fa6ff` for blue text on black and for warnings or money at risk. No orange.

## Pieces

| iOS pattern | Where | Notes |
|---|---|---|
| Navigation bar | `layout/MobileHeader.tsx`, `.ios-navbar` | Solid black (no glass, per Nathan). Back = chevron + previous page name. Title centred on the screen. Hairline appears only when content scrolls under. |
| Large title | `MobileHeader` `title` on a root page | 34pt Barlow Condensed 800 caps. Folds into the bar after ~36pt of scroll. `eyebrow` and `below` (search, filters) slots. |
| Detail title on scroll | `titleOnScroll` | For pages with their own big heading (a customer's name). Back shortens to its chevron once the title shows. |
| Push / pop / tab | `layout/usePageTransition.ts` | Deeper path pushes in from the right, shallower pops from the left, same level cross-fades. Reduced motion: a short fade. |
| Inset grouped lists | `layout/ios.tsx` (`IosSection`, `IosRow`, `IosIconTile`) | 14px corners, separators inset to the text, chevrons on links. |
| Search field | `IosSearchField` | Filled field with the magnifier inside. |
| Capsule filters | `IosChip`, `.ios-chips` | Selected = LAB Blue with white text. Scrolls sideways in one row. |
| Tab bar | `layout/MobileNavigation.tsx`, `.ios-tabbar` | Floating frosted capsule (the one glass surface the brand kit allows). Solid with Reduce Transparency. |
| Sheets | `ui/drawer.tsx`, `ui/sheet.tsx` | 20pt corners, grabber, caps title. Form sheets: Cancel on the left, title, Save at the bottom. Bottom sheets without Cancel get a round grey X. |
| Action sheets | `misc/ActionSheet.tsx` | Tinted actions, bold Cancel in its own card. |

| Real page slide | `layout/useIosViewTransitions.ts` | View Transitions driven by React Router: the old page slides a third left under a dim while the new one covers it; Back reverses. Tab bar holds still, bar title cross-fades. A finished swipe-back arrives without a second slide. Without View Transitions, the CSS entrance in `usePageTransition` is the fallback. |
| Dynamic Type | `html { font: -apple-system-body }` (phone) | The base size follows the iPhone text size setting, so every `rem` scales. Bars keep fixed sizes like UIKit. |
| Buttons | `[data-slot="button"]` on phone | Normal case (no website caps). Outline = iOS gray button (soft fill, tinted text). |
| Form sheets | `misc/CreateSheet.tsx`, `misc/EditSheet.tsx`, `.ios-form` | Cancel / TITLE / Save in the bar. Fields are filled 52px cells, labels as grey captions, section titles as section headers. |
| Cells, not outlines | `.ios-content` rule | Outlined rounded boxes in phone pages render as grouped cells; a selected one keeps a blue ring. |

## Rules

- Every phone page uses `MobileHeader` + `MobileContent` (or `MobilePage` with a
  `title` for the custom pages). Do not hand-roll a top bar.
- Pages shared with the desktop hide their own heading on a phone with
  `max-md:hidden` so the title is said once.
- Prefer `IosSection`/`IosRow` for settings-like lists and simple records.
  Rich records (jobs, orders, carts) stay as cards in the grouped cell colour.
- Motion still follows `docs/motion-rules.md`.
