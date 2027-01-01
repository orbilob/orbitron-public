← [START HERE](../START%20HERE.md)

# 🛰️ The three parts

Three parts, in one direction, with nothing flowing back. One collects, one tests,
one puts the result to work.

Each part has a job and **something it is forbidden to do**. A part that both collects
and judges its own collection has no way to be wrong out loud.

---

## 📡 ORPROBE — *data collection*

Brings data in and **computes nothing**. That last clause is the whole design: a
collector that also interprets is a collector whose mistakes are invisible, because
the interpretation hides them.

| Process | What it does |
|---|---|
| **Market Data** | takes a sample of the market every minute — fetch, validate, store |
| **News & Macro** | reads the feeds, the macro releases and the on-chain values |
| **Raw Archive** | keeps everything exactly as it arrived |

---

## 🧪 ORLAB — *research & validation*

Most ideas tested here turn out to hold nothing. That is not a failure of the lab. It
is the lab working.

| Process | What it does |
|---|---|
| **Data Quality** | checks the data **before** anyone analyses it |
| **Event Selection** | picks the qualifying events out of the stream |
| ⭐ **Statistical Validation** | decides whether there is an edge at all — and usually decides there is none |

Statistical Validation counts overlapping events once, builds a baseline that does not
overlap itself, charges the cost of acting, and corrects for having asked the same
question several ways (Benjamini–Hochberg). Every one of those exists to make a
positive result *harder* to obtain.

→ [The v2 validation engine](The%20v2%20validation%20engine.md) — what was broken in v1,
and why it mattered.

---

## ⚙️ ORCORE — *analysis & operations*

Where a pattern gets an identity and runs on the live market.

| Process | What it does |
|---|---|
| **Pattern Registry** | a pattern with no identity is not admitted |
| ⭐ **Signal Pipeline** | one machine, never modified for a new pattern |
| **Outcome Tracking** | comes back later and records what actually happened |

A pipeline adjusted for each pattern would be a different analysis each time, and
nothing measured through it could be compared with anything else.

Outcome Tracking exists because a pattern speaks at 16:43 and is proved right or wrong
at 17:43 — and it cannot sit and wait, it has to watch the next minute. So a separate
process returns when the answer is ready and writes it down.

→ [The signal pipeline](../03%20%E2%80%94%20THE%20SYSTEM/The%20signal%20pipeline.md)

---

## 🎓 From signal to test: four stages

What leaves the pipeline is a bare signal. Four stages stand between it and anything
worth acting on:

| # | Stage | What happens |
|---|---|---|
| 1 | **Signal** | a pattern saw something — no context yet, no weight |
| 2 | **Context** | the signal gets the day it was born in: events, news, flows |
| 3 | **Assessment** | everything is weighed together and packaged into a fixed format |
| 4 | **Paper testing** | the packaged signal is tried on the live market, on paper |

Stage 3 ends in a **document**, not a function call — a small fixed record with a
version, which anything downstream reads. A format can be written down, read back six
months later and compared. A function call can only be run.

→ [Contracts and formats](Contracts%20and%20formats.md)

---

## ⚠️ What is not being claimed

- **Assessment is mostly designed, not built.** Its output format exists as code; the
  weighing itself does not.
- **Paper is paper.** Signals have been tried on the live market since September 2026,
  without real money.
- **Nothing here has been proven profitable.** One pattern, Draugr, is validated — it
  warns of hours that move, not of where they go. The direction of Madriu and Xolotl
  failed its first forward test; Hypatia and Awohali are not measured yet.

## 🔗 Related

[The signal pipeline](../03%20%E2%80%94%20THE%20SYSTEM/The%20signal%20pipeline.md) · [The chain](../03%20%E2%80%94%20THE%20SYSTEM/The%20chain.md) · [The v2 validation engine](The%20v2%20validation%20engine.md) · [Contracts and formats](Contracts%20and%20formats.md) · [Repositories](Repositories.md)
