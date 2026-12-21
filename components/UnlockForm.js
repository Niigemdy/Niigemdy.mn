"use client";
import { useState } from "react";

const BANK_INFO = {
  bank: "Голомт банк",
  iban: "MN490015001805236621",
  holder: "Tuul Egshiglen",
};

export default function UnlockForm({ amountText = "9,900₮", onConfirm }) {
  const [copied, setCopied] = useState(false);
  const [senderRef, setSenderRef] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(BANK_INFO.iban);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!senderRef.trim()) return;
    setSubmitted(true);
    if (typeof onConfirm === "function") {
      onConfirm(senderRef.trim());
    }
  }

  return (
    <div
      className="rounded-2xl p-5 space-y-4"
      style={{
        backgroundColor: "var(--surface)",
        color: "var(--text)",
        border: "1px solid var(--accent)",
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold">Дансаар эрх идэвхжүүлэх</h2>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Шилжүүлэг хийгээд гүйлгээний утгаа доор оруулна уу
          </p>
        </div>
        <span
          className="rounded-full px-3 py-1 text-xs font-bold"
          style={{
            backgroundColor: "var(--accent-soft)",
            color: "var(--text)",
            border: "1px solid var(--accent)",
          }}
        >
          {amountText}
        </span>
      </div>

      <div
        className="rounded-xl p-3.5 space-y-2 text-sm"
        style={{
          backgroundColor: "var(--surface-2, var(--bg))",
          border: "1px solid var(--border)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: "var(--muted)" }}>Банк</span>
          <span className="font-semibold">{BANK_INFO.bank}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: "var(--muted)" }}>IBAN</span>
          <button
            type="button"
            onClick={handleCopy}
            className="font-mono text-xs font-bold underline"
            style={{ color: "var(--accent)" }}
          >
            {copied ? "Хуулагдлаа ✓" : `${BANK_INFO.iban} (Хуулах)`}
          </button>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: "var(--muted)" }}>Хүлээн авагч</span>
          <span className="font-semibold">{BANK_INFO.holder}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold mb-1">
            Гүйлгээний утга / Утасны дугаар
          </label>
          <input
            type="text"
            required
            value={senderRef}
            onChange={(e) => setSenderRef(e.target.value)}
            placeholder="Жишээ: 9911XXXX"
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
            style={{
              backgroundColor: "var(--bg)",
              color: "var(--text)",
              border: "1px solid var(--border)",
            }}
          />
        </div>

        <button
          type="submit"
          className="w-full rounded-xl py-2.5 text-sm font-bold"
          style={{
            backgroundColor: "var(--accent)",
            color: "#111827",
          }}
        >
          Шилжүүлэг хийсэн — илгээх
        </button>
      </form>

      {submitted && (
        <p
          className="rounded-xl p-3 text-xs font-medium"
          style={{
            backgroundColor: "var(--accent-soft)",
            border: "1px solid var(--accent)",
          }}
        >
          Хүлээн авлаа. Төлбөр шалгагдсаны дараа эрх идэвхжинэ.
        </p>
      )}
    </div>
  );
}
