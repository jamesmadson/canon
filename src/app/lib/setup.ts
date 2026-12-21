/** The line a person pastes into their agent's terminal to give it Canon. */
export const SETUP_COMMAND = 'claude mcp add canon --scope user -- npx -y usecanon mcp';

/*
 * The lines for the other agents. Copied from src/lib/site.ts (CODEX_CONFIG and
 * CURSOR_CONFIG), which the site's hero panel shows. The app keeps its own
 * copy so it never imports from the site.
 */
export const CODEX_CONFIG = '[mcp_servers.canon]\ncommand = "npx"\nargs = ["-y", "usecanon", "mcp"]';
export const CURSOR_CONFIG = '{ "mcpServers": { "canon": { "command": "npx", "args": ["-y", "usecanon", "mcp"] } } }';

export const SETUP_AGENTS = [
  { name: 'Claude Code', where: 'In your terminal', text: SETUP_COMMAND },
  { name: 'Codex', where: 'In ~/.codex/config.toml', text: CODEX_CONFIG },
  { name: 'Cursor', where: 'In .cursor/mcp.json', text: CURSOR_CONFIG },
] as const;
