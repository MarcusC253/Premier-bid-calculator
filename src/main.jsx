import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ClientQuoteApp from './client/ClientQuoteApp.jsx'
import SignPage from './client/SignPage.jsx'
import './index.css'

// /quote → client self-serve quote. Everything else → Consultant view.
const path = window.location.pathname.replace(/\/+$/, '')
const isClientQuote = path === '/quote' || path.startsWith('/quote/')
const isSign = path.startsWith('/sign/')
if (isClientQuote) document.title = 'Premier Janitorial · Instant Cleaning Quote'
if (isSign) document.title = 'Premier Janitorial · Review & sign'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isSign ? <SignPage /> : isClientQuote ? <ClientQuoteApp /> : <App />}
  </React.StrictMode>,
)
