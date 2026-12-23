
import { useState } from "react";
import "./Help.css";

export default function Help() {
    const [activeItem, setActiveItem] = useState("");

    const helpItems = [
        {
            name: "Contact Support",
            icon: "📞",
            description: "Need assistance? Contact the RADER support team.",
            details: "Our support contact details will be updated here. Please check back soon."
        },
        {
            name: "Payment Issues",
            icon: "💰",
            description: "Problems with earnings or payments?",
            details: "Check your earnings and payment status. If a payment is missing, contact RADER support with the relevant ride details."
        },
        {
            name: "Document Issues",
            icon: "📄",
            description: "Having trouble with document verification?",
            details: "Make sure your uploaded documents are clear, valid and readable. If your documents are rejected, check the rejection reason and upload them again."
        },
        {
            name: "GPS & Location Issues",
            icon: "📍",
            description: "Location or duty status not working?",
            details: "Enable GPS on your device, allow browser location permission and check your internet connection. Then turn ON Duty again."
        },
        {
            name: "FAQs",
            icon: "❓",
            description: "Find answers to common questions.",
            details: "How do I go online? Turn ON Duty from the navbar. How do I share my location? Allow GPS permission. How do I check my account status? Contact support or check your verification status."
        }
    ];

    return (
        <div className="help-page">

            <header className="help-header">
                <button
                    className="help-back-btn"
                    onClick={() => window.location.href = "/home"}
                >
                    ← Back
                </button>

                <h1>Help & Support</h1>
                <p>How can we help you today?</p>
            </header>

            <main className="help-container">

                <div className="help-welcome">
                    <h2>We're here to help! 👋</h2>
                    <p>Choose a topic below to find assistance.</p>
                </div>

                <div className="help-list">
                    {helpItems.map((item) => (
                        <div className="help-card" key={item.name}>

                            <button
                                className="help-card-button"
                                onClick={() =>
                                    setActiveItem(
                                        activeItem === item.name ? "" : item.name
                                    )
                                }
                            >
                                <span className="help-icon">{item.icon}</span>

                                <span className="help-card-content">
                                    <strong>{item.name}</strong>
                                    <small>{item.description}</small>
                                </span>

                                <span className="help-arrow">
                                    {activeItem === item.name ? "−" : "+"}
                                </span>
                            </button>

                            {activeItem === item.name && (
                                <div className="help-details">
                                    {item.details}
                                </div>
                            )}

                        </div>
                    ))}
                </div>

                <div className="help-footer">
                    <h3>Still need help?</h3>
                    <p>RADER Captain Support</p>
                    <small>Support contact details will be available soon.</small>
                </div>

            </main>
        </div>
    );
}
