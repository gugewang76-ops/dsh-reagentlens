import React from 'react'
import {createRoot} from 'react-dom/client'
import {init,Panel} from './panel.jsx'
createRoot(document.getElementById('app')).render(<Panel session={{current:init()}}/>)
