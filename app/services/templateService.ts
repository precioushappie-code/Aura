import { db, ImportTemplate } from './db';
export type { ImportTemplate };

/**
 * Save or Update an Import Template
 */
export async function saveImportTemplate(template: Omit<ImportTemplate, 'id' | 'createdAt' | 'updatedAt'>) {
    const existing = await db.importTemplates
        .where({ supplierId: template.supplierId, templateName: template.templateName })
        .first();

    if (existing) {
        await db.importTemplates.update(existing.id, {
            ...template,
            updatedAt: new Date().toISOString()
        });
        return existing.id;
    } else {
        const id = crypto.randomUUID();
        await db.importTemplates.add({
            id,
            ...template,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        });
        return id;
    }
}

/**
 * Get Templates for a Supplier
 */
export async function getTemplatesForSupplier(supplierId: string) {
    return await db.importTemplates.where('supplierId').equals(supplierId).toArray();
}

/**
 * Evaluate a Custom Formula against a Row
 * Formula Example: "{{Weight}} * {{Rate}} + {{Making}}"
 */
export function evaluateFormula(row: any, formula: string): number | string {
    if (!formula) return "";

    try {
        // 1. Replace variables {{ColumnName}} with actual values
        let evaluated = formula;
        const variables = formula.match(/{{(.*?)}}/g);

        if (variables) {
            variables.forEach(v => {
                const colName = v.replace(/{{|}}/g, '').trim();
                const value = row[colName];
                // Default to 0 if missing for calculation safety
                const numVal = parseFloat(value) || 0;
                evaluated = evaluated.replace(v, numVal.toString());
            });
        }

        // 2. Safe Evaluation using Function constructor (restricted scope)
        // Only allow basic math
        if (/[^0-9+\-*/().\s]/.test(evaluated)) {
            console.warn("Formula contains unsafe characters:", evaluated);
            return "Error";
        }

        // eslint-disable-next-line no-new-func
        return new Function('return ' + evaluated)();
    } catch (e) {
        console.error("Formula evaluation error:", e);
        return "Error";
    }
}
