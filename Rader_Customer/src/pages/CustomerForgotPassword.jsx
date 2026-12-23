
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')
const MSG91_WIDGET_ID = '366c6e6e4472333639313335'
const MSG91_TOKEN_AUTH = import.meta.env.VITE_MSG91_TOKEN_AUTH

function CustomerForgotPassword() {
  const navigate = useNavigate()

  const [mobileNumber, setMobileNumber] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [step, setStep] = useState(1)
  const [requestId, setRequestId] = useState('')
  const [accessToken, setAccessToken] = useState('')

  const [widgetReady, setWidgetReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // Load MSG91 OTP SDK
  useEffect(() => {
    let active = true

    if (!MSG91_TOKEN_AUTH) {
  console.error('MSG91 Widget Token is not configured.')
  return
}

    const initializeWidget = () => {
      if (typeof window.initSendOTP !== 'function') return

      window.initSendOTP({
        widgetId: MSG91_WIDGET_ID,
        tokenAuth: MSG91_TOKEN_AUTH,
        exposeMethods: true,

        success: () => {},

        failure: () => {
          if (active) {
            setError('MSG91 verification failed. Please try again.')
          }
        }
      })

      if (active) {
        setWidgetReady(true)
      }
    }

    if (typeof window.initSendOTP === 'function') {
      initializeWidget()
      return () => {
        active = false
      }
    }

    const existingScript = document.getElementById('msg91-otp-script')

    if (existingScript) {
      existingScript.addEventListener('load', initializeWidget)

      return () => {
        active = false
        existingScript.removeEventListener('load', initializeWidget)
      }
    }

    const script = document.createElement('script')
    script.id = 'msg91-otp-script'
    script.src = 'https://verify.msg91.com/otp-provider.js'
    script.async = true

    script.onload = initializeWidget

    script.onerror = () => {
  console.error('Unable to load MSG91 OTP service.')
}

    document.head.appendChild(script)

    return () => {
      active = false
      script.onload = null
      script.onerror = null
    }
  }, [])

  // Send OTP
  const sendCustomerOtp = () => {
    return new Promise((resolve, reject) => {
      if (typeof window.sendOtp !== 'function') {
        reject(new Error('MSG91 OTP service is not ready.'))
        return
      }

      const identifier = `91${mobileNumber.trim()}`

      window.sendOtp(
        identifier,

        (data) => {
          const reqId =
            data?.message ||
            data?.reqId ||
            data?.requestId

          if (reqId) {
            setRequestId(String(reqId))
          }

          resolve(data)
        },

        (err) => {
          reject(
            new Error(
              err?.message || 'Unable to send OTP. Please try again.'
            )
          )
        }
      )
    })
  }

  // Step 1: Send OTP
  const handleSendOtp = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')

    if (!widgetReady) {
      setError('MSG91 is still loading. Please try again.')
      return
    }

    if (!/^\d{10}$/.test(mobileNumber.trim())) {
      setError('Please enter a valid 10-digit mobile number.')
      return
    }

    setLoading(true)

    try {
      setRequestId('')
      setAccessToken('')

      await sendCustomerOtp()

      setOtp('')
      setStep(2)
      setMessage('OTP sent successfully to your mobile number.')
    } catch (err) {
      setError(err.message || 'Unable to send OTP.')
    } finally {
      setLoading(false)
    }
  }

  // Step 2: Verify OTP with MSG91
  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter a valid 6-digit OTP.')
      return
    }

    if (!requestId) {
      setError('OTP request ID is missing. Please resend OTP.')
      return
    }

    if (typeof window.verifyOtp !== 'function') {
      setError('MSG91 verification service is not ready.')
      return
    }

    setLoading(true)

    try {
      const token = await new Promise((resolve, reject) => {
        window.verifyOtp(
          otp.trim(),

          (data) => {
            const receivedToken =
              typeof data === 'string'
                ? data
                : data?.message ||
                  data?.accessToken ||
                  data?.access_token

            if (!receivedToken) {
              reject(
                new Error('MSG91 did not return an access token.')
              )
              return
            }

            resolve(receivedToken)
          },

          (err) => {
            reject(
              new Error(
                err?.message || 'Invalid or expired OTP.'
              )
            )
          },

          requestId
        )
      })

      setAccessToken(token)
      setStep(3)
      setMessage('Mobile number verified successfully.')
    } catch (err) {
      setError(err.message || 'OTP verification failed.')
    } finally {
      setLoading(false)
    }
  }

  // Step 3: Reset password
  const handleResetPassword = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')

    if (newPassword.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match!')
      return
    }

    if (!accessToken) {
      setError('Please verify your OTP first.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/users/customer/forgot-password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({
            accessToken,
            mobileNumber: mobileNumber.trim(),
            newPassword
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Unable to reset password.'
        )
      }

      alert('Password reset successful! Please login.')

      navigate('/login', { replace: true })

    } catch (err) {
      setError(err.message || 'Password reset failed.')
    } finally {
      setLoading(false)
    }
  }

  // Resend OTP
  const handleResendOtp = async () => {
    setError('')
    setMessage('')
    setLoading(true)

    try {
      setRequestId('')
      setOtp('')
      await sendCustomerOtp()
      setMessage('A new OTP has been sent.')
    } catch (err) {
      setError(err.message || 'Unable to resend OTP.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">

        <Link to="/" className="auth-brand">
          RΛDER
        </Link>

        <h2>Forgot Password?</h2>

        <p className="auth-subtitle">
          {step === 1 && 'Enter your registered mobile number.'}
          {step === 2 && 'Enter the 6-digit OTP sent to your mobile.'}
          {step === 3 && 'Create your new password.'}
        </p>

        {error && (
          <p className="error-message">{error}</p>
        )}

        {message && (
          <p className="success-message">{message}</p>
        )}

        {step === 1 && (
          <form onSubmit={handleSendOtp}>

            <label>Registered Mobile Number</label>

            <input
              type="tel"
              value={mobileNumber}
              onChange={(e) =>
                setMobileNumber(
                  e.target.value.replace(/\D/g, '').slice(0, 10)
                )
              }
              placeholder="Enter 10-digit mobile number"
              maxLength="10"
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>

          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp}>

            <label>Enter OTP</label>

            <input
              type="text"
              value={otp}
              onChange={(e) =>
                setOtp(
                  e.target.value.replace(/\D/g, '').slice(0, 6)
                )
              }
              placeholder="Enter 6-digit OTP"
              maxLength="6"
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={loading}
            >
              Resend OTP
            </button>

            <button
              type="button"
              onClick={() => {
                setStep(1)
                setOtp('')
                setError('')
                setMessage('')
              }}
              disabled={loading}
            >
              Change Mobile Number
            </button>

          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword}>

            <label>New Password</label>

            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              minLength="8"
              required
            />

            <label>Confirm New Password</label>

            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              minLength="8"
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? 'Updating Password...' : 'Reset Password'}
            </button>

          </form>
        )}

        <p className="auth-footer">
          Remember your password? <Link to="/login">Login</Link>
        </p>

      </div>
    </div>
  )
}

export default CustomerForgotPassword
