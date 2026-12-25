import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import './styles.css'
import { App } from './App'
import { boot, useApp } from './lib/store'
import { demo } from './lib/native'
if (demo) { const { seedDemo } = await import('./lib/demo'); await seedDemo() }
await boot()
if (demo && !useApp.getState().checks.length) (await import('./lib/demo')).relive()
createRoot(document.getElementById('root')!).render(<App />)
