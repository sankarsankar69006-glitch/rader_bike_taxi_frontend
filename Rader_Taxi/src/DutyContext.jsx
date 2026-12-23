
import {
    createContext,
    useContext,
    useEffect,
    useRef,
    useState
} from "react";

import { API_BASE_URL } from "./services/api.js";

const DutyContext = createContext(null);

const MAX_GPS_ACCURACY = 150;
const LOCATION_SEND_INTERVAL = 5000;
const MAX_POSITION_AGE = 15000;

export function DutyProvider({ children }) {

    const [onDuty, setOnDuty] = useState(
        sessionStorage.getItem("raderOnDuty") === "true"
    );

    const [coords, setCoords] = useState(null);
    const [busy, setBusy] = useState(false);

    const [message, setMessage] = useState(
        "Turn on duty to share your live location."
    );

    const watchIdRef = useRef(null);
    const heartbeatRef = useRef(null);

    const onDutyRef = useRef(
        sessionStorage.getItem("raderOnDuty") === "true"
    );

    const lastSentRef = useRef(0);
    const lastPositionRef = useRef(null);
    const sendingRef = useRef(false);
    const busyRef = useRef(false);

    // SEND GPS LOCATION TO BACKEND
    const sendLocation = async (position, force = false) => {

        if (!position || !onDutyRef.current) {
            return;
        }

        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        const accuracy = position.coords.accuracy;

        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            !Number.isFinite(accuracy) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            setMessage("Invalid GPS location received.");
            return;
        }

        if (accuracy > MAX_GPS_ACCURACY) {
            setMessage(
                `GPS accuracy is ${Math.round(accuracy)}m. Waiting for better GPS signal.`
            );
            return;
        }

        const point = {
            latitude,
            longitude,
            accuracy
        };

        lastPositionRef.current = position;
        setCoords(point);

        if (
            !force &&
            Date.now() - lastSentRef.current < LOCATION_SEND_INTERVAL
        ) {
            return;
        }

        if (sendingRef.current) {
            return;
        }

        sendingRef.current = true;

        try {

            const response = await fetch(
                `${API_BASE_URL}/api/captain/location`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(point)
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    result.message ||
                    result.error ||
                    `Location update failed (${response.status})`
                );
            }

            if (result.saved === false) {
                setMessage(
                    result.message ||
                    "GPS location was not saved."
                );
                return;
            }

            lastSentRef.current = Date.now();

            setMessage(
                `Live location shared. GPS accuracy: ${Math.round(accuracy)}m`
            );

        } catch (error) {

            setMessage(
                error.message + ". Check your connection."
            );

        } finally {

            sendingRef.current = false;
        }
    };

    // HEARTBEAT
    const startHeartbeat = () => {

        if (heartbeatRef.current !== null) {
            return;
        }

        heartbeatRef.current = setInterval(() => {

            if (!onDutyRef.current) {
                return;
            }

            const position = lastPositionRef.current;

            if (!position) {
                return;
            }

            const positionAge =
                Date.now() - position.timestamp;

            if (positionAge > MAX_POSITION_AGE) {
                setMessage(
                    "GPS location is outdated. Waiting for fresh location."
                );
                return;
            }

            sendLocation(position, true);

        }, LOCATION_SEND_INTERVAL);
    };

    // STOP HEARTBEAT
    const stopHeartbeat = () => {

        if (heartbeatRef.current !== null) {
            clearInterval(heartbeatRef.current);
            heartbeatRef.current = null;
        }
    };

    // START GPS TRACKING
    const startTracking = () => {

        if (!navigator.geolocation) {
            setMessage(
                "Your browser does not support location sharing."
            );
            return;
        }

        if (watchIdRef.current !== null) {
            return;
        }

        watchIdRef.current =
            navigator.geolocation.watchPosition(

                (position) => {
                    sendLocation(position);
                },

                (error) => {

                    let errorMessage = "Unable to get GPS location.";

                    if (error.code === 1) {
                        errorMessage = "Please allow location permission.";
                    } else if (error.code === 2) {
                        errorMessage = "GPS position is unavailable.";
                    } else if (error.code === 3) {
                        errorMessage = "GPS request timed out. Retrying...";
                    }

                    setMessage(errorMessage);
                },

                {
                    enableHighAccuracy: true,
                    maximumAge: 0,
                    timeout: 20000
                }
            );

        startHeartbeat();
    };

    // STOP GPS TRACKING
    const stopTracking = () => {

        if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(
                watchIdRef.current
            );

            watchIdRef.current = null;
        }

        stopHeartbeat();

        lastPositionRef.current = null;
        lastSentRef.current = 0;
        sendingRef.current = false;
    };

    // ON DUTY / OFF DUTY
    const toggleDuty = async () => {

        if (busyRef.current) {
            return;
        }

        busyRef.current = true;
        setBusy(true);

        const nextDuty = !onDutyRef.current;

        try {

            if (
                nextDuty &&
                !navigator.geolocation
            ) {
                throw new Error(
                    "Your browser does not support location sharing."
                );
            }

            const response = await fetch(
                `${API_BASE_URL}/api/captain/duty`,
                {
                    method: "PUT",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        onDuty: nextDuty
                    })
                }
            );

            if (!response.ok) {
                throw new Error(
                    "Unable to update duty status."
                );
            }

            onDutyRef.current = nextDuty;
            setOnDuty(nextDuty);

            sessionStorage.setItem(
                "raderOnDuty",
                String(nextDuty)
            );

            if (nextDuty) {

                setMessage(
                    "Waiting for GPS location..."
                );

                startTracking();

            } else {

                stopTracking();

                setCoords(null);

                setMessage(
                    "You are off duty. Location sharing stopped."
                );
            }

        } catch (error) {

            setMessage(error.message);

        } finally {

            busyRef.current = false;
            setBusy(false);
        }
    };

    // RESTORE TRACKING AFTER REFRESH
    useEffect(() => {

        if (onDutyRef.current) {
            startTracking();
        }

        return () => {
            stopTracking();
        };

    }, []);

    return (
        <DutyContext.Provider
            value={{
                onDuty,
                coords,
                busy,
                message,
                toggleDuty
            }}
        >
            {children}
        </DutyContext.Provider>
    );
}

export function useDuty() {
    return useContext(DutyContext);
}
