import { ref } from 'vue'
import { defineStore } from 'pinia'

import { DEFAULT_LABEL_TEXT } from '@/constants/todo'
import type { LayoutState } from '@/types/appData'
import type { TodoStatus } from '@/types/todo'

/**
 * 界面布局 store：只管内存里的界面状态，不碰任务数据，也不负责存盘。
 *
 * 存盘由 utils/persistence.ts 统一处理。
 * 后续浮动面板的位置、层级、显隐也放在这里。
 */
export const useLayoutStore = defineStore('layout', () => {
  const activeTab = ref<TodoStatus>('todo')
  const labelText = ref<string>(DEFAULT_LABEL_TEXT)

  /** 用存过的或导入的设置覆盖当前设置（数据必须已经过 normalizeAppData 校验） */
  function loadData(layout: LayoutState): void {
    activeTab.value = layout.activeTab
    labelText.value = layout.labelText
  }

  return { activeTab, labelText, loadData }
})
