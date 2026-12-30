import {createRoot} from 'react-dom/client'
import App from './page'
import './globals.css'
import './explorer.css'
import './greedy.css'
import './assembly.css'
import './world.css'
import './gpuLesson.css'
import './motion.css'
import './singleGpu.css'
import './dualGpu.css'

createRoot(document.getElementById('root')!).render(<App/>)
