
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

function Login() {
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()
    setMessage('')

    if (!identifier.trim() || !password) {
      setMessage('Please enter mobile number/email and password.')
      return
    }

    setLoading(true)

    try {
      const isEmail = identifier.includes('@')

      const response = await fetch(
        `${API_BASE_URL}/api/users/customer/login`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({
            ...(isEmail
              ? { email: identifier.trim() }
              : { mobileNumber: identifier.trim() }),
            password
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Login failed!')
      }

      sessionStorage.setItem('customerId', data.id)
      sessionStorage.setItem('customerName', data.fullName)
      sessionStorage.setItem('customerRole', data.role)

      navigate('/')
    } catch (error) {
      setMessage(error.message || 'Unable to connect to server.')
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

        <h2>Welcome Back!</h2>

        <p className="auth-subtitle">
          Login to continue your journey.
        </p>

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>Mobile Number / Email</label>
            <input
              type="text"
              placeholder="Enter your mobile number or email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="forgot-password">
            <Link to="/customer-forgot-password">
              Forgot Password?
            </Link>
          </div>

          {message && (
            <p style={{ color: 'red', marginBottom: '12px' }}>
              {message}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account?{' '}
          <Link to="/register">Create Account</Link>
        </p>

        <Link to="/" className="back-home">
          ← Back to Home
        </Link>

      </div>
    </div>
  )
}

export default Login
