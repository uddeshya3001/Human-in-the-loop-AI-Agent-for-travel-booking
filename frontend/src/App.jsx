import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import NewTrip from './pages/NewTrip.jsx'
import Trip from './pages/Trip.jsx'
import MyTrips from './pages/MyTrips.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<NewTrip />} />
        <Route path="trips" element={<MyTrips />} />
        <Route path="trips/:threadId" element={<Trip />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
