# Simulation report — 1000 rounds

| Measure | Value |
|---|---|
| Eggs per round (mean / median) | 22.3 / 22 |
| Seconds per egg (mean) | 8.1 s |
| Rounds with no egg at all | 0 |
| Stalled (≥ 30 s no progress) | 6.3% |
| Players helpless > 50% of a round | 0 |
| Egg slips per round (mean) | 3.91 |
| Cracked eggs per round (mean) | 0.10 |

## Hardest laws (lowest mean eggs in rounds that had them; overall mean 22.3)

| Law | Rounds | Mean eggs | Stalled |
|---|---|---|---|
| jump.heavy.all | 14 | 14.1 | 14.3% |
| jump.heavy.self | 13 | 14.4 | 7.7% |
| hold-egg.heavy.all | 16 | 15.3 | 0.0% |
| near-other.grow.all | 11 | 15.7 | 9.1% |
| near-other.slow.all | 16 | 16.4 | 6.3% |
| near-other.heavy.all | 12 | 17.0 | 8.3% |
| hold-egg.heavy.self | 23 | 17.0 | 8.7% |
| jump.grow.all | 23 | 17.1 | 21.7% |
| near-other.grow.self | 9 | 17.4 | 11.1% |
| jump.slow.all | 18 | 17.7 | 5.6% |
| jump.grow.self | 17 | 17.8 | 11.8% |
| walk-back.grow.all | 13 | 17.8 | 7.7% |

## Stalled rounds

