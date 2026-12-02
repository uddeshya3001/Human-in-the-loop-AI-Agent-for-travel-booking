import { Link } from 'react-router-dom'
import { MapPinOff } from 'lucide-react'
import { EmptyState } from '../components/ui.jsx'

export default function NotFound() {
  return (
    <EmptyState
      icon={MapPinOff}
      title="Off the map"
      action={
        <Link to="/" className="btn-primary">
          Plan a trip
        </Link>
      }
    >
      This page doesn't exist.
    </EmptyState>
  )
}
