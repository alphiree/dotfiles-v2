# macOS setup

Command-first setup notes for using these dotfiles on macOS with iTerm2, tmux, zsh, Starship, and Neovim.

## 1. Install command line tools

```bash
xcode-select --install
```

## 2. Install Homebrew

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

After install, follow Homebrew's printed shell instructions so `brew` is on `PATH`.

## 3. Clone dotfiles

```bash
git clone https://github.com/alphiree/dotfiles-v2.git "$HOME/dotfiles"
cd "$HOME/dotfiles"
```

## 4. Install packages

Either use the repo helper:

```bash
make -C _macos_setup
brew install stow
```

or install manually:

```bash
brew install git make curl wget unzip go npm stow \
  tmux neovim starship zoxide lazygit \
  ripgrep fd fzf tree-sitter-cli uv

brew install --cask iterm2 font-jetbrains-mono-nerd-font
```

Notes:

- `fd` is used by Telescope file search in Neovim.
- `ripgrep`/`rg` is used by Telescope live grep.
- `fzf` is used by `tmux-sessionizer`.
- `tree-sitter-cli` provides the `tree-sitter` executable required by the current Neovim Treesitter parser install/build step.
- `uv` is used for Python tooling, including the optional Neovim Python provider.

## 5. Link configs

```bash
cd "$HOME/dotfiles"
mkdir -p ~/.local/bin ~/.pi/agent ~/.config/{zsh,tmux,herdr,opencode}
stow */
```

## 6. zsh

`~/.zshenv` is linked by Stow and points zsh at `~/.config/zsh`. To make zsh the default shell:

```bash
chsh -s "$(command -v zsh)"
```

Machine-local shell overrides should go in:

```text
~/.config/zsh/local.zsh
```

## 7. iTerm2 profile

Import the repo profile:

```text
iTerm2 Settings → Profiles → Other Actions → Import JSON Profiles
```

Select:

```text
~/dotfiles/iterm2/profile.json
```

Then select the imported profile named `Dotfiles Dark`.

The iTerm2 global hotkey is not reliably stored in an importable profile JSON. Configure it manually:

```text
iTerm2 Settings → Keys → Hotkey → Create a Dedicated Hotkey Window
```

Suggested hotkey:

```text
Ctrl + Shift + \
```

Use the `Dotfiles Dark` profile for the hotkey window.

## 8. tmux plugins

Start tmux. The first start downloads TPM and the plugins:

```bash
tmux
```

Session restore bindings from `tmux-resurrect`:

```text
Ctrl-b Ctrl-s  save session
Ctrl-b Ctrl-r  restore session
```

`tmux-continuum` auto-saves every 15 minutes.

## 9. Neovim 0.12+

This config targets Neovim `>= 0.12`.

Verify:

```bash
nvim --version
nvim --headless '+qa'
```

### Python provider

The Neovim config can use Python through `pynvim`. On macOS, avoid relying on slow random Python environment discovery.

Recommended setup for Neovim `0.12+`:

```bash
uv tool install --upgrade pynvim
uv tool update-shell
```

Restart the shell after `uv tool update-shell`, then verify:

```bash
command -v pynvim-python
nvim --headless '+checkhealth provider' '+qa'
```

Neovim `0.12+` should auto-detect `pynvim-python` when it is on `PATH`.

Only add a machine-local override if auto-detection is slow or fails:

```lua
-- ~/.config/nvim/lua/core/local.lua
vim.g.python3_host_prog = "pynvim-python"
```

## 10. Validate

```bash
make doctor
```
