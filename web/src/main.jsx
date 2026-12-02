import React from 'react'
import ReactDOM from 'react-dom/client'
// Catalogue styles (Person 2A); module CSS for try-on and products is imported by their components.
import '@modules/shopping/frontend/src/index.css'
import './styles/theme.css'
import './styles/app.css'
import './styles/budget-plan.css'
import App from './App'
import { JourneyProvider } from './lib/journey'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <JourneyProvider>
      <App />
    </JourneyProvider>
  </React.StrictMode>
)
