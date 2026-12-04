<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import TheoDoiMuonService from '@/services/theodoimuon.service'

const router = useRouter()
const auth = useAuthStore()

const loans = ref([])
const loading = ref(true)
const errorMessage = ref('')
const successMessage = ref('')
const renewingCode = ref('')

const busy = computed(() => loading.value || renewingCode.value !== '')

const conditions = {
  normal: 'Bình thường',
  damaged: 'Hỏng sửa được',
  unusable: 'Hỏng không thể sử dụng',
  lost: 'Mất sách',
}

const paymentLabels = {
  unpaid: 'Chưa thanh toán',
  paid: 'Đã thanh toán',
  not_required: 'Không phải thanh toán',
}

function hasSettlement(loan) {
  return (
    loan.TrangThaiXuLy === 'resolved' && Number.isSafeInteger(loan.TongTien) && loan.TongTien >= 0
  )
}

const unpaidLoans = computed(() =>
  loans.value.filter(
    (loan) => hasSettlement(loan) && loan.TrangThaiThanhToan === 'unpaid' && loan.TongTien > 0,
  ),
)

const totalUnpaid = computed(() =>
  unpaidLoans.value.reduce((total, loan) => total + loan.TongTien, 0),
)

const overdueCount = computed(
  () => loans.value.filter((loan) => loan.TrangThai === 'borrowing' && loan.QuaHan).length,
)

const pendingCount = computed(
  () => loans.value.filter((loan) => loan.TrangThaiXuLy === 'pending' || loan.DangGhiXuLy).length,
)

const page = ref(1)
const pageSize = 10

const totalPages = computed(() => Math.max(1, Math.ceil(loans.value.length / pageSize)))

const pageItems = computed(() => {
  const start = (page.value - 1) * pageSize
  return loans.value.slice(start, start + pageSize)
})

watch(
  totalPages,
  (lastPage) => {
    page.value = Math.min(page.value, lastPage)
  },
  { flush: 'sync' },
)

function changePage(target) {
  if (!busy.value && target >= 1 && target <= totalPages.value) {
    page.value = target
  }
}

function formatDate(value) {
  const date = value ? new Date(value) : null

  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
      }).format(date)
    : '—'
}

function formatMoney(value) {
  return Number.isSafeInteger(value) && value >= 0
    ? new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
      }).format(value)
    : '—'
}

function statusLabel(loan) {
  if (loan.DangGhiXuLy) return 'Đang chốt xử lý'
  if (loan.TrangThai === 'returned') return 'Đã trả'
  if (loan.TrangThai === 'lost') return 'Đã ghi nhận mất'

  if (loan.TrangThai === 'borrowing') {
    return loan.QuaHan ? 'Quá hạn' : 'Đang mượn'
  }

  return 'Chưa xác định'
}

function statusClass(loan) {
  if (loan.DangGhiXuLy) return 'text-bg-warning'
  if (loan.TrangThai === 'returned') return 'text-bg-success'

  return loan.TrangThai === 'lost' || loan.QuaHan ? 'text-bg-danger' : 'text-bg-primary'
}

// Chuỗi rỗng nghĩa là có thể gửi yêu cầu gia hạn.
// Backend vẫn kiểm tra lại tất cả điều kiện.
function renewalReason(loan) {
  if (loan.TrangThai !== 'borrowing' || loan.NgayTra != null) {
    return 'Chỉ gia hạn sách đang mượn.'
  }

  if (loan.DangGhiXuLy || ['pending', 'resolved'].includes(loan.TrangThaiXuLy)) {
    return 'Lượt mượn đang được xử lý.'
  }

  const count = loan.SoLanGiaHan === undefined ? 0 : loan.SoLanGiaHan

  if (!Number.isSafeInteger(count) || count < 0) {
    return 'Thông tin gia hạn chưa hợp lệ. Vui lòng liên hệ nhân viên.'
  }

  if (count >= 1) return 'Đã sử dụng lượt gia hạn.'

  const due = loan.HanTra ? new Date(loan.HanTra).getTime() : NaN

  if (!Number.isFinite(due)) {
    return 'Chưa có hạn trả hợp lệ.'
  }

  if (loan.QuaHan || due <= Date.now()) {
    return 'Sách đã đến hoặc quá hạn trả.'
  }

  if (loans.value.some((item) => item.TrangThaiXuLy === 'pending' || item.DangGhiXuLy)) {
    return 'Bạn có vụ việc về sách chưa hoàn tất xử lý.'
  }

  if (
    loans.value.some(
      (item) =>
        item.TrangThai === 'borrowing' &&
        (item.QuaHan || (item.HanTra && new Date(item.HanTra).getTime() <= Date.now())),
    )
  ) {
    return 'Bạn còn sách quá hạn cần trả.'
  }

  if (loans.value.some((item) => item.TrangThaiThanhToan === 'unpaid' && item.TongTien > 0)) {
    return 'Bạn còn khoản phạt hoặc bồi thường chưa thanh toán.'
  }

  return ''
}

