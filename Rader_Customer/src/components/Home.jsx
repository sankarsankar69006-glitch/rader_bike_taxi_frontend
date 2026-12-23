
import { Link, useNavigate } from 'react-router-dom'

function Home() {
  const navigate = useNavigate()

  const customerName = sessionStorage.getItem('customerName') || ''

  const handleLogout = async () => {
    const confirmLogout = window.confirm(
      'Are you sure you want to logout?'
    )

    if (!confirmLogout) return

    try {
      const API_BASE_URL = (
        import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'
      ).replace(/\/$/, '')

      const response = await fetch(
        `${API_BASE_URL}/api/users/logout`,
        {
          method: 'POST',
          credentials: 'include'
        }
      )

      if (!response.ok) {
        console.error('Logout API failed:', response.status)
      }
    } catch (error) {
      console.error('Logout error:', error)
    }

    sessionStorage.removeItem('customerId')
    sessionStorage.removeItem('customerName')
    sessionStorage.removeItem('customerRole')

    navigate('/login', { replace: true })
  }

  return (
    <div className="customer-app">

      {/* HEADER */}
      <header className="customer-header">

        <div className="brand">
          RΛDER<span> CUSTOMER</span>
        </div>

        <nav>
          <a href="#home">Home</a>
          <a href="#features">About</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className="header-actions">
          {customerName ? (
            <>
              <span className="customer-welcome">
                Welcome, {customerName}!
              </span>

              <button
                type="button"
                className="login-btn"
                onClick={handleLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-btn">
                Login
              </Link>

              <Link to="/register" className="signup-btn">
                Sign Up
              </Link>
            </>
          )}
        </div>

      </header>

      {/* HERO SECTION */}
      <main>

        <section className="hero-section" id="home">

          <div className="hero-content">

            <span className="hero-tag">
              WELCOME TO RΛDER
            </span>

            <h1>
              Your Ride.<br />
              Your Journey.<br />
              <span>Your RΛDER.</span>
            </h1>

            <p>
              Book your ride easily, travel comfortably
              and reach your destination safely.
            </p>

            <div className="hero-actions">

              {customerName ? (
                <Link to="/book-ride" className="primary-btn">
                  Book Your Ride
                </Link>
              ) : (
                <Link to="/register" className="primary-btn">
                  Get Started
                </Link>
              )}

              <a href="#features" className="secondary-btn">
                Learn More
              </a>

            </div>

          </div>

          <div className="hero-visual">

            <div className="ride-card">

              <div className="ride-icon">🏍️</div>

              <h2>Ride with RΛDER</h2>

              <p>Your journey starts here.</p>

              <div className="ride-line"></div>

              <div className="ride-status">
                <span></span>
                Ready for your next ride
              </div>

            </div>

          </div>

        </section>

        {/* FEATURES */}
        <section className="features-section" id="features">

          <h2>Why Choose RΛDER?</h2>

          <p className="section-description">
            A simple and convenient way to travel.
          </p>

          <div className="features-grid">

            <div className="feature-card">
              <div className="feature-icon">📍</div>
              <h3>Easy Booking</h3>
              <p>
                Book your ride with just a few simple steps.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">🛡️</div>
              <h3>Safe Travel</h3>
              <p>
                Travel with verified RΛDER captains.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">💳</div>
              <h3>Easy Payments</h3>
              <p>
                Convenient payment experience for every ride.
              </p>
            </div>

          </div>

        </section>

      </main>

      {/* FOOTER */}
      <footer className="customer-footer" id="contact">

        <div className="brand">RΛDER</div>

        <p>Travel better. Travel with RΛDER.</p>

        <small>
          © 2026 RΛDER. All rights reserved.
        </small>

      </footer>

    </div>
  )
}

export default Home
