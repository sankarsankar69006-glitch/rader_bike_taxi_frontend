
import { BrowserRouter, Routes, Route } from 'react-router-dom'

import Home from './components/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import CustomerForgotPassword from './pages/CustomerForgotPassword'
import Booking from './pages/Booking'

import './App.css'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/customer-forgot-password"
          element={<CustomerForgotPassword />}
        />
        <Route path="/book-ride" element={<Booking />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
