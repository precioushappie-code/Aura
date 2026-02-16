import { Supplier } from "../types/supplier";

const STORAGE_KEY = "aura_suppliers";

export const getSuppliers = (): Supplier[] => {
    if (typeof window === "undefined") return [];
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
};

export const saveSupplier = (supplier: Supplier): void => {
    const suppliers = getSuppliers();
    const existingIndex = suppliers.findIndex((s) => s.id === supplier.id);

    if (existingIndex >= 0) {
        suppliers[existingIndex] = supplier;
    } else {
        suppliers.push(supplier);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(suppliers));
};

export const deleteSupplier = (id: string): void => {
    const suppliers = getSuppliers().filter((s) => s.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(suppliers));
};
