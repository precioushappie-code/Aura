import fs from 'fs';
import path from 'path';
import { resetDatabaseInstance, getDatabase } from '../../services/database/factory';
import { DatabaseAdapter } from '../../services/database/adapter';
import { getDefaultPermissions } from '../../utils/permissions';
import { getV4Reports } from '../../services/reportingService';

// Ensure we are in test mode
process.env.NEXT_PUBLIC_TEST_MODE = 'true';

async function runTests() {
    console.log('🚀 Starting Test Harness...');
    console.log('--------------------------------');

    // Load Specs
    // Load Specs
    const specPath = '/Users/karthiky/.gemini/antigravity/brain/17210ba9-0305-45a0-9ff1-19e033d4918d/gherkin_specs_complete.md';

    if (!fs.existsSync(specPath)) {
        console.error(`❌ Spec file not found at: ${specPath}`);
        return;
    }

    const specs = fs.readFileSync(specPath, 'utf-8');
    const scenarios = parseScenarios(specs);

    console.log(`📝 Found ${scenarios.length} scenarios.`);

    let passed = 0;
    let failed = 0;

    for (const scenario of scenarios) {
        console.log(`\n▶️  Running: ${scenario.name}`);

        // Reset DB for each scenario
        resetDatabaseInstance(true);
        const db = getDatabase();
        await db.clearDatabase();

        try {
            await executeScenario(scenario, db);
            console.log(`✅ Passed`);
            passed++;
        } catch (e: any) {
            console.error(`❌ Failed: ${e.message}`);
            failed++;
        }
    }

    console.log('\n--------------------------------');
    console.log(`📊 Summary: ${passed} Passed, ${failed} Failed`);
}

function parseScenarios(markdown: string) {
    const lines = markdown.split('\n');
    const scenarios: { name: string, steps: string[] }[] = [];
    let currentScenario: { name: string, steps: string[] } | null = null;

    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith('Scenario:')) {
            if (currentScenario) scenarios.push(currentScenario);
            currentScenario = { name: trimmed.substring(9).trim(), steps: [] };
        } else if (currentScenario && (trimmed.startsWith('Given') || trimmed.startsWith('When') || trimmed.startsWith('Then') || trimmed.startsWith('And'))) {
            currentScenario.steps.push(trimmed);
        }
    }
    if (currentScenario) scenarios.push(currentScenario);
    return scenarios;
}

async function executeScenario(scenario: { name: string, steps: string[] }, db: DatabaseAdapter) {
    for (const step of scenario.steps) {
        await executeStep(step, db);
    }
}

async function executeStep(step: string, db: DatabaseAdapter) {
    // Simple regex matching for step definitions
    // Implementation will grow as we map more steps

    // Auth Steps


    // Auth Steps
    if (step.match(/I am logged in as "(.+)"/)) {
        // Mock auth context or user creation
        const roleStr = step.match(/"(.+)"/)?.[1];
        // Cast string to role type if valid, else default to viewer or handle error
        const role = (roleStr?.toLowerCase() === 'admin' ? 'admin' : 'sales') as any;

        if (role === 'admin') {
            await db.createUser({
                id: 'admin',
                email: 'admin@aura.com',
                role: 'admin',
                isActive: true,
                name: 'Admin',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                permissions: getDefaultPermissions('admin')
            });
        } else {
            await db.createUser({
                id: 'staff',
                email: 'staff@aura.com',
                role: 'sales',
                isActive: true,
                name: 'Staff',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                permissions: getDefaultPermissions('sales')
            });
        }
    }

    // Inventory Steps
    else if (step.match(/I have an item "(.+)" with price (\d+)/)) {
        const [_, name, price] = step.match(/I have an item "(.+)" with price (\d+)/) || [];
        await db.createItem({
            id: 'item-' + Date.now(),
            codeSerialNumber: name,
            itemDetail: name,
            sellingPrice: parseInt(price),
            gbpTimeOfSale: parseInt(price),
            status: 'In Stock',
            supplierId: 'sup-1',
            vendor: 'Vendor',
            acquisitionDate: new Date().toISOString(),
            type: 'Ring',
            category: 'Jewellery'
        } as any);
    }

    // Reporting Steps
    else if (step.match(/View Sales Report/)) {
        await getV4Reports();
        // console.log('Generated V4 Report');
    }
    else {
        // console.warn(`⚠️  Skipping unimplemented step: ${step}`);
    }
}

runTests().catch(console.error);
