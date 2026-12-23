import "./Profile.css";

export default function Profile() {
    const captainName =
        sessionStorage.getItem("userName") || "Captain";

    return (
        <div className="profile-page">
            <h1>My Profile</h1>

            <div className="profile-card">
                <div className="profile-avatar">👤</div>

                <h2>{captainName}</h2>
                <p>RADER Captain</p>

                <button onClick={() => window.location.href = "/home"}>
                    Back to Home
                </button>
            </div>
        </div>
    );
}