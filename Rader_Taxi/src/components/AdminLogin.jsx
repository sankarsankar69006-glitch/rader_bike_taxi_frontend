import { API_BASE_URL } from "../services/api.js";
import "./AdminLogin.css";

import { useState } from "react";

export default function AdminLogin() {

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e) => {
        e.preventDefault();

        setError("");
        setLoading(true);

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/login`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        email: email,
                        password: password
                    })
                }
            );

            const responseText = await response.text();

let data = {};

try {
    data = responseText ? JSON.parse(responseText) : {};
} catch {
    data = {};
}

            if (!response.ok) {
                throw new Error(data.message || "Invalid Admin Login!");
            }

            if (data.role !== "ADMIN") {
                throw new Error("Admin access only!");
            }

            const returnTo = new URLSearchParams(window.location.search).get("returnTo");
            window.location.href = returnTo || "/admin/dashboard";

        } catch (error) {
            setError(error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="admin-login-container">

            <h1>RΛDER</h1>
            <h2>Admin Login</h2>

            <form onSubmit={handleLogin}>

    <input
    type="email"
    placeholder="Admin Email"
    value={email}
    onChange={(e) => setEmail(e.target.value)}
    autoComplete="off"
    required
    />

  <input
    type="password"
    placeholder="Admin Password"
    value={password}
    onChange={(e) => setPassword(e.target.value)}
    autoComplete="new-password"
    required
    />

                {error && <p style={{ color: "red" }}>{error}</p>}

                <button type="submit" disabled={loading}>
                    {loading ? "Logging in..." : "Login"}
                </button>

            </form>

        </div>
    );
}
