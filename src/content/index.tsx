import { createRoot } from 'react-dom/client'
import '../index.css'
import { ScrapeController } from './controller'
import { SidebarApp } from '../sidebar/SidebarApp'

const ROOT_ID = 'gmls-root'

if (!document.getElementById(ROOT_ID)) {
  const container = document.createElement('div')
  container.id = ROOT_ID
  container.style.position = 'fixed'
  container.style.top = '0'
  container.style.right = '0'
  container.style.zIndex = '2147483000'
  container.style.display = 'block'
  document.body.appendChild(container)

  const controller = new ScrapeController()
  const root = createRoot(container)
  root.render(<SidebarApp controller={controller} />)

  console.info('[Maps Lead Sniper] Sidebar injected.')
}
