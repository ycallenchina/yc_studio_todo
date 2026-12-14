import { ref } from 'vue'
import { defineStore } from 'pinia'

import { DEFAULT_LABEL_TEXT } from '@/constants/todo'
import type { LayoutState } from '@/types/appData'
import type { LabelColor, TodoStatus } from '@/types/todo'

/**
 * 界面布局 store：只管内存里的界面状态，不碰任务数据，也不负责存盘。
 *
 * 存盘由 utils/persistence.ts 统一处理。
 * 后续浮动面板的位置、层级、显隐也放在这里。
 */
export const useLayoutStore = defineStore('layout', () => {
  const activeTab = ref<TodoStatus>('todo')
  const labelText = ref<string>(DEFAULT_LABEL_TEXT)
  /** 标签按钮的颜色：拖拽时它决定写入标题的颜色标记；null 表示没选过，写不带标记的标签 */
  const labelColor = ref<LabelColor | null>(null)

  /** 用存过的或导入的设置覆盖当前设置（数据必须已经过 normalizeAppData 校验） */
  function loadData(layout: LayoutState): void {
    activeTab.value = layout.activeTab
    labelText.value = layout.labelText
    labelColor.value = layout.labelColor
  }

  return { activeTab, labelText, labelColor, loadData }
})
