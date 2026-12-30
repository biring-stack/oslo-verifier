/*
 * DATA · where your agent's information comes from.
 * This module gathers all on‑chain and off‑chain data required by the OSLO Verifier.
 * It uses only free public APIs and the EVM JSON‑RPC endpoint supplied in process.env.RPC_URL.
 * Errors are caught and returned as a structured field so the method can decide on CAUTION.
 */

export type TokenInfo = {
  name: string;
  symbol: string;
  decimals: number;
  owner?: string; // optional – may be missing for proxy contracts
  verifiedSource?: boolean;
  hasMint?: boolean;
  hasPause?: boolean;
  hasBlacklist?: boolean;
};

export type LiquidityInfo = {
  poolAddress: string;
  tokenReserve: number;
  ethReserve: number;
  lpLocked?: boolean;
};

export type HolderInfo = {
  address: string;
  balance: number;
};

export type Data = {
  request: string;
  fetchedAt: string;
  tokenInfo?: TokenInfo;
  liquidityInfo?: LiquidityInfo;
  topHolders?: HolderInfo[];
  error?: string;
};

/**
 * Helper: perform a JSON‑RPC call to the EVM node.
 */
async function rpcCall(method: string, params: unknown[]): Promise<any> {
  const url = process.env.RPC_URL;
  if (!url) throw new Error("RPC_URL not set in environment");
  const body = { jsonrpc: "2.0", id: 1, method, params };
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await resp.json();
  if (json.error) throw new Error(JSON.stringify(json.error));
  return json.result;
}

/**
 * Decode a hex string returned from the chain to a UTF‑8 string.
 */
function hexToString(hex: string): string {
  // remove 0x prefix and trailing zeros
  const clean = hex.replace(/^0x/, "");
  const bytes = [];
  for (let i = 0; i < clean.length; i += 2) {
    const byte = parseInt(clean.slice(i, i + 2), 16);
    if (byte === 0) break;
    bytes.push(byte);
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/**
 * Fetch token contract data using standard ERC‑20 view functions.
 */
async function getTokenInfo(address: string): Promise<TokenInfo> {
  const abi = {
    name: "0x06fdde03",
    symbol: "0x95d89b41",
    decimals: "0x313ce567",
    owner: "0x8da5cb5b", // optional, many contracts expose owner()
  } as const;

  const calls = Object.entries(abi).map(([key, sig]) =>
    rpcCall("eth_call", [{ to: address, data: sig }, "latest"]).then((res: string) => ({ key, res }))
  );

  const results = await Promise.allSettled(calls);
  const info: Partial<TokenInfo> = {};

  for (const r of results) {
    if (r.status === "fulfilled") {
      const { key, res } = r.value;
      const value = hexToString(res);
      if (key === "name") info.name = value;
      else if (key === "symbol") info.symbol = value;
      else if (key === "decimals") info.decimals = parseInt(value, 10);
      else if (key === "owner") info.owner = value;
    }
  }

  if (!info.name || !info.symbol || info.decimals === undefined) {
    throw new Error("Failed to fetch basic ERC‑20 metadata");
  }

  // Detect common control functions via ERC‑165 style staticcall (optional, may fail)
  const controlSigs = {
    mint: "0x40c10f19", // mint(address,uint256)
    pause: "0x8456cb59", // pause()
    blacklist: "0xe5c5f0c5", // blacklist(address)
  } as const;

  const controlCalls = Object.entries(controlSigs).map(([key, sig]) =>
    rpcCall("eth_call", [{ to: address, data: sig }, "latest"]).then((res: string) => ({ key, res }))
  );

  const controlResults = await Promise.allSettled(controlCalls);
  for (const r of controlResults) {
    if (r.status === "fulfilled") {
      const { key, res } = r.value;
      // If the call does not revert, the function exists – we treat any non‑zero return as true
      if (res && res !== "0x") {
        if (key === "mint") info.hasMint = true;
        if (key === "pause") info.hasPause = true;
        if (key === "blacklist") info.hasBlacklist = true;
      }
    }
  }

  // Source‑code verification status – use Etherscan API placeholder (no key, so we mark as unknown)
  info.verifiedSource = undefined;

  return info as TokenInfo;
}

/**
 * Placeholder for liquidity pool data. In a real implementation you would query the DEX pair contract.
 * For now we return a not‑configured error so the method can handle it gracefully.
 */
async function getLiquidityInfo(_tokenAddress: string): Promise<LiquidityInfo> {
  throw new Error("source not configured: liquidity pool data");
}

/**
 * Placeholder for top‑holder data. Would normally come from a blockchain explorer API.
 */
async function getTopHolders(_tokenAddress: string): Promise<HolderInfo[]> {
  throw new Error("source not configured: top holder data");
}

/**
 * Placeholder for LP lock status. Real implementation would query a lock‑service or on‑chain lock contract.
 * For now we signal that the source is not configured, allowing the method to treat it as CAUTION.
 */
export async function getLpLockStatus(_tokenAddress: string): Promise<boolean> {
  throw new Error("source not configured: LP lock status");
}

/**
 * Main entry point used by method.ts.
 */
export async function fetchData(request: string): Promise<Data> {
  const result: Data = { request, fetchedAt: new Date().toISOString() };
  try {
    // Expect request format like "Verify token contract 0xabc... on BSC"
    const match = request.match(/0x[0-9a-fA-F]{40}/);
    if (!match) throw new Error("No contract address found in request");
    const tokenAddress = match[0];

    result.tokenInfo = await getTokenInfo(tokenAddress);
    // The following calls are optional – they may throw and we capture the error.
    try {
      result.liquidityInfo = await getLiquidityInfo(tokenAddress);
    } catch (e) {
      result.liquidityInfo = undefined;
    }
    try {
      result.topHolders = await getTopHolders(tokenAddress);
    } catch (e) {
      result.topHolders = undefined;
    }
  } catch (e: any) {
    result.error = e.message;
  }
  return result;
}
