import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ClientQuoteApp from './client/ClientQuoteApp.jsx'
import SignPage from './client/SignPage.jsx'
import BookingPage from './client/BookingPage.jsx'
import { INSTANT_QUOTE_ON } from './config/booking'
import './index.css'

// /book → walkthrough booking page. /quote → client instant quote, or /book while
// the instant quote is hidden (INSTANT_QUOTE_ON in src/config/booking.js).
// /quote/accepted stays on so clients who already have a quote can accept it.
// /sign → client signing page. Everything else → staff bid app.
const path = window.location.pathname.replace(/\/+$/, '')
const isQuotePath = path === '/quote' || path.startsWith('/quote/')
const isClientQuote = isQuotePath && (INSTANT_QUOTE_ON || path === '/quote/accepted')
const isSign = path.startsWith('/sign/')
const isBook = path === '/book' || (isQuotePath && !isClientQuote)
if (isBook && path !== '/book') window.history.replaceState(null, '', '/book')
if (isClientQuote) document.title = 'Premier Janitorial · Instant Cleaning Quote'
if (isSign) document.title = 'Premier Janitorial · Review & sign'
if (isBook) document.title = 'Premier Janitorial · Book a walkthrough'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isSign ? <SignPage /> : isBook ? <BookingPage /> : isClientQuote ? <ClientQuoteApp /> : <App />}
  </React.StrictMode>,
)
