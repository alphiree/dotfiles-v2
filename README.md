## Dotfiles

Configs managed with [GNU Stow](https://www.gnu.org/software/stow/). Each folder mirrors the home folder and `stow` links it into place.

### Layout

```text
zsh/ nvim/ tmux/ ghostty/ kitty/ starship/ lazygit/   ## shell, editor, terminals, prompt, git UI
herdr/ pi/ opencode/ ai/                               ## coding agents
kde/                                                   ## KDE scripts and saved settings
backup/ packages/                                      ## backup and restore commands, installed package lists
ai-session-warmer/ iterm2/ _macos_setup/               ## extras, each with its own README
```

### Install

- Packages
```bash
sudo pacman -S --needed stow git zsh starship zoxide neovim tmux lazygit ghostty fzf fd ripgrep wl-clipboard \
    ttf-jetbrains-mono ttf-jetbrains-mono-nerd
```

- Clone and link
```bash
git clone https://github.com/alphiree/dotfiles-v2.git ~/dotfiles
cd ~/dotfiles
mkdir -p ~/.local/bin ~/.pi/agent ~/.config/{zsh,tmux,herdr,opencode,systemd/user}    ## apps write here too, so these stay real folders
stow */                                                                               ## links the dot-entries of every folder into ~
```

- zsh as default shell
```bash
chsh -s /usr/bin/zsh
```

- Coding agents *(optional)*
```bash
~/dotfiles/ai/install.sh    ## links AGENTS.md and the skills into Pi, Claude Code, Codex and OpenCode; installs the packages the Pi extensions need
```

### KDE

KDE rewrites its settings files, so they are copied instead of linked.

```bash
kde-save     ## current KDE settings -> kde/settings/
kde-apply    ## kde/settings/ -> ~/.config (while Plasma is not running)
```

`kde/settings.list` names the files that are copied. The terminal toggle (`toggle-terminal`, needs `kdotool`) and its shortcut come back with `kde-apply`.

### Backup

`backup` and `restore`: encrypted backups to an external drive with restic. See [backup/README.md](backup/README.md).
