
import { useState } from "react";
import "./Earnings.css";

export default function Earnings() {
    const [period, setPeriod] = useState("Today");

    // Initial values are zero until real rides and payments are recorded.
    const totalEarnings = 0;
    const todayEarnings = 0;
    const completedRides = 0;
    const incentives = 0;
    const pendingPayments = 0;
    const rideEarnings = 0;

    const transactions = [];

    return (
        <div className="earnings-page">

            <header className="earnings-header">
                <button
                    className="earnings-back"
                    onClick={() => window.location.href = "/home"}
                >
                    ← Back
                </button>

                <h1>My Earnings</h1>
                <p>Track your income and ride payments</p>
            </header>

            <main className="earnings-container">

                <section className="total-earnings">
                    <p>Total Earnings</p>
                    <h2>₹ {totalEarnings.toFixed(2)}</h2>
                    <span>Start your rides to earn money!</span>
                </section>

                <div className="earnings-filters">
                    {["Today", "Weekly", "Monthly"].map((item) => (
                        <button
                            key={item}
                            className={period === item ? "selected-period" : ""}
                            onClick={() => setPeriod(item)}
                        >
                            {item}
                        </button>
                    ))}
                </div>

                <section className="earnings-stats">

                    <div className="earning-stat-card">
                        <span>Today's Earnings</span>
                        <h3>₹ {todayEarnings}</h3>
                    </div>

                    <div className="earning-stat-card">
                        <span>Completed Rides</span>
                        <h3>{completedRides}</h3>
                    </div>

                    <div className="earning-stat-card">
                        <span>Incentives</span>
                        <h3>₹ {incentives}</h3>
                    </div>

                    <div className="earning-stat-card">
                        <span>Pending Payments</span>
                        <h3>₹ {pendingPayments}</h3>
                    </div>

                </section>

                <section className="earning-breakdown">
                    <h2>Earnings Breakdown</h2>

                    <div>
                        <span>Ride Earnings</span>
                        <strong>₹ {rideEarnings}</strong>
                    </div>

                    <div>
                        <span>Incentives & Bonuses</span>
                        <strong>₹ {incentives}</strong>
                    </div>

                    <div className="earning-total-row">
                        <span>Total</span>
                        <strong>₹ {totalEarnings}</strong>
                    </div>
                </section>

                <section className="transactions-section">
                    <h2>Recent Transactions</h2>

                    {transactions.length === 0 ? (
                        <div className="no-transactions">
                            <span>💰</span>
                            <h3>No Earnings Yet</h3>
                            <p>
                                Complete your first ride to see your
                                earnings and payment history here.
                            </p>
                        </div>
                    ) : (
                        transactions.map((transaction) => (
                            <div className="transaction-card" key={transaction.id}>
                                <div>
                                    <h3>Ride #{transaction.id}</h3>
                                    <p>{transaction.date}</p>
                                    <span>{transaction.status}</span>
                                </div>
                                <strong>+ ₹{transaction.amount}</strong>
                            </div>
                        ))
                    )}
                </section>

            </main>
        </div>
    );
}
