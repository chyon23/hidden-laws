# Simulation report — 1000 rounds

| Measure | Value |
|---|---|
| Eggs per round (mean / median) | 14.6 / 15 |
| Seconds per egg (mean) | 12.4 s |
| Rounds with no egg at all | 0 |
| Stalled (≥ 30 s no progress) | 7.4% |
| Players helpless > 50% of a round | 0 |
| Egg slips per round (mean) | 3.09 |
| Cracked eggs per round (mean) | 0.21 |
| Passes thrown per round (mean) | 10.6 |
| Relay eggs per round (mean) | 4.2 |
| Team points per round (mean) | 18.7 |

## Hardest laws (lowest mean eggs in rounds that had them; overall mean 14.6)

| Law | Rounds | Mean eggs | Stalled |
|---|---|---|---|
| jump.heavy.self | 16 | 9.9 | 6.3% |
| jump.heavy.all | 17 | 10.6 | 23.5% |
| jump.slow.all | 18 | 10.9 | 22.2% |
| walk-back.slow.all | 18 | 11.3 | 16.7% |
| walk-back.bounce.all | 30 | 11.4 | 46.7% |
| jump.sleep.self | 18 | 11.7 | 5.6% |
| near-other.heavy.all | 14 | 12.0 | 0.0% |
| near-other.heavy.self | 29 | 12.1 | 6.9% |
| walk-back.bounce.self | 16 | 12.3 | 50.0% |
| touch-green.slow.all | 20 | 12.4 | 10.0% |
| jump.heavy.nearest | 14 | 12.5 | 7.1% |
| jump.grow.all | 24 | 12.6 | 12.5% |

## Stalled rounds

