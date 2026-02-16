export const parseLineToItemSuggestion = (line: string) => {
    // Enhanced Parser for CSV/Excel rows
    // Look for potential Invoice Pattern: "ItemName | Cost | ..."

    const parts = line.split('|').map(s => s.trim());

    // Heuristic: If split by pipes (Excel), try to find price
    let potentialPrice = 0;
    let description = line;

    // Regex for currency-like numbers
    const priceRegex = /[\d,]+\.?\d*/g;

    // If structured data (Excel/CSV)
    if (parts.length > 1) {
        // Try to find the column that looks like a price
        for (const part of parts) {
            if (part.match(/^\d+(\.\d{1,2})?$/)) { // Strict number check
                potentialPrice = parseFloat(part);
                break;
            }
        }
        description = parts[0]; // Assume first col is Desc
    } else {
        // Unstructured text (OCR/PDF)
        const numbers = line.match(priceRegex);
        if (numbers) {
            potentialPrice = parseFloat(numbers[numbers.length - 1].replace(/,/g, ''));
        }
        description = line.replace(/[\d,.]/g, '').trim();
    }

    return { description, potentialPrice };
};
