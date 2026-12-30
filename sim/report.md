# Simulation report — 1000 rounds

| Measure | Value |
|---|---|
| Eggs per round (mean / median) | 15.0 / 15 |
| Seconds per egg (mean) | 12.0 s |
| Rounds with no egg at all | 0 |
| Stalled (≥ 30 s no progress) | 11.4% |
| Players helpless > 50% of a round | 0 |
| Egg slips per round (mean) | 3.78 |
| Cracked eggs per round (mean) | 0.20 |
| Passes thrown per round (mean) | 10.8 |
| Relay eggs per round (mean) | 4.0 |
| Team points per round (mean) | 19.0 |

## Hardest laws (lowest mean eggs in rounds that had them; overall mean 15.0)

| Law | Rounds | Mean eggs | Stalled |
|---|---|---|---|
| jump.heavy.all | 17 | 10.5 | 29.4% |
| jump.heavy.self | 16 | 11.6 | 12.5% |
| jump.slow.all | 18 | 11.7 | 11.1% |
| near-other.grow.all | 11 | 11.9 | 27.3% |
| touch-green.slow.all | 20 | 12.1 | 15.0% |
| walk-back.bounce.all | 30 | 12.1 | 43.3% |
| jump.sleep.self | 18 | 12.2 | 27.8% |
| walk-back.bounce.self | 16 | 12.5 | 50.0% |
| jump.heavy.nearest | 14 | 12.7 | 21.4% |
| jump.slow.self | 22 | 12.7 | 4.5% |
| walk-back.slow.all | 18 | 12.8 | 5.6% |
| hold-egg.heavy.all | 18 | 12.8 | 16.7% |

## Stalled rounds

