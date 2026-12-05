# Motion rules

Applies to every THE LAB interface: this CRM and the website (thelabfsj.ca, `DESIGN-RULES.md` there).

- **Entrances** start from `scale(0.97)` with opacity 0, never from `scale(0)`. Popovers, menus, dialogs and tooltips use `zoom-in-97` / `zoom-out-97`.
- **Buttons** scale to 0.97 while pressed: `button:active { scale: 0.97 }` with `transition: scale 150ms ease-out` (`src/index.css`).
- **Wrong passwords** shake the field (translateX 0, -10, 10, -6, 6, -3, 0px over 360ms) as well as turning it red (`.lab-shake`, see `LoginPage.tsx`).
- **Steppers** slide the next step in from the direction you are going instead of crossfading.
- **Accordions**: `:root { interpolate-size: allow-keywords }`, so `height: auto` animates.
- **Moving things** animate `transform`, never `top` or `left`, so the browser does not repaint every frame.
- **Theme switches** turn transitions off while the theme changes: `.theme-switching * { transition: none !important }` (`theme-provider.tsx` adds the class for two frames).
- **Tooltips**: only the first one waits; once one is open the rest show instantly. There is one `TooltipProvider` for the app (`admin.tsx`); nested providers pass through to it.
- **Flicks and drags**: on release, hand off to a spring that keeps the release velocity (`springTo` in `src/lib/spring.ts`, the same as Motion's `animate(y, 0, { type: "spring", duration: 0.5, bounce: 0, velocity })`), never a fixed-duration transition. Used by `SwipeRow`, `PullToRefresh` and `SwipeBack`.
- **Carousels**: past either end, resistance grows the further you pull, then it springs back (`useEdgePull`, used by the job board).
