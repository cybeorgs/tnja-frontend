/**
 * Player membership fee payment through Razorpay. Used by the full-screen payment page shown to
 * players whose membership is PAYMENT_DUE, and by the player dashboard.
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:9000/api";

const authHeaders = (): Record<string, string> => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/** Clears the session (keeping the remembered login ID) and goes to the login page. */
export function logoutToLogin() {
  const rememberedIdentifier = localStorage.getItem("rememberedIdentifier");
  localStorage.clear();
  if (rememberedIdentifier) localStorage.setItem("rememberedIdentifier", rememberedIdentifier);
  window.location.href = "/login";
}

/**
 * Opens Razorpay checkout for the membership fee. Resolves once checkout is open (or failed to open).
 * - Payment confirmed: the Player ID is issued, so the player is logged out to sign in with it.
 * - Payment awaiting bank confirmation: `onPending` is called.
 * - Any failure: `onError` is called with a message.
 */
export async function payMembershipFee({ onPending, onError }: {
  onPending: (message: string) => void;
  onError: (message: string) => void;
}) {
  try {
    if (!(await loadRazorpayScript())) throw new Error("Razorpay SDK failed to load.");
    // The backend derives the applicant from the token and the fee from settings.
    const orderRes = await fetch(`${API_BASE}/application/create-order`, { method: "POST", headers: authHeaders() });
    const order = await orderRes.json();
    if (!orderRes.ok) throw new Error(order.error || "Failed to create order");

    const checkout = new (window as unknown as { Razorpay: new (o: object) => { open: () => void } }).Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Tamil Nadu Judo Association",
      description: "Membership Registration Fee",
      order_id: order.orderId,
      handler: async (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
        try {
          const verifyRes = await fetch(`${API_BASE}/application/verify-payment`, {
            method: "POST",
            headers: { ...authHeaders(), "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const verify = await verifyRes.json();
          if (!verifyRes.ok) throw new Error(verify.error || "Verification failed");
          if (verify.status === "PENDING") {
            onPending("Payment received and awaiting confirmation from the bank. Your Player ID will be issued and emailed to you shortly.");
            return;
          }
          if (verify.newId === false) {
            // Their Player ID already existed (an imported player): the membership is now active, open the dashboard.
            alert("Payment successful! Your membership is now active.");
            window.location.reload();
            return;
          }
          alert("Payment successful! Your Player ID has been issued. You will now be logged out. Log in with your new Player ID to change your password.");
          logoutToLogin();
        } catch (err) {
          onError(`Payment verification failed: ${(err as Error).message}`);
        }
      },
      theme: { color: "#FF7400" },
    });
    checkout.open();
  } catch (err) {
    onError((err as Error).message || "Payment initialization failed");
  }
}
