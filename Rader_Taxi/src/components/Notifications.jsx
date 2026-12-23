
import { useState } from "react";
import "./Notifications.css";

export default function Notifications() {
    const [filter, setFilter] = useState("All");
    const [notifications, setNotifications] = useState([]);

    const unreadCount = notifications.filter(
        (item) => !item.read
    ).length;

    const filteredNotifications = notifications.filter((item) => {
        if (filter === "Unread") return !item.read;
        return true;
    });

    const clearAll = () => {
        setNotifications([]);
    };

    const markAllRead = () => {
        setNotifications((previous) =>
            previous.map((item) => ({ ...item, read: true }))
        );
    };

    return (
        <div className="notifications-page">

            <header className="notifications-header">
                <button
                    className="notifications-back"
                    onClick={() => window.location.href = "/home"}
                >
                    ← Back
                </button>

                <h1>Notifications</h1>
                <p>Stay updated with your RADER Captain account</p>
            </header>

            <main className="notifications-container">

                <section className="notification-summary">
                    <div>
                        <h2>All Notifications</h2>
                        <p>You have {unreadCount} unread notifications</p>
                    </div>

                    <span className="notification-count">
                        {unreadCount} Unread
                    </span>
                </section>

                <div className="notification-toolbar">

                    <div className="notification-filters">
                        {["All", "Unread"].map((item) => (
                            <button
                                key={item}
                                className={
                                    filter === item ? "active-filter" : ""
                                }
                                onClick={() => setFilter(item)}
                            >
                                {item}
                            </button>
                        ))}
                    </div>

                    <div className="notification-actions">
                        <button
                            onClick={markAllRead}
                            disabled={unreadCount === 0}
                        >
                            Mark all read
                        </button>

                        <button
                            onClick={clearAll}
                            disabled={notifications.length === 0}
                        >
                            Clear all
                        </button>
                    </div>

                </div>

                <section className="notification-list">

                    {filteredNotifications.length === 0 ? (
                        <div className="notification-empty">
                            <div className="notification-empty-icon">
                                🔔
                            </div>

                            <h2>No Notifications Yet</h2>

                            <p>
                                When you receive account updates, ride
                                details or payment information, they
                                will appear here.
                            </p>
                        </div>
                    ) : (
                        filteredNotifications.map((item) => (
                            <div
                                className={`notification-item ${
                                    item.read ? "read" : "unread"
                                }`}
                                key={item.id}
                            >
                                <div className="notification-item-icon">
                                    {item.icon}
                                </div>

                                <div className="notification-item-content">
                                    <h3>{item.title}</h3>
                                    <p>{item.message}</p>
                                    <small>{item.date}</small>
                                </div>

                                {!item.read && (
                                    <span className="unread-dot"></span>
                                )}
                            </div>
                        ))
                    )}

                </section>

            </main>
        </div>
    );
}
