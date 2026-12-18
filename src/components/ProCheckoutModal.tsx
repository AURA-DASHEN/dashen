import React, { useEffect, useState } from "react";
import { Check, Clock, Copy, ExternalLink, Lock, Mail, ShieldCheck, X, Zap } from "lucide-react";
import { auth } from "../firebase";
import { getAccentInk } from "../constants";
import {
  fetchBillingConfig,
  fetchMyPaymentRequests,
  submitPaymentRequest,
  type BillingConfig,
  type PaymentMethod,
  type PaymentRequestRecord,
} from "../services/cloudSync";
import type { ThemeTokens } from "../types";

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function ProCheckoutModal({
  open,
  onClose,
  T,
  userEmail,
  emailVerified,
  onSignInGoogle,
  onSubmittedToast,
}: {
  open: boolean;
  onClose: () => void;
  T: ThemeTokens;
  userEmail?: string | null;
  emailVerified?: boolean;
  onSignInGoogle?: () => Promise<void>;
  onSubmittedToast?: (msg: string) => void;
}) {
  const [authLoading, setAuthLoading] = useState(false);
  const [stripeConfigured, setStripeConfigured] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [billingCfg, setBillingCfg] = useState<BillingConfig>({
    stripePaymentLink: "",
    paypalLink: "",
    upiId: "",
    cashAppTag: "",
    bankInstructions: "",
  });
  const [myRequests, setMyRequests] = useState<PaymentRequestRecord[]>([]);
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isEmailVerified = Boolean(userEmail && emailVerified === true);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    fetch("/api/billing/status")
      .then((r) => r.json())
      .then((d: { stripeConfigured?: boolean }) => setStripeConfigured(Boolean(d?.stripeConfigured)))
      .catch(() => setStripeConfigured(false));

    if (auth.currentUser?.uid) {
      void fetchBillingConfig().then((cfg) => {
        setBillingCfg(cfg);
        if (cfg.upiId) setMethod("upi");
        else if (cfg.paypalLink) setMethod("paypal");
        else if (cfg.cashAppTag) setMethod("cashapp");
        else if (cfg.stripePaymentLink) setMethod("stripe_link");
        else if (cfg.bankInstructions) setMethod("bank_transfer");
      });
      void fetchMyPaymentRequests(auth.currentUser.uid).then(setMyRequests);
    }
  }, [open, userEmail, emailVerified]);

  if (!open) return null;

  const hasCustomDestinations = Boolean(
    billingCfg.stripePaymentLink ||
      billingCfg.paypalLink ||
      billingCfg.upiId ||
      billingCfg.cashAppTag ||
      billingCfg.bankInstructions
  );

  const handleVerifyGoogle = async () => {
    if (!onSignInGoogle) return;
    setAuthLoading(true);
    setErrorMsg(null);
    try {
      await onSignInGoogle();
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Google verification cancelled.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRealStripeCheckout = async () => {
    if (!isEmailVerified || !auth.currentUser) {
      setErrorMsg("Verify your Gmail account first before paying.");
      return;
    }
    setStripeLoading(true);
    setErrorMsg(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch("/api/billing/create-checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
      });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok || !data?.url || !isSafeHttpUrl(data.url)) {
        throw new Error(data?.error || "Could not launch Stripe checkout.");
      }
      window.location.assign(data.url);
    } catch (e: unknown) {
      setErrorMsg(e instanceof Error ? e.message : "Stripe checkout unavailable.");
    } finally {
      setStripeLoading(false);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmailVerified || !auth.currentUser) {
      setErrorMsg("Sign in with your verified Gmail account first.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await submitPaymentRequest({
        user: auth.currentUser,
        method,
        reference,
        note,
      });
      const updated = await fetchMyPaymentRequests(auth.currentUser.uid);
      setMyRequests(updated);
      setReference("");
      setNote("");
      const msg =
        "Payment reference submitted. Pro stays locked until the Admin verifies your $20.00 payment.";
      setSuccessMsg(msg);
      onSubmittedToast?.("Submitted $20 payment for Admin verification");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit payment reference.");
    } finally {
      setSubmitting(false);
    }
  };

  const latestPending = myRequests.find((r) => r.status === "pending");

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999,
        background: "rgba(0,0,0,0.82)",
        backdropFilter: "blur(12px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 460,
          maxHeight: "90vh",
          overflowY: "auto",
          background: T.card,
          border: `1.5px solid ${T.p}`,
          borderRadius: 20,
          padding: 24,
          boxShadow: "0 25px 90px rgba(0,0,0,0.9)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: "linear-gradient(135deg,#FF4400,#FF8800)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#000",
              }}
            >
              <Zap size={20} />
            </div>
            <div>
              <div className="font-display" style={{ fontSize: 18, fontWeight: 900, color: T.white }}>
                Blaze Pro Access
              </div>
              <div style={{ fontSize: 11, color: T.p, fontWeight: 700 }}>$20.00 / month · Verified Payment Required</div>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close modal" style={{ background: "none", border: "none", color: T.muted, padding: 4 }}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 7, marginBottom: 14 }}>
          {[
            "⚡ Thespian 5 Engine: 1 Boss AI + 4 Sub-Agents working together",
            "No token limits or cooldowns",
            "Synced across devices on your verified Gmail",
            "Unlocks on verified $20 payment or Admin approval",
          ].map((benefit, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: T.white }}>
              <span style={{ width: 18, height: 18, borderRadius: "50%", background: `${T.p}22`, color: T.p, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <Check size={12} strokeWidth={3} />
              </span>
              <span>{benefit}</span>
            </div>
          ))}
        </div>

        {/* Step 1: Verified Gmail */}
        <div
          style={{
            background: T.surface,
            border: `1px solid ${isEmailVerified ? "#22CC7755" : T.border}`,
            borderRadius: 12,
            padding: 12,
            marginBottom: 14,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
            <Mail size={16} style={{ color: isEmailVerified ? "#22CC77" : T.p, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: isEmailVerified ? "#22CC77" : T.white }}>
                {isEmailVerified ? "Step 1 Complete · Gmail Verified" : "Step 1: Verify Gmail Account"}
              </div>
              <div style={{ fontSize: 11.5, color: T.dim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {userEmail || "Required before paying for Pro Access"}
              </div>
            </div>
          </div>
          {!isEmailVerified && onSignInGoogle && (
            <button
              onClick={() => void handleVerifyGoogle()}
              disabled={authLoading}
              style={{
                padding: "7px 12px",
                borderRadius: 8,
                border: "none",
                background: T.p,
                color: getAccentInk(T),
                fontWeight: 800,
                fontSize: 11.5,
                flexShrink: 0,
              }}
            >
              {authLoading ? "Verifying..." : "Sign In"}
            </button>
          )}
        </div>

        {errorMsg && (
          <div style={{ fontSize: 12, color: T.red, marginBottom: 12, padding: "8px 10px", background: `${T.red}15`, borderRadius: 8 }}>
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div style={{ fontSize: 12, color: "#22CC77", marginBottom: 12, padding: "8px 10px", background: "#22CC7715", border: "1px solid #22CC7744", borderRadius: 8 }}>
            {successMsg}
          </div>
        )}

        {latestPending && (
          <div style={{ fontSize: 12, color: T.p, marginBottom: 12, padding: "9px 11px", background: `${T.p}14`, border: `1px solid ${T.p}44`, borderRadius: 10, display: "flex", alignItems: "center", gap: 8 }}>
            <Clock size={14} style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700 }}>Pending Verification ($20.00)</div>
              <div style={{ fontSize: 11, color: T.gray }}>Ref: {latestPending.reference} · Waiting for Admin confirmation</div>
            </div>
          </div>
        )}

        {/* Option A: Real Stripe Checkout when STRIPE_SECRET_KEY is configured on server */}
        {stripeConfigured && (
          <div style={{ marginBottom: 14 }}>
            <button
              onClick={() => void handleRealStripeCheckout()}
              disabled={stripeLoading || !isEmailVerified}
              style={{
                width: "100%",
                padding: "13px",
                borderRadius: 12,
                border: "none",
                background: "linear-gradient(135deg,#FF4400,#FF8800,#FFB020)",
                color: "#000",
                fontWeight: 800,
                fontSize: 13.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                opacity: !isEmailVerified ? 0.55 : 1,
              }}
            >
              <Lock size={15} />
              {stripeLoading ? "Opening Stripe Checkout…" : "Pay $20.00 / mo via Stripe"}
            </button>
          </div>
        )}

        {/* Option B: Real Owner Payment Destinations + Verification Form */}
        <div style={{ background: T.surface, border: `1px solid ${T.border}`, borderRadius: 12, padding: 14, marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: T.p, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
            Step 2: Send $20.00 &amp; Submit Proof
          </div>

          {hasCustomDestinations ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
              {billingCfg.stripePaymentLink && isSafeHttpUrl(billingCfg.stripePaymentLink) && (
                <a
                  href={billingCfg.stripePaymentLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 12px",
                    borderRadius: 9,
                    background: T.card,
                    border: `1px solid ${T.p}55`,
                    color: T.white,
                    fontSize: 12.5,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <span>Pay $20 via Stripe Payment Link</span>
                  <ExternalLink size={14} style={{ color: T.p }} />
                </a>
              )}
              {billingCfg.paypalLink && isSafeHttpUrl(billingCfg.paypalLink) && (
                <a
                  href={billingCfg.paypalLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 12px",
                    borderRadius: 9,
                    background: T.card,
                    border: `1px solid ${T.border}`,
                    color: T.white,
                    fontSize: 12.5,
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <span>Pay $20 via PayPal</span>
                  <ExternalLink size={14} style={{ color: T.p }} />
                </a>
              )}
              {billingCfg.upiId && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 10px", borderRadius: 8, background: T.card, border: `1px solid ${T.border}` }}>
                  <div style={{ fontSize: 12, color: T.white, overflow: "hidden", textOverflow: "ellipsis" }}>
                    <span style={{ color: T.dim }}>UPI ID: </span>{billingCfg.upiId}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(billingCfg.upiId);
                      onSubmittedToast?.("Copied UPI ID");
                    }}
                    style={{ background: "none", border: "none", color: T.p, padding: 4 }}
                  >
                    <Copy size={13} />
                  </button>
                </div>
              )}
              {billingCfg.cashAppTag && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 10px", borderRadius: 8, background: T.card, border: `1px solid ${T.border}` }}>
                  <div style={{ fontSize: 12, color: T.white }}>
                    <span style={{ color: T.dim }}>CashApp: </span>{billingCfg.cashAppTag}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(billingCfg.cashAppTag);
                      onSubmittedToast?.("Copied CashApp tag");
                    }}
                    style={{ background: "none", border: "none", color: T.p, padding: 4 }}
                  >
                    <Copy size={13} />
                  </button>
                </div>
              )}
              {billingCfg.bankInstructions && (
                <div style={{ fontSize: 11.5, color: T.gray, lineHeight: 1.5, padding: "8px 10px", borderRadius: 8, background: T.card, border: `1px solid ${T.border}` }}>
                  {billingCfg.bankInstructions}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: 12, color: T.gray, lineHeight: 1.5, marginBottom: stripeConfigured ? 12 : 0, padding: "9px 10px", borderRadius: 8, background: T.card, border: `1px solid ${T.border}` }}>
              {stripeConfigured
                ? "Or pay $20.00 directly and enter your transaction reference below:"
                : "Payments aren't open yet — billing setup is currently in progress. Check back soon."}
            </div>
          )}

          {(hasCustomDestinations || stripeConfigured) && (
            <form onSubmit={(e) => void handleSubmitProof(e)} style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                style={{
                  width: "100%",
                  background: T.card,
                  border: `1px solid ${T.border}`,
                  borderRadius: 8,
                  padding: "9px 10px",
                  color: T.white,
                  fontSize: 12.5,
                  outline: "none",
                }}
              >
                <option value="upi">UPI Transfer</option>
                <option value="paypal">PayPal ($20)</option>
                <option value="cashapp">CashApp</option>
                <option value="bank_transfer">Bank / Direct Transfer</option>
                <option value="stripe_link">Stripe Payment Link (if enabled)</option>
              </select>
              <input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Transaction ID / Receipt Reference (required)"
                style={{
                  width: "100%",
                  background: T.card,
                  border: `1px solid ${T.border}`,
                  borderRadius: 8,
                  padding: "9px 12px",
                  color: T.white,
                  fontSize: 12.5,
                  outline: "none",
                }}
              />
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Sender name or note (optional)"
                style={{
                  width: "100%",
                  background: T.card,
                  border: `1px solid ${T.border}`,
                  borderRadius: 8,
                  padding: "9px 12px",
                  color: T.white,
                  fontSize: 12.5,
                  outline: "none",
                }}
              />
              <button
                type="submit"
                disabled={submitting || !isEmailVerified || reference.trim().length < 4}
                style={{
                  width: "100%",
                  padding: "11px",
                  borderRadius: 10,
                  border: "none",
                  background: T.p,
                  color: getAccentInk(T),
                  fontWeight: 800,
                  fontSize: 13,
                  opacity: submitting || !isEmailVerified || reference.trim().length < 4 ? 0.5 : 1,
                }}
              >
                {submitting ? "Submitting…" : "Submit $20 Payment for Approval"}
              </button>
            </form>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 11, color: T.dim }}>
          <ShieldCheck size={13} style={{ color: T.p }} />
          Pro Access never unlocks without verified $20 payment or Admin approval.
        </div>
      </div>
    </div>
  );
}
