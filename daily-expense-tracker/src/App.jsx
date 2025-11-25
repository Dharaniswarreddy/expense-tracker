import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Bar,
  Legend,
} from "recharts";

// ---------------------- Expense Context ----------------------
const ExpenseContext = createContext();

export function useExpenses() {
  return useContext(ExpenseContext);
}

const STORAGE_KEY = "expenses_v1";

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function ExpenseProvider({ children }) {
  const [expenses, setExpenses] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      console.error("Failed to parse expenses from localStorage", e);
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
    } catch (e) {
      console.error("Failed to save expenses to localStorage", e);
    }
  }, [expenses]);

  const addExpense = (expense) => {
    setExpenses((s) => [{ id: generateId(), ...expense }, ...s]);
  };

  const updateExpense = (id, updates) => {
    setExpenses((s) => s.map((e) => (e.id === id ? { ...e, ...updates } : e)));
  };

  const deleteExpense = (id) => {
    setExpenses((s) => s.filter((e) => e.id !== id));
  };

  const clearAll = () => setExpenses([]);

  const value = {
    expenses,
    addExpense,
    updateExpense,
    deleteExpense,
    clearAll,
  };

  return <ExpenseContext.Provider value={value}>{children}</ExpenseContext.Provider>;
}

// ---------------------- Utility Helpers ----------------------
function formatCurrency(n) {
  return Number(n).toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}

function monthKeyFromDate(dateStr) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; // YYYY-MM
}

// ---------------------- Components ----------------------
function ExpenseForm({ editing, onFinish }) {
  const { addExpense, updateExpense } = useExpenses();
  const defaultData = editing || { title: "", amount: "", date: new Date().toISOString().slice(0, 10), category: "Other" };
  const [form, setForm] = useState(defaultData);

  useEffect(() => setForm(editing || defaultData), [editing]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  function onSubmit(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.amount || Number(form.amount) <= 0) {
      alert("Please provide a valid title and amount.");
      return;
    }
    const payload = { title: form.title.trim(), amount: Number(form.amount), date: form.date, category: form.category };
    if (editing) {
      updateExpense(editing.id, payload);
    } else {
      addExpense(payload);
    }
    setForm({ title: "", amount: "", date: new Date().toISOString().slice(0, 10), category: "Other" });
    if (onFinish) onFinish();
  }

  return (
    <form onSubmit={onSubmit} className="bg-white p-4 rounded-2xl shadow space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <input name="title" value={form.title} onChange={onChange} placeholder="Expense title" className="p-2 border rounded" />
        <input name="amount" value={form.amount} onChange={onChange} placeholder="Amount" type="number" step="0.01" className="p-2 border rounded" />
        <input name="date" value={form.date} onChange={onChange} type="date" className="p-2 border rounded" />
      </div>
      <div className="flex items-center gap-3">
        <select name="category" value={form.category} onChange={onChange} className="p-2 border rounded">
          <option>Food</option>
          <option>Transport</option>
          <option>Groceries</option>
          <option>Entertainment</option>
          <option>Rent</option>
          <option>Other</option>
        </select>
        <div className="ml-auto flex gap-2">
          <button type="submit" className="px-4 py-2 rounded bg-indigo-600 text-white">{editing ? "Update" : "Add"}</button>
          {editing && (
            <button type="button" onClick={() => onFinish && onFinish()} className="px-4 py-2 rounded border">Cancel</button>
          )}
        </div>
      </div>
    </form>
  );
}

function ExpenseFilter({ onChange }) {
  const [filters, setFilters] = useState({ category: "All", from: "", to: "" });

  function handle(name, value) {
    const next = { ...filters, [name]: value };
    setFilters(next);
    onChange && onChange(next);
  }

  return (
    <div className="bg-white p-3 rounded-2xl shadow flex flex-col md:flex-row gap-3">
      <select value={filters.category} onChange={(e) => handle("category", e.target.value)} className="p-2 border rounded w-full md:w-52">
        <option value="All">All categories</option>
        <option>Food</option>
        <option>Transport</option>
        <option>Groceries</option>
        <option>Entertainment</option>
        <option>Rent</option>
        <option>Other</option>
      </select>

      <div className="flex gap-2 items-center">
        <label className="text-sm">From</label>
        <input value={filters.from} onChange={(e) => handle("from", e.target.value)} type="date" className="p-2 border rounded" />
        <label className="text-sm">To</label>
        <input value={filters.to} onChange={(e) => handle("to", e.target.value)} type="date" className="p-2 border rounded" />
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button type="button" onClick={() => { setFilters({ category: "All", from: "", to: "" }); onChange && onChange({ category: "All", from: "", to: "" }); }} className="px-3 py-2 rounded border">Reset</button>
      </div>
    </div>
  );
}

