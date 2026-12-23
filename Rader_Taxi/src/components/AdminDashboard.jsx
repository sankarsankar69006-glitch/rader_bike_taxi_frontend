
import { API_BASE_URL } from "../services/api.js";
import { useCallback, useEffect, useState } from "react";
import "./AdminDashboard.css";

export default function AdminDashboard() {
    const [captains, setCaptains] = useState([]);
    const [selectedCaptain, setSelectedCaptain] = useState(null);
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [documentLoading, setDocumentLoading] = useState(false);
    const [error, setError] = useState("");
    const [liveCaptains, setLiveCaptains] = useState([]);

    // Load selected captain documents
    const viewCaptain = useCallback(async (captain) => {
        setSelectedCaptain(captain);
        setDocuments([]);
        setDocumentLoading(true);
        setError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/captain/${captain.id}/documents`,
                { credentials: "include" }
            );

            if (!response.ok) {
                throw new Error("Unable to load captain documents.");
            }

            const data = await response.json();
            setDocuments(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.message);
        } finally {
            setDocumentLoading(false);
        }
    }, []);

    // Load pending captains and select captain from email link
    const loadCaptains = useCallback(async () => {
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/pending-captains`,
                { credentials: "include" }
            );

            if (!response.ok) {
                if (response.status === 401 || response.status === 403) {
                    throw new Error("Admin login required!");
                }

                throw new Error("Unable to load captains.");
            }

            const rows = await response.json();
            const captainRows = Array.isArray(rows) ? rows : [];

            setCaptains(captainRows);
            setError("");

            const requestedId = new URLSearchParams(
                window.location.search
            ).get("captainId");

            if (requestedId) {
                const requestedCaptain = captainRows.find(
                    captain => String(captain.id) === requestedId
                );

                if (requestedCaptain) {
                    await viewCaptain(requestedCaptain);
                } else {
                    setSelectedCaptain(null);
                    setError(
                        `Captain #${requestedId} is not in the pending verification list.`
                    );
                }
            }
        } catch (err) {
            if (err.message === "Admin login required!") {
                const returnTo =
                    window.location.pathname + window.location.search;

                window.location.href =
                    `/admin?returnTo=${encodeURIComponent(returnTo)}`;

                return;
            }

            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [viewCaptain]);

    // Remove captainId after review decision
    const clearRequestedCaptain = () => {
        const url = new URL(window.location.href);
        url.searchParams.delete("captainId");

        window.history.replaceState({}, "", url.pathname + url.search);
    };

    // Initial dashboard loading and live captain refresh
    useEffect(() => {
        loadCaptains();

        const loadLiveCaptains = async () => {
            try {
                const response = await fetch(
                    `${API_BASE_URL}/api/admin/live-captains`,
                    { credentials: "include" }
                );

                if (response.ok) {
                    const data = await response.json();
                    setLiveCaptains(Array.isArray(data) ? data : []);
                }
            } catch (err) {
                console.error("Live captain refresh failed:", err);
            }
        };

        loadLiveCaptains();

        const timer = window.setInterval(
            loadLiveCaptains,
            10000
        );

        return () => window.clearInterval(timer);
    }, [loadCaptains]);

    // Approve captain
    const approveCaptain = async (userId) => {
        if (!window.confirm("Approve this captain?")) return;

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/captain/${userId}/approve`,
                {
                    method: "PUT",
                    credentials: "include"
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || "Approval failed!");
            }

            alert("Captain approved successfully!");

            setSelectedCaptain(null);
            setDocuments([]);
            clearRequestedCaptain();

            await loadCaptains();
        } catch (err) {
            alert(err.message);
        }
    };

    // Reject captain
    const rejectCaptain = async (userId) => {
        const reason = window.prompt("Enter rejection reason:");

        if (!reason || !reason.trim()) {
            alert("Rejection reason is required!");
            return;
        }

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/admin/captain/${userId}/reject`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        reason: reason.trim()
                    })
                }
            );

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || "Rejection failed!");
            }

            alert("Captain rejected successfully!");

            setSelectedCaptain(null);
            setDocuments([]);
            clearRequestedCaptain();

            await loadCaptains();
        } catch (err) {
            alert(err.message);
        }
    };

    // Admin logout
    const handleLogout = async () => {
        try {
            await fetch(
                `${API_BASE_URL}/api/admin/logout`,
                {
                    method: "POST",
                    credentials: "include"
                }
            );
        } finally {
            window.location.href = "/admin";
        }
    };

    const documentTypes = [
        { key: "rcPath", label: "Bike RC", type: "rc", icon: "📄" },
        { key: "licencePath", label: "Driving Licence", type: "licence", icon: "🪪" },
        { key: "insurancePath", label: "Bike Insurance", type: "insurance", icon: "🛡️" },
        { key: "profilePath", label: "Profile Photo", type: "profile", icon: "👤" },
        { key: "bikePath", label: "Bike Photo", type: "bike", icon: "🏍️" }
    ];

    if (loading) {
        return (
            <div className="admin-loading">
                Loading RADER Dashboard...
            </div>
        );
    }

    if (error && !selectedCaptain && captains.length === 0) {
        return (
            <div className="admin-error">
                {error}
            </div>
        );
    }

    return (
        <div className="admin-layout">

            <aside className="admin-sidebar">
                <div className="admin-brand">
                    <div className="brand-icon">R</div>
                    <div>
                        <h2>RADER</h2>
                        <span>ADMIN PANEL</span>
                    </div>
                </div>

                <div className="sidebar-label">MAIN MENU</div>

                <div className="sidebar-item active">
                    <span>▦</span> Dashboard
                </div>

                <div className="sidebar-item">
                    <span>♙</span> Captain Verification
                </div>

                <div className="sidebar-footer">
                    <div className="admin-avatar">A</div>
                    <div>
                        <strong>Administrator</strong>
                        <span>Super Admin</span>
                    </div>
                </div>
            </aside>

            <main className="admin-main">

                <header className="admin-header">
                    <div>
                        <span className="header-overline">
                            RADER MANAGEMENT
                        </span>
                        <h1>Admin Dashboard</h1>
                        <p>
                            Manage captain registrations and verification.
                        </p>
                    </div>

                    <div className="admin-profile">
                        <div className="online-dot"></div>
                        Admin Online

                        <button
                            onClick={handleLogout}
                            style={{
                                marginLeft: 14,
                                padding: "9px 14px",
                                borderRadius: 8,
                                border: "1px solid #46616a",
                                background: "transparent",
                                color: "inherit",
                                cursor: "pointer"
                            }}
                        >
                            Logout
                        </button>
                    </div>
                </header>

                <section className="welcome-banner">
                    <div>
                        <span className="banner-tag">
                            VERIFICATION CENTER
                        </span>
                        <h2>Welcome back, Admin!</h2>
                        <p>
                            Review captain applications and verify their documents.
                        </p>
                    </div>

                    <div className="banner-symbol">✓</div>
                </section>

                {error && (
                    <div className="admin-error">
                        {error}
                    </div>
                )}

                <section className="stats-grid">

                    <div className="stat-card">
                        <div className="stat-icon purple">♙</div>
                        <div>
                            <span>Pending Captains</span>
                            <h2>{captains.length}</h2>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon green">✓</div>
                        <div>
                            <span>Verification Queue</span>
                            <h2>
                                {captains.length}
                                <small> Applications</small>
                            </h2>
                        </div>
                    </div>

                    <div className="stat-card">
                        <div className="stat-icon orange">◷</div>
                        <div>
                            <span>Action Required</span>
                            <h2>{captains.length}</h2>
                        </div>
                    </div>

                </section>

                <section className="captain-section">

                    <div className="section-heading">
                        <div>
                            <span className="header-overline">
                                REGISTRATION MANAGEMENT
                            </span>
                            <h2>Pending Captain Registrations</h2>
                            <p>
                                Review and approve new captain applications.
                            </p>
                        </div>

                        <span className="pending-count">
                            {captains.length} Pending
                        </span>
                    </div>

                    {captains.length === 0 ? (
                        <div className="empty-state">
                            <div>✓</div>
                            <h3>All caught up!</h3>
                            <p>No pending captain registrations.</p>
                        </div>
                    ) : (
                        <div className="captain-grid">

                            {captains.map(captain => (
                                <div
                                    className="captain-card"
                                    key={captain.id}
                                >
                                    <div className="captain-card-top">
                                        <div className="captain-avatar">
                                            {captain.fullName?.charAt(0).toUpperCase()}
                                        </div>

                                        <span className="status-badge">
                                            ● {captain.verificationStatus}
                                        </span>
                                    </div>

                                    <h3>{captain.fullName}</h3>
                                    <p className="captain-email">
                                        {captain.email}
                                    </p>

                                    <div className="captain-info">
                                        <div>
                                            <span>Mobile Number</span>
                                            <strong>{captain.mobileNumber}</strong>
                                        </div>

                                        <div>
                                            <span>Captain ID</span>
                                            <strong>#{captain.id}</strong>
                                        </div>
                                    </div>

                                    <button
                                        className="view-button"
                                        onClick={() => viewCaptain(captain)}
                                    >
                                        View Details & Documents
                                        <span>→</span>
                                    </button>
                                </div>
                            ))}

                        </div>
                    )}
                </section>

                {selectedCaptain && (
                    <section className="details-panel">

                        <div className="details-header">
                            <div>
                                <span className="header-overline">
                                    APPLICATION REVIEW
                                </span>
                                <h2>Captain Verification</h2>
                                <p>
                                    Review personal details and uploaded documents.
                                </p>
                            </div>

                            <button
                                className="close-button"
                                onClick={() => {
                                    setSelectedCaptain(null);
                                    setDocuments([]);
                                    setError("");
                                    clearRequestedCaptain();
                                }}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="profile-summary">
                            <div className="captain-avatar large">
                                {selectedCaptain.fullName?.charAt(0).toUpperCase()}
                            </div>

                            <div>
                                <h3>{selectedCaptain.fullName}</h3>
                                <p>{selectedCaptain.email}</p>
                                <span className="status-badge">
                                    ● {selectedCaptain.verificationStatus}
                                </span>
                            </div>
                        </div>

                        <div className="details-info-grid">
                            <div>
                                <span>Full Name</span>
                                <strong>{selectedCaptain.fullName}</strong>
                            </div>

                            <div>
                                <span>Email Address</span>
                                <strong>{selectedCaptain.email}</strong>
                            </div>

                            <div>
                                <span>Mobile Number</span>
                                <strong>{selectedCaptain.mobileNumber}</strong>
                            </div>

                            <div>
                                <span>Captain ID</span>
                                <strong>#{selectedCaptain.id}</strong>
                            </div>
                        </div>

                        <div className="documents-heading">
                            <div>
                                <h3>Uploaded Documents</h3>
                                <p>
                                    Verify all five documents before making a decision.
                                </p>
                            </div>

                            <span>{documentTypes.length} Required</span>
                        </div>

                        {documentLoading ? (
                            <p className="admin-loading">
                                Loading documents...
                            </p>
                        ) : documents.length === 0 ? (
                            <p>No documents found.</p>
                        ) : (
                            documents.map(document => (
                                <div key={document.documentId}>

                                    <div className="submission-info">
                                        Submission ID: #{document.documentId}
                                        <span>{document.status}</span>
                                    </div>

                                    <div className="document-grid">

                                        {documentTypes.map(item => (
                                            <div
                                                className="document-card"
                                                key={item.key}
                                            >
                                                <div className="document-icon">
                                                    {item.icon}
                                                </div>

                                                <div className="document-text">
                                                    <strong>{item.label}</strong>

                                                    <span
                                                        className={
                                                            document[item.key]
                                                                ? "uploaded"
                                                                : "missing"
                                                        }
                                                    >
                                                        {document[item.key]
                                                            ? "✓ Uploaded"
                                                            : "✕ Missing"}
                                                    </span>
                                                </div>

                                                {document[item.key] && (
                                                    <a
                                                        className="preview-button"
                                                        href={`${API_BASE_URL}/api/admin/captain/${selectedCaptain.id}/documents/${document.documentId}/${item.type}`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        View ↗
                                                    </a>
                                                )}
                                            </div>
                                        ))}

                                    </div>

                                    <div className="decision-actions">

                                        <button
                                            className="approve-button"
                                            onClick={() => approveCaptain(selectedCaptain.id)}
                                        >
                                            ✓ Approve Captain
                                        </button>

                                        <button
                                            className="reject-button"
                                            onClick={() => rejectCaptain(selectedCaptain.id)}
                                        >
                                            ✕ Reject Application
                                        </button>

                                    </div>
                                </div>
                            ))
                        )}

                    </section>
                )}

                <section
                    className="details-panel"
                    style={{ marginTop: 24 }}
                >
                    <div className="details-header">
                        <div>
                            <span className="header-overline">
                                LIVE OPERATIONS
                            </span>
                            <h2>Captains on Duty</h2>
                            <p>
                                Approved captains sharing location.
                                Refreshes every 10 seconds.
                            </p>
                        </div>

                        <strong>{liveCaptains.length} Online</strong>
                    </div>

                    {liveCaptains.length === 0 ? (
                        <p>No captains are currently on duty.</p>
                    ) : (
                        <div className="captain-grid">

                            {liveCaptains.map(captain => (
                                <div
                                    className="captain-card"
                                    key={captain.id}
                                >
                                    <h3>{captain.fullName}</h3>
                                    <p>{captain.mobileNumber}</p>

                                    <p>
                                        Last update:{" "}
                                        {captain.updatedAt
                                            ? new Date(captain.updatedAt).toLocaleString()
                                            : "Just now"}
                                    </p>

                                    <a
                                        className="preview-button"
                                        target="_blank"
                                        rel="noreferrer"
                                        href={`https://www.google.com/maps?q=${captain.latitude},${captain.longitude}`}
                                    >
                                        Open live location ↗
                                    </a>

                                    <iframe
                                        title={`Location of ${captain.fullName}`}
                                        loading="lazy"
                                        style={{
                                            width: "100%",
                                            height: 180,
                                            border: 0,
                                            borderRadius: 10,
                                            marginTop: 12
                                        }}
                                        src={`https://maps.google.com/maps?q=${captain.latitude},${captain.longitude}&z=15&output=embed`}
                                    />
                                </div>
                            ))}

                        </div>
                    )}
                </section>

                <footer className="admin-footer">
                    <span>© 2026 RADER. All rights reserved.</span>
                    <span>Admin Management Portal</span>
                </footer>

            </main>
        </div>
    );
}
