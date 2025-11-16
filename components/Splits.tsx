"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebaseClient";

/* -------------------------
   Types
------------------------- */
type Item = {
  name: string;
  cost: number;
  sharedBy: string[];
  category?: string;
};

type SavedSplit = {
  id: string;
  name: string;
  people: string[];
  items: Item[];
  itemTotal: number;
  finalTotal: number;
  paid: Record<string, number>;
  fairShare: Record<string, number>;
  balances: Record<string, number>;
  recommendedPayments: { from: string; to: string; amount: number }[];
  discount: number;
  tax: number;
  vat: number;
  createdAt?: any;
};

/* -------------------------
   Helpers
------------------------- */
function r2(n: number) {
  return Math.round(n * 100) / 100;
}

// recommended payments (greedy match)
function computeRecommendedPayments(balances: Record<string, number>) {
  const creditors: { name: string; amt: number }[] = [];
  const debtors: { name: string; amt: number }[] = [];

  Object.entries(balances).forEach(([name, amt]) => {
    const v = r2(amt);
    if (v > 0.005) creditors.push({ name, amt: v });
    else if (v < -0.005) debtors.push({ name, amt: -v });
  });

  creditors.sort((a, b) => b.amt - a.amt);
  debtors.sort((a, b) => b.amt - a.amt);

  const out: { from: string; to: string; amount: number }[] = [];

  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const owe = debtors[i].amt;
    const give = creditors[j].amt;
    const amt = r2(Math.min(owe, give));

    out.push({
      from: debtors[i].name,
      to: creditors[j].name,
      amount: amt,
    });

    debtors[i].amt = r2(owe - amt);
    creditors[j].amt = r2(give - amt);

    if (debtors[i].amt < 0.01) i++;
    if (creditors[j].amt < 0.01) j++;
  }

  return out;
}

