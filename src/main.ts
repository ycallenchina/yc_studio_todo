import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { loadAppData, watchAppData } from './utils/persistence'

/**
 * 标记当前是否跑在桌面应用（Tauri）里。
 *
 * 浏览器和桌面端有一处样式差异：浏览器里框体四周留“呼吸边”，桌面端窗口就是框体本身，
 * 必须铺满。样式在 main.css / App.vue 里按 body.is-tauri 区分。
 */
const isTauri = '__TAURI_INTERNALS__' in window
if (isTauri) {
  document.body.classList.add('is-tauri')
}

/**
 * 启动流程：先读取存过的数据，再显示页面。
 *
 * 读取是异步的（为 Tauri 的文件读写预留），所以先装好 store、等数据读完再挂载页面，
 * 避免页面先显示示例数据、随后又跳变成存过的数据。
 */
async function bootstrap(): Promise<void> {
  const app = createApp(App)
  const pinia = createPinia()
  app.use(pinia)

  try {
    await loadAppData()
  } catch (err) {
    console.warn('[bootstrap] 读取数据失败，使用默认数据', err)
  }
  watchAppData(pinia)

  app.mount('#app')
}

void bootstrap()
