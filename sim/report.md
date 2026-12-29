# Simulation report — 1000 rounds

| Measure | Value |
|---|---|
| Eggs per round (mean / median) | 21.9 / 22 |
| Seconds per egg (mean) | 8.2 s |
| Rounds with no egg at all | 0 |
| Stalled (≥ 30 s no progress) | 7.7% |
| Players helpless > 50% of a round | 0 |
| Egg slips per round (mean) | 3.14 |
| Cracked eggs per round (mean) | 0.18 |
| Passes thrown per round (mean) | 6.1 |
| Relay eggs per round (mean) | 2.5 |
| Team points per round (mean) | 24.4 |

## Hardest laws (lowest mean eggs in rounds that had them; overall mean 21.9)

| Law | Rounds | Mean eggs | Stalled |
|---|---|---|---|
| jump.heavy.self | 13 | 14.5 | 7.7% |
| jump.heavy.all | 14 | 14.7 | 7.1% |
| near-other.heavy.all | 12 | 15.8 | 0.0% |
| jump.grow.all | 23 | 15.8 | 17.4% |
| hold-egg.heavy.all | 16 | 16.4 | 6.3% |
| near-other.grow.all | 11 | 16.7 | 9.1% |
| jump.slow.all | 18 | 17.0 | 0.0% |
| walk-back.slow.all | 13 | 17.2 | 15.4% |
| jump.grow.self | 17 | 17.2 | 11.8% |
| near-other.heavy.nearest | 16 | 17.3 | 6.3% |
| hold-egg.grow.self | 23 | 17.4 | 8.7% |
| jump.slow.self | 21 | 17.5 | 14.3% |

## Stalled rounds

