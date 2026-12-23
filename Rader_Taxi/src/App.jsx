
import Login from "./components/Login.jsx";
import SignUp from "./components/SignUp.jsx";
import DocumentUpload from "./components/DocumentUpload.jsx";
import Home from "./components/Home.jsx";
import Verification from "./components/Verification.jsx";
import AdminLogin from "./components/AdminLogin.jsx";
import AdminDashboard from "./components/AdminDashboard.jsx";
import Profile from "./components/Profile.jsx";
import Help from "./components/Help.jsx";
import Earnings from "./components/Earnings.jsx";
import Notifications from "./components/Notifications.jsx";
import Goto from "./components/Goto.jsx";

import { DutyProvider } from "./DutyContext.jsx";

function AppContent() {
    const path = window.location.pathname;

    if (path === "/signup") return <SignUp />;
    if (path === "/documents") return <DocumentUpload />;
    if (path === "/home") return <Home />;
    if (path === "/login") return <Login />;
    if (path === "/verification") return <Verification />;
    if (path === "/profile") return <Profile />;
    if (path === "/admin") return <AdminLogin />;
    if (path === "/admin/dashboard") return <AdminDashboard />;
    if (path === "/help") return <Help />;
    if (path === "/earnings") return <Earnings />;
    if (path === "/notifications") return <Notifications />;
    if (path === "/goto") return <Goto />;

    return <Login />;
}

function App() {
    return (
        <DutyProvider>
            <AppContent />
        </DutyProvider>
    );
}

export default App;