| Seed | Players | Longest stall | Eggs | Laws |
|---|---|---|---|---|
| 9 | 3 | 34 s | 14 | jump.sleep.all, hold-egg.teleport.all, stand-still.float.self, jump.bounce.all, touch-red.shrink.nearest |
| 18 | 3 | 31 s | 7 | hold-egg.reverse.self, stand-still.heavy.all, walk-back.slow.all, hold-egg.teleport.self, near-other.bounce.nearest |
| 26 | 4 | 45 s | 12 | walk-back.bounce.all, near-other.sleep.all, jump.slow.all, walk-back.reverse.nearest, hold-egg.bounce.all |
| 54 | 3 | 42 s | 12 | walk-back.heavy.all, jump.reverse.all, every-20s.sleep.self, hold-egg.bounce.self, stand-still.heavy.all |
| 56 | 3 | 32 s | 8 | hold-egg.teleport.all, touch-green.heavy.self, touch-red.teleport.all, jump.heavy.all, walk-back.teleport.all |
| 59 | 3 | 31 s | 10 | jump.grow.self, touch-green.reverse.nearest, walk-back.slow.nearest, walk-back.sleep.nearest, touch-red.shrink.self |
| 66 | 3 | 30 s | 10 | jump.bounce.self, jump.heavy.all, walk-back.grow.self, touch-red.slow.self, jump.slow.nearest |
| 95 | 4 | 50 s | 8 | walk-back.teleport.nearest, touch-red.teleport.nearest, touch-green.sleep.all, touch-red.reverse.nearest, jump.slow.all |
| 98 | 4 | 64 s | 7 | hold-egg.shrink.self, jump.slow.all, stand-still.reverse.self, hold-egg.bounce.self, jump.heavy.all |
| 104 | 4 | 57 s | 13 | walk-back.bounce.self, stand-still.float.self, every-20s.shrink.self, every-20s.reverse.self, touch-red.reverse.all |
| 106 | 3 | 42 s | 10 | walk-back.bounce.all, every-20s.slow.self, walk-back.fast.self, hold-egg.bounce.nearest, hold-egg.slow.nearest |
| 136 | 3 | 41 s | 10 | hold-egg.teleport.self, every-20s.teleport.self, every-20s.bounce.nearest, near-other.shrink.self, jump.bounce.nearest |
| 142 | 4 | 53 s | 7 | stand-still.bounce.nearest, walk-back.sleep.all, walk-back.shrink.all, jump.bounce.all, touch-green.fast.nearest |
| 160 | 4 | 33 s | 9 | near-other.teleport.all, touch-red.heavy.nearest, every-20s.reverse.self, jump.grow.self, walk-back.bounce.all |
| 183 | 3 | 42 s | 14 | walk-back.sleep.all, walk-back.bounce.all, jump.teleport.self, touch-red.shrink.nearest, walk-back.fast.self |
| 186 | 4 | 32 s | 13 | every-20s.reverse.all, hold-egg.teleport.all, stand-still.fast.nearest, touch-green.slow.nearest, jump.bounce.all |
| 207 | 3 | 38 s | 13 | stand-still.grow.self, every-20s.slow.nearest, hold-egg.bounce.self, stand-still.reverse.self, every-20s.teleport.self |
| 211 | 3 | 51 s | 7 | touch-red.slow.nearest, walk-back.bounce.all, stand-still.float.all, near-other.bounce.all, touch-green.slow.nearest |
| 215 | 3 | 37 s | 9 | every-20s.slow.self, hold-egg.shrink.all, jump.reverse.self, touch-green.teleport.self, stand-still.bounce.self |
| 236 | 3 | 34 s | 7 | touch-green.heavy.self, jump.sleep.self, every-20s.float.all, jump.bounce.nearest, walk-back.shrink.self |
| 255 | 3 | 41 s | 12 | every-20s.teleport.nearest, touch-green.float.self, walk-back.teleport.all, hold-egg.slow.self, walk-back.shrink.self |
| 268 | 4 | 33 s | 13 | hold-egg.bounce.nearest, walk-back.heavy.self, near-other.float.nearest, hold-egg.fast.nearest, stand-still.sleep.nearest |
| 275 | 4 | 35 s | 7 | every-20s.heavy.nearest, jump.shrink.nearest, walk-back.bounce.all, hold-egg.sleep.nearest, near-other.heavy.self |
| 288 | 4 | 33 s | 11 | stand-still.bounce.all, stand-still.shrink.self, near-other.heavy.nearest, walk-back.bounce.all, jump.shrink.self |
| 316 | 3 | 32 s | 20 | touch-green.reverse.all, walk-back.float.self, touch-red.shrink.self, near-other.bounce.self, hold-egg.fast.self |
| 338 | 3 | 46 s | 7 | jump.shrink.self, hold-egg.bounce.all, near-other.bounce.nearest, walk-back.grow.self, every-20s.bounce.nearest |
| 343 | 3 | 45 s | 10 | every-20s.bounce.self, jump.grow.all, walk-back.reverse.nearest, hold-egg.fast.all, every-20s.teleport.all |
| 348 | 4 | 44 s | 8 | hold-egg.shrink.nearest, every-20s.fast.self, hold-egg.slow.self, touch-red.float.all, touch-green.float.nearest |
| 354 | 4 | 31 s | 13 | every-20s.float.self, every-20s.slow.nearest, hold-egg.bounce.all, stand-still.heavy.self, touch-green.grow.all |
| 390 | 3 | 41 s | 14 | jump.bounce.nearest, touch-red.teleport.all, touch-green.slow.self, near-other.fast.nearest, hold-egg.bounce.self |
| 404 | 3 | 34 s | 9 | touch-red.reverse.self, jump.bounce.all, near-other.heavy.self, hold-egg.reverse.self, walk-back.bounce.self |
| 427 | 3 | 41 s | 12 | hold-egg.reverse.nearest, touch-red.grow.self, hold-egg.slow.nearest, jump.reverse.nearest, near-other.bounce.self |
| 438 | 3 | 58 s | 7 | touch-green.sleep.self, walk-back.slow.all, touch-red.fast.nearest, hold-egg.grow.self, stand-still.fast.self |
| 458 | 4 | 32 s | 11 | jump.teleport.all, every-20s.float.self, stand-still.sleep.nearest, every-20s.sleep.all, every-20s.bounce.all |
| 494 | 4 | 32 s | 11 | near-other.bounce.nearest, touch-red.grow.self, walk-back.bounce.self, stand-still.float.self, near-other.teleport.all |
| 501 | 4 | 32 s | 9 | near-other.float.self, walk-back.bounce.all, near-other.slow.nearest, touch-green.slow.nearest, hold-egg.shrink.all |
| 502 | 3 | 31 s | 15 | every-20s.shrink.all, walk-back.fast.all, touch-red.bounce.all, every-20s.bounce.all, walk-back.sleep.nearest |
| 503 | 3 | 31 s | 13 | stand-still.shrink.nearest, stand-still.teleport.all, touch-red.fast.nearest, hold-egg.reverse.self, jump.slow.self |
| 516 | 4 | 36 s | 12 | touch-green.heavy.nearest, jump.shrink.all, touch-red.teleport.nearest, every-20s.grow.all, jump.bounce.self |
| 517 | 4 | 31 s | 16 | touch-red.heavy.nearest, hold-egg.heavy.self, jump.fast.all, every-20s.fast.all, near-other.bounce.self |
| 519 | 3 | 33 s | 11 | touch-red.sleep.nearest, jump.slow.all, touch-green.teleport.all, touch-green.sleep.self, touch-green.fast.all |
| 523 | 3 | 38 s | 11 | touch-red.heavy.self, walk-back.grow.nearest, every-20s.fast.nearest, jump.grow.all, every-20s.heavy.all |
| 534 | 4 | 31 s | 9 | touch-green.slow.all, walk-back.slow.all, stand-still.sleep.self, touch-green.teleport.nearest, touch-green.reverse.all |
| 543 | 3 | 58 s | 8 | walk-back.slow.nearest, every-20s.sleep.self, jump.heavy.self, touch-red.bounce.nearest, near-other.bounce.self |
| 549 | 3 | 31 s | 14 | jump.shrink.self, near-other.fast.self, jump.grow.all, stand-still.grow.nearest, stand-still.heavy.self |
| 551 | 4 | 33 s | 11 | jump.shrink.self, jump.reverse.all, touch-red.teleport.all, touch-red.bounce.self, walk-back.bounce.self |
| 552 | 3 | 33 s | 10 | hold-egg.grow.self, jump.slow.self, walk-back.reverse.nearest, touch-red.heavy.all, jump.grow.self |
| 553 | 3 | 39 s | 14 | every-20s.sleep.self, hold-egg.bounce.all, near-other.bounce.all, touch-red.slow.all, every-20s.teleport.nearest |
| 575 | 3 | 60 s | 9 | touch-green.fast.nearest, stand-still.bounce.nearest, jump.grow.nearest, touch-green.sleep.self, stand-still.fast.nearest |
| 601 | 4 | 76 s | 10 | walk-back.bounce.self, stand-still.bounce.nearest, every-20s.fast.nearest, touch-green.fast.nearest, touch-green.grow.nearest |
| 625 | 3 | 31 s | 11 | touch-green.teleport.all, jump.reverse.all, walk-back.bounce.self, hold-egg.bounce.nearest, near-other.reverse.self |
| 642 | 3 | 33 s | 15 | walk-back.bounce.self, hold-egg.reverse.all, jump.teleport.nearest, stand-still.grow.self, walk-back.shrink.nearest |
| 681 | 3 | 37 s | 10 | near-other.bounce.all, walk-back.bounce.all, touch-red.slow.all, jump.heavy.nearest, touch-red.fast.nearest |
| 683 | 4 | 50 s | 8 | near-other.bounce.all, walk-back.slow.self, hold-egg.heavy.nearest, every-20s.float.nearest, jump.bounce.self |
| 691 | 4 | 37 s | 13 | every-20s.bounce.all, jump.shrink.nearest, hold-egg.fast.nearest, walk-back.teleport.nearest, jump.grow.nearest |
| 737 | 4 | 33 s | 13 | jump.fast.self, every-20s.teleport.all, stand-still.grow.nearest, touch-red.shrink.nearest, every-20s.grow.all |
| 741 | 3 | 37 s | 12 | every-20s.fast.all, stand-still.slow.all, walk-back.bounce.all, touch-green.reverse.nearest, touch-green.shrink.nearest |
| 742 | 4 | 32 s | 8 | touch-red.teleport.self, every-20s.bounce.self, every-20s.sleep.all, touch-red.float.nearest, walk-back.bounce.all |
| 743 | 4 | 43 s | 7 | walk-back.bounce.all, touch-red.bounce.all, near-other.slow.all, walk-back.shrink.nearest, every-20s.fast.all |
| 752 | 4 | 31 s | 9 | every-20s.sleep.self, touch-green.shrink.all, near-other.slow.all, every-20s.slow.self, walk-back.heavy.nearest |
| 758 | 3 | 32 s | 12 | touch-green.reverse.nearest, every-20s.fast.all, touch-green.float.self, stand-still.bounce.all, walk-back.heavy.all |
| 762 | 4 | 34 s | 14 | stand-still.fast.nearest, near-other.float.nearest, touch-green.grow.all, stand-still.sleep.all, walk-back.slow.nearest |
| 767 | 3 | 33 s | 11 | touch-red.bounce.self, walk-back.reverse.nearest, hold-egg.bounce.all, every-20s.shrink.all, hold-egg.shrink.self |
| 780 | 4 | 62 s | 9 | hold-egg.reverse.self, walk-back.grow.self, walk-back.bounce.all, stand-still.float.self, near-other.teleport.self |
| 824 | 3 | 34 s | 11 | walk-back.bounce.all, every-20s.fast.self, every-20s.reverse.nearest, touch-green.bounce.nearest, jump.heavy.all |
| 835 | 3 | 37 s | 13 | jump.teleport.nearest, near-other.grow.nearest, jump.bounce.self, stand-still.heavy.all, walk-back.teleport.nearest |
| 845 | 3 | 50 s | 12 | touch-red.bounce.nearest, hold-egg.float.nearest, stand-still.teleport.nearest, hold-egg.heavy.all, jump.bounce.all |
| 868 | 3 | 61 s | 10 | every-20s.teleport.all, every-20s.shrink.nearest, touch-green.reverse.nearest, walk-back.bounce.self, walk-back.slow.nearest |
| 902 | 4 | 33 s | 16 | stand-still.slow.all, touch-green.fast.self, near-other.bounce.all, walk-back.reverse.nearest, touch-green.bounce.all |
| 939 | 3 | 41 s | 10 | touch-red.fast.self, jump.slow.self, every-20s.grow.nearest, jump.bounce.self, stand-still.teleport.all |
| 946 | 4 | 34 s | 13 | walk-back.slow.self, hold-egg.bounce.self, near-other.fast.all, jump.shrink.self, every-20s.reverse.nearest |
| 971 | 3 | 74 s | 5 | walk-back.bounce.nearest, near-other.bounce.all, touch-red.sleep.nearest, every-20s.reverse.self, touch-red.grow.all |
| 978 | 3 | 43 s | 13 | jump.bounce.self, near-other.float.self, touch-green.slow.all, stand-still.heavy.self, touch-red.bounce.all |
| 994 | 4 | 34 s | 17 | stand-still.grow.nearest, jump.bounce.self, every-20s.reverse.nearest, hold-egg.fast.self, every-20s.fast.nearest |
