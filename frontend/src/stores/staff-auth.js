// ref: tạo biến được Vue theo dõi.
// computed: tạo giá trị được tính từ các biến khác, tự cập nhật khi những biến đó thay đổi.
import { computed, ref } from 'vue'
// Nạp hàm định nghĩa kho dữ liệu dùng chung của Pinia.
import { defineStore } from 'pinia'
import NhanVienAuthService from '@/services/nhanvien-auth.service'

// defineStore(...): định nghĩa một kho Pinia.
// "staffAuth": tên định danh của kho.
// useStaffAuthStore: hàm để các component truy cập kho.
export const useStaffAuthStore = defineStore('staffAuth', () => {
  // Lưu riêng với token độc giả.
  //   sessionStorage.getItem("nhanvien_token"):Tìm token nhân viên đã lưu trong bộ nhớ phiên của tab.
  const token = ref(sessionStorage.getItem('nhanvien_token') || '')
  const nhanVien = ref(null)

  const checking = ref(false)
  const sessionError = ref('')

  const isLoggedIn = computed(() => {
    return Boolean(token.value && nhanVien.value)
  })

  // Đã đăng nhập và có chức vụ Quản lý.
  const isManager = computed(() => {
    return isLoggedIn.value && nhanVien.value?.ChucVu === 'Quản lý'
  })

  // Đăng nhập và lưu phiên nhân viên.
  async function login(msnv, password) {
    const data = await NhanVienAuthService.login(msnv, password)

    sessionStorage.setItem('nhanvien_token', data.token)

    token.value = data.token
    nhanVien.value = data.nhanvien
    sessionError.value = ''
  }

  // Xóa phiên nhân viên ở frontend.
  function logout() {
    sessionStorage.removeItem('nhanvien_token')

    token.value = ''
    nhanVien.value = null
    sessionError.value = ''
  }

  // Khôi phục phiên sau khi tải lại trang.
  async function restoreSession() {
    if (!token.value) {
      return
    }

    checking.value = true
    sessionError.value = ''

    try {
      nhanVien.value = await NhanVienAuthService.getMe(token.value)
    } catch (error) {
      const status = error.response?.status

      if (status === 401 || status === 403) {
        logout()
      }

      sessionError.value =
        error.response?.data?.message || 'Không thể kiểm tra phiên nhân viên. Vui lòng thử lại.'
    } finally {
      checking.value = false
    }
  }

  return {
    token,
    nhanVien,
    checking,
    sessionError,
    isLoggedIn,
    isManager,
    login,
    logout,
    restoreSession,
  }
})
