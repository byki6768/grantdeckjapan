# GrantDeck Japan — Screen Flow

Single-page state machine owned by `src/store/useAppStore.ts`.

```text
intro
  └─(6s | Skip)→ lobby
                   ├─ login
                   ├─ signup
                   └─ guestGate
                        └─ eligibilityFlip
                             └─ readinessDial
                                  └─ aiLoading
                                       └─ swipeDeck
                                            └─ grantReport
                                                 └─ (tear ticket) → grantPassport (+XP)

Floating menu / HUD can also open:
  myInfoGate → myInfo   (members only, password re-confirm)
  myPage
  grantPassport
  badges
  systemStatus
  animationLab
```

## HUD rules

| Screen | Sound control | Skip (EN) | Logout |
| --- | --- | --- | --- |
| intro | top-left (default OFF) | bottom-right | no |
| login / signup | — | — | no |
| all others | — | — | top-right yes |

## Layout shells

- `mobile_portrait` — default SSR-safe shell
- `mobile_landscape` — 40% preview / 60% list
- `desktop` — left sidebar + 3-column content