async function handleError(error, fallback) {
  if ([401, 403].includes(error.response?.status)) {
    loans.value = []
    successMessage.value = ''

    auth.logout()
    await router.replace({ name: 'dangnhap' })
    return
  }

  errorMessage.value = error.response?.data?.message || fallback
}

async function renewLoan(loan) {
  if (busy.value) return

  errorMessage.value = ''
  successMessage.value = ''

  const reason = renewalReason(loan)

  if (reason) {
    errorMessage.value = reason
    return
  }

  const confirmed = window.confirm(
    `Gia hạn sách "${loan.TenSach || loan.MaSach}" thêm 7 ngày từ hạn trả ${formatDate(loan.HanTra)}? Mỗi lượt mượn chỉ được gia hạn một lần.`,
  )

  if (!confirmed) return

  renewingCode.value = loan.MaTheoDoiMuon

  try {
    const data = await TheoDoiMuonService.renewLoan(auth.token, loan.MaTheoDoiMuon)

    const updated = data?.luotmuon

    if (!updated || updated.MaTheoDoiMuon !== loan.MaTheoDoiMuon) {
      throw new Error('Invalid renewal response')
    }

    // Sử dụng dữ liệu backend trả về để cập nhật đúng dòng.
    loans.value = loans.value.map((item) =>
      item.MaTheoDoiMuon === updated.MaTheoDoiMuon ? updated : item,
    )

    successMessage.value =
      `Đã gia hạn "${updated.TenSach || updated.MaSach}". ` +
      `Hạn trả mới: ${formatDate(updated.HanTra)}.`
  } catch (error) {
    if (error.response?.status === 409) {
      // Dữ liệu có thể đã thay đổi ở cửa sổ khác.
      if (await loadLoans()) {
        await handleError(error, 'Lượt mượn đã thay đổi. Vui lòng kiểm tra lại.')
      }
    } else {
      await handleError(error, 'Không thể xác nhận kết quả gia hạn. Vui lòng làm mới lịch sử mượn.')
    }
  } finally {
    renewingCode.value = ''
  }
}

async function loadLoans() {
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const data = await TheoDoiMuonService.getMine(auth.token)

    if (!Array.isArray(data)) {
      throw new Error('Invalid response')
    }

    loans.value = data
    return true
  } catch (error) {
    loans.value = []

    await handleError(error, 'Không thể tải lịch sử mượn. Vui lòng thử lại.')

    return false
  } finally {
    loading.value = false
  }
}

onMounted(loadLoans)
</script>

