# Simulation report — 1000 rounds

| Measure | Value |
|---|---|
| Eggs per round (mean / median) | 23.7 / 24 |
| Seconds per egg (mean) | 7.6 s |
| Rounds with no egg at all | 0 |
| Stalled (≥ 30 s no progress) | 4.5% |
| Players helpless > 50% of a round | 0 |
| Egg slips per round (mean) | 3.81 |

## Hardest laws (lowest mean eggs in rounds that had them; overall mean 23.7)

| Law | Rounds | Mean eggs | Stalled |
|---|---|---|---|
| jump.heavy.all | 14 | 15.0 | 21.4% |
| hold-egg.heavy.all | 16 | 15.9 | 12.5% |
| jump.heavy.self | 13 | 16.6 | 0.0% |
| near-other.grow.all | 11 | 17.0 | 0.0% |
| jump.grow.all | 23 | 17.7 | 17.4% |
| near-other.heavy.self | 22 | 17.8 | 4.5% |
| near-other.heavy.all | 12 | 17.9 | 0.0% |
| jump.grow.nearest | 14 | 18.0 | 21.4% |
| hold-egg.heavy.self | 23 | 18.2 | 0.0% |
| near-other.heavy.nearest | 16 | 18.6 | 6.3% |
| jump.grow.self | 17 | 18.8 | 5.9% |
| walk-back.slow.all | 13 | 18.8 | 23.1% |

## Stalled rounds

