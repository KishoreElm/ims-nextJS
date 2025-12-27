"use client";

import React, { useEffect, useState } from "react";
import TextField from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import AdminNavBar from "@/components/AdminNavBar";

type Props = {
  id?: string; // ✅ optional
};

export default function PurchaseForm({ id }: Props) {
  const isEdit = Boolean(id);
  const router = useRouter();

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  const [itemsList, setItemsList] = useState<
    { id: string; name: string; unitType: string }[]
  >([]);

  const [form, setForm] = useState({
    vendor: "",
    billNumber: "",
    poNumber: "",
    itemId: "",
    quantity: "",
    unitType: "PCS",
    amount: "",
    taxRate: 18,
    date: new Date().toISOString().slice(0, 10),
    serialNumbers: [] as string[],
    serialInput: "",
  });

  // -----------------------------
  // Load items + purchase (if edit)
  // -----------------------------
  useEffect(() => {
    fetchItems();
    if (isEdit && id) {
      fetchPurchase(id);
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function fetchItems() {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/admin/items", {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data = await res.json();
      setItemsList(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }

  async function fetchPurchase(pid: string) {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/admin/purchases/${pid}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error("Load failed");

      const data = await res.json();

      setForm({
        vendor: data.vendor ?? "",
        billNumber: data.billNumber ?? "",
        poNumber: data.poNumber ?? "",
        itemId: data.itemId ?? "",
        quantity: String(data.quantity ?? ""),
        unitType: data.unitType ?? "PCS",
        amount: String(data.amount ?? ""),
        taxRate: Number(data.taxRate ?? 18),
        date: new Date(data.date).toISOString().slice(0, 10),
        serialNumbers: data.serialNumbers ?? [],
        serialInput: "",
      });
    } catch (err) {
      toast.error("Failed to load purchase");
    } finally {
      setLoading(false);
    }
  }

  function updateField(key: string, value: any) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function addSerial() {
    const v = form.serialInput.trim();
    if (!v) return;
    if (form.serialNumbers.includes(v)) {
      toast.error("Duplicate serial");
      return;
    }
    updateField("serialNumbers", [...form.serialNumbers, v]);
    updateField("serialInput", "");
  }

  function removeSerial(idx: number) {
    updateField(
      "serialNumbers",
      form.serialNumbers.filter((_, i) => i !== idx)
    );
  }

  async function save() {
    try {
      setSaving(true);
      const token = localStorage.getItem("token");

      const payload = {
        vendor: form.vendor,
        billNumber: form.billNumber,
        poNumber: form.poNumber,
        itemId: form.itemId,
        quantity: Number(form.quantity),
        unitType: form.unitType,
        amount: Number(form.amount),
        taxRate: Number(form.taxRate),
        date: new Date(form.date).toISOString(),
        serialNumbers: form.serialNumbers,
      };

      const url = isEdit
        ? `/api/admin/purchases/${id}`
        : `/api/admin/purchases`;

      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Save failed");

      toast.success(isEdit ? "Purchase updated" : "Purchase created");
      router.push("/admin/purchases");
    } catch (err) {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen">
        <AdminNavBar />
        <div className="flex-1 p-6">Loading...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      <AdminNavBar />

      <div className="flex-1">
        <header className="bg-[#F3E2D4] shadow p-6">
          <h1 className="text-3xl font-bold">
            {isEdit ? "Edit Purchase" : "New Purchase"}
          </h1>
        </header>

        <main className="p-6 max-w-6xl mx-auto bg-white mt-6 rounded shadow">
          <div className="grid grid-cols-2 gap-4 mb-4">
            <TextField label="Vendor" value={form.vendor} onChange={(e) => updateField("vendor", e.target.value)} />
            <TextField label="Bill Number" value={form.billNumber} onChange={(e) => updateField("billNumber", e.target.value)} />
            <TextField label="PO Number" value={form.poNumber} onChange={(e) => updateField("poNumber", e.target.value)} />
            <TextField type="date" label="Date" value={form.date} InputLabelProps={{ shrink: true }} onChange={(e) => updateField("date", e.target.value)} />
          </div>

          <div className="grid grid-cols-6 gap-4 mb-4">
            <select
              className="border p-2 col-span-2"
              value={form.itemId}
              onChange={(e) => {
                updateField("itemId", e.target.value);
                const sel = itemsList.find((i) => i.id === e.target.value);
                if (sel) updateField("unitType", sel.unitType);
              }}
            >
              <option value="">Select item</option>
              {itemsList.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name}
                </option>
              ))}
            </select>

            <TextField label="Quantity" type="number" value={form.quantity} onChange={(e) => updateField("quantity", e.target.value)} />
            <select className="border p-2" value={form.unitType} onChange={(e) => updateField("unitType", e.target.value)}>
              <option value="PCS">PCS</option>
              <option value="KG">KG</option>
              <option value="M">M</option>
            </select>
            <TextField label="Amount" type="number" value={form.amount} onChange={(e) => updateField("amount", e.target.value)} />
            <select className="border p-2" value={form.taxRate} onChange={(e) => updateField("taxRate", Number(e.target.value))}>
              <option value={18}>18%</option>
              <option value={28}>28%</option>
            </select>
          </div>

          <div className="mb-4">
            <TextField
              fullWidth
              label="Serial number"
              value={form.serialInput}
              onChange={(e) => updateField("serialInput", e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSerial()}
            />
            <Paper className="p-2 mt-2">
              {form.serialNumbers.map((s, i) => (
                <Chip key={i} label={s} onDelete={() => removeSerial(i)} className="m-1" />
              ))}
            </Paper>
          </div>

          <div className="flex justify-between mt-6">
            <button
              type="button"
              className="flex items-center text-[#17313E]"
              onClick={() => router.push("/admin/purchases/new")}
            >
              <Plus size={16} className="mr-1" /> Add Another Purchase
            </button>

            <button
              disabled={saving}
              onClick={save}
              className="bg-blue-600 text-white px-6 py-2 rounded"
            >
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Purchase"}
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
