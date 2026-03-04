import { useState, useCallback, useRef } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
    EmbeddedCheckoutProvider,
    EmbeddedCheckout,
} from "@stripe/react-stripe-js";
import { apiPost } from "../utils/api";

const stripePromise = loadStripe(
    import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
);

function SubscribeModal({ onClose, onSubscribe }) {
    const [selectedPlan, setSelectedPlan] = useState("monthly");
    const [showCheckout, setShowCheckout] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [verifying, setVerifying] = useState(false);

    const sessionIdRef = useRef(null);

    const plans = [
        { id: "monthly", name: "Monthly", price: "$2.19/mo" },
        { id: "yearly", name: "Yearly", price: "$22.02/yr" },
    ];

    // ──────────────────────────────────────
    // Create Stripe session and return clientSecret
    // ──────────────────────────────────────
    const fetchClientSecret = useCallback(async () => {
        const data = await apiPost("/payment/create-checkout-session", {
            plan: selectedPlan,
        });

        sessionIdRef.current = data.sessionId;
        return data.clientSecret;
    }, [selectedPlan]);

    const handleSubscribe = () => {
        setError("");
        setLoading(true);
        sessionIdRef.current = null;
        setShowCheckout(true);
    };

    // ──────────────────────────────────────
    // Verify session directly with backend (no webhook needed)
    // ──────────────────────────────────────
    const verifySession = async (retries = 3) => {
        for (let i = 0; i < retries; i++) {
            try {
                const data = await apiPost("/payment/verify-session", {
                    sessionId: sessionIdRef.current,
                });

                if (data.activated) {
                    return data;
                }
            } catch (err) {
                console.error(`Verify attempt ${i + 1} failed:`, err);
                // Wait 2s before retry (payment may still be processing)
                if (i < retries - 1) {
                    await new Promise((r) => setTimeout(r, 2000));
                }
            }
        }
        return null;
    };

    // ──────────────────────────────────────
    // Stripe Embedded onComplete callback
    // ──────────────────────────────────────
    const handleComplete = async () => {
        setVerifying(true);

        const result = await verifySession();

        if (result?.activated) {
            setVerifying(false);
            setShowCheckout(false);
            setLoading(false);
            onSubscribe(selectedPlan);
        } else {
            setVerifying(false);
            setError("Payment received but activation failed. Please refresh the page or contact support.");
            setLoading(false);
        }
    };

    // ──────────────────────────────────────
    // PLAN SELECTION VIEW
    // ──────────────────────────────────────
    if (!showCheckout) {
        return (
            <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4"
                onClick={onClose}
            >
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

                <div
                    className="relative w-full max-w-sm bg-[#1a1a2e] border border-white/10 rounded-2xl p-6 shadow-xl"
                    onClick={(e) => e.stopPropagation()}
                >
                    <button
                        onClick={onClose}
                        className="absolute top-3 right-3 text-white/60 hover:text-white"
                    >
                        ✕
                    </button>

                    <h2 className="text-lg font-bold text-white mb-4">
                        💎 Subscription
                    </h2>

                    <div className="flex gap-2 mb-4">
                        {plans.map((plan) => (
                            <button
                                key={plan.id}
                                onClick={() => setSelectedPlan(plan.id)}
                                className={`flex-1 p-3 rounded-xl border text-sm ${selectedPlan === plan.id
                                    ? "bg-purple-600/30 border-purple-400"
                                    : "bg-white/5 border-white/10"
                                    }`}
                            >
                                <div>{plan.name}</div>
                                <div className="text-purple-300 font-bold mt-1">
                                    {plan.price}
                                </div>
                            </button>
                        ))}
                    </div>

                    {error && (
                        <p className="text-red-400 text-xs mb-3 text-center">{error}</p>
                    )}

                    <button
                        onClick={handleSubscribe}
                        disabled={loading}
                        className="w-full py-2 rounded-xl bg-purple-600 text-white font-semibold"
                    >
                        Pay with Stripe 💳
                    </button>
                </div>
            </div>
        );
    }

    // ──────────────────────────────────────
    // STRIPE EMBEDDED CHECKOUT VIEW
    // ──────────────────────────────────────
    return (
        <div
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4"
            onClick={onClose}
        >
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />

            <div
                className="relative w-full max-w-lg bg-[#1a1a2e] border border-white/10 rounded-2xl p-6 shadow-xl my-4"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-4">
                    <button
                        onClick={() => {
                            setShowCheckout(false);
                            setLoading(false);
                        }}
                        className="text-white/60 hover:text-white text-sm"
                    >
                        ← Back
                    </button>
                    <button
                        onClick={onClose}
                        className="text-white/60 hover:text-white"
                    >
                        ✕
                    </button>
                </div>

                <h2 className="text-lg font-bold text-white mb-4">
                    Complete Payment —{" "}
                    {selectedPlan === "monthly" ? "Monthly" : "Yearly"}
                </h2>

                {verifying && (
                    <p className="text-yellow-400 text-sm mb-3 text-center">
                        Verifying payment...
                    </p>
                )}

                <EmbeddedCheckoutProvider
                    stripe={stripePromise}
                    options={{
                        fetchClientSecret,
                        onComplete: handleComplete,
                    }}
                >
                    <EmbeddedCheckout />
                </EmbeddedCheckoutProvider>
            </div>
        </div>
    );
}

export default SubscribeModal;