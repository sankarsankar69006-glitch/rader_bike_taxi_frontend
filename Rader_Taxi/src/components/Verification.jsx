import { useEffect, useState } from "react";
import { API_BASE_URL } from "../services/api.js";
import "./Verification.css";

export default function Verification() {
 const [status,setStatus]=useState("PENDING"); const [reason,setReason]=useState(sessionStorage.getItem("rejectionReason")||""); const [error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  const check=async()=>{
   try{const r=await fetch(`${API_BASE_URL}/api/captain/verification`,{credentials:"include"});
    if(r.status===401){setError("Your session expired. Please login again to check your verification status.");return;}
    if (!r.ok) {
  const message = await r.text();
  throw new Error(`Verification failed (${r.status}): ${message}`);
}
    const data=await r.json(); if(!active)return; setStatus(data.status); setReason(data.rejectionReason||"");
    if(data.status==="APPROVED"){sessionStorage.setItem("verificationStatus","APPROVED");sessionStorage.removeItem("rejectionReason");window.location.replace("/home");}
   }catch(e){if(active)setError(e.message);}
  };
  check(); const timer=window.setInterval(check,5000); return()=>{active=false;window.clearInterval(timer);};
 },[]);
 const rejected=status==="REJECTED";
 return <div className="verification-container"><div className="verification-card">
  <h1 className="verification-logo">RΛDER</h1><h2>Captain Verification</h2>
  <p className="verification-description">Your application status updates automatically.</p>
  <div className="verification-steps">
   <div className="verification-step"><div className="step-icon completed">✓</div><div className="step-content"><h3>Documents Submitted</h3><p>Your documents were submitted successfully.</p></div><span className="step-status approved">Completed</span></div>
   <div className="verification-line"></div>
   <div className="verification-step"><div className={`step-icon ${status==="APPROVED"?"completed":rejected?"locked":"pending"}`}>{status==="APPROVED"?"✓":rejected?"!":"◷"}</div><div className="step-content"><h3>Admin Verification</h3><p>{status==="APPROVED"?"Your documents have been verified.":rejected?"Your application needs correction.":"Waiting for admin approval. This page checks automatically."}</p></div><span className={`step-status ${status==="APPROVED"?"approved":"waiting"}`}>{status}</span></div>
  </div>
  {rejected&&<div className="verification-message"><h3>Application needs correction</h3><p>{reason||"Please contact RADER support."}</p><a href="/documents">Upload corrected documents</a></div>}
  {!rejected&&<div className="verification-message"><h3>Under review</h3><p>Keep this page open. Once admin approves your documents, you will be redirected to your captain home page automatically.</p></div>}
  {error&&<p className="file-error">{error}</p>}
  <button className="continue-button" onClick={()=>window.location.href="/login"}>Back to Login</button>
 </div></div>;
}
