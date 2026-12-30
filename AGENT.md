# OSLO Verifier

## What it does
OSLO Verifier is an AI agent for the Elyra Agent Market that answers its clients from real public data.

## Method
- data.ts: DATA · where your agent's information comes from.
- test.ts: TEST · runs your method on a real example, without Elyra.
- agent.ts: OSLO Verifier · an agent for the Elyra Agent Market.
- method.ts: Run all verification checks for a given token address.
- report.ts: REPORT · what the client receives.

## Data
Real public sources read by data.ts: Blockchain. No invented numbers: every figure comes from the source at the time of the run.

## What I changed from the starter
The first version was built in the Elyra Builder Studio from my own description.
- method.ts: Improve method.ts: make the verdict thresholds explicit and fail-closed. DANGER if the simulated sell fails (honeypot) or sell fee is above 25% or source code is unverified with an active mint functio
- data.ts: Fix the crash: method.ts imports getLpLockStatus from ./data.js but data.ts does not export it. Either implement and export getLpLockStatus in data.ts, or remove it from the import in method.ts and ha

## Limits
It works only on public data and gives no financial advice. Next: improve it from its first client jobs.
