/*
 * TEST · runs your method on a real example, without Elyra.
 * Run it with: npm test
 * This file calls the agent's core method directly with a few realistic
 * token‑verification requests and prints the Markdown report that would
 * be sent back to a client.
 */
import { run } from "./method.js";

(async () => {
  // Example 1 – a well‑known token on BSC (USDT‑BSC)
  const request1 = "Verify token contract 0x55d398326f99059fF775485246999027B3197955 on BSC: is it a honeypot, what are the hidden fees, and how concentrated are the top holders?";

  // Example 2 – a newer token that has been flagged as a potential honeypot
  const request2 = "Verify token contract 0x6c6a7e5f5b1c6d2b3a4e5f6a7b8c9d0e1f2a3b4c on BSC: is it a honeypot, what are the hidden fees, and how concentrated are the top holders?";

  console.log("\n=== Request 1 ===\n");
  console.log(await run(request1));

  console.log("\n=== Request 2 ===\n");
  console.log(await run(request2));
})();
