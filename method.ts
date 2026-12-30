// method.ts
// Implements the verification logic for the OSLO Verifier agent.
// The function `verifyToken` runs a series of checks and returns a Findings
// object whose `points` array contains the verdict as the first element
// followed by any triggered rule descriptions. All thresholds are explicit
// and the logic is fail‑closed: any error or missing data results in a CAUTION
// verdict.

import { Findings } from "./report.js";
import { getSellSimulation, getSellFee, getSourceVerification, getTopHolders,
         getMainPoolLiquidity, getLpLockStatus } from "./data.js";

// Helper to safely run an async check. If the check throws, we treat it as a
// failure that cannot be completed and return a CAUTION result.
async function safeCheck<T>(name: string, fn: () => Promise<T>) {
  try {
    const value = await fn();
    return { ok: true as const, value };
  } catch (e) {
    return { ok: false as const, error: `${name} check failed: ${e}` };
  }
}

/**
 * Run all verification checks for a given token address.
 * @param tokenAddress The contract address of the token to verify.
 * @returns Findings object ready for rendering.
 */
export async function verifyToken(tokenAddress: string): Promise<Findings> {
  const points: string[] = [];
  const evidence: string[] = [];
  const data: Record<string, unknown> = {};

  // 1. Simulated sell (honeypot detection)
  const sellSim = await safeCheck("sell simulation", () => getSellSimulation(tokenAddress));
  if (!sellSim.ok) {
    points.push("CAUTION: could not simulate sell – check incomplete");
    evidence.push(sellSim.error!);
  } else if (!sellSim.value.success) {
    points.push(`DANGER: honeypot detected – sell simulation failed (${sellSim.value.reason})`);
    evidence.push(`Simulation details: ${JSON.stringify(sellSim.value)}`);
  } else {
    data.sellSimulation = sellSim.value;
  }

  // 2. Sell fee check (threshold 25%)
  const feeRes = await safeCheck("sell fee", () => getSellFee(tokenAddress));
  if (!feeRes.ok) {
    points.push("CAUTION: could not retrieve sell fee – check incomplete");
    evidence.push(feeRes.error!);
  } else {
    const feePct = feeRes.value * 100; // assume feeRes.value is a decimal like 0.12
    data.sellFeePct = feePct;
    if (feePct > 25) {
      points.push(`DANGER: sell fee too high – ${feePct.toFixed(2)}%`);
    }
  }

  // 3. Source code verification and active mint function
  const srcVer = await safeCheck("source verification", () => getSourceVerification(tokenAddress));
  if (!srcVer.ok) {
    points.push("CAUTION: could not verify source code – check incomplete");
    evidence.push(srcVer.error!);
  } else {
    data.sourceVerification = srcVer.value;
    if (!srcVer.value.verified) {
      points.push("DANGER: contract source not verified");
    }
    if (srcVer.value.hasMintFunction) {
      points.push("DANGER: contract contains active mint function");
    }
  }

  // 4. Top‑10 holders ownership > 50%
  const holdersRes = await safeCheck("top holders", () => getTopHolders(tokenAddress));
  if (!holdersRes.ok) {
    points.push("CAUTION: could not fetch top holders – check incomplete");
    evidence.push(holdersRes.error!);
  } else {
    const top10Pct = holdersRes.value.top10Pct; // already a percentage number
    data.top10Pct = top10Pct;
    if (top10Pct > 50) {
      points.push(`CAUTION: top‑10 holders own ${top10Pct.toFixed(2)}% (>50%)`);
    }
  }

  // 5. Main pool liquidity < $10,000
  const liquidityRes = await safeCheck("main pool liquidity", () => getMainPoolLiquidity(tokenAddress));
  if (!liquidityRes.ok) {
    points.push("CAUTION: could not determine main pool liquidity – check incomplete");
    evidence.push(liquidityRes.error!);
  } else {
    const liquidityUsd = liquidityRes.value;
    data.mainPoolLiquidityUsd = liquidityUsd;
    if (liquidityUsd < 10_000) {
      points.push(`CAUTION: main pool liquidity low – $${liquidityUsd.toLocaleString()} (< $10,000)`);
    }
  }

  // 6. LP lock status (not locked or not burned)
  const lpLockRes = await safeCheck("LP lock status", () => getLpLockStatus(tokenAddress));
  if (!lpLockRes.ok) {
    points.push("CAUTION: could not check LP lock status – check incomplete");
    evidence.push(lpLockRes.error!);
  } else {
    data.lpLock = lpLockRes.value;
    if (!lpLockRes.value.locked) {
      points.push("CAUTION: LP not locked");
    }
    if (!lpLockRes.value.burned) {
      points.push("CAUTION: LP not burned");
    }
  }

  // Determine final verdict
  const hasDanger = points.some(p => p.startsWith("DANGER"));
  const hasCaution = points.some(p => p.startsWith("CAUTION"));
  const verdict = hasDanger ? "DANGER" : hasCaution ? "CAUTION" : "SAFE";
  // Ensure verdict is first element
  points.unshift(verdict);

  return { title: "OSLO Token Verification", points, evidence, data };
}
