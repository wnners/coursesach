import { Route, Routes } from 'react-router-dom'
import AdminLayout from './app/layouts/AdminLayout'
import PublicLayout from './app/layouts/PublicLayout'
import RequireAdmin from './app/layouts/RequireAdmin'
import Account from './pages/Account'
import Catalog from './pages/Catalog'
import Favorites from './pages/Favorites'
import Gallery from './pages/Gallery'
import Home from './pages/Home'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import Product from './pages/Product'
import TradeIn from './pages/TradeIn'
import Bookings from './pages/admin/Bookings'
import Dashboard from './pages/admin/Dashboard'
import Finance from './pages/admin/Finance'
import Listings from './pages/admin/Listings'
import Logs from './pages/admin/Logs'
import ProductEditor from './pages/admin/ProductEditor'
import Products from './pages/admin/Products'
import Settings from './pages/admin/Settings'
import TradeIns from './pages/admin/TradeIns'
import './App.css'

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="product/:id" element={<Product />} />
        <Route path="trade-in" element={<TradeIn />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="favorites" element={<Favorites />} />
        <Route path="account" element={<Account />} />
        <Route path="login" element={<Login />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route
        path="admin"
        element={
          <RequireAdmin>
            <AdminLayout />
          </RequireAdmin>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<ProductEditor />} />
        <Route path="products/:id" element={<ProductEditor />} />
        <Route path="bookings" element={<Bookings />} />
        <Route path="trade-ins" element={<TradeIns />} />
        <Route path="listings" element={<Listings />} />
        <Route path="finance" element={<Finance />} />
        <Route path="settings" element={<Settings />} />
        <Route path="logs" element={<Logs />} />
      </Route>
    </Routes>
  )
}