function ExpenseList({ filters }) {
  const { expenses, deleteExpense } = useExpenses();
  const [editingId, setEditingId] = useState(null);

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (filters.category && filters.category !== "All" && e.category !== filters.category) return false;
      if (filters.from && new Date(e.date) < new Date(filters.from)) return false;
      if (filters.to && new Date(e.date) > new Date(filters.to)) return false;
      return true;
    });
  }, [expenses, filters]);

  return (
    <div className="space-y-3">
      {editingId && (
        <div>
          <ExpenseEditor id={editingId} onClose={() => setEditingId(null)} />
        </div>
      )}

      <div className="bg-white p-3 rounded-2xl shadow">
        <h3 className="font-semibold mb-2">Expenses ({filtered.length})</h3>
        <div className="divide-y">
          {filtered.length === 0 && <div className="p-4 text-sm text-gray-500">No expenses match the filter.</div>}
          {filtered.map((e) => (
            <div key={e.id} className="flex items-center justify-between py-2">
              <div>
                <div className="font-medium">{e.title}</div>
                <div className="text-sm text-gray-500">{e.category} • {e.date}</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="font-semibold">{formatCurrency(e.amount)}</div>
                <button onClick={() => setEditingId(e.id)} className="px-3 py-1 rounded border">Edit</button>
                <button onClick={() => { if (confirm("Delete this expense?")) deleteExpense(e.id); }} className="px-3 py-1 rounded border text-red-600">Delete</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ExpenseEditor({ id, onClose }) {
  const { expenses } = useExpenses();
  const item = expenses.find((e) => e.id === id);
  if (!item) return null;
  return (
    <div className="bg-white p-3 rounded-2xl shadow">
      <h4 className="font-semibold mb-2">Edit Expense</h4>
      <ExpenseForm editing={item} onFinish={onClose} />
    </div>
  );
}

function MonthlyChart({ filters }) {
  const { expenses } = useExpenses();

  const data = useMemo(() => {
    // Filter first
    const filtered = expenses.filter((e) => {
      if (filters.category && filters.category !== "All" && e.category !== filters.category) return false;
      if (filters.from && new Date(e.date) < new Date(filters.from)) return false;
      if (filters.to && new Date(e.date) > new Date(filters.to)) return false;
      return true;
    });

    const map = {};
    filtered.forEach((e) => {
      const key = monthKeyFromDate(e.date);
      map[key] = (map[key] || 0) + Number(e.amount);
    });

    // Build last 6 months for display
    const months = [];
    const now = new Date(filters.to || new Date().toISOString().slice(0, 10));
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({ month: key, total: +(map[key] || 0).toFixed(2) });
    }
    return months;
  }, [expenses, filters]);

  return (
    <div className="bg-white p-3 rounded-2xl shadow h-64">
      <h3 className="font-semibold mb-2">Monthly (last 6 months)</h3>
      <ResponsiveContainer width="100%" height={180}>
        <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="month" />
          <YAxis />
          <Tooltip formatter={(value) => formatCurrency(value)} />
          <Legend />
          <Bar dataKey="total" name="Total" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------- Main App ----------------------
export default function App() {
  return (
    <ExpenseProvider>
      <MainView />
    </ExpenseProvider>
  );
}

function MainView() {
  const [filters, setFilters] = useState({ category: "All", from: "", to: "" });
  const { clearAll, expenses } = useExpenses();

  function handleExportCSV() {
    const rows = ["title,amount,date,category"];
    expenses.forEach(e => {
      // escape commas in title/category by wrapping fields in quotes
      const esc = (v) => `"${String(v).replace(/"/g, '""') }"`;
      rows.push([esc(e.title), e.amount, e.date, esc(e.category)].join(","));
    });
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'expenses.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Daily Expense Tracker</h1>
            <p className="text-sm text-gray-500">Add expenses, filter, and view monthly summaries.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => { if (confirm("Clear all expenses?")) clearAll(); }} className="px-4 py-2 rounded border">Clear all</button>
            <button onClick={handleExportCSV} className="px-4 py-2 rounded bg-indigo-600 text-white">Export (CSV)</button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <ExpenseForm />
            <ExpenseFilter onChange={(f) => setFilters(f)} />
            <ExpenseList filters={filters} />
          </div>

          <div className="space-y-4">
            <MonthlyChart filters={filters} />
            <div className="bg-white p-3 rounded-2xl shadow">
              <h3 className="font-semibold">Quick Tips</h3>
              <ul className="text-sm text-gray-600 list-disc pl-5 mt-2 space-y-1">
                <li>Use categories to group expenses.</li>
                <li>Filter by date to focus on a period.</li>
                <li>Data persists in browser localStorage.</li>
              </ul>
            </div>
          </div>
        </div>

        <footer className="mt-8 text-center text-sm text-gray-500">Prototype • Local-only • Built with React + Recharts</footer>
      </div>
    </div>
  );
}