/* -------------------------
   Component
------------------------- */
export default function Splits() {
  /* PEOPLE */
  const [peopleInput, setPeopleInput] = useState("");
  const [people, setPeople] = useState<string[]>([]);

  /* ITEMS */
  const [itemName, setItemName] = useState("");
  const [itemCost, setItemCost] = useState<number | "">("");
  const [itemCategory, setItemCategory] = useState("");

  const [items, setItems] = useState<Item[]>([]);

  /* EXTRAS */
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [vat, setVat] = useState(0);

  /* FINALS */
  const itemTotal = useMemo(() => {
    const raw = items.reduce((s, it) => s + (it.cost || 0), 0);

    let after = raw;
    if (discount) after *= 1 - discount / 100;
    if (tax) after *= 1 + tax / 100;
    if (vat) after *= 1 + vat / 100;

    return r2(after);
  }, [items, discount, tax, vat]);

  // final total (editable)
  const [finalTotal, setFinalTotal] = useState<number | "">("");
  const [finalEdited, setFinalEdited] = useState(false);

  useEffect(() => {
    if (!finalEdited) setFinalTotal(itemTotal);
  }, [itemTotal]);

  /* PAID AMOUNTS */
  const [paidMap, setPaidMap] = useState<Record<string, number>>({});

  /* SAVED SPLITS */
  const [savedSplits, setSavedSplits] = useState<SavedSplit[]>([]);
  const [selectedSplit, setSelectedSplit] = useState<SavedSplit | null>(null);

  /* UI state */
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingSplitId, setEditingSplitId] = useState<string | null>(null);

  /* Load splits */
  useEffect(() => {
    const q = query(collection(db, "splits"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setSavedSplits(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: data.name ?? "split",
            people: data.people ?? [],
            items: data.items ?? [],
            itemTotal: data.itemTotal ?? 0,
            finalTotal: data.finalTotal ?? data.itemTotal ?? 0,
            paid: data.paid ?? {},
            fairShare: data.fairShare ?? {},
            balances: data.balances ?? {},
            recommendedPayments: data.recommendedPayments ?? [],
            discount: data.discount ?? 0,
            tax: data.tax ?? 0,
            vat: data.vat ?? 0,
            createdAt: data.createdAt,
          };
        })
      );
    });
    return () => unsub();
  }, []);

  /* Reset */
  const resetForm = () => {
    setPeopleInput("");
    setPeople([]);
    setItemName("");
    setItemCost("");
    setItemCategory("");
    setItems([]);
    setDiscount(0);
    setTax(0);
    setVat(0);
    setFinalEdited(false);
    setFinalTotal("");
    setPaidMap({});
    setError(null);
    setEditingSplitId(null);
    setSelectedSplit(null);
  };

  /* People */
  const handleSetPeople = () => {
    const arr = peopleInput
      .split(",")
      .map((p) => p.trim())
      .filter((p) => p);

    setPeople(arr);

    const newPaid: Record<string, number> = {};
    arr.forEach((p) => (newPaid[p] = paidMap[p] ?? 0));

    setPaidMap(newPaid);

    setItems((prev) =>
      prev.map((it) => ({
        ...it,
        sharedBy: it.sharedBy.filter((p) => arr.includes(p)),
      }))
    );
  };

  /* Items */
  const addItem = () => {
    setError(null);

    if (!itemName.trim()) return setError("Item needs a name");
    if (itemCost === "" || isNaN(Number(itemCost)))
      return setError("Item cost must be a number");
    if (!people.length) return setError("Add people first");

    const newItem: Item = {
      name: itemName.trim(),
      cost: Number(itemCost),
      sharedBy: [...people],
      category: itemCategory.trim() || undefined,
    };

    setItems((s) => [...s, newItem]);
    setItemName("");
    setItemCost("");
    setItemCategory("");
  };

  const togglePersonForItem = (index: number, p: string) => {
    const arr = [...items];
    const shared = arr[index].sharedBy;

    arr[index].sharedBy = shared.includes(p)
      ? shared.filter((x) => x !== p)
      : [...shared, p];

    setItems(arr);
  };

  /* Fair shares */
  function computeFairShares() {
    const fair: Record<string, number> = {};
    people.forEach((p) => (fair[p] = 0));

    const rawTotal = items.reduce((s, it) => s + it.cost, 0);

    items.forEach((it) => {
      if (it.sharedBy.length === 0) return;
      const per = it.cost / it.sharedBy.length;
      it.sharedBy.forEach((p) => {
        fair[p] += per;
      });
    });

    // scale items with discount/tax/vat
    if (rawTotal > 0) {
      const scale = itemTotal / rawTotal;
      Object.keys(fair).forEach((p) => (fair[p] = r2(fair[p] * scale)));
    }

    return fair;
  }

  function computeBalances(fair: Record<string, number>) {
    const b: Record<string, number> = {};
    people.forEach((p) => {
      const paid = Number(paidMap[p] ?? 0);
      b[p] = r2(paid - (fair[p] ?? 0));
    });
    return b;
  }

  /* Save */
  async function saveSplitToFirestore(editId?: string | null) {
    setBusy(true);
    setError(null);

    try {
      // base name = most expensive item
      let base = "split";
      if (items.length > 0) {
        base = items
          .slice()
          .sort((a, b) => b.cost - a.cost)[0]
          .name.replace(/\s+/g, "-")
          .toLowerCase();
      }

      // avoid duplicates
      const same = savedSplits.filter(
        (s) => typeof s.name === "string" && s.name.startsWith(base)
      );

      let finalName = base;
      if (same.length > 0) {
        const setUsed = new Set(same.map((s) => s.name));
        let counter = 1;
        while (setUsed.has(finalName)) {
          finalName = `${base}${counter}`;
          counter++;
        }
      }

      const fair = computeFairShares();
      const balances = computeBalances(fair);
      const recommended = computeRecommendedPayments(balances);

      const payload = {
        name: finalName,
        people,
        items,
        itemTotal,
        finalTotal: Number(finalTotal),
        paid: paidMap,
        fairShare: fair,
        balances,
        recommendedPayments: recommended,
        discount,
        tax,
        vat,
        createdAt: serverTimestamp(),
      };

      if (editId) {
        await updateDoc(doc(db, "splits", editId), payload);
      } else {
        await addDoc(collection(db, "splits"), payload);
      }

      resetForm();
    } catch (e) {
      console.error(e);
      setError("Failed to save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  /* Calculate & Save */
  const handleCalculateAndSave = async () => {
    setError(null);

    if (!people.length) return setError("Add at least one person.");
    if (!items.length) return setError("Add at least one item.");

    if (finalTotal === "" || isNaN(Number(finalTotal)))
      return setError("Final total must be a valid number.");

    const sumPaid = r2(
      people.reduce((s, p) => s + (Number(paidMap[p] ?? 0) || 0), 0)
    );

    if (sumPaid !== r2(Number(finalTotal)))
      return setError(
        `Sum of paid (₹${sumPaid}) must equal final total (₹${finalTotal}).`
      );

    await saveSplitToFirestore(editingSplitId);
  };

  /* Delete saved */
  const handleDeleteSaved = async (id: string) => {
    if (!confirm("Delete split?")) return;
    await deleteDoc(doc(db, "splits", id));
    if (selectedSplit?.id === id) setSelectedSplit(null);
  };

  const handleEditSaved = (s: SavedSplit) => {
    setEditingSplitId(s.id);
    setPeople(s.people);
    setPeopleInput(s.people.join(", "));
    setItems(s.items);
    setDiscount(s.discount);
    setTax(s.tax);
    setVat(s.vat);
    setFinalEdited(true);
    setFinalTotal(s.finalTotal);
    setPaidMap(s.paid);

    setSelectedSplit(s);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* -------------------------
     Render UI
  ------------------------- */

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* LEFT MAIN PANEL */}
      <div className="bg-white/90 text-gray-900 p-6 rounded-3xl shadow-xl w-full lg:w-2/3">
        <div className="flex justify-between">
          <h2 className="text-2xl font-bold">Create Split</h2>
          {editingSplitId && (
            <span className="text-sm text-gray-600">Editing</span>
          )}
        </div>

        {/* PEOPLE */}
        <section className="mt-4">
          <h3 className="font-semibold">Step 1 — People</h3>
          <div className="flex gap-3 mt-2">
            <input
              className="flex-1 p-3 rounded-xl border bg-gray-50"
              placeholder="anu, sana, sid"
              value={peopleInput}
              onChange={(e) => setPeopleInput(e.target.value)}
            />
            <button
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl"
              onClick={handleSetPeople}
            >
              Set
            </button>
            <button
              className="px-4 py-2 bg-gray-200 rounded-xl"
              onClick={() => resetForm()}
            >
              Clear
            </button>
          </div>

          {people.length > 0 && (
            <div className="grid grid-cols-2 gap-2 mt-3">
              {people.map((p) => (
                <div
                  key={p}
                  className="p-2 bg-gray-100 rounded-xl text-sm flex justify-between"
                >
                  <span>{p}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ITEMS */}
        <section className="mt-6">
          <h3 className="font-semibold">Step 2 — Items</h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
            <input
              className="p-3 rounded-xl border bg-gray-50"
              placeholder="Item name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
            />
            <input
              className="p-3 rounded-xl border bg-gray-50"
              placeholder="Cost"
              type="number"
              value={itemCost === "" ? "" : itemCost}
              onChange={(e) =>
                setItemCost(e.target.value === "" ? "" : Number(e.target.value))
              }
            />
            <input
              className="p-3 rounded-xl border bg-gray-50"
              placeholder="Category (optional)"
              value={itemCategory}
              onChange={(e) => setItemCategory(e.target.value)}
            />
          </div>

          <div className="flex gap-3 mt-2">
            <button
              className="px-4 py-2 bg-blue-600 text-white rounded-xl"
              onClick={addItem}
            >
              Add item
            </button>
            <button
              className="px-4 py-2 bg-gray-200 rounded-xl"
              onClick={() => setItems([])}
            >
              Clear items
            </button>
          </div>

          {/* Items list */}
          <div className="mt-4 space-y-3">
            {items.map((it, i) => (
              <div key={i} className="p-3 bg-gray-50 rounded-xl border">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-semibold">
                      {it.name}{" "}
                      <span className="text-xs text-gray-500">
                        • {it.category ?? "uncategorized"}
                      </span>
                    </div>
                    <div className="text-sm text-gray-600">₹{it.cost}</div>
                  </div>
                  <div className="text-sm">Shared by:</div>
                </div>

                <div className="flex flex-wrap gap-3 mt-2">
                  {people.map((p) => (
                    <label key={p} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={it.sharedBy.includes(p)}
                        onChange={() => togglePersonForItem(i, p)}
                      />
                      {p}
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* EXTRAS */}
        <section className="mt-6">
          <h3 className="font-semibold">Extras</h3>

          <div className="grid grid-cols-3 gap-3 mt-2">
            {/* discount */}
            <input
              type="number"
              className="p-3 rounded-xl border bg-gray-50"
              value={discount === 0 ? "" : discount}
              onChange={(e) =>
                setDiscount(e.target.value === "" ? 0 : Number(e.target.value))
              }
              placeholder="Discount %"
            />

            {/* tax */}
            <input
              type="number"
              className="p-3 rounded-xl border bg-gray-50"
              value={tax === 0 ? "" : tax}
              onChange={(e) =>
                setTax(e.target.value === "" ? 0 : Number(e.target.value))
              }
              placeholder="Tax %"
            />

            {/* vat */}
            <input
              type="number"
              className="p-3 rounded-xl border bg-gray-50"
              value={vat === 0 ? "" : vat}
              onChange={(e) =>
                setVat(e.target.value === "" ? 0 : Number(e.target.value))
              }
              placeholder="VAT %"
            />
          </div>

          {/* totals */}
          <div className="mt-4 bg-gray-100 rounded-xl p-4 space-y-2">
            <div className="flex justify-between">
              <span className="text-sm text-gray-600">
                Items total (after extras)
              </span>
              <span className="font-semibold">₹{itemTotal}</span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-600">Final total</span>

              <input
                type="number"
                className="p-2 rounded-xl border bg-white w-40"
                value={finalTotal === "" ? "" : finalTotal}
                onChange={(e) => {
                  setFinalEdited(true);
                  const v = e.target.value;
                  setFinalTotal(v === "" ? "" : Number(v));
                }}
              />
            </div>
          </div>
        </section>

        {/* PAYMENTS */}
        {finalTotal !== "" && (
          <section className="mt-6">
            <h3 className="font-semibold">Step 3 — Payments</h3>
            <p className="text-sm text-gray-600">
              Amount actually paid by each person.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
              {people.map((p) => (
                <div
                  key={p}
                  className="p-3 bg-gray-50 rounded-xl flex justify-between"
                >
                  <div>
                    <div className="font-medium">{p}</div>
                    <div className="text-xs text-gray-500">Paid</div>
                  </div>

                  <input
                    type="number"
                    className="p-2 border rounded-xl w-32"
                    value={paidMap[p] === 0 ? "" : paidMap[p]}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPaidMap((m) => ({
                        ...m,
                        [p]: v === "" ? 0 : Number(v),
                      }));
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="mt-2 text-sm">
              Sum paid:{" "}
              <b>
                ₹
                {r2(
                  people.reduce(
                    (s, p) => s + (Number(paidMap[p] ?? 0) || 0),
                    0
                  )
                )}
              </b>
            </div>
          </section>
        )}

        {/* ERROR */}
        {error && (
          <div className="mt-4 text-red-600 font-semibold">{error}</div>
        )}

        {/* ACTIONS */}
        <div className="mt-6 flex gap-3">
          <button
            className="px-5 py-2 bg-green-600 text-white rounded-xl"
            onClick={handleCalculateAndSave}
            disabled={busy}
          >
            Calculate & Save
          </button>

          <button
            className="px-5 py-2 bg-gray-200 rounded-xl"
            onClick={() => resetForm()}
          >
            Reset
          </button>
        </div>
      </div>

      {/* RIGHT PANEL */}
      <aside className="w-full lg:w-1/3">
        <div className="bg-white/90 p-6 rounded-3xl shadow-xl text-gray-900">
          <h3 className="text-lg font-bold mb-3">Previous Splits</h3>

          <div className="max-h-[55vh] overflow-y-auto space-y-3 pr-2">
            {savedSplits.map((s) => (
              <div
                key={s.id}
                className={`p-3 rounded-xl border cursor-pointer ${
                  selectedSplit?.id === s.id
                    ? "bg-indigo-50 border-indigo-300"
                    : "bg-gray-50"
                }`}
                onClick={() => setSelectedSplit(s)}
              >
                <div className="flex justify-between">
                  <div>
                    <div className="font-semibold">{s.name}</div>
                    <div className="text-xs text-gray-600">
                      {s.people.join(", ")}
                    </div>
                  </div>
                  <div className="text-sm font-semibold">
                    ₹{r2(s.finalTotal)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {selectedSplit && (
            <div className="mt-4 p-3 bg-gray-50 rounded-xl border">
              <div className="flex justify-between">
                <div>
                  <div className="font-bold">{selectedSplit.name}</div>
                  <div className="text-xs text-gray-600">
                    {selectedSplit.people.join(", ")}
                  </div>
                </div>
                <div className="font-semibold">
                  ₹{r2(selectedSplit.finalTotal)}
                </div>
              </div>

              {/* items */}
              <div className="mt-3">
                <div className="font-semibold">Items</div>
                {selectedSplit.items.map((it, i) => (
                  <div
                    key={i}
                    className="mt-2 p-2 bg-white rounded-lg border text-sm"
                  >
                    <div className="flex justify-between">
                      <span>
                        {it.name}{" "}
                        <span className="text-xs text-gray-500">
                          • {it.category ?? "uncategorized"}
                        </span>
                      </span>
                      <span>₹{r2(it.cost)}</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      Shared by: {it.sharedBy.join(", ")}
                    </div>
                  </div>
                ))}
              </div>

              {/* extras */}
              <div className="mt-3 text-xs text-gray-600">
                Discount: {selectedSplit.discount}% • Tax: {selectedSplit.tax}% •
                VAT: {selectedSplit.vat}%
              </div>

              {/* paid */}
              <div className="mt-3">
                <div className="font-semibold">Paid</div>
                {Object.entries(selectedSplit.paid).map(([p, amt]) => (
                  <div key={p} className="flex justify-between text-sm">
                    <span>{p}</span>
                    <span>₹{r2(amt)}</span>
                  </div>
                ))}
              </div>

              {/* fair */}
              <div className="mt-3">
                <div className="font-semibold">Fair Share</div>
                {Object.entries(selectedSplit.fairShare).map(([p, amt]) => (
                  <div key={p} className="flex justify-between text-sm">
                    <span>{p}</span>
                    <span>₹{r2(amt)}</span>
                  </div>
                ))}
              </div>

              {/* balances */}
              <div className="mt-3">
                <div className="font-semibold">Balances</div>
                {Object.entries(selectedSplit.balances).map(([p, amt]) => (
                  <div
                    key={p}
                    className={`flex justify-between text-sm ${
                      amt >= 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    <span>{p}</span>
                    <span>₹{r2(amt)}</span>
                  </div>
                ))}
              </div>

              {/* recommended */}
              <div className="mt-3">
                <div className="font-semibold">Recommended Payments</div>
                {selectedSplit.recommendedPayments.length === 0 ? (
                  <div className="text-xs text-gray-600">All settled</div>
                ) : (
                  selectedSplit.recommendedPayments.map((t, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span>
                        {t.from} → {t.to}
                      </span>
                      <span>₹{r2(t.amount)}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="flex gap-3 mt-3">
                <button
                  className="px-3 py-1 bg-yellow-400 rounded text-xs"
                  onClick={() => handleEditSaved(selectedSplit)}
                >
                  Edit
                </button>
                <button
                  className="px-3 py-1 bg-red-500 text-white rounded text-xs"
                  onClick={() => handleDeleteSaved(selectedSplit.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
