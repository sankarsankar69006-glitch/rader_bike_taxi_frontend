
import { useEffect, useState, useRef } from "react";
import Navbar from "./Navbar.jsx";
import { useDuty } from "../DutyContext.jsx";
import { API_BASE_URL } from "../services/api.js";
import {
    connectRideSocket,
    disconnectRideSocket
} from "../services/rideSocket.js";
import "./Home.css";

export default function Home() {
    const { onDuty, coords, busy, message, toggleDuty } = useDuty();

    const [earnings, setEarnings] = useState(0);
    const [earningsLoading, setEarningsLoading] = useState(true);
    const [earningsError, setEarningsError] = useState("");

    const [incomingRide, setIncomingRide] = useState(null);
    const [activeRide, setActiveRide] = useState(null);

    const [rideActionLoading, setRideActionLoading] = useState(false);
    const [rideActionError, setRideActionError] = useState("");
    const [cancellationNotice, setCancellationNotice] = useState("");

    const [rideOtp, setRideOtp] = useState("");
    const [otpVerified, setOtpVerified] = useState(false);

    const [fareDetails, setFareDetails] = useState(null);
    const [customerRating, setCustomerRating] = useState(0);

    const alarmIntervalRef = useRef(null);
    const audioContextRef = useRef(null);
    const activeRideRef = useRef(null);
    const incomingRideRef = useRef(null);

    const captainName =
        sessionStorage.getItem("userName") ||
        sessionStorage.getItem("fullName") ||
        sessionStorage.getItem("captainName") ||
        "Captain";

    useEffect(() => {
        activeRideRef.current = activeRide;
    }, [activeRide]);

    useEffect(() => {
        incomingRideRef.current = incomingRide;
    }, [incomingRide]);

    function getGoogleMapsUrl(latitude, longitude, address) {
        let destination = "";

        if (
            latitude !== null &&
            latitude !== undefined &&
            longitude !== null &&
            longitude !== undefined &&
            latitude !== "" &&
            longitude !== ""
        ) {
            destination = `${latitude},${longitude}`;
        } else if (address) {
            destination = address;
        }

        if (!destination) return null;

        let mapsUrl =
            `https://www.google.com/maps/dir/?api=1` +
            `&destination=${encodeURIComponent(destination)}` +
            `&travelmode=driving`;

        if (
            coords?.latitude !== undefined &&
            coords?.longitude !== undefined
        ) {
            const origin = `${coords.latitude},${coords.longitude}`;
            mapsUrl += `&origin=${encodeURIComponent(origin)}`;
        }

        return mapsUrl;
    }

    function navigateToLocation(latitude, longitude, address) {
        const mapsUrl = getGoogleMapsUrl(latitude, longitude, address);

        if (!mapsUrl) {
            setRideActionError("Location details are not available.");
            return;
        }

        window.open(mapsUrl, "_blank", "noopener,noreferrer");
    }

    function navigateToPickup() {
        if (!activeRide) return;

        navigateToLocation(
            activeRide.pickupLatitude,
            activeRide.pickupLongitude,
            activeRide.pickupAddress
        );
    }

    function navigateToDrop() {
        if (!activeRide) return;

        navigateToLocation(
            activeRide.destinationLatitude,
            activeRide.destinationLongitude,
            activeRide.destinationAddress
        );
    }

    function stopRideAlarm() {
        if (alarmIntervalRef.current) {
            clearInterval(alarmIntervalRef.current);
            alarmIntervalRef.current = null;
        }

        if (audioContextRef.current) {
            const context = audioContextRef.current;
            audioContextRef.current = null;

            if (context.state !== "closed") {
                context.close().catch(() => {});
            }
        }
    }

    function playAlarmBeep() {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        try {
            if (!audioContextRef.current) {
                audioContextRef.current = new AudioContextClass();
            }

            const context = audioContextRef.current;

            if (context.state === "suspended") {
                context.resume().catch(() => {});
            }

            const oscillator = context.createOscillator();
            const gain = context.createGain();

            oscillator.type = "sine";
            oscillator.frequency.setValueAtTime(880, context.currentTime);

            gain.gain.setValueAtTime(0.0001, context.currentTime);
            gain.gain.exponentialRampToValueAtTime(
                0.25,
                context.currentTime + 0.05
            );
            gain.gain.exponentialRampToValueAtTime(
                0.0001,
                context.currentTime + 0.45
            );

            oscillator.connect(gain);
            gain.connect(context.destination);

            oscillator.start(context.currentTime);
            oscillator.stop(context.currentTime + 0.5);
        } catch (error) {
            console.error("Ride alarm error:", error);
        }
    }

    function startRideAlarm() {
        stopRideAlarm();
        playAlarmBeep();

        alarmIntervalRef.current = setInterval(() => {
            playAlarmBeep();
        }, 1000);
    }

    function clearIncomingRide(rideId) {
        const currentRide = incomingRideRef.current;

        if (
            currentRide &&
            String(currentRide.rideId) === String(rideId)
        ) {
            stopRideAlarm();
            incomingRideRef.current = null;
            setIncomingRide(null);
            setRideActionError("");
        }
    }

    // WEBSOCKET: SEQUENTIAL RIDE OFFERS AND CANCELLATIONS
    useEffect(() => {
        if (!onDuty) {
            disconnectRideSocket();
            stopRideAlarm();
            incomingRideRef.current = null;
            setIncomingRide(null);
            setRideActionError("");
            return;
        }

        connectRideSocket((ride) => {
            console.log("Captain received ride notification:", ride);

            if (!ride) return;

            // CUSTOMER CANCELLED AN ACCEPTED RIDE
            if (ride.type === "CUSTOMER_CANCELLED_RIDE") {
                stopRideAlarm();

                activeRideRef.current = null;
                setActiveRide(null);

                incomingRideRef.current = null;
                setIncomingRide(null);

                setRideOtp("");
                setOtpVerified(false);
                setFareDetails(null);
                setCustomerRating(0);

                setRideActionError("");
                setCancellationNotice("");

                window.alert(
                    "Sorry, we've cancelled your ride. You can place your next order!"
                );

                return;
            }

            // OFFER EXPIRED OR CLOSED BY SERVER
            if (
                ride.type === "RIDE_OFFER_EXPIRED" ||
                ride.type === "RIDE_OFFER_CLOSED" ||
                ride.type === "RIDE_ACCEPTED_BY_OTHER"
            ) {
                clearIncomingRide(ride.rideId);
                return;
            }

            // IGNORE UNKNOWN NOTIFICATIONS
            if (
                ride.type &&
                ride.type !== "RIDE_OFFER"
            ) {
                return;
            }

            // DO NOT REPLACE AN ACTIVE RIDE
            if (activeRideRef.current) return;

            // Ignore duplicate notification for the same ride
            if (
                incomingRideRef.current &&
                String(incomingRideRef.current.rideId) ===
                    String(ride.rideId)
            ) {
                return;
            }

            // A new offer replaces any previous incoming offer
            stopRideAlarm();

            incomingRideRef.current = ride;
            setIncomingRide(ride);
            setRideActionError("");
            setCancellationNotice("");

            startRideAlarm();
        });

        return () => {
            disconnectRideSocket();
            stopRideAlarm();
        };
    }, [onDuty]);

    async function loadEarnings() {
        try {
            setEarningsLoading(true);
            setEarningsError("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/earnings`,
                {
                    method: "GET",
                    credentials: "include"
                }
            );

            const result = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(
                    result?.message || "Unable to load earnings."
                );
            }

            const amount =
                typeof result === "number"
                    ? result
                    : result?.earnings ??
                      result?.totalEarnings ??
                      result?.amount ??
                      result;

            setEarnings(Number(amount) || 0);
        } catch (error) {
            console.error("Earnings error:", error);
            setEarningsError(error.message);
        } finally {
            setEarningsLoading(false);
        }
    }

    useEffect(() => {
        loadEarnings();
    }, []);

    // ACCEPT / DECLINE
    async function handleRideAction(action) {
        const selectedRide = incomingRideRef.current;

        if (!selectedRide?.rideId) {
            setRideActionError("Ride ID is missing.");
            return;
        }

        if (rideActionLoading) return;

        try {
            setRideActionLoading(true);
            setRideActionError("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/${selectedRide.rideId}/${action}`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    }
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
                throw new Error(result.message || "Unable to process ride.");
            }

            stopRideAlarm();

            if (action === "accept") {
                const acceptedRide = {
                    ...selectedRide,
                    status: "ACCEPTED",
                    customerMobileNumber: result.customerMobileNumber || ""
                };

                activeRideRef.current = acceptedRide;
                setActiveRide(acceptedRide);

                setRideOtp("");
                setOtpVerified(false);
                setFareDetails(null);
                setCustomerRating(0);
                setCancellationNotice("");
            }

            incomingRideRef.current = null;
            setIncomingRide(null);
        } catch (error) {
            console.error("Ride action error:", error);
            setRideActionError(error.message || "Something went wrong.");
        } finally {
            setRideActionLoading(false);
        }
    }

    // CAPTAIN CANCEL - ONLY AFTER ACCEPTANCE
    async function handleCancelRide() {
        if (!activeRide?.rideId || rideActionLoading) return;

        if (activeRide.status !== "ACCEPTED") {
            setRideActionError(
                "You can cancel only before marking arrival."
            );
            return;
        }

        const confirmed = window.confirm(
            "Are you sure you want to cancel this accepted ride?"
        );

        if (!confirmed) return;

        try {
            setRideActionLoading(true);
            setRideActionError("");
            setCancellationNotice("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/${activeRide.rideId}/cancel`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    }
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
                throw new Error(
                    result.message || "Unable to cancel this ride."
                );
            }

            const newStatus = String(
                result.status || result.ride?.status || ""
            ).toUpperCase();

            stopRideAlarm();

            activeRideRef.current = null;
            setActiveRide(null);

            incomingRideRef.current = null;
            setIncomingRide(null);

            setRideOtp("");
            setOtpVerified(false);
            setFareDetails(null);
            setCustomerRating(0);

            if (newStatus === "CANCELLED") {
                setCancellationNotice(
                    result.message ||
                    "This booking has been cancelled after 3 captain attempts."
                );
            } else if (newStatus === "REQUESTED") {
                setCancellationNotice(
                    result.message ||
                    "Ride cancelled. Searching for another captain."
                );
            } else {
                setCancellationNotice(
                    result.message || "Ride cancellation successful."
                );
            }
        } catch (error) {
            console.error("Cancel ride error:", error);
            setRideActionError(
                error.message || "Unable to cancel this ride."
            );
        } finally {
            setRideActionLoading(false);
        }
    }

    async function handleArrived() {
        if (!activeRide?.rideId || rideActionLoading) return;

        try {
            setRideActionLoading(true);
            setRideActionError("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/${activeRide.rideId}/arrived`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    }
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
                throw new Error(result.message || "Unable to mark arrival.");
            }

            setActiveRide((previous) => ({
                ...previous,
                status: "ARRIVED"
            }));
        } catch (error) {
            console.error("Arrival error:", error);
            setRideActionError(error.message || "Unable to mark arrival.");
        } finally {
            setRideActionLoading(false);
        }
    }

    async function handleVerifyOtp() {
        if (!activeRide?.rideId || rideActionLoading) return;

        const enteredOtp = rideOtp.trim();

        if (!/^\d{6}$/.test(enteredOtp)) {
            setRideActionError("Please enter a valid 6-digit OTP.");
            return;
        }

        try {
            setRideActionLoading(true);
            setRideActionError("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/${activeRide.rideId}/verify-otp`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ otp: enteredOtp })
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
                throw new Error(result.message || "OTP verification failed.");
            }

            setOtpVerified(true);
            setRideOtp("");
        } catch (error) {
            console.error("OTP verification error:", error);
            setRideActionError(error.message || "OTP verification failed.");
        } finally {
            setRideActionLoading(false);
        }
    }

    async function handleActiveRideAction(action) {
        if (!activeRide?.rideId || rideActionLoading) return;

        if (action === "start" && !otpVerified) {
            setRideActionError("Please verify customer OTP first.");
            return;
        }

        let navigationTab = null;
        let mapsUrl = null;

        if (action === "start") {
            mapsUrl = getGoogleMapsUrl(
                activeRide.destinationLatitude,
                activeRide.destinationLongitude,
                activeRide.destinationAddress
            );

            if (mapsUrl) {
                navigationTab = window.open("about:blank", "_blank");

                if (navigationTab) {
                    navigationTab.opener = null;
                }
            }
        }

        try {
            setRideActionLoading(true);
            setRideActionError("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/${activeRide.rideId}/${action}`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    }
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
                throw new Error(result.message || "Unable to update ride.");
            }

            if (action === "start") {
                setActiveRide((previous) => ({
                    ...previous,
                    status: "RIDE_STARTED"
                }));

                if (mapsUrl && navigationTab) {
                    navigationTab.location.href = mapsUrl;
                } else if (!mapsUrl) {
                    setRideActionError(
                        "Ride started, but drop location details are not available."
                    );
                } else {
                    setRideActionError(
                        "Ride started. Please use Navigate to Drop button."
                    );
                }
            }

            if (action === "complete") {
                setFareDetails({
                    finalFare: result.finalFare ?? null,
                    paymentStatus: result.paymentStatus ?? "PENDING"
                });

                setCustomerRating(0);

                setActiveRide((previous) => ({
                    ...previous,
                    status: "COMPLETED",
                    customerMobileNumber: ""
                }));
            }
        } catch (error) {
            if (navigationTab && !navigationTab.closed) {
                navigationTab.close();
            }

            console.error("Ride status error:", error);
            setRideActionError(error.message || "Something went wrong.");
        } finally {
            setRideActionLoading(false);
        }
    }

    async function handleCollectFare() {
        if (!activeRide?.rideId || rideActionLoading) return;

        try {
            setRideActionLoading(true);
            setRideActionError("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/${activeRide.rideId}/collect-fare`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    }
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
                throw new Error(result.message || "Unable to collect fare.");
            }

            setFareDetails((previous) => ({
                ...previous,
                paymentStatus: "PAID"
            }));

            await loadEarnings();
        } catch (error) {
            console.error("Collect fare error:", error);
            setRideActionError(error.message || "Unable to collect fare.");
        } finally {
            setRideActionLoading(false);
        }
    }

    async function handleSubmitRating() {
        if (!activeRide?.rideId || rideActionLoading) return;

        if (customerRating < 1 || customerRating > 5) {
            setRideActionError("Please select a rating from 1 to 5 stars.");
            return;
        }

        try {
            setRideActionLoading(true);
            setRideActionError("");

            const response = await fetch(
                `${API_BASE_URL}/api/captain/rides/${activeRide.rideId}/rating`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        rating: customerRating
                    })
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
                throw new Error(result.message || "Unable to submit rating.");
            }

            setActiveRide(null);
            activeRideRef.current = null;

            incomingRideRef.current = null;
            setIncomingRide(null);

            setFareDetails(null);
            setCustomerRating(0);
            setRideOtp("");
            setOtpVerified(false);
            setRideActionError("");

            await loadEarnings();
        } catch (error) {
            console.error("Rating error:", error);
            setRideActionError(error.message || "Unable to submit rating.");
        } finally {
            setRideActionLoading(false);
        }
    }

    useEffect(() => {
        return () => stopRideAlarm();
    }, []);

    const estimatedFare =
        incomingRide?.estimatedFare ??
        incomingRide?.estimatedFareAmount ??
        incomingRide?.fare ??
        null;

    return (
        <>
            <Navbar
                onDuty={onDuty}
                busy={busy}
                onToggleDuty={toggleDuty}
                coords={coords}
            />

            {cancellationNotice && (
                <section
                    className="incoming-ride-popup"
                    role="status"
                    style={{
                        maxWidth: "520px",
                        margin: "15px auto",
                        padding: "18px"
                    }}
                >
                    <strong>Ride Cancellation</strong>
                    <p>{cancellationNotice}</p>
                </section>
            )}

            {activeRide && (
                <section
                    className="incoming-ride-popup"
                    role="status"
                    aria-label="Active ride"
                    style={{
                        maxHeight: "calc(100vh - 30px)",
                        overflowY: "auto",
                        overflowX: "hidden",
                        boxSizing: "border-box",
                        WebkitOverflowScrolling: "touch"
                    }}
                >
                    <div className="ride-popup-header">
                        <div className="ride-popup-title">
                            <span className="ride-popup-icon">🏍️</span>
                            <h2>Active Ride</h2>
                        </div>

                        <span className="ride-new-badge">
                            {activeRide.status}
                        </span>
                    </div>

                    <div className="ride-popup-body">
                        <p>
                            <strong>Ride ID:</strong> #{activeRide.rideId}
                        </p>

                        {["ACCEPTED", "ARRIVED", "RIDE_STARTED"].includes(activeRide.status) &&
                            activeRide.customerMobileNumber && (
                                <div className="summary-location">
                                    <strong>Customer Contact</strong>
                                    <p>{activeRide.customerMobileNumber}</p>

                                    <a
                                        href={`tel:${activeRide.customerMobileNumber}`}
                                        className="ride-accept-btn"
                                        style={{
                                            display: "inline-block",
                                            textDecoration: "none",
                                            textAlign: "center",
                                            marginTop: "8px"
                                        }}
                                    >
                                        📞 Call Customer
                                    </a>
                                </div>
                            )}
                    </div>

                    {rideActionError && (
                        <p className="wallet-error">{rideActionError}</p>
                    )}

                    <div className="ride-popup-actions">
                        {activeRide.status === "ACCEPTED" && (
                            <>
                                <button
                                    type="button"
                                    className="ride-accept-btn"
                                    onClick={navigateToPickup}
                                >
                                    🧭 Navigate to Pickup
                                </button>

                                <button
                                    type="button"
                                    className="ride-accept-btn"
                                    disabled={rideActionLoading}
                                    onClick={handleArrived}
                                >
                                    {rideActionLoading
                                        ? "Please wait..."
                                        : "📍 Arrived"}
                                </button>

                                <button
                                    type="button"
                                    className="ride-decline-btn"
                                    disabled={rideActionLoading}
                                    onClick={handleCancelRide}
                                    style={{
                                        width: "100%",
                                        marginTop: "8px"
                                    }}
                                >
                                    {rideActionLoading
                                        ? "Please wait..."
                                        : "✕ Cancel Ride"}
                                </button>
                            </>
                        )}

                        {activeRide.status === "ARRIVED" && !otpVerified && (
                            <div className="ride-otp-section">
                                <strong>Customer OTP Verification</strong>

                                <p>
                                    Enter the 6-digit OTP shown in the
                                    customer's RADER Customer app.
                                </p>

                                <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    maxLength={6}
                                    placeholder="Enter 6-digit OTP"
                                    value={rideOtp}
                                    onChange={(event) => {
                                        setRideOtp(
                                            event.target.value
                                                .replace(/\D/g, "")
                                                .slice(0, 6)
                                        );
                                        setRideActionError("");
                                    }}
                                />

                                <button
                                    type="button"
                                    className="ride-accept-btn"
                                    disabled={
                                        rideActionLoading ||
                                        rideOtp.length !== 6
                                    }
                                    onClick={handleVerifyOtp}
                                >
                                    {rideActionLoading
                                        ? "Verifying..."
                                        : "✓ Verify OTP"}
                                </button>
                            </div>
                        )}

                        {activeRide.status === "ARRIVED" && otpVerified && (
                            <div className="ride-otp-success">
                                <p>✓ Customer OTP verified successfully!</p>

                                <button
                                    type="button"
                                    className="ride-accept-btn"
                                    disabled={rideActionLoading}
                                    onClick={() => handleActiveRideAction("start")}
                                >
                                    {rideActionLoading
                                        ? "Please wait..."
                                        : "▶ Start Ride"}
                                </button>
                            </div>
                        )}

                        {activeRide.status === "RIDE_STARTED" && (
                            <>
                                <button
                                    type="button"
                                    className="ride-accept-btn"
                                    onClick={navigateToDrop}
                                >
                                    🧭 Navigate to Drop
                                </button>

                                <button
                                    type="button"
                                    className="ride-accept-btn"
                                    disabled={rideActionLoading}
                                    onClick={() => handleActiveRideAction("complete")}
                                >
                                    {rideActionLoading
                                        ? "Please wait..."
                                        : "✓ Complete Ride"}
                                </button>
                            </>
                        )}

                        {activeRide.status === "COMPLETED" && (
                            <div className="ride-fare-summary">
                                <h3>✓ Ride Completed Successfully!</h3>

                                <div className="fare-detail-row fare-total-row">
                                    <span>Total Fare</span>

                                    <strong>
                                        {fareDetails?.finalFare != null
                                            ? `₹${Number(fareDetails.finalFare).toFixed(0)}`
                                            : "Not available"}
                                    </strong>
                                </div>

                                {fareDetails?.paymentStatus !== "PAID" && (
                                    <button
                                        type="button"
                                        className="ride-accept-btn"
                                        disabled={
                                            rideActionLoading ||
                                            fareDetails?.finalFare == null
                                        }
                                        onClick={handleCollectFare}
                                    >
                                        {rideActionLoading
                                            ? "Please wait..."
                                            : "₹ Collect Fare"}
                                    </button>
                                )}

                                {fareDetails?.paymentStatus === "PAID" && (
                                    <div className="customer-rating-section">
                                        <h3>Rate Your Customer</h3>

                                        <p>
                                            How was your experience with this customer?
                                        </p>

                                        <div className="customer-rating-stars">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                                <button
                                                    key={star}
                                                    type="button"
                                                    aria-label={`Rate ${star} stars`}
                                                    disabled={rideActionLoading}
                                                    onClick={() => {
                                                        setCustomerRating(star);
                                                        setRideActionError("");
                                                    }}
                                                    style={{
                                                        border: "none",
                                                        background: "transparent",
                                                        cursor: "pointer",
                                                        fontSize: "34px",
                                                        padding: "4px",
                                                        color:
                                                            star <= customerRating
                                                                ? "#f5a623"
                                                                : "#c7c7c7"
                                                    }}
                                                >
                                                    ★
                                                </button>
                                            ))}
                                        </div>

                                        <p>
                                            {customerRating > 0
                                                ? `${customerRating} / 5 stars selected`
                                                : "Select your rating"}
                                        </p>

                                        <button
                                            type="button"
                                            className="ride-accept-btn"
                                            disabled={
                                                rideActionLoading ||
                                                customerRating === 0
                                            }
                                            onClick={handleSubmitRating}
                                        >
                                            {rideActionLoading
                                                ? "Submitting..."
                                                : "✓ Submit Rating"}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </section>
            )}

            {onDuty && incomingRide && !activeRide && (
                <section
                    className="incoming-ride-popup"
                    role="alert"
                    aria-label="New ride request"
                >
                    <div className="ride-popup-header">
                        <div className="ride-popup-title">
                            <span className="ride-popup-icon">🏍️</span>
                            <h2>New Ride Request!</h2>
                        </div>

                        <span className="ride-new-badge">NEW</span>
                    </div>

                    <div className="ride-popup-body">
                        <div className="summary-location">
                            <strong>Customer Name</strong>
                            <p>{incomingRide.customerName || "Customer"}</p>
                        </div>

                        <div className="ride-popup-location">
                            <span className="ride-pickup-dot"></span>
                            <div>
                                <strong>Pickup Location</strong>
                                <p>{incomingRide.pickupAddress || "Not provided"}</p>
                            </div>
                        </div>

                        <div className="ride-popup-route-line"></div>

                        <div className="ride-popup-location">
                            <span className="ride-destination-dot"></span>
                            <div>
                                <strong>Drop Location</strong>
                                <p>
                                    {incomingRide.destinationAddress || "Not provided"}
                                </p>
                            </div>
                        </div>

                        <div className="summary-location">
                            <strong>Estimated Fare</strong>
                            <p>
                                {estimatedFare != null
                                    ? `₹${Number(estimatedFare).toFixed(2)}`
                                    : "Not available yet"}
                            </p>
                        </div>
                    </div>

                    {rideActionError && (
                        <p className="wallet-error">{rideActionError}</p>
                    )}

                    <div className="ride-popup-actions">
                        <button
                            type="button"
                            className="ride-decline-btn"
                            disabled={rideActionLoading}
                            onClick={() => handleRideAction("decline")}
                        >
                            {rideActionLoading ? "Please wait..." : "− Decline"}
                        </button>

                        <button
                            type="button"
                            className="ride-accept-btn"
                            disabled={rideActionLoading}
                            onClick={() => handleRideAction("accept")}
                        >
                            {rideActionLoading ? "Please wait..." : "✓ Accept"}
                        </button>
                    </div>
                </section>
            )}

            <main className="captain-home">
                <section className="welcome-section">
                    <div>
                        <h1>Welcome, {captainName}! 👋</h1>
                        <p>Ready to start your rides today?</p>
                    </div>

                    <span
                        className={`welcome-status ${
                            onDuty ? "status-online" : "status-offline"
                        }`}
                    >
                        ● {onDuty ? "ON DUTY" : "OFF DUTY"}
                    </span>
                </section>

                <section className="wallet-dashboard-row">
                    <div className="dashboard-small-card wallet-small-card">
                        <div className="dashboard-card-heading">
                            <span className="dashboard-card-icon">₹</span>

                            <span className="dashboard-card-title">
                                <strong>My Earnings</strong>

                                <b>
                                    {earningsLoading
                                        ? "Loading..."
                                        : `₹${earnings.toFixed(2)}`}
                                </b>
                            </span>
                        </div>

                        <div className="dashboard-card-details">
                            {earningsError ? (
                                <p className="wallet-error">{earningsError}</p>
                            ) : (
                                <p>
                                    Your total fare collected from completed rides.
                                </p>
                            )}

                            <button
                                type="button"
                                className="ride-accept-btn"
                                disabled={earningsLoading}
                                onClick={loadEarnings}
                            >
                                ↻ Refresh Earnings
                            </button>
                        </div>
                    </div>
                </section>

                <section className="captain-map-card">
                    <div className="map-heading">
                        <div>
                            <h2>📍 Your Live Location</h2>
                            <p>
                                Location is shared only while you are on duty.
                            </p>
                        </div>

                        {coords && (
                            <span className="gps-connected">
                                GPS Connected
                            </span>
                        )}
                    </div>

                    {coords ? (
                        <iframe
                            title="Captain live location"
                            className="captain-map"
                            loading="lazy"
                            src={`https://maps.google.com/maps?q=${coords.latitude},${coords.longitude}&z=16&output=embed`}
                        />
                    ) : (
                        <div className="map-placeholder">
                            <span>📍</span>
                            <strong>Location map</strong>
                            <span>
                                Turn on duty and allow location access
                                to show your position.
                            </span>
                        </div>
                    )}

                    <p className="location-message">{message}</p>
                </section>
            </main>
        </>
    );
}
