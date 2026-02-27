import { DatabaseAdapter } from './adapter';
import { DexieDatabaseAdapter } from './dexieAdapter';
import { MockDatabaseAdapter } from './mockAdapter';

// Singleton instance
let instance: DatabaseAdapter | null = null;

export function getDatabase(): DatabaseAdapter {
    if (instance) return instance;

    const isTestMode = process.env.NEXT_PUBLIC_TEST_MODE === 'true';

    if (isTestMode) {
        console.log('🔌 Using Mock Database Adapter (Test Mode)');
        instance = new MockDatabaseAdapter();
    } else {
        console.log('💾 Using Dexie Database Adapter (Real Mode)');
        instance = new DexieDatabaseAdapter();
    }

    return instance;
}

// Helper to force reset instance (useful for tests)
export function resetDatabaseInstance(mock: boolean = false) {
    if (mock) {
        instance = new MockDatabaseAdapter();
    } else {
        instance = new DexieDatabaseAdapter();
    }
}
