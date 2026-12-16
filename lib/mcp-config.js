export function buildMcpConfigs(origin, token) {
  const url = `${origin}/api/mcp`;
  const auth = `Bearer ${token}`;
  return [
    {
      id: "claude-desktop",
      name: "Claude Desktop",
      file: "claude_desktop_config.json",
      config: {
        mcpServers: {
          l1ft: {
            command: "npx",
            args: ["-y", "mcp-remote", url, "--header", `Authorization: ${auth}`],
          },
        },
      },
    },
    {
      id: "claude-code",
      name: "Claude Code",
      file: ".mcp.json",
      config: { mcpServers: { l1ft: { type: "http", url, headers: { Authorization: auth } } } },
    },
    {
      id: "opencode",
      name: "OpenCode",
      file: "opencode.json",
      config: { mcp: { l1ft: { type: "remote", url, headers: { Authorization: auth }, enabled: true } } },
    },
    {
      id: "cursor",
      name: "Cursor",
      file: ".cursor/mcp.json",
      config: { mcpServers: { l1ft: { url, headers: { Authorization: auth } } } },
    },
    {
      id: "windsurf",
      name: "Windsurf",
      file: "~/.codeium/windsurf/mcp_config.json",
      config: { mcpServers: { l1ft: { serverUrl: url, headers: { Authorization: auth } } } },
    },
  ];
}
