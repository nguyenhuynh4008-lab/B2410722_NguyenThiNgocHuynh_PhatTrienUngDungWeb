import api from './api.service'

class AuthService {
  // Đăng ký tài khoản độc giả.
  async register(data) {
    const response = await api.post('/auth/dangky', data)

    return response.data
  }

  // Đăng nhập để nhận token và thông tin độc giả.
  async login(email, password) {
    const response = await api.post('/auth/dangnhap', {
      Email: email,
      Password: password,
    })

    return response.data
  }

  // Dùng token để lấy thông tin độc giả đang đăng nhập.
  async getMe(token) {
    const response = await api.get('/auth/me', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    // Nhận thông tin độc giả từ phản hồi của backend.
    return response.data.docgia ?? response.data
  }

  // Cập nhật thông tin của độc giả đang đăng nhập.
  async updateMe(token, data) {
    const response = await api.put('/auth/me', data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Đổi mật khẩu của độc giả đang đăng nhập.
  async changePassword(token, data) {
    const response = await api.put('/auth/doimatkhau', data, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }
}

export default new AuthService()
