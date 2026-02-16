import { db } from './db';
import { createAuditLog } from './adminService';

export async function exportDatabase() {
    // Dexie data export
    const allData: any = {};
    const tables = db.tables;

    for (const table of tables) {
        allData[table.name] = await table.toArray();
    }

    const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `AURA_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();

    await createAuditLog('approve', 'item', 'system', 'Full database backup exported');
}

export async function importDatabase(file: File) {
    const reader = new FileReader();

    return new Promise((resolve, reject) => {
        reader.onload = async (e) => {
            try {
                const data = JSON.parse(e.target?.result as string);

                // Clear and refill tables
                for (const tableName in data) {
                    const table = db.table(tableName);
                    if (table) {
                        await table.clear();
                        await table.bulkAdd(data[tableName]);
                    }
                }

                await createAuditLog('update', 'item', 'system', 'Database restored from backup');
                resolve(true);
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
    });
}
