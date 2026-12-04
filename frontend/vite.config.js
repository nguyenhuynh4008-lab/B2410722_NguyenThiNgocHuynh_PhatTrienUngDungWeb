import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // Hỗ trợ xử lý các file Vue.
  plugins: [vue()],

  // Cho phép dùng @ để trỏ tới thư mục src.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  server: {
    // Frontend chạy ở cổng 3001.
    port: 3001,

    // Báo lỗi nếu cổng đang được dùng, không tự đổi cổng.
    strictPort: true,

    // Chuyển các yêu cầu /api đến backend ở cổng 3000.
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
})
