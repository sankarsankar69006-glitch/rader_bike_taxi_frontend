
import { Client } from "@stomp/stompjs";

const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8080"
).replace(/\/$/, "");

const WS_URL = API_BASE_URL.replace(/^http/, "ws") + "/ws";

let stompClient = null;
let rideCallback = null;

export function connectRideSocket(onRideReceived) {

    // Keep the latest callback for incoming notifications.
    if (typeof onRideReceived === "function") {
        rideCallback = onRideReceived;
    }

    // Avoid creating duplicate WebSocket connections.
    if (stompClient && stompClient.active) {
        return stompClient;
    }

    stompClient = new Client({
        brokerURL: WS_URL,
        reconnectDelay: 5000,
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,

        onConnect: () => {
            console.log("RADER WebSocket Connected");

            stompClient.subscribe(
                "/user/queue/rides",
                (message) => {
                    try {
                        const notification = JSON.parse(message.body);

                        console.log(
                            "Ride notification received:",
                            notification
                        );

                        if (typeof rideCallback === "function") {
                            rideCallback(notification);
                        }

                    } catch (error) {
                        console.error(
                            "Ride notification parsing error:",
                            error
                        );
                    }
                }
            );
        },

        onStompError: (frame) => {
            console.error(
                "STOMP error:",
                frame.headers.message || "Unknown STOMP error"
            );
        },

        onWebSocketError: (error) => {
            console.error("WebSocket error:", error);
        },

        onDisconnect: () => {
            console.log("RADER WebSocket Disconnected");
        }
    });

    stompClient.activate();

    return stompClient;
}

export function disconnectRideSocket() {

    if (stompClient) {
        const clientToDisconnect = stompClient;

        stompClient = null;
        rideCallback = null;

        clientToDisconnect.deactivate();

        console.log("RADER WebSocket Disconnected");
    }
}
