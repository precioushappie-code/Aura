// Dynamic imports to avoid SSR issues with browser-only APIs (DOMMatrix, Canvas, etc.)

export interface ExtractedMetadata {
    date?: string;
    invoiceNumber?: string;
    text: string;
    lineItems?: ExtractedLineItem[];
}

export interface ExtractedLineItem {
    serial?: string;
    description: string;
    code?: string;
    hsn?: string;
    quantity: number;
    price: number;
    netRate?: number;
    taxableAmount?: number;
    gstPercent?: number;
    total: number;
    weightGrams?: number;
}

/**
 * Extract text from a PDF file using pdfjs-dist (loaded dynamically)
 * Uses positional text extraction to reconstruct table rows.
 */
export async function extractTextFromPDF(file: File): Promise<ExtractedMetadata> {
    const pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

    let fullText = '';
    const allTextItems: { str: string; x: number; y: number; page: number }[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();

        for (const item of textContent.items as any[]) {
            if (!item.str || item.str.trim() === '') continue;
            const tx = item.transform;
            allTextItems.push({
                str: item.str,
                x: Math.round(tx[4]),
                y: Math.round(tx[5]),
                page: i
            });
            fullText += item.str + ' ';
        }
        fullText += '\n';
    }

    // Parse metadata from flat text
    const metadata = parseInvoiceText(fullText);

    // Parse table rows using positional data
    metadata.lineItems = parseTableRows(allTextItems);

    return metadata;
}

/**
 * Extract text from an Image file using Tesseract.js (loaded dynamically)
 */
export async function extractTextFromImage(file: File): Promise<ExtractedMetadata> {
    const Tesseract = (await import('tesseract.js')).default;
    const { data: { text } } = await Tesseract.recognize(file, 'eng');
    return parseInvoiceText(text);
}

/**
 * Parse raw text to find invoice metadata (Date, Invoice Number)
 */
