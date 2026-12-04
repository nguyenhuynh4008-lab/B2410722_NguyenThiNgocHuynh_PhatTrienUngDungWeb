import api from './api.service'

class TheoDoiMuonService {
  // Độc giả xem lịch sử của chính mình.
  async getMine(token) {
    const response = await api.get('/muonsach', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Nhân viên xem danh sách lượt mượn.
  async getAllForStaff(token, trangThai = '') {
    const response = await api.get('/muonsach/quanly', {
      params: {
        trangthai: trangThai,
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // API trả sách bình thường đã có trước đó.
  async returnBook(token, maTheoDoiMuon) {
    const response = await api.put(
      `/muonsach/quanly/${encodeURIComponent(maTheoDoiMuon)}/trasach`,
      null,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )

    return response.data
  }

  // Độc giả gia hạn. Backend tự quyết định hạn trả mới.
  async renewLoan(token, maTheoDoiMuon) {
    const response = await api.put(`/muonsach/${encodeURIComponent(maTheoDoiMuon)}/giahan`, null, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Nhân viên xử lý trả bình thường, hỏng hoặc mất sách.
  async processLoan(token, maTheoDoiMuon, data) {
    const response = await api.put(
      `/muonsach/quanly/${encodeURIComponent(maTheoDoiMuon)}/xuly`,
      data,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )

    return response.data
  }

  // Xác nhận đã thu đủ khoản tiền được backend chốt.
  async confirmPayment(token, maTheoDoiMuon) {
    const response = await api.put(
      `/muonsach/quanly/${encodeURIComponent(maTheoDoiMuon)}/thanhtoan`,
      null,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )

    return response.data
  }

  // Xác nhận sách đã sửa xong.
  async completeRepair(token, maTheoDoiMuon) {
    const response = await api.put(
      `/muonsach/quanly/${encodeURIComponent(maTheoDoiMuon)}/suaxong`,
      null,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )

    return response.data
  }
}

export default new TheoDoiMuonService()
