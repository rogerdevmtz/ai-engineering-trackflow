import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './App.css'
import Incidents from './Incidents'

const Page = new URLSearchParams(location.search).has('incidencias') ? Incidents : App
createRoot(document.getElementById('root')!).render(<StrictMode><Page /></StrictMode>)
