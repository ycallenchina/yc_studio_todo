/**
 * 音效播放：使用内嵌音频文件（public/bing.mp3，构建时随 dist 一起打包）。
 *
 * 设计约定：
 * - 单例 Audio 元素复用，避免重复创建解码器；重播时把 currentTime 归零。
 * - play() 的 Promise 被吞掉：快速连续勾选会打断上一次播放，这不算错误。
 * - 路径用根相对（/bing.mp3）：浏览器（Vite public 目录）和 Tauri（dist 根目录）都成立。
 * - 音量默认 1.0，觉得响就调 bingAudio.volume（0~1）。
 */

const bingAudio = new Audio('/bing.mp3')
bingAudio.preload = 'auto'

 
bingAudio.volume = 0.1
//静音开关 bingAudio.muted = true

/** "bing"：勾选完成提示音，播放 public/bing.mp3 */
export function playBing(): void {
  bingAudio.currentTime = 0
  void bingAudio.play().catch(() => {
    // 打断或自动播放被拦：静默忽略，不影响勾选流程
  })
}
