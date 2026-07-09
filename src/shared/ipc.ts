// Channel names shared by the preload bridge and the main-process handlers.
export const CH = {
  vaultStatus: 'vault:status',
  vaultUnlock: 'vault:unlock',
  accountsList: 'accounts:list',
  accountsAdd: 'accounts:add',
  accountsUpdate: 'accounts:update',
  accountsRemove: 'accounts:remove',
  clipboardCopy: 'clipboard:copyCode',
  backupExport: 'backup:export',
  backupImport: 'backup:import',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  passphraseSet: 'passphrase:set',
  tick: 'tick'
} as const
