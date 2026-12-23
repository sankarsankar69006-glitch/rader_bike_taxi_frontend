
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

const MSG91_WIDGET_ID = '366c6e6e4472333639313335'

// Keep your existing MSG91 Widget TokenAuth here.
// Never use your backend MSG91 AuthKey here.
const MSG91_TOKEN_AUTH = import.meta.env.VITE_MSG91_TOKEN_AUTH

function Register() {
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    fullName: '',
    mobileNumber: '',
    email: '',
    password: '',
    confirmPassword: '',
    gender: '',
    emergencyContact: ''
  })

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [otpStep, setOtpStep] = useState(false)
  const [otp, setOtp] = useState('')
  const [requestId, setRequestId] = useState('')
  const [widgetReady, setWidgetReady] = useState(false)

  // Load MSG91 SDK
  useEffect(() => {
    let active = true

    const configuration = {
      widgetId: MSG91_WIDGET_ID,
      tokenAuth: MSG91_TOKEN_AUTH,
      exposeMethods: true,

      success: () => {},

      failure: () => {
        if (active) {
          setError('MSG91 verification failed. Please try again.')
        }
      }
    }

    const initializeWidget = () => {
      if (typeof window.initSendOTP === 'function') {
        window.initSendOTP(configuration)

        if (active) {
          setWidgetReady(true)
        }
      }
    }

    const script = document.createElement('script')
    script.src = 'https://verify.msg91.com/otp-provider.js'
    script.async = true
    script.onload = initializeWidget
    script.onerror = () => {
      if (active) {
        setError('Unable to load MSG91 OTP service.')
      }
    }

    document.head.appendChild(script)

    return () => {
      active = false
      script.onload = null
      script.onerror = null
      script.remove()
    }
  }, [])

  const handleChange = (e) => {
    const { name, value } = e.target

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }))
  }

  // Send OTP through MSG91
  const sendCustomerOtp = () => {
    return new Promise((resolve, reject) => {
      if (typeof window.sendOtp !== 'function') {
        reject(new Error('MSG91 OTP service is not ready. Please refresh.'))
        return
      }

      const identifier = `91${formData.mobileNumber.trim()}`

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

  // Validate and send OTP only.
  // No customer is saved in the database here.
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!widgetReady) {
      setError('MSG91 is still loading. Please try again.')
      return
    }

    if (!MSG91_TOKEN_AUTH || MSG91_TOKEN_AUTH === 'PASTE_YOUR_MSG91_WIDGET_TOKEN_HERE') {
      setError('Please configure your MSG91 Widget TokenAuth first.')
      return
    }

    if (!formData.fullName.trim()) {
      setError('Please enter your full name.')
      return
    }

    if (!/^\d{10}$/.test(formData.mobileNumber)) {
      setError('Please enter a valid 10-digit mobile number.')
      return
    }

    if (!formData.email.trim()) {
      setError('Please enter your email address.')
      return
    }

    if (
      formData.emergencyContact.trim() !== '' &&
      !/^\d{10}$/.test(formData.emergencyContact)
    ) {
      setError('Please enter a valid 10-digit emergency contact.')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match!')
      return
    }

    if (formData.password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }

    if (!formData.gender) {
      setError('Please select your gender.')
      return
    }

    setLoading(true)

    try {
      // Send OTP first. Do not call signup API here.
      await sendCustomerOtp()

      setOtp('')
      setOtpStep(true)
      setError('')

    } catch (err) {
      setError(err.message || 'Unable to send OTP.')
    } finally {
      setLoading(false)
    }
  }

  // Verify OTP, then register customer in backend.
  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    setError('')

    if (!/^\d{6}$/.test(otp)) {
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
      // Step 1: Verify OTP with MSG91
      const accessToken = await new Promise((resolve, reject) => {
        window.verifyOtp(
          otp,

          (data) => {
            const token =
              typeof data === 'string'
                ? data
                : data?.message ||
                  data?.accessToken ||
                  data?.access_token

            if (!token) {
              reject(new Error('MSG91 did not return an access token.'))
              return
            }

            resolve(token)
          },

          (err) => {
            reject(
              new Error(
                err?.message || 'Invalid or expired OTP. Please try again.'
              )
            )
          },

          requestId
        )
      })

      // Step 2: Send complete registration details to backend.
      // Backend verifies MSG91 token and saves customer only after success.
      const verificationResponse = await fetch(
        `${API_BASE_URL}/api/users/customer/verify-mobile`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({
            accessToken,
            fullName: formData.fullName.trim(),
            mobileNumber: formData.mobileNumber.trim(),
            email: formData.email.trim(),
            password: formData.password,
            gender: formData.gender,
            emergencyContact:
              formData.emergencyContact.trim() || null
          })
        }
      )

      const verificationData = await verificationResponse.json()

      if (!verificationResponse.ok) {
        throw new Error(
          verificationData.message || 'Mobile verification failed!'
        )
      }

      // Step 3: Login after successful registration
      const loginResponse = await fetch(
        `${API_BASE_URL}/api/users/customer/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({
            mobileNumber: formData.mobileNumber.trim(),
            password: formData.password
          })
        }
      )

      const loginData = await loginResponse.json()

      if (!loginResponse.ok) {
        throw new Error(
          loginData.message || 'Registration successful, but login failed.'
        )
      }

      // Step 4: Store customer session
      sessionStorage.setItem('customerId', loginData.id)
      sessionStorage.setItem('customerName', loginData.fullName)
      sessionStorage.setItem('customerRole', loginData.role)

      alert('Registration successful')

      navigate('/', { replace: true })

    } catch (err) {
      setError(err.message || 'Unable to verify OTP.')
    } finally {
      setLoading(false)
    }
  }

  // Resend OTP
  const handleResendOtp = async () => {
    setError('')
    setLoading(true)

    try {
      setRequestId('')
      await sendCustomerOtp()
      setOtp('')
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

        <h2>
          {otpStep ? 'Verify Mobile Number' : 'Create Account'}
        </h2>

        <p className="auth-subtitle">
          {otpStep
            ? `Enter the OTP sent to +91 ${formData.mobileNumber}`
            : 'Register with RΛDER and start your journey.'}
        </p>

        {error && (
          <p style={{ color: '#d93025', marginBottom: '15px' }}>
            {error}
          </p>
        )}

        {!otpStep ? (
          <form onSubmit={handleSubmit}>

            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                name="fullName"
                placeholder="Enter your full name"
                value={formData.fullName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Mobile Number</label>
              <input
                type="tel"
                name="mobileNumber"
                placeholder="Enter your mobile number"
                value={formData.mobileNumber}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 10)

                  setFormData((prev) => ({
                    ...prev,
                    mobileNumber: value
                  }))
                }}
                maxLength="10"
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                placeholder="Enter your email address"
                value={formData.email}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Gender</label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                required
              >
                <option value="">Select Gender</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
                <option value="PREFER_NOT_TO_SAY">
                  Prefer not to say
                </option>
              </select>
            </div>

            <div className="form-group">
              <label>Emergency Contact (Optional)</label>
              <input
                type="tel"
                name="emergencyContact"
                placeholder="Enter emergency contact number"
                value={formData.emergencyContact}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 10)

                  setFormData((prev) => ({
                    ...prev,
                    emergencyContact: value
                  }))
                }}
                maxLength="10"
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                name="password"
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Confirm Password</label>
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={loading || !widgetReady}
            >
              {loading
                ? 'Sending OTP...'
                : !widgetReady
                  ? 'Loading OTP Service...'
                  : 'Send OTP'}
            </button>

          </form>
        ) : (
          <form onSubmit={handleVerifyOtp}>

            <div className="form-group">
              <label>Enter 6-Digit OTP</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Enter OTP"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                }}
                maxLength="6"
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>

            <button
              type="button"
              className="auth-submit"
              style={{
                marginTop: '10px',
                background: '#666'
              }}
              disabled={loading}
              onClick={handleResendOtp}
            >
              Resend OTP
            </button>

          </form>
        )}

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to="/login">Login</Link>
        </p>

        <Link to="/" className="back-home">
          ← Back to Home
        </Link>

      </div>
    </div>
  )
}

export default Register
