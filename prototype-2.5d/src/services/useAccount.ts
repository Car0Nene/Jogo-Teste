import { useSyncExternalStore } from 'react';
import { accountService } from './account';

/** Estado da conta para componentes React. */
export function useAccountSnapshot() {
  return useSyncExternalStore(accountService.subscribe, accountService.getSnapshot, accountService.getSnapshot);
}
