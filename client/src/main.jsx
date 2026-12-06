import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './styles/theme-colors.css'
import './styles/global.css'
import './theme/theme.js'
import App from './App.jsx'
import { AuthProvider } from "./context/AuthProvider.jsx";
import CartProvider from './context/CartProvider.jsx'
import WishlistProvider from './context/WishlistProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <App />
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
