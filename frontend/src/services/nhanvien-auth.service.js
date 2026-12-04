import api from './api.service'

class NhanVienAuthService {
  // Đăng nhập bằng mã nhân viên và mật khẩu.
  async login(msnv, password) {
    const response = await api.post('/auth/nhanvien/dangnhap', {
      MSNV: msnv,
      Password: password,
    })

    return response.data
  }

  // Kiểm tra token và lấy thông tin nhân viên.
  async getMe(token) {
    const response = await api.get('/auth/nhanvien/me', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data.nhanvien
  }
}

export default new NhanVienAuthService()
