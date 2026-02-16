import Tesseract from 'tesseract.js';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';

// Config PDF Worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

export const parseFile = async (file: File): Promise<string[]> => {
    const fileType = file.type;
    const fileName = file.name.toLowerCase();

    try {
        if (fileType.includes("image") || /\.(jpg|jpeg|png|bmp|webp)$/.test(fileName)) {
            return await scanImage(file);
        } else if (fileType.includes("pdf") || fileName.endsWith(".pdf")) {
            return await parsePDF(file);
        } else if (fileName.endsWith(".xlsx") || fileName.endsWith(".csv") || fileName.endsWith(".xls")) {
            return await parseExcel(file);
        } else if (fileName.endsWith(".docx")) {
            return await parseWord(file);
        } else {
            throw new Error("Unsupported file type");
        }
    } catch (e) {
        console.error("File parsing error:", e);
        throw e;
    }
};

const scanImage = async (imageFile: File): Promise<string[]> => {
    const result = await Tesseract.recognize(imageFile, 'eng');
    return result.data.text.split('\n').filter(line => line.trim().length > 0);
};

const parseExcel = async (file: File): Promise<string[]> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target?.result as ArrayBuffer);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                // Get raw text rows
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

                // Flatten to strings
                const lines = jsonData.map(row => row.join(" | ")).filter(line => line.trim().length > 0);
                resolve(lines);
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
};

const parsePDF = async (file: File): Promise<string[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map((item: any) => item.str).join(" ");
        fullText.push(pageText);
    }

    // Split by newlines if PDF clumped them, or just return page blocks
    // Better to attempt splitting by common delimiters if it's one blob
    // But basic "Page 1 text" is better than nothing.
    return fullText;
};

const parseWord = async (file: File): Promise<string[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value.split('\n').filter(line => line.trim().length > 0);
};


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
