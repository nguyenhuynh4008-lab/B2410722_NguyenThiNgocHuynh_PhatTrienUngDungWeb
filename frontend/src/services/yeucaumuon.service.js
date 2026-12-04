import api from './api.service'

class YeuCauMuonService {
  // Độc giả gửi yêu cầu mượn sách.
  async create(token, maSach) {
    const response = await api.post(
      '/yeucaumuon',
      {
        MaSach: maSach,
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )

    return response.data
  }

  // Độc giả xem các yêu cầu của chính mình.
  async getMine(token) {
    const response = await api.get('/yeucaumuon', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Độc giả hủy yêu cầu đang chờ duyệt.
  async cancel(token, maYeuCau) {
    const response = await api.put(`/yeucaumuon/${encodeURIComponent(maYeuCau)}/huy`, null, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Nhân viên xem danh sách yêu cầu.
  async getAllForStaff(token, trangThai = '') {
    const response = await api.get('/yeucaumuon/quanly', {
      params: {
        trangthai: trangThai,
      },
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    return response.data
  }

  // Nhân viên duyệt hoặc từ chối.
  // Hỗ trợ truyền object hoặc cặp DongY, LyDo.
  async decide(token, maYeuCau, decision, lyDo = '') {
    const data =
      decision !== null && typeof decision === 'object'
        ? decision
        : {
            DongY: decision,
            LyDo: lyDo,
          }

    const response = await api.put(
      `/yeucaumuon/quanly/${encodeURIComponent(maYeuCau)}/xuly`,
      data,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    )

    return response.data
  }

  // Nhân viên xác nhận đã giao sách.
  async handover(token, maYeuCau) {
    const response = await api.put(
      `/yeucaumuon/quanly/${encodeURIComponent(maYeuCau)}/giaosach`,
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

export default new YeuCauMuonService()
