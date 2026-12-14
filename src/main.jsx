import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ClientQuoteApp from './client/ClientQuoteApp.jsx'
import './index.css'

// /quote → client self-serve quote. Everything else → Consultant view.
const path = window.location.pathname.replace(/\/+$/, '')
const isClientQuote = path === '/quote' || path.startsWith('/quote/')
if (isClientQuote) document.title = 'Premier Janitorial · Instant Cleaning Quote'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {isClientQuote ? <ClientQuoteApp /> : <App />}
  </React.StrictMode>,
)
