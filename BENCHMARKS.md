# Tracking Vega performance on main

**Design proposal for review** · Start with one nightly GitHub Actions run on
`main`. Send four timings to Datadog and keep the underlying samples with the
run. Use the first two weeks to measure noise and cost. No merge or release
would depend on these results.

The question for maintainers is **which Vega operation got slower, by how much,
and between which revisions?** A chart can still appear quickly while every
subsequent pan gets slower. A single suite score would hide that distinction.

## Why these workloads

[Reactive Vega](https://idl.cs.washington.edu/papers/reactive-vega-architecture/)
describes how changes propagate through a streaming dataflow. Vega's
[historical benchmarks](https://github.com/vega/vega/tree/cabcc323ed968891907d5125d1f09053d42c2ccb/benchmarks)
exercised interactions and small data changes, including updates to 1% of rows.
Keep that distinction between changing the view and changing the data. Replace
random mouse paths with repeatable signal changes so each revision does the
same work.

There is a concrete reason to include dense symbols.
[PR #4345](https://github.com/vega/vega/pull/4345) reported a drop from 144 ms
to 16 ms for symbol bounds on an 800,003-symbol workload. Our smaller chart
times the whole update, so those numbers are motivation only. A useful pilot
experiment is to replay that change and see how much of it survives in the
whole-view measurement.

## Four measurements

Use two small, versioned specs with fixed dimensions, seeded in-memory data
and no external resources. Run the checkout's Vega packages in Node with
rendering disabled except for SVG export. Follow the
[scene tests](packages/vega/test/scene-test.js) for deterministic randomness
and font metrics. Adapt the [histogram](packages/vega/test/specs-valid/histogram.vg.json)
and [pan and zoom](packages/vega/test/specs-valid/panzoom.vg.json) examples
without depending on mutable gallery files or browser events.

| Case | Timed operation, in milliseconds | Check after timing |
| --- | --- | --- |
| `scatter_init` | From a decoded spec with 10,000 points, parse, construct a fresh View and await its first evaluation. | Exactly 10,000 symbols with expected sample positions and bounds. |
| `scatter_pan` | On an evaluated scatterplot, shift the x domain by a fixed amount and await the next evaluation. | Selected symbols move by the expected distance and the count stays fixed. |
| `histogram_update` | On 100,000 rows, apply one prepared changeset replacing 1,000 rows and await rebinning, aggregation and scene updates. | Bin counts match an independent reference and sum to 100,000. |
| `scatter_svg` | On an evaluated scatterplot, time the complete [SVG export](packages/vega-view/src/render-headless.js), including its evaluation and renderer setup, through receipt of the string. | The SVG parses and contains the expected plotted symbols. |

Initialization measures a new view in a warm process. Pan measures one update
through scene construction. Neither predicts browser frame rate. If users need
pointer-to-paint latency, add a separate browser suite with a controlled
renderer and hardware profile. Keep its results separate from Node timings.

## When to run

| Trigger | What we learn | Trade-off |
| --- | --- | --- |
| Nightly on the current head of `main` (proposed) | A regular trend, including repeat measurements on quiet days. | Several changes may land between points. A slowdown fixed the same day can disappear. |
| Every push to `main` | Usually narrows a change to one merge, including squash merges. | Cost follows push volume. A push can contain several commits. |
| Manual replay | Compares a suspected revision with a known good one. | For diagnosis only. Keep results out of the nightly series. |

Run at 04:17 UTC, record the actual checkout SHA and execution time, and
serialize scheduled runs. Keep the benchmark independent of the
[test matrix](.github/workflows/test.yml), coverage instrumentation and JUnit
reporting. A five-minute target including setup would cost about 150 runner
minutes per 30 days at one run per day. This is a budget assumption, pending
measurement. At the same duration, ten pushes per day would cost about 1,500
minutes per month.

If narrowing the revision range repeatedly takes more time than the extra
runs cost, move the stable cases to pushes. Retain nightly runs for larger
workloads and quiet-day checks. Give each cadence its own series if both run.

## What makes two runs comparable

- Start with one pinned Node 22 patch, one x64 Ubuntu image label and the
  repository lockfile. Record the resolved runner image, CPU model, Node/V8,
  lockfile digest and suite version. Hosted runners can differ even under one
  label. Flag environment changes before attributing a shift to Vega.
- Run cases serially. Start with three fresh processes per case, five untimed
  warm-ups and 15 measured operations per process. Use a monotonic clock.
  Recreate the same starting state outside each interval, including fresh input
  objects, and dispose of views afterward. Keep garbage collection pauses in
  the samples. Check for warm-up drift during calibration.
- Take the median per process, then the median of those three values for each
  case. Retain every sample and the process medians. Compare variation across
  independent runners as well as within a run. More iterations on one machine
  cannot measure differences between machines.
- Reject the suite on a failed assertion, missing case, runtime error or
  invalid timing. Preserve diagnostics and publish no timings for that run.
  Bump the suite version for changes in workload, timing boundaries or sampling
  protocol. Establish a fresh baseline after a version or runtime change.

## What reaches Datadog

Publish one **gauge** named `vega.benchmark.duration` with unit milliseconds,
one point per case at run completion. Each point is already a run median.
A gauge preserves the value being compared. A distribution of pooled samples
would answer a different question about individual operations across runs.

| Destination | Contents |
| --- | --- |
| Metric tags | `service:vega`, `env:ci`, `suite:v1`, `runtime:node22`, `runner:linux_x64`, `cadence:nightly`, and one of the four `case` values above |
| Actions summary and 30-day artifact | UTC timestamp, SHA and commit comparison against the last successful revision, run URL, environment, fixture seed, samples, medians, checks and, in the summary, publication status |

That yields four intended tag combinations for the pilot. Omit host identity,
SHA, run ID and dependency versions from metric tags. Verify actual custom
metric usage and retention with the Datadog owner before expanding coverage.
Use the same Datadog site as the test workflow and expose the API key only to the
trusted scheduled publication step. PRs and manual comparisons need no key.
Upload the artifact first. On publication failure, retry transient errors
with the original timestamp, then mark the benchmark job unsuccessful and
retain the report. Never substitute zero for missing data.

Show four time-series panels with independent millisecond axes, lower being
faster. Filter to one suite, runtime, runner and cadence. Disable interpolation
and show the last successful publication time. Link to the Actions run list
so a maintainer can match a point by UTC time. The pilot owner should investigate
any gap over 36 hours, including cases where the workflow never ran.

## From a slow point to a decision

1. **Calibrate.** Run the same revision on at least ten independent runners
   before enabling notifications. For each case, measure the spread of run
   medians and replay a known change. If runner noise masks the effect of
   interest, adjust the workload or test a fixed runner before adding alerts.
2. **Flag a candidate.** As a starting rule, compare each case with the median
   of its previous seven comparable successful nights. Flag two consecutive
   nights more than 15% slower than the same frozen baseline. Require the
   change to exceed three times the median absolute deviation of those seven
   values as well. Revisit both thresholds after the pilot. Keep this rule
   advisory and evaluate it on run summaries before automating it.
3. **Confirm.** For example, a 20 ms baseline with a 0.5 ms median absolute
   deviation and two nights at 24 and 25 ms clears both thresholds. Check
   image and CPU changes first. Compare the last good SHA and first slow SHA
   on the same runner with the same suite, alternating execution order. If
   the gap persists, narrow the commit range and open an issue with the
   affected case, absolute and relative change, and both reports. If it
   disappears, record the inconclusive result and investigate runner noise.

## Pilot exit criteria and review questions

Start with artifact-only runs. Confirm that a deliberately incorrect result
is rejected and that the previous and current builds can be compared. Then
enable nightly publication for two weeks. Verify all four dashboard values
against their reports, exercise a missed upload, and record actual runner
minutes, series count and same-revision variability.

Before expanding, maintainers should decide the following.

- Is next-day detection sufficient, or does identifying the exact merge
  justify paying for every push?
- Is a sustained 15% slowdown the right target for each case? Which cases
  can reliably detect it on hosted runners?
- Who reviews slowdowns and missing runs, and what monthly runner and Datadog
  budgets should trigger a review?

For a later interactive companion, the
[Observable Vega performance tests](https://observablehq.com/@vega/vega-performance-tests)
are a reference for discussion. Keep the versioned CI cases reproducible
independently of any live notebook.
