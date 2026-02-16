/**
 * AURA Export Service
 * Exports inventory to Excel with live formulas matching the user's spreadsheet.
 *
 * Sheet layout:
 *   A: Sl No
 *   B: Vendor
 *   C: Item Detail
 *   D: Code / Serial Number
 *   E: Price (INR)
 *   F: GBP Price         = E / Reference!B2  → formula: =E{row}/119
 *   G: Profit %           (multiplier, e.g. 1.2)
 *   H: Price after Profit = F + (F * G)       → formula: =F{row}+(F{row}*G{row})
 *   I: Expenses (GBP)     (static value, e.g. 1.50)
 *   J: TAG Price          = H + I             → formula: =H{row}+I{row}
 *   K: Discount %         (decimal, e.g. 0.1)
 *   L: Post-Discount      = J - (J * K)       → formula: =J{row}-(J{row}*K{row})
 *   M: Status
 *   N: Sold Price
 *   O: Profit Amount      = N - F             → formula: =IF(N{row}="","",N{row}-F{row})
 *   P: Sale Location
 *   Q: Notes
 */

import { db } from "./db";
import type { Item } from "../types/item";

export async function exportInventoryToExcel() {
    const XLSX = await import("xlsx");
    const items = await db.items.toArray();

    // Sort by slNo, then by vendor
    items.sort((a, b) => (a.slNo || 0) - (b.slNo || 0) || a.vendor.localeCompare(b.vendor));

    // ── Build worksheet data ──
    const headers = [
        "Sl No", "Vendor", "Item Detail", "Code / Serial",
        "Price (INR)", "GBP Price", "Profit %",
        "Price after Profit", "Expenses (GBP)", "TAG Price",
        "Discount %", "Post-Discount Price",
        "Status", "Sold Price", "Profit Amount",
        "Sale Location", "Notes"
    ];

    const ws = XLSX.utils.aoa_to_sheet([headers]);

    // Column widths
    ws["!cols"] = [
        { wch: 6 },   // A: Sl No
        { wch: 18 },  // B: Vendor
        { wch: 30 },  // C: Item Detail
        { wch: 18 },  // D: Code
        { wch: 12 },  // E: INR
        { wch: 12 },  // F: GBP Price
        { wch: 10 },  // G: Profit %
        { wch: 14 },  // H: Price after Profit
        { wch: 12 },  // I: Expenses
        { wch: 12 },  // J: TAG Price
        { wch: 10 },  // K: Discount %
        { wch: 14 },  // L: Post-Discount
        { wch: 10 },  // M: Status
        { wch: 12 },  // N: Sold Price
        { wch: 12 },  // O: Profit Amount
        { wch: 14 },  // P: Sale Location
        { wch: 25 },  // Q: Notes
    ];

    // ── Add data rows with formulas ──
    items.forEach((item, idx) => {
        const row = idx + 2; // Row 1 = headers, data starts at row 2
        const rowData: any[] = [
            item.slNo || idx + 1,                   // A: Sl No
            item.vendor,                              // B: Vendor
            item.itemDetail,                          // C: Item Detail
            item.codeSerialNumber,                    // D: Code / Serial
            item.priceINR,                            // E: Price (INR) — raw value
            // F: GBP Price — FORMULA
            null,
            item.profitPercentage,                    // G: Profit %
            // H: Price after Profit — FORMULA
            null,
            item.expensesGBP,                         // I: Expenses
            // J: TAG Price — FORMULA
            null,
            item.discountPercentage,                  // K: Discount %
            // L: Post-Discount — FORMULA
            null,
            item.status,                              // M: Status
            item.soldPrice ?? "",                     // N: Sold Price
            // O: Profit Amount — FORMULA
            null,
            item.saleLocation || "",                  // P: Sale Location
            item.notes || "",                         // Q: Notes
        ];

        // Add the data row first
        XLSX.utils.sheet_add_aoa(ws, [rowData], { origin: `A${row}` });

        // Now inject formulas for calculated columns
        // F: GBP Price = E / exchangeRate
        ws[`F${row}`] = { t: "n", f: `E${row}/${item.exchangeRate}` };

        // H: Price after Profit = F + (F * G)
        ws[`H${row}`] = { t: "n", f: `F${row}+(F${row}*G${row})` };

        // J: TAG Price = H + I
        ws[`J${row}`] = { t: "n", f: `H${row}+I${row}` };

        // L: Post-Discount = J - (J * K)
        ws[`L${row}`] = { t: "n", f: `J${row}-(J${row}*K${row})` };

        // O: Profit = IF(N is empty, "", N - F)
        ws[`O${row}`] = { t: "n", f: `IF(N${row}="","",N${row}-F${row})` };
    });

    // Update the sheet range to include all data
    const lastRow = items.length + 1;
    ws["!ref"] = `A1:Q${lastRow}`;

    // ── Add a summary row below the data ──
    const summaryRow = lastRow + 2;
    XLSX.utils.sheet_add_aoa(ws, [
        ["", "", "", "TOTALS:",
            { t: "n", f: `SUM(E2:E${lastRow})` } as any, // Not aoa-compatible, we'll set formula below
        ]
    ], { origin: `A${summaryRow}` });

    // Summary formulas
    ws[`E${summaryRow}`] = { t: "n", f: `SUM(E2:E${lastRow})` };
    ws[`F${summaryRow}`] = { t: "n", f: `SUM(F2:F${lastRow})` };
    ws[`J${summaryRow}`] = { t: "n", f: `SUM(J2:J${lastRow})` };
    ws[`L${summaryRow}`] = { t: "n", f: `SUM(L2:L${lastRow})` };
    ws[`N${summaryRow}`] = { t: "n", f: `SUM(N2:N${lastRow})` };
    ws[`O${summaryRow}`] = { t: "n", f: `SUM(O2:O${lastRow})` };
    ws[`D${summaryRow}`] = { t: "s", v: "TOTALS:" };

    // Update ref to include summary
    ws["!ref"] = `A1:Q${summaryRow}`;

    // ── Create workbook and save ──
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventory");

    // Add a Reference sheet with defaults
    const refWs = XLSX.utils.aoa_to_sheet([
        ["Setting", "Value"],
        ["Exchange Rate (INR/GBP)", items[0]?.exchangeRate || 119],
        ["Default Expenses (GBP)", 1.50],
        ["Default Discount %", 0.1],
        ["Default Profit %", 1.2],
        ["", ""],
        ["Export Date", new Date().toLocaleDateString()],
        ["Total Items", items.length],
        ["Items Sold", items.filter(i => i.status === "sold").length],
        ["Items Available", items.filter(i => i.status === "not sold" || i.status === "").length],
    ]);
    refWs["!cols"] = [{ wch: 25 }, { wch: 15 }];
    XLSX.utils.book_append_sheet(wb, refWs, "Reference");

    // Generate filename with date
    const date = new Date().toISOString().slice(0, 10);
    const fileName = `AURA_Inventory_${date}.xlsx`;

    // Write and trigger download
    XLSX.writeFile(wb, fileName);

    return { fileName, itemCount: items.length };
}
