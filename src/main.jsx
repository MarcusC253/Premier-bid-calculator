import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ClientQuoteApp from './client/ClientQuoteApp.jsx'
import SignPage from './client/SignPage.jsx'
import BookingPage from './client/BookingPage.jsx'
import './index.css'

// /quote → client self-serve quote (OFF until Marcus reviews it: set
// VITE_CLIENT_QUOTE_ENABLED=true in Netlify to turn it on). /sign → client
// signing page. /book → walkthrough booking page. Everything else → staff bid app.
const QUOTE_ON = import.meta.env.VITE_CLIENT_QUOTE_ENABLED === 'true'
const path = window.location.pathname.replace(/\/+$/, '')
const isClientQuote = QUOTE_ON && (path === '/quote' || path.startsWith('/quote/'))
const isSign = path.startsWith('/sign/')
const isBook = path === '/book'
if (isClientQuote) document.title = 'Premier Janitorial · Instant Cleaning Quote'
if (isSign) document.title = 'Premier Janitorial · Review & sign'
if (isBook) document.title = 'Premier Janitorial · Book a walkthrough'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isSign ? <SignPage /> : isBook ? <BookingPage /> : isClientQuote ? <ClientQuoteApp /> : <App />}
  </React.StrictMode>,
)
