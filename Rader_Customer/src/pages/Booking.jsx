
import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Marker,
  useMap,
  useMapEvents
} from 'react-leaflet'

import { divIcon } from 'leaflet'

import 'leaflet/dist/leaflet.css'
import '../App.css'

const DEFAULT_CENTER = [12.9214, 80.1913]
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

const destinationIcon = divIcon({
  className: '',
  html: `<div style="width:22px;height:22px;background:#e14b4b;border:4px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11]
})

function MapClickHandler({ activePoint, onLocationSelect }) {
  useMapEvents({
    click(event) {
      onLocationSelect(activePoint, [
        event.latlng.lat,
        event.latlng.lng
      ])
    }
  })

  return null
}

function MapCenterUpdater({ center }) {
  const map = useMap()

  useEffect(() => {
    if (center) {
      map.setView(center, 15)
    }
  }, [center, map])

  return null
}

function Booking() {
  const navigate = useNavigate()

  const [pickup, setPickup] = useState(null)
  const [destination, setDestination] = useState(null)

  const [pickupAddress, setPickupAddress] = useState('')
  const [destinationAddress, setDestinationAddress] = useState('')

  const [activePoint, setActivePoint] = useState('pickup')

  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searchLoading, setSearchLoading] = useState(false)

  const [error, setError] = useState('')
  const [gpsLoading, setGpsLoading] = useState(false)

  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER)

  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingResult, setBookingResult] = useState(null)

  const [rideOtp, setRideOtp] = useState('')
  const [otpError, setOtpError] = useState('')

  // CUSTOMER RATES CAPTAIN
  const [customerRating, setCustomerRating] = useState(0)
  const [ratingSubmitting, setRatingSubmitting] = useState(false)
  const [ratingError, setRatingError] = useState('')

  // CUSTOMER CANCELLATION
  const [cancellationLoading, setCancellationLoading] = useState(false)
  const [cancellationError, setCancellationError] = useState('')
  const [cancellationMessage, setCancellationMessage] = useState('')

  const lookupIds = useRef({
    pickup: 0,
    destination: 0
  })

  // AUTOMATIC RIDE STATUS UPDATE
  useEffect(() => {
    if (!bookingResult?.rideId) return

    const currentStatus = bookingResult.status?.toUpperCase()

    if (
      currentStatus === 'COMPLETED' ||
      currentStatus === 'CANCELLED'
    ) return

    const customerId = sessionStorage.getItem('customerId')
    if (!customerId) return

    let isActive = true
    let isChecking = false

    const checkRideStatus = async () => {
      if (!isActive || isChecking) return

      isChecking = true

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/customer/rides/customer/${customerId}`,
          {
            method: 'GET',
            credentials: 'include'
          }
        )

        if (!response.ok) {
          throw new Error('Unable to check ride status')
        }

        const rides = await response.json()

        if (!isActive || !Array.isArray(rides)) return

        const currentRide = rides.find(
          ride => Number(ride.rideId) === Number(bookingResult.rideId)
        )

        if (currentRide) {
          setBookingResult(previous => ({
            ...previous,
            ...currentRide
          }))
        }
      } catch (err) {
        console.error('Ride status update error:', err)
      } finally {
        isChecking = false
      }
    }

    checkRideStatus()

    const intervalId = setInterval(checkRideStatus, 3000)

    return () => {
      isActive = false
      clearInterval(intervalId)
    }
  }, [bookingResult?.rideId, bookingResult?.status])

  // GET OTP WHEN CAPTAIN ARRIVES
  useEffect(() => {
    if (!bookingResult?.rideId) return

    if (bookingResult.status?.toUpperCase() !== 'ARRIVED') return

    const customerId = sessionStorage.getItem('customerId')
    if (!customerId) return

    let isActive = true
    let otpReceived = false
    let isFetching = false

    const fetchRideOtp = async () => {
      if (!isActive || otpReceived || isFetching) return

      isFetching = true

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/customer/rides/customer/${customerId}/${bookingResult.rideId}/otp`,
          {
            method: 'GET',
            credentials: 'include'
          }
        )

        const data = await response.json()

        if (!isActive) return

        if (!response.ok) {
          throw new Error(data.message || 'Waiting for ride OTP...')
        }

        if (data.success && data.otp) {
          otpReceived = true
          setRideOtp(String(data.otp))
          setOtpError('')
        }
      } catch (err) {
        if (isActive) {
          setOtpError(err.message || 'Unable to load OTP.')
        }
      } finally {
        isFetching = false
      }
    }

    fetchRideOtp()

    const intervalId = setInterval(() => {
      if (!otpReceived) fetchRideOtp()
    }, 3000)

    return () => {
      isActive = false
      clearInterval(intervalId)
    }
  }, [bookingResult?.rideId, bookingResult?.status])

  // REVERSE GEOCODING
  const getAddress = async (coordinates, point) => {
    const requestId = ++lookupIds.current[point]

    if (point === 'pickup') {
      setPickupAddress('Finding address...')
    } else {
      setDestinationAddress('Finding address...')
    }

    try {
      const latitude = coordinates[0]
      const longitude = coordinates[1]

      const url =
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=en`

      const response = await fetch(url)

      if (!response.ok) {
        throw new Error('Address lookup failed')
      }

      const data = await response.json()

      if (lookupIds.current[point] !== requestId) return

      const address = data.display_name || 'Address unavailable'

      if (point === 'pickup') {
        setPickupAddress(address)
      } else {
        setDestinationAddress(address)
      }
    } catch (err) {
      console.error('Address lookup error:', err)

      if (lookupIds.current[point] !== requestId) return

      if (point === 'pickup') {
        setPickupAddress('Address unavailable')
      } else {
        setDestinationAddress('Address unavailable')
      }
    }
  }

  // SELECT LOCATION
  const handleLocationSelect = (point, coordinates, address = null) => {
    setError('')
    setRideOtp('')
    setOtpError('')
    setRatingError('')
    setCustomerRating(0)
    setSearchResults([])
    setMapCenter(coordinates)

    if (point === 'pickup') {
      setPickup(coordinates)
      setPickupAddress(address || 'Finding address...')
    } else {
      setDestination(coordinates)
      setDestinationAddress(address || 'Finding address...')
    }

    if (!address) {
      getAddress(coordinates, point)
    }
  }

  // SEARCH MULTIPLE LOCATIONS
  const handleSearchLocation = async (event) => {
    event.preventDefault()

    setError('')
    setSearchResults([])

    if (!searchQuery.trim()) {
      setError('Please enter a location to search.')
      return
    }

    try {
      setSearchLoading(true)

      const searchText = `${searchQuery.trim()}, Chennai, Tamil Nadu, India`

      const url =
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(searchText)}&limit=5&addressdetails=1&accept-language=en&countrycodes=in`

      const response = await fetch(url)

      if (!response.ok) {
        throw new Error('Location search failed.')
      }

      const results = await response.json()

      if (!results.length) {
        setError('Location not found. Please try another search.')
        return
      }

      const validResults = results.filter(result =>
        Number.isFinite(Number(result.lat)) &&
        Number.isFinite(Number(result.lon))
      )

      if (!validResults.length) {
        setError('No valid location coordinates found.')
        return
      }

      setSearchResults(validResults)
    } catch (err) {
      console.error('Location search error:', err)
      setError(err.message || 'Unable to search location.')
    } finally {
      setSearchLoading(false)
    }
  }

  // SELECT SEARCH RESULT
  const selectSearchResult = (result) => {
    const coordinates = [
      Number(result.lat),
      Number(result.lon)
    ]

    if (
      !Number.isFinite(coordinates[0]) ||
      !Number.isFinite(coordinates[1])
    ) {
      setError('Invalid location coordinates.')
      return
    }

    handleLocationSelect(
      activePoint,
      coordinates,
      result.display_name
    )

    setSearchQuery('')
    setError('')
  }

  // GET CURRENT LOCATION
  const handleCurrentLocation = () => {
    setError('')

    if (!navigator.geolocation) {
      setError('Your browser does not support location access.')
      return
    }

    setGpsLoading(true)

    navigator.geolocation.getCurrentPosition(
      position => {
        const coordinates = [
          position.coords.latitude,
          position.coords.longitude
        ]

        handleLocationSelect('pickup', coordinates)
        setGpsLoading(false)
      },
      () => {
        setError(
          'Unable to get your location. Please allow location access.'
        )
        setGpsLoading(false)
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000
      }
    )
  }

  // NEXT BUTTON
  const handleNext = () => {
    setError('')

    if (!pickup) {
      setError('Please select your pickup location.')
      return
    }

    if (
      !pickupAddress ||
      pickupAddress === 'Finding address...' ||
      pickupAddress === 'Address unavailable'
    ) {
      setError('Please wait until pickup address is loaded.')
      return
    }

    setActivePoint('destination')
    setSearchQuery('')
    setSearchResults([])
    setMapCenter(pickup)
  }

  // FORMAT COORDINATES
  const formatCoordinates = coordinates => {
    if (!coordinates) return 'Not selected'

    return `${coordinates[0].toFixed(6)}, ${coordinates[1].toFixed(6)}`
  }

  // BOOK RIDE
  const handleBookRide = async () => {
    setError('')

    if (!pickup || !destination) {
      setError('Please select both pickup and destination locations.')
      return
    }

    if (
      !pickupAddress ||
      !destinationAddress ||
      pickupAddress === 'Finding address...' ||
      destinationAddress === 'Finding address...' ||
      pickupAddress === 'Address unavailable' ||
      destinationAddress === 'Address unavailable'
    ) {
      setError('Please wait until both addresses are loaded.')
      return
    }

    const customerId = sessionStorage.getItem('customerId')

    if (!customerId) {
      setError('Customer login required. Please login again.')
      return
    }

    const requestData = {
      customerId: Number(customerId),
      pickupAddress,
      pickupLatitude: pickup[0],
      pickupLongitude: pickup[1],
      destinationAddress,
      destinationLatitude: destination[0],
      destinationLongitude: destination[1]
    }

    try {
      setBookingLoading(true)

      const response = await fetch(
        `${API_BASE_URL}/api/customer/rides/request`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify(requestData)
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || data.error || `Booking failed (${response.status})`
        )
      }

      setRideOtp('')
      setOtpError('')
      setCustomerRating(0)
      setRatingError('')
      setCancellationError('')
      setCancellationMessage('')
      setBookingResult(data)
    } catch (err) {
      console.error('Ride booking error:', err)
      setError(err.message || 'Unable to book your ride. Please try again.')
    } finally {
      setBookingLoading(false)
    }
  }

  // CUSTOMER CANCELS ACCEPTED RIDE
  const handleCancelRide = async () => {
    if (!bookingResult?.rideId) return

    const confirmed = window.confirm(
      'Are you sure you want to cancel this accepted ride?'
    )

    if (!confirmed) return

    const customerId = sessionStorage.getItem('customerId')

    if (!customerId) {
      setCancellationError('Customer login required. Please login again.')
      return
    }

    try {
      setCancellationLoading(true)
      setCancellationError('')
      setCancellationMessage('')

      const response = await fetch(
        `${API_BASE_URL}/api/customer/rides/customer/${customerId}/${bookingResult.rideId}/cancel`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include'
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to cancel this ride.')
      }

      setBookingResult(previous => ({
        ...previous,
        status: data.status,
        assignedCaptainId: null,
        assignedCaptainName: null,
        assignedCaptainMobileNumber: null
      }))

      setRideOtp('')
      setOtpError('')

      setCancellationMessage(
        data.message || 'Your ride cancellation was successful.'
      )

    } catch (err) {
      console.error('Customer cancellation error:', err)
      setCancellationError(
        err.message || 'Unable to cancel your ride. Please try again.'
      )
    } finally {
      setCancellationLoading(false)
    }
  }

  // RESET EVERYTHING FOR A COMPLETELY NEW BOOKING
  const handleNewBooking = () => {
    lookupIds.current.pickup++
    lookupIds.current.destination++

    setPickup(null)
    setDestination(null)

    setPickupAddress('')
    setDestinationAddress('')

    setActivePoint('pickup')

    setSearchQuery('')
    setSearchResults([])
    setSearchLoading(false)

    setError('')
    setGpsLoading(false)

    setMapCenter(DEFAULT_CENTER)

    setBookingLoading(false)
    setBookingResult(null)

    setRideOtp('')
    setOtpError('')

    setCustomerRating(0)
    setRatingSubmitting(false)
    setRatingError('')

    setCancellationLoading(false)
    setCancellationError('')
    setCancellationMessage('')
  }

  // CUSTOMER SUBMITS CAPTAIN RATING
  const handleSubmitRating = async () => {
    setRatingError('')

    if (!customerRating || customerRating < 1 || customerRating > 5) {
      setRatingError('Please select a star rating.')
      return
    }

    const customerId = sessionStorage.getItem('customerId')

    if (!customerId) {
      setRatingError('Customer login required. Please login again.')
      return
    }

    try {
      setRatingSubmitting(true)

      const response = await fetch(
        `${API_BASE_URL}/api/customer/rides/customer/${customerId}/${bookingResult.rideId}/rating`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({
            rating: customerRating
          })
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || 'Unable to submit captain rating.'
        )
      }

      setBookingResult(previous => ({
        ...previous,
        captainRating: data.rating ?? customerRating
      }))

      navigate('/')
    } catch (err) {
      console.error('Captain rating error:', err)
      setRatingError(
        err.message || 'Unable to submit rating. Please try again.'
      )
    } finally {
      setRatingSubmitting(false)
    }
  }

  const getRideStatusMessage = status => {
    switch (status?.toUpperCase()) {
      case 'REQUESTED':
        return 'Searching for a nearby captain...'
      case 'ACCEPTED':
        return 'Your captain has accepted the ride!'
      case 'ARRIVED':
        return 'Your captain has arrived at the pickup location. Share the OTP with your captain.'
      case 'RIDE_STARTED':
        return 'Your ride has started. Enjoy your journey!'
      case 'COMPLETED':
        return 'Your ride has been completed successfully!'
      case 'CANCELLED':
        return 'This booking has been cancelled. Please create a new booking.'
      default:
        return 'Waiting for ride status...'
    }
  }

  const currentStatus = bookingResult?.status?.toUpperCase()

  return (
    <div className="booking-page">

      <header className="booking-header">
        <Link to="/" className="booking-brand">
          RΛDER <span>CUSTOMER</span>
        </Link>

        <Link to="/" className="booking-back">
          Back to Home
        </Link>
      </header>

      <main className="booking-content">

        <div className="booking-heading">
          <span className="booking-tag">RΛDER RIDE BOOKING</span>
          <h1>Where would you like to go?</h1>
          <p>Select your pickup and destination locations.</p>
        </div>

        {!bookingResult ? (

          <div className="booking-card">

            <div className="booking-step">
              <span className={
                activePoint === 'pickup'
                  ? 'step-number active'
                  : 'step-number'
              }>1</span>

              <div>
                <strong>Pickup Location</strong>
                <p>{pickupAddress || 'Choose your pickup location'}</p>
                {pickup && <small>{formatCoordinates(pickup)}</small>}
              </div>
            </div>

            <div className="booking-step">
              <span className={
                activePoint === 'destination'
                  ? 'step-number active'
                  : 'step-number'
              }>2</span>

              <div>
                <strong>Destination</strong>
                <p>{destinationAddress || 'Choose your destination'}</p>
                {destination && <small>{formatCoordinates(destination)}</small>}
              </div>
            </div>

            {activePoint === 'pickup' && (
              <div className="booking-location-section">
                <h2>Choose Pickup Location</h2>

                <p className="booking-instruction">
                  Search your pickup location or use your current location.
                </p>

                <form
                  className="booking-search-form"
                  onSubmit={handleSearchLocation}
                >
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={event => setSearchQuery(event.target.value)}
                    placeholder="Search pickup location..."
                    className="booking-search-input"
                  />

                  <button
                    type="submit"
                    className="booking-search-btn"
                    disabled={searchLoading}
                  >
                    {searchLoading ? 'Searching...' : 'Search'}
                  </button>
                </form>

                <button
                  type="button"
                  className="booking-gps-btn"
                  onClick={handleCurrentLocation}
                  disabled={gpsLoading}
                >
                  {gpsLoading
                    ? 'Getting your location...'
                    : '◎ Use My Current Location'}
                </button>

                <p className="booking-instruction">
                  You can also tap the map to select your pickup point.
                </p>
              </div>
            )}

            {activePoint === 'destination' && (
              <div className="booking-location-section">
                <h2>Choose Destination</h2>

                <p className="booking-instruction">
                  Search your destination and select the correct result.
                </p>

                <form
                  className="booking-search-form"
                  onSubmit={handleSearchLocation}
                >
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={event => setSearchQuery(event.target.value)}
                    placeholder="Search destination..."
                    className="booking-search-input"
                  />

                  <button
                    type="submit"
                    className="booking-search-btn"
                    disabled={searchLoading}
                  >
                    {searchLoading ? 'Searching...' : 'Search'}
                  </button>
                </form>

                <p className="booking-instruction">
                  Drag the red marker or tap the map to adjust your destination.
                </p>
              </div>
            )}

            {searchResults.length > 0 && (
              <div style={{
                margin: '15px 0',
                padding: '14px',
                border: '1px solid #d5e1e7',
                borderRadius: '12px',
                background: '#fff'
              }}>
                <h3 style={{ marginBottom: '12px', color: '#075b78' }}>
                  Select the correct location
                </h3>

                {searchResults.map((result, index) => (
                  <button
                    key={result.place_id || index}
                    type="button"
                    onClick={() => selectSearchResult(result)}
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: '13px',
                      marginBottom: '8px',
                      textAlign: 'left',
                      border: '1px solid #dce5e9',
                      borderRadius: '9px',
                      background: '#f8fbfc',
                      cursor: 'pointer',
                      color: '#263238'
                    }}
                  >
                    <strong>Location {index + 1}</strong>
                    <br />
                    <span style={{ fontSize: '13px' }}>
                      {result.display_name}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="booking-map">
              <MapContainer
                center={mapCenter}
                zoom={13}
                scrollWheelZoom={true}
                className="booking-leaflet-map"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <MapClickHandler
                  activePoint={activePoint}
                  onLocationSelect={handleLocationSelect}
                />

                <MapCenterUpdater center={mapCenter} />

                {pickup && (
                  <CircleMarker
                    center={pickup}
                    radius={10}
                    pathOptions={{
                      color: '#ffffff',
                      fillColor: '#16834a',
                      fillOpacity: 1,
                      weight: 3
                    }}
                  />
                )}

                {destination && (
                  <Marker
                    position={destination}
                    icon={destinationIcon}
                    draggable={activePoint === 'destination'}
                    eventHandlers={{
                      dragend: event => {
                        const position = event.target.getLatLng()

                        handleLocationSelect('destination', [
                          position.lat,
                          position.lng
                        ])
                      }
                    }}
                  />
                )}
              </MapContainer>
            </div>

            <div className="booking-map-legend">
              <span>
                <i className="pickup-dot"></i>
                Pickup
              </span>

              <span>
                <i className="destination-dot"></i>
                Destination
              </span>
            </div>

            {error && (
              <p className="booking-error">{error}</p>
            )}

            {activePoint === 'pickup' && (
              <button
                type="button"
                className="booking-next-btn"
                onClick={handleNext}
              >
                Next: Select Destination →
              </button>
            )}

            {activePoint === 'destination' && (
              <>
                <button
                  type="button"
                  className="booking-next-btn"
                  onClick={handleBookRide}
                  disabled={bookingLoading}
                >
                  {bookingLoading
                    ? 'Booking Your Ride...'
                    : 'Book Ride'}
                </button>

                <button
                  type="button"
                  className="booking-back-btn"
                  onClick={() => {
                    setActivePoint('pickup')
                    setSearchQuery('')
                    setSearchResults([])
                    setError('')
                  }}
                  disabled={bookingLoading}
                >
                  ← Change Pickup Location
                </button>
              </>
            )}

          </div>

        ) : (

          <div className="booking-card booking-summary">
            <div className="booking-success">

              <h2>
                {currentStatus === 'COMPLETED'
                  ? 'Ride Completed!'
                  : currentStatus === 'CANCELLED'
                    ? 'Booking Cancelled'
                    : 'Ride Request Successful!'}
              </h2>

              <p>
                {currentStatus === 'CANCELLED'
                  ? 'This booking is closed. You need to create a completely new booking.'
                  : 'Your ride request has been saved successfully.'}
              </p>

              <div className="summary-location">
                <strong>Ride ID</strong>
                <p>#{bookingResult.rideId}</p>
              </div>

              <div className="summary-location">
                <strong>Customer</strong>
                <p>{bookingResult.customerName}</p>
              </div>

              <div className="summary-location">
                <strong>Pickup Location</strong>
                <p>{bookingResult.pickupAddress}</p>
              </div>

              <div className="summary-location">
                <strong>Destination</strong>
                <p>{bookingResult.destinationAddress}</p>
              </div>

              <div className="summary-location">
                <strong>Ride Status</strong>
                <p>{bookingResult.status}</p>
              </div>

              {bookingResult.assignedCaptainName &&
                currentStatus !== 'CANCELLED' && (
                  <div className="summary-location">
                    <strong>Captain Assigned</strong>
                    <p>{bookingResult.assignedCaptainName}</p>

                    <small>
                      Captain ID: {bookingResult.assignedCaptainId}
                    </small>

                    {["ACCEPTED", "ARRIVED", "RIDE_STARTED"].includes(currentStatus) &&
                      bookingResult.assignedCaptainMobileNumber && (
                        <div style={{ marginTop: "10px" }}>
                          <strong>Captain Contact</strong>
                          <p>{bookingResult.assignedCaptainMobileNumber}</p>

                          <a
                            href={`tel:${bookingResult.assignedCaptainMobileNumber}`}
                            style={{
                              display: "inline-block",
                              padding: "10px 18px",
                              marginTop: "8px",
                              background: "#075b78",
                              color: "#ffffff",
                              borderRadius: "8px",
                              textDecoration: "none",
                              fontWeight: "600"
                            }}
                          >
                            📞 Call Captain
                          </a>
                        </div>
                      )}
                  </div>
                )}

              {currentStatus === 'ARRIVED' && (
                <div style={{
                  marginTop: '22px',
                  padding: '22px',
                  border: '2px solid #075b78',
                  borderRadius: '14px',
                  textAlign: 'center',
                  background: '#f0f8fb'
                }}>
                  <h2 style={{ color: '#075b78', marginBottom: '8px' }}>
                    Your Ride OTP
                  </h2>

                  <p style={{ marginBottom: '15px' }}>
                    Share this OTP with your captain to start the ride.
                  </p>

                  {!rideOtp && !otpError && (
                    <p>Waiting for your OTP...</p>
                  )}

                  {otpError && !rideOtp && (
                    <p style={{ color: '#c0392b' }}>{otpError}</p>
                  )}

                  {rideOtp && (
                    <>
                      <div style={{
                        fontSize: '36px',
                        fontWeight: '800',
                        letterSpacing: '12px',
                        color: '#075b78',
                        padding: '12px',
                        background: '#ffffff',
                        borderRadius: '10px',
                        margin: '12px 0'
                      }}>
                        {rideOtp}
                      </div>

                      <p style={{ fontSize: '13px', color: '#555' }}>
                        Do not share this OTP with anyone except your assigned captain.
                      </p>
                    </>
                  )}
                </div>
              )}

              <p className="booking-note">
                {getRideStatusMessage(bookingResult.status)}
              </p>

              {currentStatus !== 'COMPLETED' &&
                currentStatus !== 'CANCELLED' && (
                  <p style={{ marginTop: '15px', color: '#075b78' }}>
                    Your ride status is updating automatically.
                  </p>
                )}

              {/* CUSTOMER CANCEL BUTTON - ACCEPTED ONLY */}
              {currentStatus === 'ACCEPTED' && (
                <div style={{
                  marginTop: '20px',
                  padding: '18px',
                  border: '1px solid #f0caca',
                  borderRadius: '12px',
                  background: '#fff8f8'
                }}>
                  <p style={{
                    color: '#8e3030',
                    marginBottom: '12px',
                    fontWeight: '600'
                  }}>
                    Need to cancel this accepted ride?
                  </p>

                  {cancellationError && (
                    <p style={{
                      color: '#c0392b',
                      marginBottom: '12px',
                      fontSize: '14px'
                    }}>
                      {cancellationError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleCancelRide}
                    disabled={cancellationLoading}
                    style={{
                      width: '100%',
                      padding: '13px 18px',
                      border: '1px solid #c0392b',
                      borderRadius: '9px',
                      background: cancellationLoading ? '#d9a3a3' : '#c0392b',
                      color: '#ffffff',
                      fontSize: '15px',
                      fontWeight: '700',
                      cursor: cancellationLoading ? 'not-allowed' : 'pointer'
                    }}
                  >
                    {cancellationLoading
                      ? 'Cancelling Ride...'
                      : 'Cancel Ride'}
                  </button>
                </div>
              )}

              {cancellationMessage && (
                <p style={{
                  marginTop: '15px',
                  padding: '12px',
                  borderRadius: '9px',
                  background: '#edf7f0',
                  color: '#16834a',
                  fontWeight: '600'
                }}>
                  {cancellationMessage}
                </p>
              )}

              {/* CUSTOMER RATES CAPTAIN AFTER RIDE COMPLETION */}
              {currentStatus === 'COMPLETED' && (
                <div style={{
                  marginTop: '22px',
                  padding: '24px 18px',
                  border: '1px solid #d5e1e7',
                  borderRadius: '14px',
                  background: '#f8fbfc',
                  textAlign: 'center'
                }}>

                  <h2 style={{
                    color: '#075b78',
                    marginBottom: '8px'
                  }}>
                    Rate Your Captain
                  </h2>

                  <p style={{
                    color: '#52636b',
                    marginBottom: '18px'
                  }}>
                    How was your ride experience?
                  </p>

                  {bookingResult.captainRating != null ? (
                    <>
                      <div style={{
                        fontSize: '30px',
                        color: '#f5a623',
                        letterSpacing: '5px',
                        marginBottom: '10px'
                      }}>
                        {'★'.repeat(bookingResult.captainRating)}
                        {'☆'.repeat(5 - bookingResult.captainRating)}
                      </div>

                      <p style={{
                        color: '#16834a',
                        fontWeight: '700'
                      }}>
                        You rated your captain {bookingResult.captainRating}/5
                      </p>
                    </>
                  ) : (
                    <>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        gap: '10px',
                        margin: '18px 0'
                      }}>
                        {[1, 2, 3, 4, 5].map(star => (
                          <button
                            key={star}
                            type="button"
                            aria-label={`Rate ${star} stars`}
                            onClick={() => {
                              setCustomerRating(star)
                              setRatingError('')
                            }}
                            disabled={ratingSubmitting}
                            style={{
                              border: 'none',
                              background: 'transparent',
                              cursor: ratingSubmitting ? 'not-allowed' : 'pointer',
                              fontSize: '38px',
                              lineHeight: 1,
                              padding: '3px',
                              color: star <= customerRating ? '#f5a623' : '#cbd5da'
                            }}
                          >
                            ★
                          </button>
                        ))}
                      </div>

                      <p style={{
                        minHeight: '22px',
                        color: '#075b78',
                        fontWeight: '600',
                        marginBottom: '15px'
                      }}>
                        {customerRating === 0
                          ? 'Select your rating'
                          : `${customerRating} out of 5 stars`}
                      </p>

                      {ratingError && (
                        <p style={{
                          color: '#c0392b',
                          marginBottom: '12px',
                          fontSize: '14px'
                        }}>
                          {ratingError}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={handleSubmitRating}
                        disabled={ratingSubmitting || customerRating === 0}
                        style={{
                          width: '100%',
                          maxWidth: '280px',
                          padding: '14px 22px',
                          border: 'none',
                          borderRadius: '9px',
                          background: ratingSubmitting || customerRating === 0
                            ? '#9aabb2'
                            : '#075b78',
                          color: '#ffffff',
                          fontSize: '15px',
                          fontWeight: '700',
                          cursor: ratingSubmitting || customerRating === 0
                            ? 'not-allowed'
                            : 'pointer',
                          boxShadow: '0 3px 8px rgba(7,91,120,0.2)'
                        }}
                      >
                        {ratingSubmitting
                          ? 'Submitting Rating...'
                          : 'Submit Rating'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* NEW BOOKING AFTER FINAL CANCELLATION */}
              {currentStatus === 'CANCELLED' && (
                <div style={{
                  marginTop: '22px',
                  padding: '22px',
                  border: '1px solid #f0caca',
                  borderRadius: '14px',
                  background: '#fff8f8',
                  textAlign: 'center'
                }}>
                  <h3 style={{
                    color: '#a93226',
                    marginBottom: '10px'
                  }}>
                    Booking Closed
                  </h3>

                  <p style={{
                    color: '#555',
                    marginBottom: '18px',
                    lineHeight: 1.6
                  }}>
                    This booking has reached the cancellation limit.
                    Please select your pickup and destination again
                    to create a completely new booking.
                  </p>

                  <button
                    type="button"
                    onClick={handleNewBooking}
                    style={{
                      width: '100%',
                      padding: '14px 20px',
                      border: 'none',
                      borderRadius: '9px',
                      background: '#075b78',
                      color: '#ffffff',
                      fontSize: '15px',
                      fontWeight: '700',
                      cursor: 'pointer',
                      boxShadow: '0 3px 8px rgba(7,91,120,0.2)'
                    }}
                  >
                    + Book a New Ride
                  </button>
                </div>
              )}

            </div>
          </div>
        )}

      </main>
    </div>
  )
}

export default Booking
