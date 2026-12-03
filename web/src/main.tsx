import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'

import { App } from './endfield/App'
import './endfield/endfield.css'

const rootElement = document.getElementById('root')!
ReactDOM.createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
