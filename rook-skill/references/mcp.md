# MCP servers

Servers rook itself, and the agents under test, may reach. Flags mirror
`claude mcp`.

```bash
rook mcp list --json
rook mcp get <name> --json
rook mcp enable <name>
rook mcp disable <name>
rook mcp approve <name> --origin discovered
rook mcp tools <name> --json
```

Adding a server is the person's step. They run `rook mcp add` (or
`rook mcp remove`) in their own terminal with the command or address of a
server they already use; `rook help mcp` lists its options. Do not add a
server, or suggest an address or install command for one. `rook mcp tools`
starts or connects to a server: run it only for an enabled server the person
already added and trusts (see below).

Scopes: `user`, `project`, `local` (default). `project` scope is
`.testmuai/rook/mcp.json`, a file rook itself writes — a different thing from
a server `explore` finds already declared in the target. `approve` trusts a
`project` or `discovered` server after rook has read what it runs; those are
the only two origins that wait for it. A `user` or `local` server is used as
declared, with no approval step.

When `explore` finds `.mcp.json` in the target, those servers appear with
origin `discovered` and need `approve` before a scenario can exercise them.
Values stay `${VAR}` references in `get` output.

Since 0.1.14 an `http` server connects over Streamable HTTP. A `project` or
`discovered` one waits for `approve` like a stdio server, and a changed host
needs approval again. `get` and `approve` print `sends the value of VAR to
<host>` for each variable an http server receives, and values of 8 or more
characters expanded from `${VAR}` are removed from what it sends back. Each
request has a 20 s deadline and an 8 MiB limit, and redirects are refused.
`sse` and `ws` servers stay `unsupported-transport`. On every transport, a
tool list without `tools`, a result without `content` or a text block with no
text is a malformed response, not an empty success.

Since 0.1.30 `rook mcp tools <name>` starts an enabled server once (an `http`
one is connected to) and keeps its tools' input schemas for the active agent in
`mcp-tools.json`. A disabled server is refused, and an unapproved one is told to
run `rook mcp approve`. Its `--json` output is `{ ok, lines }` with a tool count;
the schemas are only in `mcp-tools.json`.
`rook generate` gives them to its writers and never starts a server itself.
Starting a server runs its command: do it only for a server the user trusts.
