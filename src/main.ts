import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { loadAppData, watchAppData } from './utils/persistence'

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
