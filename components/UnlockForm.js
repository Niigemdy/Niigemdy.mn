"use client";
import { useState } from "react";
import { PLANS } from "@/config/access";
import { useAuth } from "@/lib/auth-client";
import { fmtPrice } from "@/lib/format";

const BANK_INFO = {
  bank: "Голомт банк",
  iban: "MN490015001805236621",
  holder: "Tuul Egshiglen",
};

export default function UnlockForm({ amountText = "9,900₮", onConfirm }) {
  const { user, membership } = useAuth();
  const [copied, setCopied] = useState(false);
  const [senderRef, setSenderRef] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [planId, setPlanId] = useState("1m");
  const [notice, setNotice] = useState("");

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(BANK_INFO.iban);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const ref = senderRef.trim();
    if (!ref) return;
    setNotice("");
    if (!user) {
      // Anonymous: keep the old behavior (message only), prompt login.
      setSubmitted(true);
      return;
    }
    const r = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId, ref }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.ok) {
      setSubmitted(true);
    } else {
      setNotice(data.error || "Илгээж чадсангүй.");
    }
    if (typeof onConfirm === "function") {
      onConfirm(ref);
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
      {membership?.premium && membership.expiresAt && (
        <div
          className="rounded-xl p-3 text-sm"
          style={{
            backgroundColor: "color-mix(in srgb, #10b981 14%, var(--surface))",
            border: "1px solid #10b981",
          }}
        >
          Таны одоогийн эрх: <b>{membership.planName}</b>, {new Date(membership.expiresAt).toLocaleDateString("mn-MN")} хүртэл идэвхтэй. Шинэ багц нэмж авбал хугацаа нь үргэлжилнэ.
        </div>
      )}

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
          {fmtPrice(PLANS.find((p) => p.id === planId)?.price) || amountText}
        </span>
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar">
        {PLANS.filter((p) => p.id !== "free").map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPlanId(p.id)}
            className={`pill shrink-0 ${planId === p.id ? "pill-on" : ""}`}
          >
            {p.name} · {fmtPrice(p.price)}
          </button>
        ))}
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

      {notice && (
        <p className="rounded-xl p-3 text-xs font-medium" style={{ backgroundColor: "var(--accent-soft)", border: "1px solid var(--accent)" }}>
          {notice}
        </p>
      )}

      {submitted && (
        <p
          className="rounded-xl p-3 text-xs font-medium"
          style={{
            backgroundColor: "var(--accent-soft)",
            border: "1px solid var(--accent)",
          }}
        >
          {user
            ? `Хүлээн авлаа. «${PLANS.find((p) => p.id === planId)?.name || planId}» багцын төлбөрийг шалгагчихаад таны эрх автоматаар идэвхжинэ.`
            : "Хүлээн авлаа. Төлбөр шалгагдсаны дараа эрх идэвхжинэ. Бүртгэлтэй бол нэвтэрч ороод илгээвэл эрх чинь автоматаар нээгдэнэ."}
        </p>
      )}
    </div>
  );
}
