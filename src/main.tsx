import {createRoot} from 'react-dom/client'
import App from './page'
import {Guest} from './study'
import './theme.css'
import './globals.css'
import './explorer.css'
import './profile.css'
import './greedy.css'
import './assembly.css'
import './world.css'
import './gpuLesson.css'
import './motion.css'
import './singleGpu.css'
import './singleGpuLabs.css'
import './cpuRender.css'
import './dualGpu.css'
import './voxelGpu.css'
import './dualBufferLesson.css'
import './dualCourse.css'

const root = createRoot(document.getElementById('root')!)
// A direct build-time condition keeps Firebase out of the standalone bundle.
if (import.meta.env.VITE_FIREBASE_CONFIG !== 'off') {
  const config = import.meta.env.VITE_FIREBASE_CONFIG
  const emulate = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === 'true'
  root.render(<p role="status">Загружаем аккаунт…</p>)
  import('./account').then(({withAccount}) => root.render(withAccount(config, emulate))).catch(() => {
    root.render(<Guest><p role="alert">Вход недоступен. Открыт гостевой режим.</p><App/></Guest>)
  })
} else {
  root.render(<Guest><App/></Guest>)
}
