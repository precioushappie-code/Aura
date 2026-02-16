"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Redirect to inventory page with add form — v4 uses inline add
export default function NewItemPage() {
    const router = useRouter();
    useEffect(() => { router.replace("/inventory"); }, [router]);
    return (
        <div className="container" style={{ padding: "3rem", textAlign: "center" }}>
            <p style={{ color: "var(--text-secondary)" }}>Redirecting to Inventory...</p>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "0.5rem" }}>
                Use the <strong>+ Add Item</strong> button on the inventory grid.
            </p>
        </div>
    );
}
