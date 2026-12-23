import { API_BASE_URL } from "../services/api.js";

import { useState } from "react";
import "./DocumentUpload.css";

export default function DocumentUpload() {

    const [documents, setDocuments] = useState({
        rc: null,
        licence: null,
        insurance: null,
        profile: null,
        bike: null
    });

    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);

    const uploadFields = [
        {
            label: "Bike RC",
            field: "rc",
            accept: ".pdf,.jpg,.jpeg,.png"
        },
        {
            label: "Driving Licence",
            field: "licence",
            accept: ".pdf,.jpg,.jpeg,.png"
        },
        {
            label: "Bike Insurance",
            field: "insurance",
            accept: ".pdf,.jpg,.jpeg,.png"
        },
        {
            label: "Captain Profile Photo",
            field: "profile",
            accept: ".jpg,.jpeg,.png"
        },
        {
            label: "Bike Photo",
            field: "bike",
            accept: ".jpg,.jpeg,.png"
        }
    ];

    const handleFileChange = (event, field) => {

        const file = event.target.files[0];

        if (!file) return;

        const isValidSize = file.size <= 5 * 1024 * 1024;

        if (!isValidSize) {
            setErrors(prev => ({
                ...prev,
                [field]: "File size must be below 5 MB."
            }));

            event.target.value = "";
            return;
        }

        const allowedTypes =
            field === "profile" || field === "bike"
                ? ["image/jpeg", "image/png"]
                : ["image/jpeg", "image/png", "application/pdf"];

        if (!allowedTypes.includes(file.type)) {
            setErrors(prev => ({
                ...prev,
                [field]: "Invalid file format."
            }));

            event.target.value = "";
            return;
        }

        setDocuments(prev => ({
            ...prev,
            [field]: file
        }));

        setErrors(prev => ({
            ...prev,
            [field]: ""
        }));
    };

    const handleRemove = (field) => {

        setDocuments(prev => ({
            ...prev,
            [field]: null
        }));

        setErrors(prev => ({
            ...prev,
            [field]: ""
        }));
    };

    const handleSubmit = async (event) => {

        event.preventDefault();

        const allUploaded = Object.values(documents).every(
            file => file !== null
        );

        if (!allUploaded) {
            alert("Please upload all required documents.");
            return;
        }

        const userId = sessionStorage.getItem("userId");

        if (!userId) {
            alert("Captain ID not found. Please login again.");
            return;
        }

        const formData = new FormData();

        formData.append("userId", userId);
        formData.append("rc", documents.rc);
        formData.append("licence", documents.licence);
        formData.append("insurance", documents.insurance);
        formData.append("profile", documents.profile);
        formData.append("bike", documents.bike);

        try {

            setLoading(true);

            const response = await fetch(
                `${API_BASE_URL}/api/documents/upload`,
                {
                    method: "POST",
                    credentials: "include",
                    body: formData
                }
            );

            const result = await response.json();

            if (!response.ok) {
                alert(result.error || "Document upload failed!");
                return;
            }

            sessionStorage.setItem(
                "verificationStatus",
                "PENDING"
            );

            alert("Documents submitted successfully!");

            window.location.href = "/verification";

        } catch (error) {

            console.error("Document Upload Error:", error);

            alert("Server connection failed!");

        } finally {

            setLoading(false);

        }
    };

    return (
        <div className="document-container">

            <div className="document-card">

                <h1 className="document-logo">RΛDER</h1>

                <h2>Document Verification</h2>

                <p className="document-subtitle">
                    Upload your documents to become a RADER Captain.
                </p>

                <form onSubmit={handleSubmit}>

                    {uploadFields.map(item => (

                        <div className="upload-group" key={item.field}>

                            <label>{item.label}</label>

                            <input
                                type="file"
                                accept={item.accept}
                                onChange={(e) =>
                                    handleFileChange(e, item.field)
                                }
                                disabled={loading}
                            />

                            {documents[item.field] && (
                                <div className="file-success">

                                    <span>
                                        ✓ {documents[item.field].name}
                                    </span>

                                    <button
                                        type="button"
                                        onClick={() => handleRemove(item.field)}
                                        className="remove-button"
                                        disabled={loading}
                                    >
                                        Remove
                                    </button>

                                </div>
                            )}

                            {errors[item.field] && (
                                <p className="file-error">
                                    {errors[item.field]}
                                </p>
                            )}

                            <small>Maximum file size: 5 MB</small>

                        </div>

                    ))}

                    <button
                        type="submit"
                        className="document-button"
                        disabled={loading}
                    >
                        {loading ? "Uploading..." : "Submit Documents"}
                    </button>

                </form>

            </div>

        </div>
    );
}
