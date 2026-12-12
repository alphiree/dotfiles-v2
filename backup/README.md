## Backup

Encrypted, incremental backups to an external drive with [restic](https://restic.net/).

```bash
backup                   ## back up every default group
backup zen projects      ## only these groups
backup list              ## groups and the latest backup of each
backup prune             ## delete old backups (keeps 7 daily, 4 weekly, 6 monthly)
backup check             ## verify the backups on the drive
restore all              ## put every default group back
restore zen              ## only this group
backup drives            ## list USB drives that can be used
backup --drive MYDISK    ## use another drive than the default one (also works with restore)
```

- Groups are listed in `~/.config/backup/groups.conf`, skipped paths in `exclude.conf`.
- The first run asks for a password and creates the repository on the drive. Without that password nothing can be restored.
- In a terminal, `backup` first shows what changed in each group, skips the unchanged ones and asks before it saves.
- Every run also writes the installed package lists to `packages/` and reports dotfiles changes that are not on GitHub yet.
- `restore` overwrites existing files with the backed-up version.
