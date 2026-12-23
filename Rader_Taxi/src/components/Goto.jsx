
import { useEffect, useState } from "react";
import { API_BASE_URL } from "../services/api.js";
import "./Goto.css";

export default function Goto() {
    const [destinations, setDestinations] = useState([]);
    const [showAdd, setShowAdd] = useState(false);
    const [search, setSearch] = useState("");
    const [results, setResults] = useState([]);
    const [selected, setSelected] = useState(null);
    const [loading, setLoading] = useState(false);
    const [searching, setSearching] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const activeCount = destinations.filter(d => d.active).length;

    const loadDestinations = async () => {
        try {
            const response = await fetch(
                `${API_BASE_URL}/api/captain/goto/destinations`,
                { credentials: "include" }
            );

            if (!response.ok) {
                throw new Error("Unable to load GOTO areas.");
            }

            const data = await response.json();
            setDestinations(data);
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => {
        loadDestinations();
    }, []);

    // Search locations automatically in English
    useEffect(() => {
        if (search.trim().length < 2 || selected) {
            setResults([]);
            return;
        }

        const timer = setTimeout(async () => {
            try {
                setSearching(true);

                const url =
                    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=en&q=${encodeURIComponent(search)}`;

                const response = await fetch(url);

                if (!response.ok) {
                    throw new Error("Location search failed.");
                }

                const data = await response.json();
                setResults(data);

            } catch (err) {
                setError(err.message);
            } finally {
                setSearching(false);
            }
        }, 500);

        return () => clearTimeout(timer);
    }, [search, selected]);

    const chooseLocation = (place) => {
        setSelected({
            destinationName:
                place.name || place.display_name.split(",")[0],
            address: place.display_name,
            latitude: Number(place.lat),
            longitude: Number(place.lon)
        });

        setSearch(place.name || place.display_name.split(",")[0]);
        setResults([]);
        setError("");
    };

    const addLocation = async () => {
        if (!selected) {
            setError("Please select a location first.");
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/captain/goto/destinations`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(selected)
                }
            );

            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || "Unable to add location.");
            }

            setSelected(null);
            setSearch("");
            setResults([]);
            setShowAdd(false);

            await loadDestinations();

            setMessage("New area added successfully.");

        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const toggleLocation = async (destination) => {
        setError("");
        setMessage("");

        if (!destination.active && activeCount >= 3) {
            window.alert("Only 3 areas are allowed ON in GOTO.");
            return;
        }

        const action = destination.active
            ? "deactivate"
            : "activate";

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/captain/goto/destinations/${destination.id}/${action}`,
                {
                    method: "PUT",
                    credentials: "include"
                }
            );

            if (!response.ok) {
                const text = await response.text();
                throw new Error(text || "Unable to update GOTO status.");
            }

            await loadDestinations();

        } catch (err) {
            setError(err.message);
        }
    };

    const deleteLocation = async (id) => {
        if (!window.confirm("Delete this area?")) return;

        try {
            const response = await fetch(
                `${API_BASE_URL}/api/captain/goto/destinations/${id}`,
                {
                    method: "DELETE",
                    credentials: "include"
                }
            );

            if (!response.ok) {
                throw new Error("Unable to delete area.");
            }

            await loadDestinations();
            setMessage("Area deleted successfully.");

        } catch (err) {
            setError(err.message);
        }
    };

    const styles = {
        page: {
            width: "100%",
            minHeight: "100vh",
            margin: "0",
            padding: "0",
            boxSizing: "border-box"
        },

        content: {
            width: "100%",
            padding: "20px",
            boxSizing: "border-box"
        },

        heading: {
            fontSize: "21px",
            fontWeight: "700",
            marginBottom: "6px"
        },

        subheading: {
            color: "#777",
            fontSize: "13px",
            marginBottom: "18px"
        },

        addButton: {
            width: "100%",
            padding: "13px",
            border: "1px dashed #075b78",
            borderRadius: "10px",
            background: "#f2f9fb",
            color: "#075b78",
            fontWeight: "600",
            cursor: "pointer",
            marginBottom: "18px"
        },

        card: {
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            padding: "8px 12px",
            border: "1px solid #e3e3e3",
            borderRadius: "8px",
            marginBottom: "7px",
            background: "#fff",
            minHeight: "48px",
            boxSizing: "border-box"
        },

        areaName: {
            fontSize: "14px",
            fontWeight: "600"
        },

        status: {
            fontSize: "11px",
            color: "#888",
            marginTop: "4px"
        },

        toggle: {
            minWidth: "55px",
            padding: "6px 10px",
            border: "none",
            borderRadius: "20px",
            fontSize: "12px",
            fontWeight: "700",
            cursor: "pointer",
            color: "#fff"
        },

        input: {
            width: "100%",
            padding: "12px",
            border: "1px solid #ccc",
            borderRadius: "8px",
            boxSizing: "border-box",
            fontSize: "14px"
        },

        result: {
            display: "block",
            width: "100%",
            textAlign: "left",
            padding: "11px",
            border: "1px solid #eee",
            background: "#fff",
            cursor: "pointer"
        },

        addConfirm: {
            width: "100%",
            padding: "12px",
            border: "none",
            borderRadius: "8px",
            background: "#075b78",
            color: "#fff",
            fontWeight: "600",
            marginTop: "10px",
            cursor: "pointer"
        },

        delete: {
            border: "none",
            background: "transparent",
            color: "#d33",
            cursor: "pointer",
            fontSize: "12px",
            padding: "3px 0",
            marginTop: "3px"
        }
    };

    return (
        <div className="goto-page" style={styles.page}>

            <header className="goto-header">
    <button
        onClick={() => window.location.href = "/home"}
        style={{
            border: "1px solid white",
            borderRadius: "6px",
            padding: "7px 16px",
            background: "transparent",
            color: "white",
            fontSize: "14px",
            cursor: "pointer"
        }}
    >
        Home
    </button>

    <h2>RΛDER GOTO</h2>
</header>

            <main style={styles.content}>

                <h3 style={styles.heading}>My GOTO Areas</h3>

                <p style={styles.subheading}>
                    Select up to 3 areas to receive matching rides.
                </p>

                <div style={{ marginBottom: "15px" }}>
                    <strong>Active Areas: {activeCount} / 3</strong>
                </div>

                <button
                    style={styles.addButton}
                    onClick={() => {
                        setShowAdd(!showAdd);
                        setSearch("");
                        setSelected(null);
                        setResults([]);
                        setError("");
                        setMessage("");
                    }}
                >
                    + Add New Areas
                </button>

                {showAdd && (
                    <div style={{ marginBottom: "20px" }}>

                        <input
                            style={styles.input}
                            type="text"
                            placeholder="Search location..."
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setSelected(null);
                                setError("");
                            }}
                        />

                        {searching && (
                            <p style={styles.status}>Searching...</p>
                        )}

                        {results.map((place) => (
                            <button
                                key={place.place_id}
                                style={styles.result}
                                onClick={() => chooseLocation(place)}
                            >
                                <strong>
                                    {place.name || place.display_name.split(",")[0]}
                                </strong>

                                <div style={styles.status}>
                                    {place.display_name}
                                </div>
                            </button>
                        ))}

                        {selected && (
                            <div style={styles.card}>
                                <div>
                                    <strong>{selected.destinationName}</strong>
                                    <div style={styles.status}>
                                        Location selected
                                    </div>
                                </div>
                            </div>
                        )}

                        {selected && (
                            <button
                                style={styles.addConfirm}
                                onClick={addLocation}
                                disabled={loading}
                            >
                                {loading ? "Adding..." : "Add Area"}
                            </button>
                        )}
                    </div>
                )}

                {error && (
                    <p style={{ color: "#d32f2f", fontSize: "13px" }}>
                        {error}
                    </p>
                )}

                {message && (
                    <p style={{ color: "green", fontSize: "13px" }}>
                        {message}
                    </p>
                )}

                <div>
                    {destinations.length === 0 ? (
                        <p style={{ color: "#777", fontSize: "14px" }}>
                            No areas added yet. Click Add New Areas to begin.
                        </p>
                    ) : (
                        destinations.map((destination) => (
                            <div
                                key={destination.id}
                                style={styles.card}
                            >
                                <div style={{ flex: 1 }}>
                                    <div style={styles.areaName}>
                                        {destination.destinationName}
                                    </div>

                                    <div
                                        style={{
                                            ...styles.status,
                                            color: destination.active
                                                ? "#168443"
                                                : "#888"
                                        }}
                                    >
                                        {destination.active ? "GOTO ON" : "GOTO OFF"}
                                    </div>

                                    <button
                                        style={styles.delete}
                                        onClick={() => deleteLocation(destination.id)}
                                    >
                                        Delete
                                    </button>
                                </div>

                                <button
                                    style={{
                                        ...styles.toggle,
                                        background: destination.active
                                            ? "#168443"
                                            : "#888"
                                    }}
                                    onClick={() => toggleLocation(destination)}
                                >
                                    {destination.active ? "ON" : "OFF"}
                                </button>
                            </div>
                        ))
                    )}
                </div>

            </main>
        </div>
    );
}
