# CortexOne Rival integration status

## Verified public information

Checked on 2026-12-18 at the supplied domain <https://cortexone.rival.io/>:

- The public Rival workspace shell is reachable over HTTPS.
- Its visible navigation includes **Studio/Build**, **My Tools**, **Marketplace**, and **Learn**.
- The public sitemap advertises marketplace categories for agents, tools, and workflows. Public entries include listings titled **Rival: MCP Wrapper**, **Rival Semantic Knowledge Base**, and **Supabase MCP**.
- The pages returned only the public application shell and listing titles, not an integration guide, API schema, SDK, authentication contract, or the details needed to call them.
- `robots.txt` disallows `/api`; no disallowed/private API paths were queried.

These observations confirm public platform/marketplace surfaces only. They do **not** establish that the listings are enabled for this account, or establish an API, SDK, MCP endpoint, supported auth, tool execution contract, pricing, or data-handling terms.

## Integration status

**Pending verification; no Rival calls are implemented.** The app must not claim live Rival integration until an approved call is made successfully using the actual documented contract.

## Requirements to unblock

Obtain through Rival's official product/support channels or the authenticated owner workspace:

1. Developer/API/SDK documentation and terms available to this account/plan.
2. Supported runtime integration model: hosted agent API, tools, workflows, MCP endpoint, web embed, or another documented mechanism.
3. Authentication method, credential scopes, token lifecycle, and rate limits. Secret values must be entered directly into the local secret manager/environment, never pasted into chat or committed.
4. Agent/workflow setup steps, allowed identifiers, request/response schemas, streaming behavior, and error semantics.
5. Tool registration/hosting requirements, network allowlists, callback/webhook security, and supported Python execution boundaries if applicable.
6. Data retention, model/provider, privacy, and health-education terms suitable for student use.

## Planned adapter boundary

Once the contract is available, implement the client only in a server-only module, validate responses with schemas, impose timeouts/rate limits, and expose explicit allowlisted learning tools. Keep demo behavior separate and visibly labeled. Never execute arbitrary tool code or provide broad database access to the agent.
