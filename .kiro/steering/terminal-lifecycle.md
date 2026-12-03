---
inclusion: auto
name: terminal-lifecycle
description: Rules for running, bounding and cleaning up shells, long-running commands, dev servers, tests and Electron/Playwright processes. Use whenever executing terminal commands.
---
# NecroAmp: Terminal and Process Lifecycle

## Starting commands

- Run long-running or non-exiting commands (dev servers, watchers, `pnpm dev`, Electron) only through the background process tool, never in a blocking foreground call.
- Avoid blocking commands. No interactive prompts: pass non-interactive flags (for example `--yes`, `CI=1`) and never wait on stdin.
- Set a timeout on every command that could hang (installs, builds, e2e, network calls).
- Run tests in single-run mode: `vitest run`, never watch mode. Use `pnpm` scripts that exit on their own.

## Cleanup

- Close every shell and background process you start before you finish, including on failure paths.
- Never leave a dev server or an Electron instance running when a task ends.
- After e2e, confirm that the Playwright browsers and Electron processes you launched have exited, and stop any that remain.

## Boundaries

- Never kill a process you did not start. Identify processes by the PID or handle returned when you started them, not by name patterns such as "kill all node" or "kill all electron".
- If a port or file is held by a process you do not own, report it instead of terminating it.