<template>
  <section>
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <h1 class="h3 mb-0">Lịch sử mượn và xử lý sách</h1>

      <button class="btn btn-outline-success" :disabled="busy" @click="loadLoans">Làm mới</button>
    </div>

    <p class="text-muted">Theo dõi lượt mượn, tình trạng sách và các khoản phạt hoặc bồi thường.</p>

    <p class="text-muted small">
      Mỗi lượt mượn được gia hạn một lần, thêm 7 ngày tính từ hạn trả cũ. Chỉ gia hạn trước hạn trả
      và khi không còn khoản chưa thanh toán hoặc vụ việc đang xử lý.
    </p>

    <p v-if="loading">Đang tải lịch sử mượn...</p>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      <p>{{ errorMessage }}</p>

      <button class="btn btn-outline-danger" :disabled="busy" @click="loadLoans">Thử lại</button>
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <div v-if="!loading && !errorMessage && loans.length === 0">
      <p>Bạn chưa có lượt mượn sách.</p>

      <RouterLink :to="{ name: 'sach' }" class="btn btn-success"> Khám phá sách </RouterLink>
    </div>

    <template v-if="!loading && loans.length > 0">
      <div
        v-if="unpaidLoans.length || overdueCount || pendingCount"
        class="alert alert-warning"
        role="status"
      >
        <p class="fw-semibold mb-2">Bạn đang tạm dừng mượn thêm sách.</p>

        <p v-if="overdueCount" class="mb-1">
          Có {{ overdueCount }} lượt đang quá hạn. Vui lòng trả sách tại thư viện.
        </p>

        <p v-if="pendingCount" class="mb-1">
          Có {{ pendingCount }} lượt chưa hoàn tất xử lý. Vui lòng liên hệ nhân viên.
        </p>

        <p v-if="unpaidLoans.length" class="mb-0">
          Còn {{ unpaidLoans.length }} khoản chưa thanh toán, tổng {{ formatMoney(totalUnpaid) }}.
          Vui lòng thanh toán tại thư viện.
        </p>
      </div>

      <div class="table-responsive">
        <table class="table table-bordered table-hover align-middle">
          <thead class="table-brand">
            <tr>
              <th>Sách / trạng thái</th>
              <th>Thời gian</th>
              <th>Kết quả xử lý</th>
              <th>Phạt / bồi thường</th>
              <th>Gia hạn</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="loan in pageItems" :key="loan.MaTheoDoiMuon || loan._id">
              <td>
                <div class="fw-semibold mb-2">
                  {{ loan.TenSach || loan.MaSach }}
                </div>

                <span class="badge" :class="statusClass(loan)">
                  {{ statusLabel(loan) }}
                </span>

                <div v-if="loan.SoNgayQuaHan > 0" class="small text-danger mt-1">
                  {{ loan.TrangThai === 'borrowing' ? 'Quá hạn' : 'Trả / xử lý trễ' }}
                  {{ loan.SoNgayQuaHan }} ngày
                </div>
              </td>

              <td class="small">
                <div>Mượn: {{ formatDate(loan.NgayMuon) }}</div>
                <div>Hạn trả: {{ formatDate(loan.HanTra) }}</div>

                <div v-if="loan.SoLanGiaHan > 0" class="mt-2">
                  <div class="text-success">Đã gia hạn {{ loan.SoLanGiaHan }} lần</div>

                  <div>
                    Hạn trước gia hạn:
                    {{ formatDate(loan.HanTraTruocGiaHan) }}
                  </div>

                  <div>Gia hạn lúc: {{ formatDate(loan.NgayGiaHan) }}</div>
                </div>

                <div v-if="loan.TrangThai === 'lost'">
                  Xử lý mất: {{ formatDate(loan.NgayXuLy) }}
                </div>

                <div v-else>Ngày trả: {{ formatDate(loan.NgayTra) }}</div>
              </td>

              <td>
                <div>
                  {{ conditions[loan.TinhTrangSach] || 'Chưa ghi nhận xử lý' }}
                </div>

                <div v-if="loan.TrangThaiSuaChua === 'pending'" class="small mt-1">
                  Sách đang chờ sửa
                </div>

                <div v-if="loan.TrangThaiSuaChua === 'completed'" class="small text-success mt-1">
                  Đã sửa xong: {{ formatDate(loan.NgaySuaXong) }}
                </div>

                <div v-if="loan.GhiChuXuLy" class="small text-break mt-2">
                  {{ loan.GhiChuXuLy }}
                </div>
              </td>

              <td>
                <template v-if="hasSettlement(loan)">
                  <div class="small">
                    Phạt quá hạn:
                    {{ formatMoney(loan.TienPhatQuaHan) }}
                  </div>

                  <div class="small">
                    Bồi thường:
                    {{ formatMoney(loan.TienBoiThuong) }}
                  </div>

                  <div class="fw-semibold mb-2">Tổng: {{ formatMoney(loan.TongTien) }}</div>

                  <span
                    class="badge"
                    :class="
                      loan.TrangThaiThanhToan === 'unpaid' ? 'text-bg-warning' : 'text-bg-success'
                    "
                  >
                    {{ paymentLabels[loan.TrangThaiThanhToan] || 'Chưa ghi nhận' }}
                  </span>

                  <div v-if="loan.TrangThaiThanhToan === 'paid'" class="small mt-1">
                    Thanh toán:
                    {{ formatDate(loan.NgayThanhToan) }}
                  </div>
                </template>

                <template v-else-if="loan.TrangThai === 'borrowing'">
                  <div>
                    Phạt quá hạn dự kiến:
                    {{ formatMoney(loan.TienPhatQuaHanDuKien) }}
                  </div>

                  <div class="small text-secondary">
                    Khoản phạt được chốt khi trả hoặc xử lý mất sách.
                  </div>
                </template>

                <span v-else class="text-secondary"> Chưa ghi nhận khoản thu </span>
              </td>

              <td>
                <template v-if="loan.TrangThai === 'borrowing'">
                  <button
                    type="button"
                    class="btn btn-outline-success btn-sm"
                    :disabled="busy || Boolean(renewalReason(loan))"
                    @click="renewLoan(loan)"
                  >
                    {{
                      renewingCode === loan.MaTheoDoiMuon ? 'Đang gia hạn...' : 'Gia hạn +7 ngày'
                    }}
                  </button>

                  <div class="small text-secondary mt-2">
                    {{ renewalReason(loan) || 'Còn một lượt gia hạn.' }}
                  </div>
                </template>

                <span v-else class="text-secondary">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <div
      v-if="!loading && !errorMessage && loans.length > 0"
      class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3"
    >
      <p class="mb-0 text-secondary" role="status">
        {{ loans.length }} lượt mượn · Trang {{ page }}/{{ totalPages }}
      </p>

      <nav v-if="totalPages > 1" aria-label="Phân trang lịch sử mượn" class="d-flex gap-2">
        <button
          type="button"
          class="btn btn-outline-success btn-sm"
          :disabled="busy || page <= 1"
          @click="changePage(page - 1)"
        >
          Trước
        </button>

        <button
          type="button"
          class="btn btn-outline-success btn-sm"
          :disabled="busy || page >= totalPages"
          @click="changePage(page + 1)"
        >
          Sau
        </button>
      </nav>
    </div>
  </section>
</template>
