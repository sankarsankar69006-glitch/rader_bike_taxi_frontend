
import { API_BASE_URL } from "../services/api.js";
import { useState, useEffect } from "react";
import "./Login.css";

const MSG91_WIDGET_ID = "366c6a70664c363835303833";
const MSG91_TOKEN_AUTH = import.meta.env.VITE_MSG91_TOKEN_AUTH;

export default function Login() {
    const [mobileNumber, setMobileNumber] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Forgot password states
    const [showForgot, setShowForgot] = useState(false);
    const [step, setStep] = useState(1);
    const [identifier, setIdentifier] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [forgotLoading, setForgotLoading] = useState(false);
    const [forgotMessage, setForgotMessage] = useState("");
    const [forgotError, setForgotError] = useState("");

    const [otpMode, setOtpMode] = useState("");
    const [requestId, setRequestId] = useState("");

    // Backend-generated mobile password reset token
    const [resetToken, setResetToken] = useState("");

    // Load MSG91 widget
    useEffect(() => {
        if (!MSG91_TOKEN_AUTH) {
            console.error("MSG91 Widget token is missing!");
            return;
        }

        const initializeWidget = () => {
            if (typeof window.initSendOTP !== "function") {
                return;
            }

            window.initSendOTP({
                widgetId: MSG91_WIDGET_ID,
                tokenAuth: MSG91_TOKEN_AUTH,
                identifier: "",
                exposeMethods: true,

                success: (data) => {
                    console.log("MSG91 widget initialized successfully");
                },

                failure: (error) => {
                    console.error("MSG91 widget initialization failed:", error);
                }
            });
        };

        if (typeof window.initSendOTP === "function") {
            initializeWidget();
            return;
        }

        const existingScript = document.getElementById("msg91-otp-script");

        if (existingScript) {
            existingScript.addEventListener("load", initializeWidget);
            return;
        }

        const script = document.createElement("script");
        script.id = "msg91-otp-script";
        script.src = "https://verify.msg91.com/otp-provider.js";
        script.async = true;
        script.onload = initializeWidget;

        script.onerror = () => {
            console.error("Unable to load MSG91 script!");
        };

        document.head.appendChild(script);
    }, []);

    // Login
    const handleLogin = async (e) => {
        e.preventDefault();

        setLoading(true);
        setError("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/users/login`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        mobileNumber: "+91" + mobileNumber,
                        password
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                setError(result.message || "Login failed!");
                return;
            }

            if (result.status === "APPROVED") {
                sessionStorage.setItem("userName", result.fullName);
                window.location.href = "/home";
            } else if (
                result.status === "PENDING" ||
                result.status === "REJECTED"
            ) {
                if (result.status === "REJECTED") {
                    sessionStorage.setItem(
                        "rejectionReason",
                        result.rejectionReason || ""
                    );
                }

                window.location.href = "/verification";
            }

        } catch {
            setError("Server connection failed!");
        } finally {
            setLoading(false);
        }
    };

    // Normalize Indian mobile number
    const getMobileIdentifier = (value) => {
        let number = value.replace(/\D/g, "");

        if (number.length === 10) {
            number = "91" + number;
        }

        if (number.length === 12 && number.startsWith("91")) {
            return number;
        }

        return null;
    };

    // Send OTP
    const handleSendOtp = async (e) => {
        e.preventDefault();

        setForgotError("");
        setForgotMessage("");

        const value = identifier.trim();

        if (!value) {
            setForgotError("Enter your registered email or mobile number!");
            return;
        }

        setForgotLoading(true);

        // EMAIL OTP
        if (value.includes("@")) {
            try {
                setOtpMode("email");

                const response = await fetch(
                    `${API_BASE_URL}/api/password/send-otp`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            email: value
                        })
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    setForgotError(result.message || "Unable to send OTP!");
                    return;
                }

                setForgotMessage(result.message);
                setStep(2);

            } catch {
                setForgotError("Server connection failed!");
            } finally {
                setForgotLoading(false);
            }

            return;
        }

        // MOBILE OTP
        const mobile = getMobileIdentifier(value);

        if (!mobile) {
            setForgotError(
                "Enter a valid 10-digit Indian mobile number!"
            );
            setForgotLoading(false);
            return;
        }

        if (!MSG91_TOKEN_AUTH) {
            setForgotError("MSG91 Widget token is missing!");
            setForgotLoading(false);
            return;
        }

        if (typeof window.sendOtp !== "function") {
            setForgotError(
                "MSG91 Widget is loading. Please try again."
            );
            setForgotLoading(false);
            return;
        }

        setOtpMode("mobile");
        setResetToken("");

        window.sendOtp(
            mobile,

            (data) => {
                const reqId =
                    data?.message ||
                    data?.reqId ||
                    data?.requestId;

                setForgotLoading(false);

                if (!reqId) {
                    setForgotError(
                        "OTP sent response did not contain request ID."
                    );
                    return;
                }

                setRequestId(reqId);
                setForgotMessage(
                    "OTP sent to your registered mobile number!"
                );
                setStep(2);
            },

            (error) => {
                console.error("MSG91 send OTP error:", error);

                setForgotLoading(false);

                setForgotError(
                    error?.message || "Unable to send mobile OTP!"
                );
            }
        );
    };

    // Verify MSG91 mobile OTP and backend token
    const handleVerifyMobileOtp = () => {
        setForgotError("");
        setForgotMessage("");

        if (otp.length !== 6) {
            setForgotError("Enter a valid 6-digit OTP!");
            return;
        }

        if (!requestId) {
            setForgotError("OTP request expired. Please request OTP again.");
            return;
        }

        if (typeof window.verifyOtp !== "function") {
            setForgotError("MSG91 verification is not available!");
            return;
        }

        setForgotLoading(true);

        window.verifyOtp(
            otp,

            async (data) => {
                try {
                    const token =
                        data?.message ||
                        data?.accessToken ||
                        data?.token;

                    if (!token) {
                        setForgotError(
                            "OTP verified, but access token was not received."
                        );
                        return;
                    }

                    // Send MSG91 access token to backend
                    const response = await fetch(
                        `${API_BASE_URL}/api/password/mobile/verify-token`,
                        {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                accessToken: token
                            })
                        }
                    );

                    const result = await response.json();

                    if (!response.ok) {
                        setForgotError(
                            result.message || "Mobile verification failed!"
                        );
                        return;
                    }

                    if (!result.resetToken) {
                        setForgotError(
                            "Backend did not return a password reset token!"
                        );
                        return;
                    }

                    // Save backend-generated reset token
                    setResetToken(result.resetToken);

                    setForgotMessage(
                        "Mobile OTP verified successfully!"
                    );

                    setStep(3);

                } catch (error) {
                    console.error("Mobile token verification error:", error);
                    setForgotError("Server connection failed!");
                } finally {
                    setForgotLoading(false);
                }
            },

            (error) => {
                console.error("MSG91 verify OTP error:", error);

                setForgotLoading(false);

                setForgotError(
                    error?.message || "Invalid or expired OTP!"
                );
            },

            requestId
        );
    };

    // Resend mobile OTP
    const handleResendOtp = () => {
        setForgotError("");
        setForgotMessage("");

        if (otpMode === "email") {
            setForgotError(
                "Please close this popup and request a new email OTP."
            );
            return;
        }

        if (typeof window.retryOtp !== "function") {
            setForgotError("MSG91 resend service is unavailable!");
            return;
        }

        if (!requestId) {
            setForgotError("Please request a new OTP!");
            return;
        }

        setForgotLoading(true);

        window.retryOtp(
            null,

            (data) => {
                const newReqId =
                    data?.message ||
                    data?.reqId ||
                    data?.requestId ||
                    requestId;

                setRequestId(newReqId);
                setForgotMessage("OTP resent successfully!");
                setOtp("");
                setForgotLoading(false);
            },

            (error) => {
                console.error("MSG91 resend error:", error);

                setForgotError(
                    error?.message || "Unable to resend OTP!"
                );

                setForgotLoading(false);
            },

            requestId
        );
    };

    // Reset password
    const handleResetPassword = async (e) => {
        e.preventDefault();

        setForgotError("");
        setForgotMessage("");

        if (newPassword !== confirmPassword) {
            setForgotError("Passwords do not match!");
            return;
        }

        if (newPassword.length < 8) {
            setForgotError(
                "Password must contain at least 8 characters!"
            );
            return;
        }

        setForgotLoading(true);

        try {
            let endpoint;
            let body;

            if (otpMode === "email") {
                endpoint = `${API_BASE_URL}/api/password/reset`;

                body = {
                    email: identifier.trim(),
                    otp: otp.trim(),
                    newPassword
                };

            } else {
                if (!resetToken) {
                    setForgotError(
                        "Mobile verification expired. Please verify OTP again."
                    );
                    return;
                }

                endpoint = `${API_BASE_URL}/api/password/mobile/reset`;

                body = {
                    resetToken,
                    newPassword
                };
            }

            const response = await fetch(endpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(body)
            });

            const result = await response.json();

            if (!response.ok) {
                setForgotError(
                    result.message || "Password reset failed!"
                );
                return;
            }

            setForgotMessage(
                result.message || "Password reset successful!"
            );

            setTimeout(() => {
                closeForgotPopup();
            }, 1500);

        } catch {
            setForgotError("Server connection failed!");
        } finally {
            setForgotLoading(false);
        }
    };

    // Close popup
    const closeForgotPopup = () => {
        setShowForgot(false);
        setStep(1);
        setIdentifier("");
        setOtp("");
        setNewPassword("");
        setConfirmPassword("");
        setOtpMode("");
        setRequestId("");
        setResetToken("");
        setForgotError("");
        setForgotMessage("");
        setForgotLoading(false);
    };

    return (
        <div className="login-container">

            <div className="login-card">

                <div className="login-logo">RΛDER</div>

                <h2>Welcome Back!</h2>

                <p className="login-subtitle">
                    Login to continue your Captain journey.
                </p>

                <form onSubmit={handleLogin}>

                    <div className="input-group">
                        <label>Mobile Number</label>

                        <div className="mobile-input">
                            <span>+91</span>

                            <input
                                type="tel"
                                placeholder="Enter mobile number"
                                value={mobileNumber}
                                onChange={(e) =>
                                    setMobileNumber(
                                        e.target.value.replace(/\D/g, "").slice(0, 10)
                                    )
                                }
                                pattern="[0-9]{10}"
                                maxLength="10"
                                required
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Password</label>

                        <input
                            type="password"
                            className="login-input"
                            placeholder="Enter password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />

                        <div className="forgot-password-wrapper">
                            <button
                                type="button"
                                className="forgot-password"
                                onClick={() => setShowForgot(true)}
                            >
                                Forgot Password?
                            </button>
                        </div>
                    </div>

                    {error && (
                        <p style={{ color: "#ff5555" }}>{error}</p>
                    )}

                    <button
                        type="submit"
                        className="login-button"
                        disabled={loading}
                    >
                        {loading ? "Logging in..." : "Login"}
                    </button>

                </form>

                <p className="login-footer">
                    Don't have an account?
                    <a href="/signup"> Sign Up</a>
                </p>

            </div>

            {/* Forgot Password Popup */}
            {showForgot && (
                <div
                    className="forgot-modal-overlay"
                    onClick={closeForgotPopup}
                >

                    <div
                        className="forgot-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <button
                            type="button"
                            className="forgot-close"
                            onClick={closeForgotPopup}
                        >
                            &times;
                        </button>

                        <div className="login-logo">RΛDER</div>

                        <h2>Forgot Password?</h2>

                        <p className="forgot-subtitle">
                            {step === 1 &&
                                "Enter your registered email or mobile number."}

                            {step === 2 &&
                                `Enter the OTP sent to your registered ${
                                    otpMode === "email" ? "email" : "mobile number"
                                }.`}

                            {step === 3 &&
                                "Create your new password."}
                        </p>

                        <div className="forgot-steps">
                            <span className={step >= 1 ? "active" : ""}>1</span>
                            <div></div>
                            <span className={step >= 2 ? "active" : ""}>2</span>
                            <div></div>
                            <span className={step >= 3 ? "active" : ""}>3</span>
                        </div>

                        {/* Step 1 */}
                        {step === 1 && (
                            <form onSubmit={handleSendOtp}>

                                <div className="input-group">
                                    <label>Email or Mobile Number</label>

                                    <input
                                        type="text"
                                        className="login-input"
                                        placeholder="Enter email or mobile number"
                                        value={identifier}
                                        onChange={(e) =>
                                            setIdentifier(e.target.value)
                                        }
                                        required
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="login-button"
                                    disabled={forgotLoading}
                                >
                                    {forgotLoading
                                        ? "Sending OTP..."
                                        : "Send OTP"}
                                </button>

                            </form>
                        )}

                        {/* Step 2 */}
                        {step === 2 && (
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();

                                    if (otpMode === "mobile") {
                                        handleVerifyMobileOtp();
                                    } else {
                                        if (otp.length !== 6) {
                                            setForgotError(
                                                "Enter a valid 6-digit OTP!"
                                            );
                                            return;
                                        }

                                        // Email OTP is checked by backend
                                        // during password reset.
                                        setStep(3);
                                    }
                                }}
                            >

                                <div className="input-group">
                                    <label>Enter OTP</label>

                                    <input
                                        type="text"
                                        className="login-input"
                                        placeholder="Enter 6-digit OTP"
                                        value={otp}
                                        onChange={(e) =>
                                            setOtp(
                                                e.target.value
                                                    .replace(/\D/g, "")
                                                    .slice(0, 6)
                                            )
                                        }
                                        maxLength="6"
                                        required
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="login-button"
                                    disabled={
                                        otp.length !== 6 || forgotLoading
                                    }
                                >
                                    {forgotLoading
                                        ? "Verifying..."
                                        : "Verify OTP"}
                                </button>

                                {otpMode === "mobile" && (
                                    <button
                                        type="button"
                                        className="forgot-password"
                                        onClick={handleResendOtp}
                                        disabled={forgotLoading}
                                    >
                                        Resend OTP
                                    </button>
                                )}

                            </form>
                        )}

                        {/* Step 3 */}
                        {step === 3 && (
                            <form onSubmit={handleResetPassword}>

                                <div className="input-group">
                                    <label>New Password</label>

                                    <input
                                        type="password"
                                        className="login-input"
                                        placeholder="Enter new password"
                                        value={newPassword}
                                        onChange={(e) =>
                                            setNewPassword(e.target.value)
                                        }
                                        minLength="8"
                                        required
                                    />
                                </div>

                                <div className="input-group">
                                    <label>Confirm Password</label>

                                    <input
                                        type="password"
                                        className="login-input"
                                        placeholder="Confirm new password"
                                        value={confirmPassword}
                                        onChange={(e) =>
                                            setConfirmPassword(e.target.value)
                                        }
                                        minLength="8"
                                        required
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="login-button"
                                    disabled={forgotLoading}
                                >
                                    {forgotLoading
                                        ? "Resetting..."
                                        : "Reset Password"}
                                </button>

                            </form>
                        )}

                        {forgotError && (
                            <p className="forgot-error">
                                {forgotError}
                            </p>
                        )}

                        {forgotMessage && (
                            <p className="forgot-success">
                                {forgotMessage}
                            </p>
                        )}

                    </div>
                </div>
            )}

        </div>
    );
}
