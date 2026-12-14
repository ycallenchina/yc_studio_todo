import { ref } from 'vue'
import { defineStore } from 'pinia'

import type { LabelColor, Todo, TodoGroup, TodoStatus } from '@/types/todo'
import { createId } from '@/utils/data'
import { appendTag } from '@/utils/titleTags'

/** 首次打开时预置的示例数据，可以直接在界面上修改和删除 */
function sampleGroups(): TodoGroup[] {
  return [
    { id: 'group-work', name: '工作', order: 0, collapsed: false },
    { id: 'group-life', name: '生活', order: 1, collapsed: false },
  ]
}

function sampleTodos(): Todo[] {
  return [
    { id: 'todo-1', title: '梳理待办应用的功能清单 #重要#', status: 'todo', groupId: 'group-work', order: 0, createdAt: '2026-12-12T12:00:00.000Z' },
    { id: 'todo-2', title: '确定拖拽方案', status: 'completed', groupId: 'group-work', order: 0, createdAt: '2026-12-12T12:10:00.000Z' },
    { id: 'todo-3', title: '整理桌面', status: 'todo', groupId: 'group-life', order: 1, createdAt: '2026-12-12T12:20:00.000Z' },
    { id: 'todo-4', title: '预约体检', status: 'pending', groupId: 'group-life', order: 0, createdAt: '2026-12-12T12:30:00.000Z' },
  ]
}

/**
 * 任务数据 store：只管内存里的数据，不管存盘，也不管界面。
 *
 * - 存盘由 utils/persistence.ts 统一处理。
 * - 界面状态（当前页签等）放在 useLayoutStore，两者互不依赖。
 */
export const useTodoStore = defineStore('todo', () => {
  const todos = ref<Todo[]>(sampleTodos())
  const groups = ref<TodoGroup[]>(sampleGroups())

  /** 用存过的或导入的数据覆盖当前数据（数据必须已经过 normalizeAppData 校验） */
  function loadData(nextTodos: Todo[], nextGroups: TodoGroup[]): void {
    todos.value = nextTodos
    groups.value = nextGroups
  }

  /** 取某个状态下的任务，按 order 排序 */
  function todosByStatus(status: TodoStatus): Todo[] {
    return todos.value
      .filter((todo) => todo.status === status)
      .sort((a, b) => a.order - b.order)
  }

  /**
   * 新增一条空白任务，返回它供界面进入编辑状态。
   *
   * index 是它在当前状态列表里的位置（0 表示最前面），默认加在最前面。
   * 排序值取前后两条任务的中间值，这样不用重排整个列表就能插到指定位置。
   */
  function createBlank(status: TodoStatus, index = 0, groupId = ''): Todo {
    const list = todosByStatus(status)
    const prev = index > 0 ? list[index - 1] : undefined
    const next = list[index]
    const order = prev && next ? (prev.order + next.order) / 2 : prev ? prev.order + 1 : next ? next.order - 1 : 0
    const todo: Todo = {
      id: createId(),
      title: '',
      status,
      groupId,
      order,
      createdAt: new Date().toISOString(),
    }
    todos.value.unshift(todo)
    return todo
  }

  function updateTitle(id: string, title: string): void {
    const todo = todos.value.find((item) => item.id === id)
    if (todo) todo.title = title
  }

  function remove(id: string): void {
    todos.value = todos.value.filter((item) => item.id !== id)
  }

  function setStatus(id: string, status: TodoStatus): void {
    const todo = todos.value.find((item) => item.id === id)
    if (todo) todo.status = status
  }

  /**
   * 把标签写到标题末尾（标签按钮拖到任务上时使用）。
   * 按钮当前选了颜色时，写入的标签带上颜色标记（`#名字#y#`）。
   * 标签为空或标题里已经有同样的标签时不重复添加。
   */
  function appendLabel(id: string, name: string, color?: LabelColor): void {
    const todo = todos.value.find((item) => item.id === id)
    if (!todo) return
    todo.title = appendTag(todo.title, name, color)
  }

  /**
   * 同一状态列表内拖动排序。
   *
   * 排序后把该状态下的 order 重排成 0..n-1，
   * 这样跨状态移动后各列表的 order 始终连续，新增时取“最小值 - 1”也不会错位。
   */
  function reorder(status: TodoStatus, oldIndex: number, newIndex: number): void {
    // 索引相同说明没有换位置（例如把任务拖到页签上松手），不用处理
    if (oldIndex === newIndex || oldIndex < 0 || newIndex < 0) return
    const list = todosByStatus(status)
    const moved = list.splice(oldIndex, 1)[0]
    if (!moved) return
    list.splice(newIndex, 0, moved)
    list.forEach((todo, index) => {
      todo.order = index
    })
  }

  /** 勾选框：已完成 <-> 待办 */
  function toggleDone(id: string): void {
    const todo = todos.value.find((item) => item.id === id)
    if (!todo) return
    const next = todo.status === 'completed' ? 'todo' : 'completed'
    todo.status = next
    // 落到目标列表的末尾，和“飞进页签”的动画落点一致
    const last = todosByStatus(next).reduce((max, item) => Math.max(max, item.order), -Infinity)
    todo.order = last + 1
  }

  return {
    todos,
    groups,
    todosByStatus,
    createBlank,
    updateTitle,
    remove,
    setStatus,
    toggleDone,
    appendLabel,
    reorder,
    loadData,
  }
})
