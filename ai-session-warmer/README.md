# AI session warmer

A small Linux **user-systemd** timer that sends one tool-free agent CLI request at
daily slots. `provider` selects the CLI: `pi` (Pi with a Codex model, the default)
or `claude` (Claude Code). It is optional and is not part of the dotfiles bootstrap. The schedule is
kept in one local JSON file outside this repository; the generator renders both literal
`OnCalendar` entries (systemd cannot interpolate environment variables there) and
the service's lateness guard from that same file.

A scheduled request consumes whatever provider quota/account access it uses. It
cannot guarantee a reset, included-only usage, or that paid credit is never used.
It does not inspect quota, buy credit, retry, or test provider access.

## Requirements

Linux with a running user systemd manager, Python 3.9+ with `zoneinfo`, and the
selected CLI (Pi plus its Node runtime, or Claude Code). The CLI must already have
a working login and access to the selected model. The generated unit runs it as
your user; it is not an OS sandbox.

## Configure and generate

The schedule is `~/.config/ai-session-warmer/config.json`. The backup carries it in
its `ai` group, so on a reinstall it comes back with `restore ai`. To start a new one:

```bash
mkdir -p ~/.config/ai-session-warmer
cp ~/dotfiles/ai-session-warmer/config.example.json ~/.config/ai-session-warmer/config.json
chmod 600 ~/.config/ai-session-warmer/config.json
$EDITOR ~/.config/ai-session-warmer/config.json
```

```bash
cd ~/dotfiles/ai-session-warmer

# Default: validate only; does not write, link, reload, enable, or make a request.
./warmer.py

# Explicitly render units under ~/.config/ai-session-warmer/generated/.
./warmer.py generate

# Offline syntax verification; this makes no provider request.
systemd-analyze --user verify ~/.config/ai-session-warmer/generated/codex-warmer.{service,timer}
```

`--config` and `--output-dir` select another schedule file or unit folder.
`config.json` is where machine-specific
provider, timezone, slots, executable, PATH (including Node for Pi), model,
timeouts, and unit name belong. `agent_dir` and `thinking` are required for `pi`
and rejected for `claude`. `provider` selects the CLI, not its model backend:
use `"provider": "pi"` with `"model": "openai-codex/gpt-5.6-luna"` to call
OpenAI Codex through Pi. `executable` must point to the Pi executable, not a
Codex executable. Older configurations must rename `pi_executable` to `executable`.
Paths may start with `~`: the generator
writes the full path into the units, because systemd does not expand `~` or `$HOME`. The committed example uses generic, valid values only.
The generator rejects unsafe newlines, relative paths, invalid zones/schedules,
and unsafe model identifiers; it quotes spaces, escapes `%`, and clearly rejects `$` in paths.
Generated units record the checkout's helper path, so regenerate after moving the checkout.

Slots are daily `HH:MM` values in increasing order. `grace_seconds` defaults to
30: a service firing later than that is skipped, including a delayed suspend
resume. A slot near midnight remains eligible for its grace period on the next
local day. The timer and guard use the configured timezone's local wall clock;
a DST jump can skip an absent local slot and a repeated local time may be seen
twice. The timer is non-persistent, does not wake the computer, has no random
delay, and services cannot overlap. `timeout_start_seconds` and
`timeout_stop_seconds` default to 45 and 5.

The `pi` request uses `--offline`, no session, no tools, no extensions,
skills, prompts, themes, or context files. A private runtime working directory
writes Pi settings that disable retries and compaction; it disappears with the
systemd runtime directory.

The `claude` request uses `--print` with no tools, MCP servers, settings files
(so no hooks or plugins), slash commands, or saved session. `ANTHROPIC_API_KEY`
is unset so it uses the logged-in subscription. Example `claude` configuration:

```json
{
  "provider": "claude",
  "timezone": "UTC",
  "slots": ["08:00", "13:01", "18:02", "23:03"],
  "python": "/usr/bin/python3",
  "executable": "/usr/local/bin/claude",
  "path": ["/usr/local/bin", "/usr/bin"],
  "model": "haiku",
  "unit_name": "claude-warmer"
}
```

## Install is explicit and inert

After reviewing generated files, create links only with the explicit command:

```bash
./warmer.py install
```

It first refuses any existing service or timer file/link, without changing
the generated units, then writes them and adds **new** symlinks in
`$XDG_CONFIG_HOME/systemd/user` (or `~/.config/systemd/user`). It does not run
`systemctl`, reload units, enable a timer, start a service, or make a network
request. Choose a different non-template `unit_name` or manually retire an old
unit before installing a replacement. If desired, activation remains a deliberate
later step:

```bash
systemctl --user daemon-reload
systemctl --user enable --now codex-warmer.timer
systemctl --user list-timers --all codex-warmer.timer
```

Replace `codex-warmer` with your configured `unit_name` (for example
`claude-warmer`). To check whether a timer is enabled and when it runs next:

```bash
systemctl --user is-enabled codex-warmer.timer
systemctl --user list-timers --all codex-warmer.timer
```

To stop it later, use `systemctl --user disable --now codex-warmer.timer` and,
if needed, `systemctl --user stop codex-warmer.service`.

Changing `config.json` alone does not change an installed timer. To apply a new
schedule, disable the timer, remove its two links from `~/.config/systemd/user`,
and run `install` again.

## Tests

```bash
python3 -m unittest discover -s tests -v
```

The tests validate configuration errors, schedule-to-guard rendering, timezone
boundary behavior, escaping for unusual paths, and `systemd-analyze --user
verify` for temporary generated units. They do not invoke Pi or contact a
provider.