function parseInvoiceText(text: string): ExtractedMetadata {
    const metadata: ExtractedMetadata = { text };

    // 1. Find Date near keywords
    const dateContextMatch = text.match(/(?:Dated|Date|Invoice\s*Date)[.:\s]*(\d{1,2}[\-\/\.\s]+(?:\w{3,9}|\d{1,2})[\-\/\.\s]+\d{2,4})/i);
    if (dateContextMatch) {
        metadata.date = dateContextMatch[1].trim();
    } else {
        const datePatterns = [
            /\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})\b/,
            /\b(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})\b/,
            /\b(\d{1,2})[\-\s]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\-\s]+(\d{2,4})\b/i
        ];
        for (const pattern of datePatterns) {
            const match = text.match(pattern);
            if (match) { metadata.date = match[0]; break; }
        }
    }

    // 2. Find Invoice Number
    const invPatterns = [
        /Invoice\s*(?:No|Number|#)?\.?\s*[:\-\.]?\s*([A-Z0-9\-\/]+)/i,
        /Inv\s*(?:No|Number|#)\s*[:\-\.]?\s*([A-Z0-9\-\/]+)/i
    ];
    for (const pattern of invPatterns) {
        const match = text.match(pattern);
        if (match && match[1].length > 3) { metadata.invoiceNumber = match[1]; break; }
    }

    return metadata;
}

// ─── Column-aware table parser ───────────────────────────────────────────

interface PdfRow {
    items: { str: string; x: number }[];
    y: number;
    page: number;
}

/**
 * Step 1: Group text items into rows by Y-coordinate
 */
export function buildRows(textItems: { str: string; x: number; y: number; page: number }[]): PdfRow[] {
    const Y_TOLERANCE = 3;
    const rows: PdfRow[] = [];

    for (const item of textItems) {
        let found = false;
        for (const row of rows) {
            if (row.page === item.page && Math.abs(row.y - item.y) <= Y_TOLERANCE) {
                row.items.push({ str: item.str, x: item.x });
                found = true;
                break;
            }
        }
        if (!found) {
            rows.push({ items: [{ str: item.str, x: item.x }], y: item.y, page: item.page });
        }
    }

    // Sort rows top-to-bottom (higher Y = top of page in PDF coords)
    rows.sort((a, b) => {
        if (a.page !== b.page) return a.page - b.page;
        return b.y - a.y;
    });

    // Sort items within each row by X
    for (const row of rows) {
        row.items.sort((a, b) => a.x - b.x);
    }

    return rows;
}

/**
 * Step 2: Detect the header row and learn column X-positions.
 * Looks for a row containing keywords like "Sl", "Description", "Qty", "Price", "Total", etc.
 */
interface ColumnDef {
    name: string;
    x: number;
}

export function detectHeaderColumns(rows: PdfRow[]): { headerIndex: number; columns: ColumnDef[] } | null {
    // Keywords that identify invoice table columns
    const headerKeywords: Record<string, string[]> = {
        serial: ['sl', 'sr', 's.no', '#', 'sno'],
        description: ['description', 'particulars', 'item', 'product'],
        barcode: ['barcode', 'bar code', 'sku'],
        hsn: ['hsn', 'hsn/sac'],
        qty: ['qty', 'quantity', 'pcs'],
        price: ['price', 'rate', 'mrp'],
        netRate: ['net rate', 'net', 'net amt'],
        taxable: ['taxable', 'taxable amt', 'taxable amount'],
        cgst: ['cgst'],
        sgst: ['sgst'],
        igst: ['igst'],
        gst: ['gst', 'gst %', 'gst%'],
        total: ['total', 'amount', 'amt', 'gross'],
    };

    for (let i = 0; i < rows.length && i < 30; i++) {
        const rowText = rows[i].items.map(it => it.str.toLowerCase().trim()).join(' ');

        // Count how many header keywords appear in this row
        let matchCount = 0;
        const matchedCols: ColumnDef[] = [];

        for (const [colName, keywords] of Object.entries(headerKeywords)) {
            for (const item of rows[i].items) {
                const lower = item.str.toLowerCase().trim();
                if (keywords.some(kw => lower === kw || lower.startsWith(kw))) {
                    matchedCols.push({ name: colName, x: item.x });
                    matchCount++;
                    break;
                }
            }
        }

        // Need at least 3 column matches to consider it a header row
        if (matchCount >= 3) {
            console.log(`[PDF Extract] Header row found at index ${i}: "${rowText}"`);
            console.log(`[PDF Extract] Detected columns:`, matchedCols.map(c => `${c.name}@x=${c.x}`).join(', '));
            return { headerIndex: i, columns: matchedCols };
        }
    }

    console.log('[PDF Extract] No header row detected, falling back to heuristics');
    return null;
}

/**
 * Step 3: Map a data row's cells to the detected columns using X-position proximity
 */
function mapRowToColumns(row: PdfRow, columns: ColumnDef[]): Record<string, string> {
    const result: Record<string, string> = {};
    const X_TOLERANCE = 40; // pixels tolerance for matching cell to column

    for (const item of row.items) {
        // Find the closest column
        let bestCol: ColumnDef | null = null;
        let bestDist = Infinity;

        for (const col of columns) {
            const dist = Math.abs(item.x - col.x);
            if (dist < bestDist && dist < X_TOLERANCE) {
                bestDist = dist;
                bestCol = col;
            }
        }

        if (bestCol) {
            // Append to existing value (some cells might have multiple text items)
            result[bestCol.name] = result[bestCol.name]
                ? result[bestCol.name] + ' ' + item.str.trim()
                : item.str.trim();
        }
    }

    return result;
}

/**
 * Main parser: reconstruct table from PDF text items
 */
export function parseTableRows(textItems: { str: string; x: number; y: number; page: number }[]): ExtractedLineItem[] {
    if (textItems.length === 0) return [];

    const rows = buildRows(textItems);
    console.log('[PDF Extract] Total rows found:', rows.length);

    // Try column-aware parsing first
    const headerResult = detectHeaderColumns(rows);

    if (headerResult) {
        return parseWithColumns(rows, headerResult.headerIndex, headerResult.columns);
    }

    // Fallback: heuristic parsing without header detection
    return parseWithHeuristics(rows);
}

/**
 * Column-aware parsing: uses header X-positions to map each data cell
 */
function parseWithColumns(rows: PdfRow[], headerIndex: number, columns: ColumnDef[]): ExtractedLineItem[] {
    const lineItems: ExtractedLineItem[] = [];
    const hasCol = (name: string) => columns.some(c => c.name === name);

    // Process rows after the header
    for (let i = headerIndex + 1; i < rows.length; i++) {
        const mapped = mapRowToColumns(rows[i], columns);

        // A data row must have a serial number or at least a description + some numbers
        const serial = mapped.serial?.trim();
        if (!serial || !/^\d{1,3}$/.test(serial)) continue;

        const description = mapped.description || '';
        if (!description) continue;

        const code = mapped.barcode || '';
        const hsn = mapped.hsn || '';

        // Parse numeric fields (remove commas)
        const parseNum = (s?: string): number => {
            if (!s) return 0;
            const cleaned = s.replace(/,/g, '').trim();
            const n = parseFloat(cleaned);
            return isNaN(n) ? 0 : n;
        };

        const qty = parseNum(mapped.qty) || 1;
        const price = parseNum(mapped.price);
        const netRate = parseNum(mapped.netRate);
        const taxable = parseNum(mapped.taxable);
        const total = parseNum(mapped.total);

        // For raw cost, prefer: Total > Taxable > NetRate > Price
        const rawCost = total || taxable || netRate || price;

        if (rawCost <= 0 && price <= 0) continue; // Skip rows without any cost data

        lineItems.push({
            serial,
            description: description.trim(),
            code: code || undefined,
            hsn: hsn || undefined,
            quantity: qty,
            price: price || netRate || rawCost,
            netRate: netRate || undefined,
            taxableAmount: taxable || undefined,
            total: rawCost,
        });
    }

    console.log(`[PDF Extract] Column-aware: ${lineItems.length} items extracted`);
    return lineItems;
}

/**
 * Fallback heuristic parser (no header detection)
 */
function parseWithHeuristics(rows: PdfRow[]): ExtractedLineItem[] {
    const lineItems: ExtractedLineItem[] = [];

    for (const row of rows) {
        const cells = row.items.map(i => i.str.trim()).filter(Boolean);
        if (cells.length < 3) continue;

        const firstCell = cells[0];

        // Skip headers / metadata
        if (/^(Sl|Sr|S\.?No|#|Code|Description|Particulars|Item|Total|Sub|Grand|Net|GSTIN|M\/S|Contact|Invoice|Dated|Time|CREDIT|GST\s*(INVOICE|%)|Amount|Taxable|CGST|SGST|IGST|Amt)/i.test(firstCell)) continue;

        const serialMatch = firstCell.match(/^(\d{1,3})$/);
        if (!serialMatch) continue;

        // Classify all cells after serial
        const textParts: string[] = [];
        const numbers: number[] = [];
        let hsn: string | undefined;

        for (let i = 1; i < cells.length; i++) {
            const cleaned = cells[i].replace(/,/g, '').trim();
            const num = parseFloat(cleaned);

            if (!isNaN(num) && /^\d[\d]*\.?\d*$/.test(cleaned)) {
                // Filter HSN: 6-digit integer codes commonly 711311, 710911, etc.
                if (/^\d{6}$/.test(cleaned)) {
                    hsn = cleaned;
                } else {
                    numbers.push(num);
                }
            } else {
                textParts.push(cells[i]);
            }
        }

        if (numbers.length < 2) continue;

        const description = textParts[0] || 'Item';
        const code = textParts.length > 1 ? textParts[1] : undefined;

        // Qty = first small integer, Price = next big number, Total = last number
        let qty = 1, price = 0, total = 0;
        if (numbers[0] <= 100 && Number.isInteger(numbers[0])) {
            qty = numbers[0];
            price = numbers[1] || 0;
            total = numbers[numbers.length - 1] || 0;
        } else {
            price = numbers[0];
            total = numbers[numbers.length - 1];
        }

        if (total <= 0 && price > 0) total = price * qty;

        lineItems.push({ serial: firstCell, description, code, hsn, quantity: qty, price, total });
    }

    console.log(`[PDF Extract] Heuristic: ${lineItems.length} items extracted`);
    return lineItems;
}