| Seed | Players | Longest stall | Eggs | Laws |
|---|---|---|---|---|
| 1 | 4 | 35 s | 13 | stand-still.slow.self, touch-green.slow.self, near-other.slow.nearest, near-other.bounce.self, touch-red.grow.all |
| 3 | 4 | 36 s | 12 | jump.sleep.self, touch-red.sleep.self, touch-green.float.all, walk-back.sleep.all, stand-still.shrink.nearest |
| 9 | 3 | 38 s | 11 | jump.sleep.all, hold-egg.teleport.all, stand-still.float.self, jump.bounce.all, touch-red.shrink.nearest |
| 16 | 4 | 33 s | 13 | near-other.teleport.self, hold-egg.float.self, near-other.reverse.self, near-other.grow.all, near-other.sleep.nearest |
| 23 | 3 | 55 s | 8 | touch-green.grow.all, touch-green.shrink.nearest, stand-still.grow.nearest, near-other.bounce.all, walk-back.bounce.all |
| 46 | 3 | 37 s | 14 | hold-egg.reverse.self, walk-back.teleport.all, jump.teleport.nearest, touch-red.reverse.all, stand-still.slow.all |
| 50 | 4 | 31 s | 14 | jump.teleport.self, touch-green.shrink.self, jump.float.all, touch-red.fast.nearest, near-other.sleep.self |
| 53 | 3 | 43 s | 5 | every-20s.shrink.all, every-20s.bounce.nearest, jump.sleep.all, touch-red.bounce.self, near-other.bounce.self |
| 86 | 3 | 46 s | 13 | walk-back.shrink.all, touch-green.slow.self, walk-back.reverse.self, stand-still.fast.all, near-other.heavy.self |
| 98 | 4 | 36 s | 9 | hold-egg.shrink.self, jump.slow.all, stand-still.reverse.self, hold-egg.bounce.self, jump.heavy.all |
| 110 | 3 | 32 s | 10 | walk-back.sleep.self, walk-back.bounce.self, walk-back.heavy.all, stand-still.teleport.nearest, touch-red.teleport.nearest |
| 111 | 4 | 33 s | 12 | jump.fast.nearest, walk-back.bounce.nearest, touch-red.shrink.self, near-other.sleep.nearest, hold-egg.sleep.all |
| 136 | 3 | 37 s | 11 | hold-egg.teleport.self, every-20s.teleport.self, every-20s.bounce.nearest, near-other.shrink.self, jump.bounce.nearest |
| 140 | 3 | 35 s | 10 | every-20s.grow.nearest, walk-back.grow.all, every-20s.slow.all, jump.heavy.nearest, stand-still.bounce.self |
| 144 | 3 | 30 s | 14 | stand-still.fast.all, near-other.fast.nearest, touch-green.sleep.all, touch-red.teleport.nearest, walk-back.slow.all |
| 146 | 3 | 37 s | 17 | every-20s.slow.self, stand-still.reverse.all, hold-egg.teleport.nearest, touch-red.shrink.all, stand-still.heavy.self |
| 150 | 4 | 56 s | 9 | touch-green.shrink.all, near-other.bounce.all, every-20s.teleport.self, touch-red.shrink.self, stand-still.reverse.self |
| 152 | 3 | 35 s | 14 | touch-red.fast.nearest, touch-green.fast.nearest, stand-still.sleep.nearest, touch-red.sleep.self, touch-green.bounce.self |
| 157 | 3 | 32 s | 14 | every-20s.sleep.nearest, touch-red.fast.all, stand-still.heavy.nearest, jump.bounce.all, walk-back.shrink.self |
| 162 | 4 | 39 s | 12 | hold-egg.teleport.nearest, touch-red.teleport.self, stand-still.teleport.self, near-other.bounce.all, touch-green.heavy.nearest |
| 164 | 3 | 37 s | 12 | touch-green.reverse.self, hold-egg.shrink.all, jump.teleport.nearest, touch-red.grow.all, hold-egg.fast.nearest |
| 174 | 4 | 32 s | 11 | walk-back.grow.nearest, jump.float.nearest, stand-still.slow.self, stand-still.bounce.all, hold-egg.heavy.all |
| 175 | 4 | 35 s | 10 | touch-green.heavy.self, near-other.reverse.self, touch-red.slow.all, touch-green.sleep.nearest, walk-back.bounce.all |
| 183 | 3 | 39 s | 10 | walk-back.sleep.all, walk-back.bounce.all, jump.teleport.self, touch-red.shrink.nearest, walk-back.fast.self |
| 184 | 3 | 32 s | 14 | near-other.fast.all, stand-still.float.self, touch-green.grow.nearest, touch-green.reverse.nearest, walk-back.bounce.all |
| 186 | 4 | 41 s | 10 | every-20s.reverse.all, hold-egg.teleport.all, stand-still.fast.nearest, touch-green.slow.nearest, jump.bounce.all |
| 191 | 3 | 32 s | 8 | hold-egg.bounce.self, jump.grow.self, every-20s.slow.nearest, touch-red.heavy.nearest, touch-red.shrink.nearest |
| 200 | 3 | 34 s | 12 | hold-egg.sleep.all, every-20s.teleport.all, touch-red.teleport.all, touch-green.teleport.all, walk-back.teleport.nearest |
| 201 | 3 | 53 s | 10 | touch-green.shrink.nearest, stand-still.teleport.nearest, touch-green.bounce.self, hold-egg.grow.self, near-other.slow.self |
| 207 | 3 | 48 s | 10 | stand-still.grow.self, every-20s.slow.nearest, hold-egg.bounce.self, stand-still.reverse.self, every-20s.teleport.self |
| 209 | 3 | 31 s | 13 | walk-back.shrink.all, every-20s.sleep.self, every-20s.shrink.nearest, touch-red.slow.self, walk-back.bounce.nearest |
| 210 | 4 | 47 s | 9 | stand-still.shrink.nearest, every-20s.fast.all, near-other.reverse.nearest, near-other.heavy.self, near-other.grow.self |
| 211 | 3 | 62 s | 9 | touch-red.slow.nearest, walk-back.bounce.all, stand-still.float.all, near-other.bounce.all, touch-green.slow.nearest |
| 224 | 3 | 31 s | 13 | touch-red.float.nearest, touch-green.shrink.self, near-other.fast.self, near-other.heavy.nearest, hold-egg.fast.all |
| 238 | 4 | 39 s | 11 | walk-back.reverse.nearest, walk-back.grow.nearest, touch-red.grow.all, touch-red.teleport.nearest, touch-green.heavy.self |
| 245 | 4 | 49 s | 12 | touch-green.teleport.self, walk-back.grow.nearest, touch-red.sleep.nearest, near-other.bounce.nearest, touch-green.shrink.nearest |
| 246 | 4 | 37 s | 9 | every-20s.grow.nearest, touch-red.float.nearest, every-20s.heavy.self, touch-red.reverse.all, walk-back.grow.self |
| 264 | 4 | 35 s | 16 | stand-still.slow.all, stand-still.fast.self, hold-egg.fast.self, touch-red.fast.all, hold-egg.grow.all |
| 280 | 3 | 45 s | 7 | touch-green.slow.all, hold-egg.bounce.all, near-other.heavy.nearest, hold-egg.grow.all, hold-egg.shrink.all |
| 282 | 3 | 34 s | 12 | touch-red.sleep.all, touch-green.grow.nearest, stand-still.fast.self, every-20s.bounce.all, near-other.sleep.all |
| 291 | 4 | 38 s | 11 | touch-red.heavy.self, touch-green.teleport.nearest, touch-green.heavy.self, near-other.slow.nearest, hold-egg.slow.self |
| 315 | 4 | 33 s | 9 | walk-back.teleport.nearest, near-other.shrink.self, every-20s.reverse.self, jump.sleep.nearest, near-other.bounce.all |
| 326 | 4 | 34 s | 11 | touch-green.heavy.all, touch-red.heavy.self, touch-green.teleport.nearest, touch-green.fast.self, stand-still.bounce.nearest |
| 329 | 4 | 34 s | 11 | touch-green.teleport.nearest, every-20s.shrink.self, touch-green.reverse.all, hold-egg.bounce.self, walk-back.sleep.nearest |
| 335 | 4 | 39 s | 13 | stand-still.bounce.nearest, hold-egg.reverse.self, walk-back.grow.all, hold-egg.bounce.self, jump.fast.self |
| 338 | 3 | 33 s | 10 | jump.shrink.self, hold-egg.bounce.all, near-other.bounce.nearest, walk-back.grow.self, every-20s.bounce.nearest |
| 339 | 3 | 72 s | 8 | every-20s.sleep.nearest, stand-still.float.all, near-other.grow.all, jump.bounce.nearest, hold-egg.shrink.all |
| 346 | 3 | 36 s | 10 | every-20s.grow.all, touch-red.reverse.all, near-other.slow.self, hold-egg.reverse.all, jump.teleport.nearest |
| 351 | 4 | 32 s | 10 | touch-red.grow.all, near-other.grow.all, touch-green.bounce.self, touch-green.heavy.nearest, near-other.slow.all |
| 361 | 3 | 34 s | 14 | walk-back.sleep.self, jump.teleport.all, touch-green.slow.nearest, hold-egg.fast.nearest, hold-egg.shrink.all |
| 366 | 4 | 51 s | 10 | near-other.slow.nearest, touch-green.float.nearest, touch-red.shrink.nearest, hold-egg.fast.nearest, jump.teleport.all |
| 372 | 3 | 34 s | 13 | hold-egg.reverse.nearest, stand-still.sleep.all, near-other.bounce.self, walk-back.grow.self, hold-egg.fast.nearest |
| 390 | 3 | 39 s | 9 | jump.bounce.nearest, touch-red.teleport.all, touch-green.slow.self, near-other.fast.nearest, hold-egg.bounce.self |
| 396 | 3 | 33 s | 12 | every-20s.fast.self, jump.shrink.nearest, jump.teleport.all, jump.bounce.all, walk-back.fast.nearest |
| 404 | 3 | 68 s | 8 | touch-red.reverse.self, jump.bounce.all, near-other.heavy.self, hold-egg.reverse.self, walk-back.bounce.self |
| 431 | 4 | 41 s | 11 | every-20s.shrink.nearest, touch-green.teleport.all, every-20s.slow.self, every-20s.teleport.self, touch-green.reverse.self |
| 440 | 3 | 34 s | 7 | jump.slow.self, hold-egg.bounce.all, touch-red.reverse.all, jump.reverse.self, near-other.heavy.self |
| 447 | 3 | 31 s | 11 | hold-egg.sleep.self, touch-green.sleep.nearest, touch-green.slow.all, stand-still.sleep.nearest, near-other.slow.nearest |
| 451 | 4 | 31 s | 12 | hold-egg.sleep.nearest, touch-red.teleport.nearest, stand-still.reverse.all, hold-egg.bounce.self, walk-back.teleport.all |
| 453 | 3 | 31 s | 9 | touch-red.grow.self, jump.grow.all, hold-egg.sleep.all, hold-egg.shrink.all, near-other.bounce.all |
| 457 | 4 | 32 s | 12 | near-other.reverse.nearest, every-20s.float.nearest, hold-egg.reverse.nearest, jump.bounce.all, touch-green.float.self |
| 470 | 4 | 36 s | 13 | stand-still.sleep.all, touch-red.fast.self, every-20s.teleport.self, near-other.slow.nearest, walk-back.bounce.self |
| 484 | 3 | 33 s | 15 | touch-green.grow.nearest, near-other.bounce.all, stand-still.reverse.nearest, touch-green.shrink.self, every-20s.grow.nearest |
| 499 | 4 | 42 s | 9 | every-20s.slow.nearest, near-other.bounce.self, touch-red.heavy.self, walk-back.slow.nearest, stand-still.reverse.all |
| 501 | 4 | 32 s | 14 | near-other.float.self, walk-back.bounce.all, near-other.slow.nearest, touch-green.slow.nearest, hold-egg.shrink.all |
| 510 | 3 | 31 s | 13 | walk-back.slow.self, hold-egg.teleport.nearest, every-20s.shrink.nearest, touch-green.sleep.self, hold-egg.float.nearest |
| 515 | 3 | 31 s | 11 | hold-egg.sleep.self, hold-egg.slow.nearest, touch-green.reverse.self, every-20s.reverse.all, walk-back.heavy.all |
| 516 | 4 | 34 s | 11 | touch-green.heavy.nearest, jump.shrink.all, touch-red.teleport.nearest, every-20s.grow.all, jump.bounce.self |
| 531 | 3 | 43 s | 8 | stand-still.shrink.self, jump.slow.nearest, near-other.shrink.all, walk-back.bounce.self, every-20s.grow.nearest |
| 538 | 4 | 31 s | 11 | near-other.teleport.self, stand-still.fast.self, walk-back.grow.all, every-20s.slow.all, touch-green.float.self |
| 542 | 3 | 56 s | 11 | hold-egg.shrink.self, hold-egg.float.nearest, touch-red.reverse.nearest, touch-red.fast.nearest, hold-egg.reverse.self |
| 551 | 4 | 35 s | 12 | jump.shrink.self, jump.reverse.all, touch-red.teleport.all, touch-red.bounce.self, walk-back.bounce.self |
| 564 | 4 | 49 s | 9 | every-20s.heavy.nearest, walk-back.reverse.self, walk-back.bounce.all, hold-egg.sleep.self, jump.heavy.all |
| 578 | 4 | 45 s | 11 | touch-red.sleep.self, jump.sleep.self, near-other.slow.nearest, every-20s.reverse.self, touch-red.reverse.nearest |
| 594 | 3 | 38 s | 12 | hold-egg.grow.all, jump.bounce.self, touch-green.shrink.all, every-20s.bounce.all, touch-green.teleport.all |
| 601 | 4 | 35 s | 11 | walk-back.bounce.self, stand-still.bounce.nearest, every-20s.fast.nearest, touch-green.fast.nearest, touch-green.grow.nearest |
| 603 | 4 | 31 s | 13 | hold-egg.float.self, touch-green.slow.all, every-20s.slow.all, stand-still.sleep.nearest, every-20s.sleep.all |
| 607 | 4 | 30 s | 15 | every-20s.bounce.all, touch-green.shrink.nearest, walk-back.reverse.nearest, near-other.bounce.self, every-20s.shrink.nearest |
| 614 | 4 | 33 s | 9 | jump.heavy.all, walk-back.reverse.all, hold-egg.teleport.all, near-other.slow.all, touch-green.bounce.nearest |
| 659 | 3 | 50 s | 4 | hold-egg.heavy.nearest, every-20s.grow.all, hold-egg.sleep.nearest, near-other.bounce.self, walk-back.bounce.self |
| 665 | 3 | 34 s | 6 | hold-egg.grow.nearest, hold-egg.slow.nearest, touch-red.grow.all, every-20s.slow.self, jump.bounce.self |
| 673 | 3 | 40 s | 9 | touch-red.bounce.nearest, jump.reverse.self, stand-still.bounce.all, touch-green.float.all, every-20s.slow.self |
| 675 | 4 | 34 s | 10 | jump.heavy.all, every-20s.shrink.all, walk-back.teleport.self, touch-red.bounce.all, hold-egg.heavy.all |
| 681 | 3 | 42 s | 8 | near-other.bounce.all, walk-back.bounce.all, touch-red.slow.all, jump.heavy.nearest, touch-red.fast.nearest |
| 692 | 4 | 44 s | 8 | jump.sleep.nearest, touch-green.shrink.nearest, walk-back.bounce.all, walk-back.sleep.self, walk-back.reverse.all |
| 696 | 3 | 43 s | 17 | every-20s.sleep.nearest, walk-back.slow.self, near-other.float.nearest, hold-egg.shrink.self, jump.shrink.nearest |
| 701 | 4 | 43 s | 10 | walk-back.bounce.all, touch-red.sleep.all, near-other.grow.self, jump.grow.nearest, hold-egg.grow.self |
| 706 | 3 | 35 s | 12 | near-other.reverse.nearest, near-other.fast.self, walk-back.shrink.self, touch-red.reverse.all, hold-egg.teleport.all |
| 710 | 3 | 35 s | 9 | touch-green.float.nearest, walk-back.reverse.nearest, near-other.slow.nearest, hold-egg.slow.all, walk-back.teleport.nearest |
| 714 | 3 | 39 s | 10 | touch-red.bounce.self, near-other.slow.self, touch-green.grow.nearest, jump.sleep.nearest, near-other.heavy.self |
| 722 | 4 | 34 s | 10 | walk-back.bounce.all, every-20s.sleep.all, hold-egg.shrink.self, jump.bounce.all, jump.heavy.self |
| 723 | 3 | 32 s | 16 | every-20s.grow.nearest, hold-egg.grow.all, touch-green.float.all, hold-egg.teleport.all, stand-still.sleep.self |
| 727 | 3 | 57 s | 9 | jump.teleport.nearest, hold-egg.shrink.self, jump.heavy.all, every-20s.slow.all, every-20s.grow.self |
| 740 | 3 | 42 s | 11 | stand-still.fast.nearest, near-other.float.nearest, every-20s.heavy.self, jump.slow.all, touch-red.heavy.self |
| 743 | 4 | 64 s | 6 | walk-back.bounce.all, touch-red.bounce.all, near-other.slow.all, walk-back.shrink.nearest, every-20s.fast.all |
| 758 | 3 | 30 s | 13 | touch-green.reverse.nearest, every-20s.fast.all, touch-green.float.self, stand-still.bounce.all, walk-back.heavy.all |
| 767 | 3 | 41 s | 7 | touch-red.bounce.self, walk-back.reverse.nearest, hold-egg.bounce.all, every-20s.shrink.all, hold-egg.shrink.self |
| 796 | 4 | 35 s | 12 | jump.bounce.nearest, touch-green.fast.nearest, hold-egg.teleport.nearest, jump.heavy.self, near-other.bounce.all |
| 817 | 3 | 30 s | 12 | jump.heavy.nearest, near-other.fast.self, jump.sleep.self, stand-still.fast.self, hold-egg.float.nearest |
| 820 | 4 | 36 s | 14 | touch-green.fast.nearest, jump.float.nearest, every-20s.grow.all, every-20s.fast.all, walk-back.grow.all |
| 827 | 3 | 32 s | 12 | stand-still.fast.nearest, jump.reverse.all, walk-back.bounce.all, near-other.grow.self, near-other.fast.nearest |
| 866 | 3 | 35 s | 11 | every-20s.bounce.all, hold-egg.grow.all, stand-still.shrink.nearest, stand-still.grow.nearest, stand-still.reverse.all |
| 868 | 3 | 31 s | 12 | every-20s.teleport.all, every-20s.shrink.nearest, touch-green.reverse.nearest, walk-back.bounce.self, walk-back.slow.nearest |
| 874 | 3 | 38 s | 11 | near-other.reverse.all, every-20s.slow.all, jump.slow.nearest, near-other.sleep.nearest, stand-still.reverse.nearest |
| 887 | 4 | 43 s | 9 | touch-green.heavy.nearest, jump.sleep.self, touch-green.fast.all, stand-still.heavy.self, every-20s.bounce.all |
| 902 | 4 | 32 s | 13 | stand-still.slow.all, touch-green.fast.self, near-other.bounce.all, walk-back.reverse.nearest, touch-green.bounce.all |
| 903 | 3 | 40 s | 8 | every-20s.reverse.self, stand-still.heavy.nearest, touch-green.reverse.all, jump.grow.all, walk-back.sleep.self |
| 922 | 4 | 54 s | 9 | hold-egg.bounce.all, hold-egg.shrink.self, touch-green.reverse.self, every-20s.teleport.nearest, touch-red.bounce.self |
| 943 | 4 | 36 s | 13 | touch-green.bounce.self, every-20s.grow.self, hold-egg.heavy.all, jump.fast.nearest, touch-green.heavy.nearest |
| 950 | 4 | 31 s | 11 | stand-still.heavy.self, hold-egg.slow.self, every-20s.sleep.self, touch-red.sleep.all, near-other.slow.nearest |
| 971 | 3 | 43 s | 13 | walk-back.bounce.nearest, near-other.bounce.all, touch-red.sleep.nearest, every-20s.reverse.self, touch-red.grow.all |
| 984 | 3 | 32 s | 13 | walk-back.slow.nearest, near-other.float.nearest, touch-red.float.all, touch-green.grow.nearest, hold-egg.reverse.self |
| 990 | 4 | 36 s | 13 | touch-red.heavy.nearest, hold-egg.teleport.all, near-other.teleport.self, every-20s.fast.nearest, jump.bounce.all |
| 997 | 3 | 32 s | 11 | touch-green.bounce.all, jump.sleep.self, touch-red.slow.self, stand-still.heavy.nearest, jump.shrink.self |
