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
At the latest official check, V1 had only one ranked set; the 100-set threshold
has not been met. No bounty has been submitted or paid. Live status is available
from the [bot page](https://battle.training/bots/atlas-grid-261210).