| Seed | Players | Longest stall | Eggs | Laws |
|---|---|---|---|---|
| 13 | 4 | 33 s | 15 | touch-red.shrink.nearest, stand-still.slow.nearest, walk-back.float.self, jump.grow.all, touch-red.float.self |
| 18 | 3 | 31 s | 12 | hold-egg.reverse.self, stand-still.heavy.all, walk-back.slow.all, hold-egg.teleport.self |
| 72 | 3 | 49 s | 19 | touch-red.fast.all, touch-red.sleep.self, touch-green.slow.nearest, touch-red.heavy.self |
| 75 | 3 | 52 s | 19 | jump.reverse.all, touch-red.reverse.all, near-other.bounce.self, touch-green.slow.self |
| 81 | 4 | 45 s | 15 | touch-green.teleport.self, jump.teleport.self, jump.fast.nearest, hold-egg.teleport.nearest, every-20s.heavy.all |
| 99 | 3 | 44 s | 11 | hold-egg.bounce.self, jump.slow.self, hold-egg.sleep.nearest, hold-egg.slow.self |
| 104 | 4 | 31 s | 15 | walk-back.bounce.self, stand-still.float.self, every-20s.shrink.self, every-20s.reverse.self, touch-red.reverse.all |
| 106 | 3 | 34 s | 14 | walk-back.bounce.all, every-20s.slow.self, walk-back.fast.self, hold-egg.bounce.nearest |
| 121 | 3 | 48 s | 17 | walk-back.slow.self, near-other.shrink.nearest, touch-red.heavy.all, near-other.sleep.self |
| 131 | 3 | 46 s | 22 | touch-red.slow.nearest, near-other.sleep.all, walk-back.fast.nearest, walk-back.reverse.all |
| 145 | 4 | 31 s | 23 | every-20s.teleport.self, jump.shrink.self, walk-back.heavy.self, hold-egg.float.all, jump.fast.nearest |
| 150 | 4 | 36 s | 16 | touch-green.shrink.all, near-other.bounce.all, every-20s.teleport.self, touch-red.shrink.self, stand-still.reverse.self |
| 175 | 4 | 69 s | 14 | touch-green.heavy.self, near-other.reverse.self, touch-red.slow.all, touch-green.sleep.nearest, walk-back.bounce.all |
| 181 | 3 | 36 s | 17 | hold-egg.grow.nearest, every-20s.shrink.self, hold-egg.sleep.self, touch-green.grow.all |
| 183 | 3 | 31 s | 19 | walk-back.sleep.all, walk-back.bounce.all, jump.teleport.self, touch-red.shrink.nearest |
| 185 | 4 | 57 s | 24 | near-other.sleep.nearest, touch-green.fast.all, jump.bounce.all, touch-green.slow.nearest, touch-red.fast.nearest |
| 191 | 3 | 32 s | 16 | hold-egg.bounce.self, jump.grow.self, every-20s.slow.nearest, touch-red.heavy.nearest |
| 211 | 3 | 62 s | 9 | touch-red.slow.nearest, walk-back.bounce.all, stand-still.float.all, near-other.bounce.all |
| 219 | 3 | 64 s | 22 | touch-green.fast.all, touch-green.grow.all, walk-back.fast.nearest, touch-red.slow.all |
| 229 | 4 | 46 s | 12 | hold-egg.grow.self, touch-red.sleep.all, stand-still.grow.self, jump.sleep.all, stand-still.float.all |
| 231 | 4 | 30 s | 27 | near-other.fast.nearest, walk-back.teleport.self, touch-green.sleep.nearest, every-20s.bounce.all, walk-back.reverse.nearest |
| 246 | 4 | 37 s | 16 | every-20s.grow.nearest, touch-red.float.nearest, every-20s.heavy.self, touch-red.reverse.all, walk-back.grow.self |
| 275 | 4 | 36 s | 17 | every-20s.heavy.nearest, jump.shrink.nearest, walk-back.bounce.all, hold-egg.sleep.nearest, near-other.heavy.self |
| 281 | 3 | 35 s | 15 | touch-green.slow.self, touch-red.slow.nearest, every-20s.heavy.all, jump.heavy.nearest |
| 282 | 3 | 32 s | 25 | touch-red.sleep.all, touch-green.grow.nearest, stand-still.fast.self, every-20s.bounce.all |
| 285 | 3 | 36 s | 15 | touch-green.shrink.all, touch-red.heavy.self, jump.bounce.nearest, jump.grow.all |
| 288 | 4 | 38 s | 14 | stand-still.bounce.all, stand-still.shrink.self, near-other.heavy.nearest, walk-back.bounce.all, jump.shrink.self |
| 290 | 3 | 48 s | 15 | touch-red.bounce.self, touch-green.teleport.nearest, walk-back.shrink.self, hold-egg.slow.self |
| 323 | 4 | 39 s | 13 | stand-still.heavy.nearest, stand-still.float.nearest, near-other.teleport.nearest, jump.grow.self, hold-egg.teleport.nearest |
| 324 | 3 | 30 s | 14 | jump.slow.self, touch-red.teleport.self, hold-egg.grow.all, touch-green.float.nearest |
| 327 | 3 | 46 s | 12 | walk-back.shrink.self, touch-green.bounce.all, stand-still.grow.self, stand-still.heavy.nearest |
| 331 | 4 | 36 s | 17 | touch-green.heavy.self, hold-egg.heavy.all, touch-green.teleport.all, near-other.grow.nearest, near-other.shrink.all |
| 398 | 4 | 39 s | 17 | near-other.shrink.all, hold-egg.slow.nearest, walk-back.float.all, walk-back.heavy.all, every-20s.grow.nearest |
| 440 | 3 | 53 s | 14 | jump.slow.self, hold-egg.bounce.all, touch-red.reverse.all, jump.reverse.self |
| 457 | 4 | 54 s | 12 | near-other.reverse.nearest, every-20s.float.nearest, hold-egg.reverse.nearest, jump.bounce.all, touch-green.float.self |
| 470 | 4 | 41 s | 14 | stand-still.sleep.all, touch-red.fast.self, every-20s.teleport.self, near-other.slow.nearest, walk-back.bounce.self |
| 494 | 4 | 36 s | 18 | near-other.bounce.nearest, touch-red.grow.self, walk-back.bounce.self, stand-still.float.self, near-other.teleport.all |
| 495 | 4 | 39 s | 20 | stand-still.heavy.self, stand-still.shrink.nearest, walk-back.sleep.all, touch-green.grow.nearest, every-20s.slow.nearest |
| 496 | 3 | 42 s | 19 | stand-still.shrink.nearest, near-other.reverse.self, near-other.bounce.self, every-20s.bounce.all |
| 498 | 4 | 35 s | 15 | touch-green.fast.self, near-other.bounce.all, hold-egg.grow.self, every-20s.grow.self, touch-green.heavy.self |
| 505 | 3 | 30 s | 29 | hold-egg.heavy.nearest, touch-red.sleep.all, touch-green.grow.nearest, near-other.fast.all |
| 507 | 4 | 30 s | 19 | jump.sleep.nearest, walk-back.shrink.self, every-20s.bounce.all, stand-still.grow.self, jump.grow.nearest |
| 516 | 4 | 53 s | 20 | touch-green.heavy.nearest, jump.shrink.all, touch-red.teleport.nearest, every-20s.grow.all, jump.bounce.self |
| 533 | 4 | 36 s | 8 | near-other.slow.all, touch-green.fast.self, walk-back.heavy.all, walk-back.bounce.self, near-other.shrink.nearest |
| 553 | 3 | 58 s | 12 | every-20s.sleep.self, hold-egg.bounce.all, near-other.bounce.all, touch-red.slow.all |
| 593 | 4 | 31 s | 15 | near-other.shrink.all, touch-green.bounce.nearest, jump.sleep.self, near-other.slow.self, touch-red.sleep.all |
| 603 | 4 | 43 s | 23 | hold-egg.float.self, touch-green.slow.all, every-20s.slow.all, stand-still.sleep.nearest, every-20s.sleep.all |
| 607 | 4 | 53 s | 14 | every-20s.bounce.all, touch-green.shrink.nearest, walk-back.reverse.nearest, near-other.bounce.self, every-20s.shrink.nearest |
| 614 | 4 | 46 s | 6 | jump.heavy.all, walk-back.reverse.all, hold-egg.teleport.all, near-other.slow.all, touch-green.bounce.nearest |
| 618 | 4 | 57 s | 10 | near-other.sleep.nearest, stand-still.heavy.nearest, jump.reverse.self, touch-green.grow.nearest, jump.teleport.self |
| 627 | 3 | 45 s | 10 | touch-red.slow.all, stand-still.fast.all, jump.heavy.self, near-other.teleport.nearest |
| 642 | 3 | 33 s | 24 | walk-back.bounce.self, hold-egg.reverse.all, jump.teleport.nearest, stand-still.grow.self |
| 682 | 4 | 42 s | 10 | walk-back.heavy.self, hold-egg.shrink.all, touch-green.heavy.all, walk-back.slow.all, hold-egg.heavy.self |
| 715 | 3 | 37 s | 22 | touch-red.bounce.self, touch-green.heavy.nearest, touch-red.fast.self, hold-egg.shrink.self |
| 738 | 4 | 34 s | 13 | near-other.grow.all, walk-back.slow.self, jump.teleport.self, jump.grow.nearest, every-20s.teleport.all |
| 742 | 4 | 43 s | 15 | touch-red.teleport.self, every-20s.bounce.self, every-20s.sleep.all, touch-red.float.nearest, walk-back.bounce.all |
| 745 | 3 | 37 s | 21 | near-other.bounce.all, hold-egg.sleep.all, jump.sleep.nearest, stand-still.grow.self |
| 762 | 4 | 31 s | 20 | stand-still.fast.nearest, near-other.float.nearest, touch-green.grow.all, stand-still.sleep.all, walk-back.slow.nearest |
| 767 | 3 | 34 s | 22 | touch-red.bounce.self, walk-back.reverse.nearest, hold-egg.bounce.all, every-20s.shrink.all |
| 787 | 3 | 50 s | 18 | near-other.fast.nearest, touch-green.heavy.all, near-other.float.nearest, touch-red.slow.nearest |
| 801 | 4 | 33 s | 18 | touch-red.fast.all, touch-green.float.self, every-20s.shrink.self, jump.grow.all, touch-red.grow.nearest |
| 803 | 4 | 31 s | 26 | touch-green.fast.self, stand-still.shrink.self, stand-still.grow.self, every-20s.float.self, touch-red.grow.nearest |
| 816 | 3 | 40 s | 19 | jump.bounce.self, near-other.float.all, walk-back.sleep.all, stand-still.sleep.all |
| 824 | 3 | 33 s | 22 | walk-back.bounce.all, every-20s.fast.self, every-20s.reverse.nearest, touch-green.bounce.nearest |
| 868 | 3 | 47 s | 9 | every-20s.teleport.all, every-20s.shrink.nearest, touch-green.reverse.nearest, walk-back.bounce.self |
| 884 | 3 | 31 s | 27 | touch-green.teleport.all, touch-red.slow.self, stand-still.heavy.self, near-other.teleport.self |
| 901 | 3 | 30 s | 20 | stand-still.float.nearest, touch-red.sleep.self, touch-green.bounce.nearest, near-other.sleep.all |
| 902 | 4 | 32 s | 25 | stand-still.slow.all, touch-green.fast.self, near-other.bounce.all, walk-back.reverse.nearest, touch-green.bounce.all |
| 910 | 3 | 36 s | 17 | every-20s.slow.all, touch-green.reverse.nearest, every-20s.heavy.nearest, touch-green.grow.all |
| 913 | 3 | 49 s | 16 | stand-still.shrink.nearest, stand-still.heavy.nearest, jump.shrink.all, touch-green.bounce.self |
| 922 | 4 | 33 s | 18 | hold-egg.bounce.all, hold-egg.shrink.self, touch-green.reverse.self, every-20s.teleport.nearest, touch-red.bounce.self |
| 927 | 4 | 45 s | 19 | touch-green.bounce.all, every-20s.float.all, jump.shrink.nearest, touch-red.heavy.all, near-other.shrink.all |
| 947 | 4 | 32 s | 13 | touch-red.reverse.nearest, jump.grow.all, walk-back.slow.self, hold-egg.heavy.nearest, jump.reverse.self |
| 963 | 3 | 31 s | 15 | near-other.slow.self, walk-back.heavy.all, jump.sleep.nearest, walk-back.slow.self |
| 979 | 3 | 72 s | 22 | every-20s.fast.all, walk-back.bounce.self, stand-still.slow.nearest, hold-egg.shrink.all |
| 990 | 4 | 39 s | 24 | touch-red.heavy.nearest, hold-egg.teleport.all, near-other.teleport.self, every-20s.fast.nearest, jump.bounce.all |
| 991 | 3 | 38 s | 18 | stand-still.heavy.self, touch-red.bounce.all, near-other.slow.nearest, stand-still.sleep.all |
