import Dexie, { type Table } from 'dexie';
import type { ComplaintDraft } from '../types';

export interface DemoStoreRecord {
  key: string;
  value: string;
}

class SwachttaOfflineDB extends Dexie {
  drafts!: Table<ComplaintDraft, number>;
  demoStore!: Table<DemoStoreRecord, string>;

  constructor() {
    super('swachtta_offline_db');
    this.version(1).stores({
      drafts: '++id, &local_uuid, user_id, sync_status, created_at',
      demoStore: '&key',
    });
  }
}

export const offlineDb = new SwachttaOfflineDB();
