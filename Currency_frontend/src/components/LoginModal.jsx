import { useState } from "react";
import { apiPost, setToken } from "../utils/api";

function LoginModal({ onClose, onLogin }) {
    const [mode, setMode] = useState("login"); // 'login' or 'signup'
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!email.trim() || !password.trim()) {
            setError("Please fill in all fields");
            return;
        }
        if (mode === "signup" && !name.trim()) {
            setError("Please enter your name");
            return;
        }
        if (password.length < 6) {
            setError("Password must be at least 6 characters");
            return;
        }

        setLoading(true);

        try {
            if (mode === "signup") {
                const res = await apiPost("/auth/signup", { name, email, password });
                setToken(res.token);
                onLogin(res.user);
            } else {
                const res = await apiPost("/auth/login", { email, password });
                setToken(res.token);
                onLogin(res.user);
            }
        } catch (err) {
            setError(err.message || "Something went wrong");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={onClose}
        >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

            {/* Modal */}
            <div
                className="relative w-full max-w-sm bg-[#1a1a2e] border border-white/10 rounded-2xl p-6
                   shadow-[0_16px_48px_rgba(0,0,0,0.5)] animate-[fadeSlideUp_0.3s_ease]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close */}
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white/10 text-white/50
                     flex items-center justify-center text-xs cursor-pointer
                     hover:bg-red-500/30 hover:text-red-300 transition-all"
                >
                    ✕
                </button>

                {/* Title */}
                <h2 className="text-lg font-bold text-white mb-1">
                    {mode === "login" ? "🔐 Login" : "✨ Sign Up"}
                </h2>
                <p className="text-[0.7rem] text-white/40 mb-4">
                    {mode === "login"
                        ? "Sign in to get more conversions"
                        : "Create an account to get started"}
                </p>

                {/* Tab Toggle */}
                <div className="flex gap-1 mb-4 p-1 bg-white/5 rounded-xl">
                    <button
                        type="button"
                        onClick={() => {
                            setMode("login");
                            setError("");
                        }}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all
                          ${mode === "login"
                                ? "bg-purple-500/30 text-purple-300 shadow-sm"
                                : "text-white/40 hover:text-white/60"
                            }`}
                    >
                        Sign In
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setMode("signup");
                            setError("");
                        }}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all
                          ${mode === "signup"
                                ? "bg-emerald-500/30 text-emerald-300 shadow-sm"
                                : "text-white/40 hover:text-white/60"
                            }`}
                    >
                        Sign Up
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                    {mode === "signup" && (
                        <div>
                            <label className="block text-[0.65rem] font-semibold uppercase tracking-wider text-white/40 mb-1">
                                Name
                            </label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value);
                                    setError("");
                                }}
                                placeholder="Your name"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white
                         outline-none placeholder:text-white/20
                         focus:border-purple-500 focus:shadow-[0_0_0_2px_rgba(108,92,231,0.3)] transition-all"
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-[0.65rem] font-semibold uppercase tracking-wider text-white/40 mb-1">
                            Email
                        </label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                setError("");
                            }}
                            placeholder="john@gmail.com"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white
                         outline-none placeholder:text-white/20
                         focus:border-purple-500 focus:shadow-[0_0_0_2px_rgba(108,92,231,0.3)] transition-all"
                        />
                    </div>

                    <div>
                        <label className="block text-[0.65rem] font-semibold uppercase tracking-wider text-white/40 mb-1">
                            Password
                        </label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                setError("");
                            }}
                            placeholder="*******"
                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white
                         outline-none placeholder:text-white/20
                         focus:border-purple-500 focus:shadow-[0_0_0_2px_rgba(108,92,231,0.3)] transition-all"
                        />
                    </div>

                    {error && (
                        <p className="text-red-400 text-xs">{error}</p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className={`mt-1 w-full py-2.5 rounded-xl text-white font-bold text-sm cursor-pointer transition-all
                       active:scale-[0.98] disabled:opacity-60 disabled:cursor-wait
                       ${mode === "login"
                                ? "bg-gradient-to-r from-emerald-500 to-emerald-600 hover:brightness-110 hover:shadow-[0_4px_16px_rgba(0,210,160,0.3)]"
                                : "bg-gradient-to-r from-purple-500 to-purple-600 hover:brightness-110 hover:shadow-[0_4px_16px_rgba(108,92,231,0.3)]"
                            }`}
                    >
                        {loading
                            ? "Please wait..."
                            : mode === "login"
                                ? "Sign In"
                                : "Create Account"
                        }
                    </button>
                </form>

                <p className="text-center text-[0.65rem] text-white/30 mt-4">
                    {mode === "login"
                        ? "Don't have an account? Click Sign Up above"
                        : "Already have an account? Click Sign In above"}
                </p>
            </div>
        </div>
    );
}

export default LoginModal;