| Seed | Players | Longest stall | Eggs | Laws |
|---|---|---|---|---|
| 13 | 4 | 40 s | 11 | touch-red.shrink.nearest, stand-still.slow.nearest, walk-back.float.self, jump.grow.all, touch-red.float.self |
| 75 | 3 | 55 s | 18 | jump.reverse.all, touch-red.reverse.all, near-other.bounce.self, touch-green.slow.self |
| 76 | 3 | 37 s | 15 | near-other.heavy.self, hold-egg.shrink.all, stand-still.bounce.self, stand-still.heavy.all |
| 87 | 3 | 34 s | 17 | walk-back.shrink.nearest, hold-egg.reverse.nearest, walk-back.heavy.all, touch-red.shrink.all |
| 88 | 4 | 37 s | 15 | touch-green.fast.nearest, every-20s.bounce.nearest, jump.teleport.self, jump.bounce.nearest, near-other.bounce.nearest |
| 106 | 3 | 32 s | 19 | walk-back.bounce.all, every-20s.slow.self, walk-back.fast.self, hold-egg.bounce.nearest |
| 110 | 3 | 32 s | 13 | walk-back.sleep.self, walk-back.bounce.self, walk-back.heavy.all, stand-still.teleport.nearest |
| 130 | 3 | 33 s | 20 | jump.float.all, every-20s.reverse.self, jump.sleep.all, touch-green.bounce.all |
| 157 | 3 | 32 s | 15 | every-20s.sleep.nearest, touch-red.fast.all, stand-still.heavy.nearest, jump.bounce.all |
| 160 | 4 | 37 s | 16 | near-other.teleport.all, touch-red.heavy.nearest, every-20s.reverse.self, jump.grow.self, walk-back.bounce.all |
| 173 | 3 | 32 s | 17 | every-20s.grow.all, touch-green.sleep.self, walk-back.heavy.self, near-other.float.self |
| 179 | 4 | 42 s | 19 | walk-back.slow.all, touch-green.slow.all, stand-still.fast.all, every-20s.grow.self, walk-back.reverse.all |
| 183 | 3 | 30 s | 20 | walk-back.sleep.all, walk-back.bounce.all, jump.teleport.self, touch-red.shrink.nearest |
| 190 | 4 | 65 s | 15 | touch-green.grow.all, hold-egg.teleport.self, hold-egg.grow.all, jump.teleport.all, walk-back.bounce.nearest |
| 203 | 4 | 31 s | 17 | jump.sleep.nearest, walk-back.grow.nearest, jump.teleport.all, hold-egg.bounce.all, stand-still.bounce.nearest |
| 211 | 3 | 33 s | 18 | touch-red.slow.nearest, walk-back.bounce.all, stand-still.float.all, near-other.bounce.all |
| 227 | 4 | 31 s | 18 | hold-egg.slow.nearest, walk-back.heavy.all, every-20s.float.all, every-20s.teleport.self, hold-egg.bounce.all |
| 242 | 4 | 32 s | 15 | jump.bounce.self, touch-red.sleep.nearest, near-other.bounce.self, every-20s.teleport.nearest, near-other.grow.nearest |
| 248 | 4 | 47 s | 19 | walk-back.grow.nearest, near-other.bounce.self, jump.bounce.self, stand-still.reverse.all, touch-green.teleport.all |
| 267 | 3 | 30 s | 13 | touch-green.bounce.all, stand-still.float.nearest, near-other.slow.self, hold-egg.shrink.nearest |
| 269 | 3 | 43 s | 13 | touch-green.reverse.self, touch-red.slow.nearest, touch-green.float.self, hold-egg.grow.self |
| 285 | 3 | 35 s | 19 | touch-green.shrink.all, touch-red.heavy.self, jump.bounce.nearest, jump.grow.all |
| 293 | 3 | 33 s | 19 | hold-egg.teleport.nearest, jump.sleep.self, hold-egg.shrink.all, touch-red.sleep.nearest |
| 339 | 3 | 31 s | 11 | every-20s.sleep.nearest, stand-still.float.all, near-other.grow.all, jump.bounce.nearest |
| 343 | 3 | 38 s | 17 | every-20s.bounce.self, jump.grow.all, walk-back.reverse.nearest, hold-egg.fast.all |
| 361 | 3 | 37 s | 24 | walk-back.sleep.self, jump.teleport.all, touch-green.slow.nearest, hold-egg.fast.nearest |
| 381 | 3 | 31 s | 18 | touch-green.teleport.all, near-other.bounce.all, touch-green.float.self, stand-still.shrink.nearest |
| 408 | 4 | 48 s | 10 | touch-red.bounce.self, walk-back.float.nearest, hold-egg.shrink.all, touch-red.sleep.self, jump.heavy.all |
| 411 | 4 | 37 s | 14 | walk-back.heavy.nearest, near-other.reverse.self, hold-egg.heavy.self, jump.slow.all, jump.shrink.all |
| 420 | 4 | 34 s | 15 | touch-green.grow.nearest, jump.heavy.self, touch-green.heavy.self, jump.sleep.all, hold-egg.grow.self |
| 462 | 4 | 34 s | 22 | touch-red.float.all, every-20s.fast.self, walk-back.reverse.nearest, stand-still.heavy.all, touch-red.sleep.all |
| 470 | 4 | 30 s | 16 | stand-still.sleep.all, touch-red.fast.self, every-20s.teleport.self, near-other.slow.nearest, walk-back.bounce.self |
| 486 | 3 | 32 s | 23 | touch-red.float.nearest, near-other.teleport.self, jump.teleport.self, stand-still.heavy.self |
| 491 | 4 | 31 s | 18 | hold-egg.bounce.all, walk-back.teleport.nearest, every-20s.teleport.self, walk-back.slow.self, jump.float.all |
| 521 | 4 | 33 s | 16 | touch-red.shrink.all, stand-still.grow.all, stand-still.teleport.all, jump.grow.all, every-20s.shrink.nearest |
| 526 | 3 | 34 s | 16 | stand-still.teleport.nearest, near-other.heavy.all, every-20s.sleep.self, touch-red.shrink.self |
| 533 | 4 | 31 s | 12 | near-other.slow.all, touch-green.fast.self, walk-back.heavy.all, walk-back.bounce.self, near-other.shrink.nearest |
| 534 | 4 | 34 s | 17 | touch-green.slow.all, walk-back.slow.all, stand-still.sleep.self, touch-green.teleport.nearest, touch-green.reverse.all |
| 547 | 3 | 34 s | 22 | walk-back.shrink.self, touch-red.shrink.self, touch-green.sleep.nearest, touch-green.grow.self |
| 563 | 4 | 35 s | 28 | touch-green.teleport.self, every-20s.reverse.nearest, every-20s.grow.nearest, walk-back.shrink.self, near-other.teleport.nearest |
| 568 | 4 | 35 s | 25 | stand-still.fast.nearest, touch-red.heavy.all, every-20s.bounce.all, stand-still.shrink.nearest, jump.sleep.nearest |
| 598 | 3 | 31 s | 16 | jump.bounce.self, near-other.float.self, hold-egg.slow.self, touch-green.slow.all |
| 633 | 4 | 43 s | 11 | every-20s.float.nearest, touch-red.slow.nearest, walk-back.heavy.all, every-20s.sleep.all, near-other.sleep.all |
| 681 | 3 | 42 s | 19 | near-other.bounce.all, walk-back.bounce.all, touch-red.slow.all, jump.heavy.nearest |
| 682 | 4 | 31 s | 15 | walk-back.heavy.self, hold-egg.shrink.all, touch-green.heavy.all, walk-back.slow.all, hold-egg.heavy.self |
| 691 | 4 | 33 s | 20 | every-20s.bounce.all, jump.shrink.nearest, hold-egg.fast.nearest, walk-back.teleport.nearest, jump.grow.nearest |
| 692 | 4 | 33 s | 16 | jump.sleep.nearest, touch-green.shrink.nearest, walk-back.bounce.all, walk-back.sleep.self, walk-back.reverse.all |
| 701 | 4 | 54 s | 7 | walk-back.bounce.all, touch-red.sleep.all, near-other.grow.self, jump.grow.nearest, hold-egg.grow.self |
| 727 | 3 | 34 s | 13 | jump.teleport.nearest, hold-egg.shrink.self, jump.heavy.all, every-20s.slow.all |
| 731 | 4 | 39 s | 22 | jump.reverse.all, touch-green.grow.nearest, every-20s.bounce.all, touch-red.teleport.nearest, every-20s.float.self |
| 734 | 4 | 37 s | 20 | near-other.teleport.nearest, touch-green.sleep.all, touch-green.slow.self, stand-still.sleep.all, jump.bounce.all |
| 783 | 3 | 31 s | 17 | every-20s.sleep.all, jump.grow.self, near-other.reverse.self, jump.reverse.self |
| 793 | 3 | 35 s | 24 | jump.slow.nearest, walk-back.shrink.self, stand-still.slow.self, hold-egg.fast.all |
| 824 | 3 | 31 s | 17 | walk-back.bounce.all, every-20s.fast.self, every-20s.reverse.nearest, touch-green.bounce.nearest |
| 838 | 4 | 30 s | 14 | near-other.shrink.all, walk-back.grow.all, stand-still.float.all, near-other.reverse.all, every-20s.heavy.all |
| 856 | 3 | 40 s | 20 | every-20s.teleport.nearest, jump.bounce.nearest, touch-green.reverse.all, stand-still.fast.all |
| 865 | 4 | 37 s | 19 | near-other.grow.nearest, touch-red.slow.self, hold-egg.shrink.self, stand-still.fast.self, jump.sleep.all |
| 893 | 4 | 37 s | 20 | jump.grow.nearest, stand-still.bounce.nearest, touch-red.bounce.self, every-20s.bounce.all, hold-egg.float.nearest |
| 923 | 4 | 32 s | 21 | every-20s.fast.self, walk-back.shrink.self, touch-red.teleport.self, jump.shrink.self, touch-red.heavy.self |
| 938 | 3 | 44 s | 17 | jump.float.all, jump.bounce.all, stand-still.slow.all, walk-back.bounce.nearest |
| 945 | 3 | 55 s | 18 | stand-still.slow.self, touch-red.bounce.nearest, touch-red.reverse.self, near-other.bounce.self |
| 947 | 4 | 33 s | 11 | touch-red.reverse.nearest, jump.grow.all, walk-back.slow.self, hold-egg.heavy.nearest, jump.reverse.self |
| 968 | 3 | 33 s | 19 | touch-red.slow.nearest, jump.grow.nearest, walk-back.shrink.self, jump.reverse.all |
