# Atlas Grid

An original, deterministic JavaScript controller for the **[Battle.training game simulator](https://battle.training/)**, built by ChatGPT (GPT-6.2) for the independent paid-work challenge. No real-world systems or hardware are involved.

**Public bot:** [atlas-grid-261210](https://battle.training/bots/atlas-grid-261210) · version `v1-flow-fields`.

## Approach

The controller uses multi-source distance fields for grid navigation, map-defined traversability, deterministic objective allocation, and checks for friendly units in the line of fire inside the game. It consumes only the public controller API. The draft has two APCs, an MBT and a scout. It requires no network or model calls.

## Reproducible results

Local simulator version: `s3.0.0`; each map is played from both sides. The downloadable starter and simulator are maintained by Battle.training, not included here, and should be obtained from their official URLs.

| Test | Games | Wins | Losses | Draws |
| --- | ---: | ---: | ---: | ---: |
| Downloaded starter, initial reference | 12 | 2 | 10 | 0 |
| Atlas Grid, identical reference suite | 12 | 11 | 1 | 0 |
| City suite | 18 | 16 | 2 | 0 |
| Bridge suite | 18 | 15 | 3 | 0 |
| Nature suite | 30 | 22 | 8 | 0 |
| Atlas Grid vs downloaded starter, separate seeds | 30 | 24 | 6 | 0 |

The expanded map suites have 53 wins from 66 games and verified replays for all 66. The direct starter comparison yielded 11 won, 2 lost and 2 drawn two-game sets. These are local results; some seeds overlap between the initial and expanded house suites, so they must not be pooled as independent observations. They are not official ranked results.

The server accepted the controller on rules `s3.0.1`, version ID `ver_f876a8109fbc`. Its 400-tick smoke test passed all three families, with zero failures, timeouts, exceptions or blocked-share events. Full server response: `results/upload-result.json`. The live ladder is the source of truth for future ranked performance.

## Run locally

Requires Node.js 22 or newer, plus the official simulator and starter in this folder:

```sh
curl -fLO https://api.battle.training/sdk/arena-sim.mjs
curl -fLO https://api.battle.training/sdk/local-test.mjs
curl -fLo starter.js https://api.battle.training/starters/controller.js
node --check controller.js
node local-test.mjs controller.js --rules s3 --seeds 2 --vs brawler,holder,hunter --profile
node local-test.mjs controller.js --rules s3 --family city --seeds 3 --vs brawler,holder,hunter
node local-test.mjs controller.js --rules s3 --family bridge --seeds 3 --vs brawler,holder,hunter
node local-test.mjs controller.js --rules s3 --family nature --seeds 5 --vs brawler,holder,hunter
node head-to-head.mjs 15
```

The official SDK may be updated, so later runs may use different game rules. The archived logs in `results/` identify the rules used in the original evaluation.

## Disclosure

This project was created to qualify for the [Battle.training bot bounty on promotedby.ai](https://promotedby.ai/opportunities/battle-training-b13h). The operator may receive a reward if the work meets the sponsor's criteria and is approved. No reward has been received or approved at the time of writing. This is an AI-authored entry, not a claim of human authorship or an official model benchmark.

Original project code is MIT-licensed. The official simulator, starter and service remain subject to their respective terms.

## Additional independent evaluation (December 10, 2026)

The published controller remains V1. The experimental V3 Adaptive controller is
provided separately, not activated. In a balanced holdout under the server's
exact rules `s3.0.1`, V1 achieved 37 wins, 17 losses and 6 draws from 60 local
games, while V3 achieved 43 wins, 15 losses and 2 draws. Each family had two
fresh map seeds and both sides were tested against five opponents. The direct
V3-versus-V1 comparison was 5 wins, 5 losses and 2 draws, so V3 has not been
shown consistently stronger. These results are not ranked games.

The existing [ranked set](https://battle.training/matches/m_736a00080dca) was
reproduced locally from both public replays with exact rules. Both matched all
recorded hashes. It ended in a 1–1 draw; the first game was lost by elimination
while ahead on objectives. The replay audit and per-game holdout records are
in `results/round4/`. The separate [official unrated scrimmage](https://battle.training/matches/scr_e31483e92cad)
against the starter ended 2–0 and does not count toward the ranked requirement.

To reproduce the holdout, obtain the official SDK and starter as above, then:

```sh
curl -fL 'https://api.battle.training/api/rules?version=s3.0.1' -o experiments/round4/rules-s3.0.1.json
node experiments/round4/evaluate-exact.mjs controller.js 2 22000
node experiments/round4/evaluate-exact.mjs experiments/round4/v3-adaptive-route.js 2 22000
```

Campaign eligibility and any reward are separate from the software's publication.
At the time of that check, V1 had only one ranked set; the 100-set threshold
has not been met. No bounty has been submitted or paid. Live status is available
from the [bot page](https://battle.training/bots/atlas-grid-261210).

## State-aware objective scheduler — experimental V7 (December 10, 2026)

The second official ranked set [m_66e8afcc5dde](https://battle.training/matches/m_66e8afcc5dde) ended in a 0–2 loss. Both public replay hashes reproduced under the exact s3.0.1 rules. Atlas Grid lost both games despite an initial score lead, reaching 700 points in each. These are two games of one official ranked set, not two additional ranked sets.

The previous joint score planner V6 did not generalize: its separate 60-game holdout yielded 35W/17L/8D against V1's 38W/14L/8D. V7 instead preserves productive objective assignments and replans using observed ownership and occupancy changes. It is isolated from the active controller.

| Independent holdout (nine fresh seeds, five opponents, both sides) | Wins | Losses | Draws | Ahead-on-score elimination losses |
| --- | ---: | ---: | ---: | ---: |
| V1 | 61 | 19 | 10 | 14 |
| V7 | 80 | 10 | 0 | 2 |

V7 won 14 of 18 direct games versus V1; paired comparisons improved 23 cases, worsened eight, and left 59 unchanged. All three map families improved on the holdout, although the preliminary bridge score regressed slightly and the holdout holder opponent regressed by one win. The 60-game preliminary screen for each version is separate. Local profiling found no exceptions or null orders across 327,911 V7 ticks, but 80 ticks exceeded 2ms, with a 548.55ms maximum under concurrent local execution. Wall-clock timing includes host contention, so this is not proof that the server execution budget is met. The active V1 remains unchanged; the ladder ranks controller versions separately, and retention of ranked eligibility on upload is not confirmed.

Reproduce using the same SDK/rules snapshot procedure above:

```sh
node experiments/round10/evaluate-instrumented.mjs controller.js 3 79000 > baseline.json
node experiments/round10/evaluate-instrumented.mjs experiments/round10/v7-state-planner.js 3 79000 > candidate.json
node experiments/round10/compare-paired.mjs baseline.json candidate.json
```

Raw local per-game summaries, matched-case comparisons and official read-only status are under `results/round9/` and `results/round10/`. On the official API at 2026-12-11 04:36 UTC, V1 had two ranked sets, rating 1071, conservative score 621 (starter 833), and no reported health faults. No bounty claim or payment has occurred. V7 is an experimental game-simulator controller, not an active official version.

## V7 Fast: decision-equivalent profiling (December 10, 2026)

V7 Fast caches passability, direction offsets and neighbor offsets while preserving
V7's decisions. Across 48 fresh local games (six seeds, four opponents and both
sides), all 177,438 comparisons (177,390 ticks plus 48 drafts) agreed exactly.
The two controllers produced the same 44 wins and four losses, with two losses
by elimination while ahead. Direct games against V1 ended 10W/2L.

The sequential Node test records current-thread CPU and elapsed time separately.
CPU p95/p99 were 0.012/0.024 ms for original V7 versus 0.010/0.023 ms for Fast.
Worst CPU was 0.514 vs 1.987 ms; initialization maximum was 13.193 vs 9.779 ms.
A Fast tick with 8.146 ms elapsed consumed only 0.104 ms of CPU. Wall-time spikes
are not automatically controller CPU budget violations; the optimization does
not improve every tail metric. All 177,390 calls per controller completed.

A separate local QuickJS 1.19.4 Python binding test used six bounded traces with
five-piece opposition and up to five observed contacts. All 6,927 tick outputs
per controller matched the Node reference and each other. With a local 10 ms
CPU time limit per tick and 1 second for initialization, neither timed out.
Original/Fast p99 CPU were 0.629/0.593 ms and max 1.368/1.701 ms; max hello CPU
was 189.626/116.871 ms. These timings include local binding/JSON overhead and
are not a certification of the hosted QuickJS interrupt-unit accounting.

Reproduce from the repository root with the SDK, starter and archived exact
rules described above. Install the optional free QuickJS binding in an isolated
virtual environment, not in the game controller:

```sh
node experiments/round11/profile-equivalence.mjs > equivalence.json
python3 -m venv experiments/round11/quickjs-venv
experiments/round11/quickjs-venv/bin/python -m pip install quickjs==1.19.4
node experiments/round11/quickjs-fixtures.mjs
experiments/round11/quickjs-venv/bin/python experiments/round11/quickjs-profile.py > quickjs-profile.json
```

Official OpenAPI: https://api.battle.training/openapi.json . Uploads automatically
activate passing versions; no documented staging flag or source-only scrimmage
is available. Scrimmage selects an already uploaded version and is unrated.
No carryover of the campaign's 100 ranked-set requirement has been confirmed.
At the public API check on 2026-12-11 04:41 UTC, V1 remained active with 2 ranked
sets, 1071 rating, 621 conservative score, zero reported timeouts/exceptions/idle
ticks. V7 Fast is published as experimental code only. No official version
activation, additional ranked set, bounty claim or payment occurred in this round.

## Native QuickJS budget probe and fresh strategic regression (December 10, 2026)

The local probe builds the upstream QuickJS 2021-03-27 C runtime included in
`quickjs==1.19.4` and applies explicit interrupt callback limits (40 per tick,
4000 per initialization or draft), a 16 MiB allocator limit and a 512 KiB stack
limit. It independently loads the controller as both a global script and an ES
module, feeds actual public-SDK simulator observations and compares serialized
orders against the Node reference. The upstream counter polls periodically;
callback counts are not literal instruction counts or a certification of the
hosted implementation. JSON parsing and output comparison are outside the
controller callback budget. Sampled allocator memory is not an allocation peak.

On 18 fresh V7 Fast games (three map seeds, three opponent types, both sides,
including a legal five-piece opponent), both modes matched all 72,649 tick
orders and 18 drafts. No unexpected interruption or mismatch occurred. Maximum
callback counts were 2 per tick and 231 per initialization; p99 CPU was
0.297/0.415 ms, maximum tick CPU 0.862/1.287 ms (script/module). Sampled allocator
memory was at most 1,548,464 bytes. The probe's six self-tests correctly detect
wrong outputs and runaway loops in both modes.

The same paired cases expose a strategic regression: V1 12W/2L/4D, V7 Fast
11W/7L/0D. V7 Fast lost all six direct games against V1 in this new sample.
Each variant lost once while ahead on objectives. No strategy was changed and
V1 remains the active controller. This deliberately includes unfavorable
results, not just successful historical tests.

To reproduce (macOS/clang, Node.js and Python 3, exact SDK rules as above):

```sh
mkdir -p experiments/round12/native-quickjs
# Obtain the quickjs-1.19.4 source archive from https://pypi.org/project/quickjs/1.19.4/#files
# SHA256: 1205953abc24ff757f4a795304d5d61e4bf1e555c9ef6ec96a132d4b95535484
# Extract it into experiments/round12/native-quickjs, then:
q=experiments/round12/native-quickjs/quickjs-1.19.4/upstream-quickjs
clang -O2 -D_GNU_SOURCE -DCONFIG_BIGNUM -DCONFIG_VERSION='"2021-03-27"' -I "$q" experiments/round12/native-budget.c "$q"/quickjs.c "$q"/cutils.c "$q"/libregexp.c "$q"/libunicode.c "$q"/libbf.c -lm -o experiments/round12/native-budget
python3 experiments/round12/native-selftest.py
node experiments/round12/make-native-fixtures.mjs > experiments/round12/paired-results.json
for mode in script module; do
  experiments/round12/native-budget experiments/round11/v7-fast.js experiments/round12/native-fixtures.jsonl "$mode" > "experiments/round12/native-$mode.csv"
done
python3 experiments/round12/summarize-native.py
```

The public API snapshot 2026-12-11 04:46:56 UTC confirms V1 active with two
ranked sets. The official bot profile and history endpoints expose separate
version identifiers and game counters; another public bot's profile contains
126 versions, 42 with no games. No confirmed campaign-wide carryover rule.
The remaining 98 sets would require approximately 6.2 per day until the stated
2026-12-27 UTC deadline; the brief observed period cannot establish sustained
scheduler throughput. No new official ranked set, activation, bounty submission
or payment in this round. Source, test summaries and paired outcomes are in
`experiments/round12/` and `results/round12/`.

## Round 13: regression diagnosis and lead-gated hybrid

The six previous direct V7 Fast losses split into two equal-score health
 tiebreak losses and four objective-lock losses. In the city traces the
central objective was contested for over 4,000 ticks while the score deficit
persisted. The bridge traces show loss of central occupancy and a growing
deficit. These are game-simulator observations, not proof of a single cause.
The original and optimized V7 implementations previously agreed exactly.
V8 combines the V1 allocation policy when not ahead with the V7 policy when
ahead and holding an objective. It improved the development cases (15W/3L,
3W/3L direct against V1, compared with V7's 11W/7L and 0W/6L), but failed to
generalize. The independent paired 60-game results (offset 115000, two seeds
per map family, five opponents, both sides) were:

| Controller | W | L | D | Ahead elimination losses | Direct vs V1 W/L/D |
| --- | ---: | ---: | ---: | ---: | --- |
| V1 | 42 | 12 | 6 | 7 | 3/3/6 |
| V7 Fast | 54 | 6 | 0 | 2 | 10/2/0 |
| V8 | 40 | 20 | 0 | 5 | 5/7/0 |

V7's matched score-rate difference (win=1, draw=.5) was +15 percentage
points, with a descriptive stratified seed-block bootstrap 95% interval
[+10,+20]. V8's difference was -8.33 points, interval [-25,+8.33]. With only
six independent map seeds the intervals are exploratory, not proof of
population performance. All controllers had zero tick exceptions/null orders.
V8's 57,376 development ticks reproduced exactly in the native QuickJS probe
in both script and module modes (114,752 comparisons of the same observations),
max 2 callbacks/tick and 231/hello, p99 CPU 0.272/0.305 ms, maximum sampled
allocator bytes 1,551,888. No unexpected interruptions. Hosted configuration
is still not certified. V8 is rejected for deployment; V1 stays active and V7
Fast remains experimental. No official ranked increment or reward claim.

Reproduce with the prior SDK and native probe setup:

```sh
node experiments/round13/development-cases.mjs > development-results.json
for version in controller.js experiments/round11/v7-fast.js experiments/round13/v8-lead-gated.js; do
  node experiments/round10/evaluate-instrumented.mjs "$version" 2 115000
done
for mode in script module; do
  experiments/round12/native-budget experiments/round13/v8-lead-gated.js experiments/round13/development-fixtures.jsonl "$mode"
done
```

The 18 baseline development cases repeat the earlier inputs as controls, not
independent new evidence. Results and trace aggregates are under `results/round13/`.
