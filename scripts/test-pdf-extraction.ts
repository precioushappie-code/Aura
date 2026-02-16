
import { parseTableRows } from '../app/services/extractionService';

// Mock data representing a PDF page with a table
const mockTextItems = [
    // Header Row (Top of page, high Y)
    { str: "Sl No", x: 50, y: 800, page: 1 },
    { str: "Description", x: 100, y: 800, page: 1 },
    { str: "HSN", x: 300, y: 800, page: 1 },
    { str: "Qty", x: 380, y: 800, page: 1 },
    { str: "Price", x: 450, y: 800, page: 1 },
    { str: "Total", x: 550, y: 800, page: 1 },

    // Row 1 (Below header, lower Y)
    { str: "1", x: 52, y: 780, page: 1 },
    { str: "Gold Ring 22k", x: 102, y: 780, page: 1 },
    { str: "711319", x: 302, y: 780, page: 1 },
    { str: "2", x: 382, y: 780, page: 1 },
    { str: "50000", x: 452, y: 780, page: 1 },
    { str: "100000", x: 552, y: 780, page: 1 },

    // Row 2 (Below Row 1, lower Y)
    { str: "2", x: 48, y: 760, page: 1 }, // Sl No
    { str: "Silver Chain", x: 105, y: 760, page: 1 }, // Description
    { str: "711311", x: 305, y: 760, page: 1 }, // HSN
    { str: "5", x: 385, y: 760, page: 1 }, // Qty
    { str: "2000", x: 448, y: 760, page: 1 }, // Price
    { str: "10000", x: 548, y: 760, page: 1 }, // Total
];

console.log("Running PDF Extraction Test...");
const extractedItems = parseTableRows(mockTextItems);

console.log("Extracted Items:", JSON.stringify(extractedItems, null, 2));

// Validation logic
let passed = true;

if (extractedItems.length !== 2) {
    console.error("❌ Expected 2 items, got", extractedItems.length);
    passed = false;
}

const item1 = extractedItems[0];
if (item1.description !== "Gold Ring 22k" || item1.hsn !== "711319" || item1.price !== 50000 || item1.total !== 100000) {
    console.error("❌ Item 1 data mismatch:", item1);
    passed = false;
}

const item2 = extractedItems[1];
if (item2.description !== "Silver Chain" || item2.hsn !== "711311" || item2.price !== 2000 || item2.total !== 10000) {
    console.error("❌ Item 2 data mismatch:", item2);
    passed = false;
}

if (passed) {
    console.log("✅ All tests passed!");
} else {
    console.error("❌ One or more tests failed.");
    process.exit(1);
}
