
import { useState } from "react";
import { API_BASE_URL } from "../services/api.js";
import "./Navbar.css";

export default function Navbar({
    onDuty = false,
    busy = false,
    onToggleDuty
}) {
    const [menuOpen, setMenuOpen] = useState(false);

    const logout = async () => {
        try {
            await fetch(`${API_BASE_URL}/api/users/logout`, {
                method: "POST",
                credentials: "include"
            });
        } finally {
            sessionStorage.clear();
            window.location.href = "/login";
        }
    };

    // Open GOTO destination page
    const openGoto = () => {
        setMenuOpen(false);
        window.location.href = "/goto";
    };

    const menuItems = [
        { name: "Profile", icon: "👤", path: "/profile" },
        { name: "Help", icon: "❓", path: "/help" },
        { name: "Earnings", icon: "💰", path: "/earnings" },
        { name: "Notifications", icon: "🔔", path: "/notifications" }
    ];

    return (
        <nav className="navbar">

            <div className="navbar-logo">
                RΛDER <span>CAPTAIN</span>
            </div>

            <div className="nav-actions">

                <button
                    className={`duty-btn ${onDuty ? "duty-active" : "duty-inactive"}`}
                    onClick={onToggleDuty}
                    disabled={busy}
                >
                    <span className={`duty-dot ${onDuty ? "online" : "offline"}`}></span>

                    {busy
                        ? "Please wait..."
                        : onDuty
                            ? "ON DUTY"
                            : "OFF DUTY"}
                </button>

                {/* GOTO Button */}
                <button
                    className="location-btn"
                    onClick={openGoto}
                    title="GOTO Destinations"
                    aria-label="Open GOTO destinations"
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                        <circle cx="12" cy="10" r="2.5" />
                    </svg>
                </button>

                {/* Menu */}
                <div className="menu-wrapper">

                    <button
                        className={`menu-toggle ${menuOpen ? "open" : ""}`}
                        onClick={() => setMenuOpen(!menuOpen)}
                        aria-label="Open menu"
                    >
                        <span></span>
                        <span></span>
                        <span></span>
                    </button>

                    {menuOpen && (
                        <div className="captain-menu">

                            {menuItems.map((item) => (
                                <button
                                    key={item.name}
                                    onClick={() => {
                                        setMenuOpen(false);
                                        window.location.href = item.path;
                                    }}
                                >
                                    <span>{item.icon}</span>
                                    {item.name}
                                </button>
                            ))}

                            <button
                                className="menu-logout"
                                onClick={logout}
                            >
                                <span>↪</span> Logout
                            </button>

                        </div>
                    )}

                </div>

            </div>
        </nav>
    );
}
