← [START HERE](../START%20HERE.md)

# ⚙️ The signal pipeline

**Many patterns in, one record format out.** Every pattern passes through the same
machine, and the machine is never changed to suit a pattern.

| Part | What it is |
|---|---|
| **Patterns** | all different, each with its own logic |
| **The pipeline** | one machine that runs them and writes what they saw |
| **The record** | one format, always — whatever the pattern |
| **The status** | `validated` or `observation`, carried by every record |

The status is mandatory. A record that does not say whether its pattern was proven
or still in development is a mystery a year later.

---

## How many patterns at once

Five classes of patterns are designed, and since 27 December 2026 all five run
live, one pattern each. Five is a decision about how much to watch at the same time,
not a technical limit: a new pattern is one more line in a registry, and the machine
itself is not touched.

```
            [ ORPROBE ]
                 │
     ┌───────────┴───────────┐
     │  THE SIGNAL PIPELINE  │  ← one machine
     ├────┬────┬────┬────┬───┤
     │ 1  │ 2  │ 3  │ 4  │ 5 │  ← one pattern per class
     └────┴────┴────┴────┴───┘
                 │
         one record format
                 ▼
         [ signals table ]
```

---

## Why formats come before logic

Patterns will be born, change and die. That is their normal behaviour, not a problem.
But if every pattern wrote its own record, six months later Madriu could not be
compared with Draugr, and the accumulated history would be worthless.

> **So the format is fixed first, while it is cheap. The patterns line up inside it
> afterwards.**

The same principle governs the decision passport, the daily file and the database
schema. It has its own page: [Contracts and formats](../04%20%E2%80%94%20THE%20ENGINEERING/Contracts%20and%20formats.md).

---

## The consequence for scale

The pipeline never asks what the time step of its input is. Neither does its research
counterpart. Daily candles go through the same contract as one-minute candles, so the
project is scale-neutral without anything special built for it.

---

## 🔗 Related

[The chain](The%20chain.md) · [Contracts and formats](../04%20%E2%80%94%20THE%20ENGINEERING/Contracts%20and%20formats.md) · [The v2 validation engine](../04%20%E2%80%94%20THE%20ENGINEERING/The%20v2%20validation%20engine.md) · [The permanent archive](../02%20%E2%80%94%20THE%20RESEARCH/The%20permanent%20archive.md)
