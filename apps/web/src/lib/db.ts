import Dexie from 'dexie';

export class AppDatabase extends Dexie {
  constructor() {
    super('money-management');

    // Register tables before first use, e.g.:
    // this.version(1).stores({ accounts: '++id, name' });
  }
}

export const db = new AppDatabase();