| Seed | Players | Longest stall | Eggs | Laws |
|---|---|---|---|---|
| 13 | 4 | 40 s | 11 | touch-red.shrink.nearest, stand-still.slow.nearest, walk-back.float.self, jump.grow.all, touch-red.float.self |
| 76 | 3 | 37 s | 14 | near-other.heavy.self, hold-egg.shrink.all, stand-still.bounce.self, stand-still.heavy.all |
| 87 | 3 | 35 s | 17 | walk-back.shrink.nearest, hold-egg.reverse.nearest, walk-back.heavy.all, touch-red.shrink.all |
| 88 | 4 | 37 s | 19 | touch-green.fast.nearest, every-20s.bounce.nearest, jump.teleport.self, jump.bounce.nearest, near-other.bounce.nearest |
| 106 | 3 | 32 s | 23 | walk-back.bounce.all, every-20s.slow.self, walk-back.fast.self, hold-egg.bounce.nearest |
| 110 | 3 | 32 s | 13 | walk-back.sleep.self, walk-back.bounce.self, walk-back.heavy.all, stand-still.teleport.nearest |
| 157 | 3 | 32 s | 20 | every-20s.sleep.nearest, touch-red.fast.all, stand-still.heavy.nearest, jump.bounce.all |
| 160 | 4 | 37 s | 16 | near-other.teleport.all, touch-red.heavy.nearest, every-20s.reverse.self, jump.grow.self, walk-back.bounce.all |
| 179 | 4 | 35 s | 19 | walk-back.slow.all, touch-green.slow.all, stand-still.fast.all, every-20s.grow.self, walk-back.reverse.all |
| 183 | 3 | 37 s | 18 | walk-back.sleep.all, walk-back.bounce.all, jump.teleport.self, touch-red.shrink.nearest |
| 190 | 4 | 80 s | 14 | touch-green.grow.all, hold-egg.teleport.self, hold-egg.grow.all, jump.teleport.all, walk-back.bounce.nearest |
| 203 | 4 | 31 s | 21 | jump.sleep.nearest, walk-back.grow.nearest, jump.teleport.all, hold-egg.bounce.all, stand-still.bounce.nearest |
| 205 | 3 | 38 s | 12 | every-20s.float.all, hold-egg.heavy.all, stand-still.bounce.all, every-20s.slow.self |
| 211 | 3 | 33 s | 17 | touch-red.slow.nearest, walk-back.bounce.all, stand-still.float.all, near-other.bounce.all |
| 227 | 4 | 31 s | 18 | hold-egg.slow.nearest, walk-back.heavy.all, every-20s.float.all, every-20s.teleport.self, hold-egg.bounce.all |
| 248 | 4 | 40 s | 18 | walk-back.grow.nearest, near-other.bounce.self, jump.bounce.self, stand-still.reverse.all, touch-green.teleport.all |
| 265 | 3 | 31 s | 11 | hold-egg.bounce.self, jump.heavy.all, walk-back.teleport.nearest, near-other.heavy.nearest |
| 269 | 3 | 43 s | 13 | touch-green.reverse.self, touch-red.slow.nearest, touch-green.float.self, hold-egg.grow.self |
| 285 | 3 | 35 s | 20 | touch-green.shrink.all, touch-red.heavy.self, jump.bounce.nearest, jump.grow.all |
| 329 | 4 | 31 s | 21 | touch-green.teleport.nearest, every-20s.shrink.self, touch-green.reverse.all, hold-egg.bounce.self, walk-back.sleep.nearest |
| 381 | 3 | 32 s | 26 | touch-green.teleport.all, near-other.bounce.all, touch-green.float.self, stand-still.shrink.nearest |
| 416 | 3 | 35 s | 23 | walk-back.slow.all, jump.reverse.all, touch-green.sleep.nearest, touch-green.fast.self |
| 470 | 4 | 30 s | 21 | stand-still.sleep.all, touch-red.fast.self, every-20s.teleport.self, near-other.slow.nearest, walk-back.bounce.self |
| 486 | 3 | 35 s | 23 | touch-red.float.nearest, near-other.teleport.self, jump.teleport.self, stand-still.heavy.self |
| 521 | 4 | 31 s | 16 | touch-red.shrink.all, stand-still.grow.all, stand-still.teleport.all, jump.grow.all, every-20s.shrink.nearest |
| 530 | 3 | 37 s | 10 | touch-green.teleport.self, hold-egg.heavy.all, every-20s.bounce.all, touch-red.heavy.self |
| 534 | 4 | 34 s | 21 | touch-green.slow.all, walk-back.slow.all, stand-still.sleep.self, touch-green.teleport.nearest, touch-green.reverse.all |
| 547 | 3 | 34 s | 24 | walk-back.shrink.self, touch-red.shrink.self, touch-green.sleep.nearest, touch-green.grow.self |
| 563 | 4 | 35 s | 25 | touch-green.teleport.self, every-20s.reverse.nearest, every-20s.grow.nearest, walk-back.shrink.self, near-other.teleport.nearest |
| 576 | 4 | 34 s | 21 | touch-red.bounce.self, walk-back.reverse.all, hold-egg.reverse.all, every-20s.reverse.all, hold-egg.grow.self |
| 608 | 4 | 34 s | 12 | walk-back.heavy.all, touch-green.fast.nearest, jump.grow.nearest, every-20s.bounce.all, stand-still.reverse.nearest |
| 656 | 3 | 32 s | 19 | touch-green.teleport.all, near-other.reverse.all, hold-egg.teleport.self, jump.heavy.all |
| 691 | 4 | 45 s | 22 | every-20s.bounce.all, jump.shrink.nearest, hold-egg.fast.nearest, walk-back.teleport.nearest, jump.grow.nearest |
| 692 | 4 | 51 s | 16 | jump.sleep.nearest, touch-green.shrink.nearest, walk-back.bounce.all, walk-back.sleep.self, walk-back.reverse.all |
| 727 | 3 | 34 s | 15 | jump.teleport.nearest, hold-egg.shrink.self, jump.heavy.all, every-20s.slow.all |
| 734 | 4 | 37 s | 17 | near-other.teleport.nearest, touch-green.sleep.all, touch-green.slow.self, stand-still.sleep.all, jump.bounce.all |
| 793 | 3 | 35 s | 21 | jump.slow.nearest, walk-back.shrink.self, stand-still.slow.self, hold-egg.fast.all |
| 813 | 3 | 34 s | 16 | hold-egg.grow.all, stand-still.shrink.nearest, stand-still.heavy.nearest, walk-back.bounce.nearest |
| 852 | 4 | 33 s | 13 | walk-back.fast.all, touch-green.heavy.all, touch-green.float.nearest, touch-red.float.all, near-other.grow.nearest |
| 856 | 3 | 40 s | 20 | every-20s.teleport.nearest, jump.bounce.nearest, touch-green.reverse.all, stand-still.fast.all |
| 893 | 4 | 37 s | 18 | jump.grow.nearest, stand-still.bounce.nearest, touch-red.bounce.self, every-20s.bounce.all, hold-egg.float.nearest |
| 938 | 3 | 34 s | 21 | jump.float.all, jump.bounce.all, stand-still.slow.all, walk-back.bounce.nearest |
| 945 | 3 | 43 s | 22 | stand-still.slow.self, touch-red.bounce.nearest, touch-red.reverse.self, near-other.bounce.self |
| 947 | 4 | 33 s | 12 | touch-red.reverse.nearest, jump.grow.all, walk-back.slow.self, hold-egg.heavy.nearest, jump.reverse.self |
| 979 | 3 | 30 s | 32 | every-20s.fast.all, walk-back.bounce.self, stand-still.slow.nearest, hold-egg.shrink.all |
