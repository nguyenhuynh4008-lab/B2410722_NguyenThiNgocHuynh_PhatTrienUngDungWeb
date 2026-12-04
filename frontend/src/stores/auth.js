// computed: tạo giá trị được tính từ các biến khác và tự cập nhật khi chúng thay đổi.
import { computed, ref } from 'vue'
// Nạp hàm defineStore để định nghĩa một kho trạng thái dùng chung.
import { defineStore } from 'pinia'
import AuthService from '@/services/auth.service'

export const useAuthStore = defineStore('auth', () => {
  // Lấy token đã lưu trong phiên của tab, nếu có.
  const token = ref(sessionStorage.getItem('docgia_token') || '')

  // Thông tin độc giả được backend xác nhận.
  const docGia = ref(null)

  // Trạng thái kiểm tra phiên và thông báo lỗi kết nối.
  const checking = ref(false)
  const sessionError = ref('')

  // Chỉ xem là đã đăng nhập khi có token và thông tin độc giả.
  const isLoggedIn = computed(() => {
    return Boolean(token.value && docGia.value)
  })

  // Đăng nhập và lưu token.
  async function login(email, password) {
    const data = await AuthService.login(email, password)
    // Lưu token vào bộ nhớ phiên của tab để có thể lấy lại sau khi nhấn F5.
    sessionStorage.setItem('docgia_token', data.token)

    token.value = data.token
    docGia.value = data.docgia
    sessionError.value = ''
  }

  // Xóa phiên đăng nhập đang lưu ở frontend.
  function logout() {
    sessionStorage.removeItem('docgia_token')

    token.value = ''
    docGia.value = null
    sessionError.value = ''
  }

  // Kiểm tra lại token với backend sau khi tải lại trang.
  async function restoreSession() {
    if (!token.value) {
      return
    }

    checking.value = true
    sessionError.value = ''

    try {
      docGia.value = await AuthService.getMe(token.value)
    } catch (error) {
      const status = error.response?.status

      if (status === 401 || status === 403) {
        // Phiên không hợp lệ, hết hạn hoặc tài khoản bị khóa.
        logout()
      } else {
        // Lỗi kết nối: giữ token để có thể thử lại.
        sessionError.value = 'Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại.'
      }
    } finally {
      checking.value = false
    }
  }

  return {
    token,
    docGia,
    checking,
    sessionError,
    isLoggedIn,
    login,
    logout,
    restoreSession,
  }
})
