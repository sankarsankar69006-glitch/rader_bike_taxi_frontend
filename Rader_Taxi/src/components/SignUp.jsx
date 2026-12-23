import { API_BASE_URL } from "../services/api.js";

import { useState } from "react";
import "./SignUp.css";

export default function SignUp() {

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const handleSignup = async (e) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            alert("Passwords do not match!");
            return;
        }

  const userData = {
    fullName: name,
    email: email,
    mobileNumber: "+91" + phone,
    password: password,
    mobileVerified: false
};

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/users/signup`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(userData)
                }
            );

            if (!response.ok) {
                const errorMessage = await response.text();
                alert(errorMessage);
                return;
            }

            const savedUser = await response.json();

            sessionStorage.setItem("userName", savedUser.fullName);
            sessionStorage.setItem("userId", savedUser.id);

            const loginResponse = await fetch(`${API_BASE_URL}/api/users/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ mobileNumber: "+91" + phone, password })
            });
            if (!loginResponse.ok) throw new Error("Registration completed, but automatic sign-in failed. Please login manually.");

            alert("Captain registration successful!");
            window.location.href = "/documents";

        } catch (error) {
            console.error("Signup Error:", error);
            alert(error.message || "Server connection failed!");
        }
    };

    return (
        <div className="signup-container">
            <div className="signup-card">

                <h1 className="signup-logo">RADER</h1>

                <h2>Create Account</h2>

                <p className="signup-subtitle">
                    Create your RADER account and start your journey.
                </p>

                <form onSubmit={handleSignup}>

                    <div className="signup-input">
                        <label>Full Name</label>
                        <input
                            type="text"
                            placeholder="Enter your full name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="signup-input">
                        <label>Email Address</label>
                        <input
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="signup-input">
                        <label>Mobile Number</label>
                        <div className="signup-mobile">
                            <span>+91</span>
                            <input
                                type="tel"
                                placeholder="Enter mobile number"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                pattern="[0-9]{10}"
                                maxLength="10"
                                required
                            />
                        </div>
                    </div>

                    <div className="signup-input">
                        <label>Password</label>
                        <input
                            type="password"
                            placeholder="Create password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    <div className="signup-input">
                        <label>Confirm Password</label>
                        <input
                            type="password"
                            placeholder="Confirm your password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                        />
                    </div>

                    <button type="submit" className="signup-button">
                        Create Account
                    </button>

                </form>

                <p className="signup-footer">
                    Already have an account?{" "}
                    <a href="/login">Login</a>
                </p>

            </div>
        </div>
    );
}
