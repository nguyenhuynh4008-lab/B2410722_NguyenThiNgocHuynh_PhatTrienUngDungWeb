<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'
import TheoDoiMuonService from '@/services/theodoimuon.service'
import DocGiaService from '@/services/docgia.service'

const router = useRouter()
const staff = useStaffAuthStore()

const loans = ref([])
const readers = ref([])
const filterStatus = ref('borrowing')
const loading = ref(true)
const processingCode = ref('')
const errorMessage = ref('')
const successMessage = ref('')
const selectedLoan = ref(null)

const form = reactive({
  TinhTrangSach: 'normal',
  NgungChoMuon: false,
  GhiChuXuLy: '',
})

const busy = computed(() => loading.value || processingCode.value !== '')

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

const displayedLoans = computed(() =>
  loans.value.filter((loan) => {
    if (filterStatus.value === 'overdue') {
      return loan.TrangThai === 'borrowing' && loan.QuaHan
    }

    if (filterStatus.value === 'unpaid') return canPay(loan)
    if (filterStatus.value === 'repair') return canRepair(loan)
    if (filterStatus.value === 'processing') return loan.DangGhiXuLy === true

    return true
  }),
)

const page = ref(1)
const pageSize = 10

const totalPages = computed(() => Math.max(1, Math.ceil(displayedLoans.value.length / pageSize)))

const pageItems = computed(() => {
  const start = (page.value - 1) * pageSize
  return displayedLoans.value.slice(start, start + pageSize)
})

// Đổi bộ lọc thì quay về trang 1.
watch(
  filterStatus,
  () => {
    page.value = 1
  },
  { flush: 'sync' },
)

// Sau khi xử lý, lùi về trang còn dữ liệu nếu cần.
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

function getReaderName(code) {
  const reader = readers.value.find((item) => item.MaDocGia === code)

  return reader ? [reader.HoLot, reader.Ten].filter(Boolean).join(' ') || code : code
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

function hasSettlement(loan) {
  return (
    loan.TrangThaiXuLy === 'resolved' && Number.isSafeInteger(loan.TongTien) && loan.TongTien >= 0
  )
}

function canPay(loan) {
  return (
    hasSettlement(loan) &&
    ['returned', 'lost'].includes(loan.TrangThai) &&
    loan.TrangThaiThanhToan === 'unpaid' &&
    loan.TongTien > 0
  )
}

function canRepair(loan) {
  return (
    loan.TrangThai === 'returned' &&
    loan.TrangThaiXuLy === 'resolved' &&
    loan.TinhTrangSach === 'damaged' &&
    loan.TrangThaiSuaChua === 'pending'
  )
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

async function handleError(error, fallback) {
  if ([401, 403].includes(error.response?.status)) {
    loans.value = []
    readers.value = []
    selectedLoan.value = null

    staff.logout()
    await router.replace({ name: 'nhanvien-dangnhap' })
    return
  }

  errorMessage.value = error.response?.data?.message || fallback
}

async function loadData() {
  loading.value = true
  selectedLoan.value = null
  errorMessage.value = ''
  successMessage.value = ''

  const serverStatus =
    {
      overdue: 'borrowing',
      unpaid: '',
      repair: 'returned',
      processing: 'borrowing',
    }[filterStatus.value] ?? filterStatus.value

  try {
    const [loanList, readerList] = await Promise.all([
      TheoDoiMuonService.getAllForStaff(staff.token, serverStatus),
      DocGiaService.getAll(staff.token),
    ])

    if (!Array.isArray(loanList) || !Array.isArray(readerList)) {
      throw new Error('Invalid response')
    }

    loans.value = loanList
    readers.value = readerList

    return true
  } catch (error) {
    loans.value = []
    readers.value = []

    await handleError(error, 'Không thể tải danh sách mượn. Vui lòng thử lại.')

    return false
  } finally {
    loading.value = false
  }
}

function openProcess(loan) {
  if (busy.value || loan.TrangThai !== 'borrowing' || loan.DangGhiXuLy) return

  selectedLoan.value = loan

  Object.assign(form, {
    TinhTrangSach: 'normal',
    NgungChoMuon: false,
    GhiChuXuLy: '',
  })

  errorMessage.value = ''
  successMessage.value = ''
}

function changeCondition() {
  form.NgungChoMuon = form.TinhTrangSach === 'damaged'
}

async function runAction(loan, operation) {
  if (busy.value) return

  processingCode.value = loan.MaTheoDoiMuon
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const data = await operation()

    if (await loadData()) {
      successMessage.value = data.message || 'Đã cập nhật lượt mượn.'
    }
  } catch (error) {
    if (error.response?.status === 409) {
      if (await loadData()) {
        await handleError(error, 'Lượt mượn đã thay đổi.')
      }
    } else {
      await handleError(error, 'Không thể thực hiện thao tác. Vui lòng thử lại.')
    }
  } finally {
    processingCode.value = ''
  }
}

async function submitProcess() {
  const loan = selectedLoan.value
  if (!loan || busy.value) return

  const note = form.GhiChuXuLy.trim()

  if (
    !Object.hasOwn(conditions, form.TinhTrangSach) ||
    note.length > 1000 ||
    (form.TinhTrangSach !== 'normal' && !note)
  ) {
    errorMessage.value = 'Ghi rõ tình trạng hỏng hoặc mất sách, tối đa 1000 ký tự.'
    return
  }

  const message =
    form.TinhTrangSach === 'lost'
      ? `Xác nhận ghi nhận mất sách "${loan.TenSach || loan.MaSach}" của ${getReaderName(loan.MaDocGia)}?`
      : `Xác nhận đã nhận lại sách "${loan.TenSach || loan.MaSach}". Tình trạng: ${conditions[form.TinhTrangSach]}?`

  if (!window.confirm(message)) return

  const payload = {
    TinhTrangSach: form.TinhTrangSach,
    NgungChoMuon: form.TinhTrangSach === 'damaged' && form.NgungChoMuon,
    GhiChuXuLy: note,
  }

  await runAction(loan, () =>
    TheoDoiMuonService.processLoan(staff.token, loan.MaTheoDoiMuon, payload),
  )
}

async function resumeProcess(loan) {
  if (busy.value || !loan.DangGhiXuLy || loan.TrangThai !== 'borrowing') return

  const confirmed = window.confirm(
    `Tiếp tục hoàn tất kết quả xử lý đã ghi nhận cho "${loan.TenSach || loan.MaSach}"?`,
  )

  if (!confirmed) return

  await runAction(loan, () =>
    TheoDoiMuonService.processLoan(staff.token, loan.MaTheoDoiMuon, { TinhTrangSach: 'normal' }),
  )
}

async function collectPayment(loan) {
  if (busy.value || !canPay(loan)) return

  const confirmed = window.confirm(
    `Xác nhận đã thu đủ ${formatMoney(loan.TongTien)} từ ${getReaderName(loan.MaDocGia)} cho "${loan.TenSach || loan.MaSach}"?`,
  )

  if (!confirmed) return

  await runAction(loan, () => TheoDoiMuonService.confirmPayment(staff.token, loan.MaTheoDoiMuon))
}

async function finishRepair(loan) {
  if (busy.value || !canRepair(loan)) return

  const confirmed = window.confirm(
    `Xác nhận sách "${loan.TenSach || loan.MaSach}" đã sửa xong và sử dụng được?`,
  )

  if (!confirmed) return

  await runAction(loan, () => TheoDoiMuonService.completeRepair(staff.token, loan.MaTheoDoiMuon))
}

onMounted(loadData)
</script>

<template>
  <section>
    <h1 class="h3 mb-4">Theo dõi mượn và xử lý sách</h1>

    <div class="d-flex flex-wrap align-items-end gap-2 mb-3">
      <div>
        <label for="loan-status" class="form-label">Lọc lượt mượn</label>

        <select
          id="loan-status"
          v-model="filterStatus"
          class="form-select"
          :disabled="busy"
          @change="loadData"
        >
          <option value="">Tất cả</option>
          <option value="borrowing">Đang mượn</option>
          <option value="overdue">Quá hạn</option>
          <option value="returned">Đã trả</option>
          <option value="lost">Đã ghi nhận mất</option>
          <option value="unpaid">Chưa thanh toán</option>
          <option value="repair">Đang chờ sửa</option>
        </select>
      </div>

      <button class="btn btn-outline-success" :disabled="busy" @click="loadData">Làm mới</button>
    </div>

    <p class="text-secondary">
      Kiểm tra sách khi nhận trả. Chỉ xác nhận thu tiền sau khi đã nhận đủ tiền từ độc giả.
    </p>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <form v-if="selectedLoan" class="card card-body mb-4" @submit.prevent="submitProcess">
      <h2 class="h5">Xử lý: {{ selectedLoan.TenSach || selectedLoan.MaSach }}</h2>

      <p>
        {{ getReaderName(selectedLoan.MaDocGia) }}
        · {{ selectedLoan.MaTheoDoiMuon }}
      </p>

      <fieldset :disabled="busy">
        <label for="book-condition" class="form-label">Tình trạng sách</label>

        <select
          id="book-condition"
          v-model="form.TinhTrangSach"
          class="form-select mb-3"
          @change="changeCondition"
        >
          <option v-for="(label, value) in conditions" :key="value" :value="value">
            {{ label }}
          </option>
        </select>

        <div v-if="form.TinhTrangSach === 'damaged'" class="form-check mb-3">
          <input
            id="stop-lending"
            v-model="form.NgungChoMuon"
            type="checkbox"
            class="form-check-input"
          />

          <label for="stop-lending" class="form-check-label">
            Tạm ngừng cho mượn quyển này để sửa
          </label>
        </div>

        <label for="settlement-note" class="form-label">
          Ghi chú
          {{ form.TinhTrangSach === 'normal' ? '(không bắt buộc)' : '(bắt buộc)' }}
        </label>

        <textarea
          id="settlement-note"
          v-model="form.GhiChuXuLy"
          class="form-control mb-3"
          rows="3"
          maxlength="1000"
          :required="form.TinhTrangSach !== 'normal'"
        ></textarea>

        <p class="text-secondary small">
          Số tiền được chốt khi xác nhận xử lý. Phạt quá hạn có thể thay đổi theo thời điểm xử lý.
        </p>

        <div class="d-flex gap-2">
          <button class="btn btn-success" type="submit">
            {{ busy ? 'Đang xử lý...' : 'Xác nhận xử lý' }}
          </button>

          <button class="btn btn-outline-secondary" type="button" @click="selectedLoan = null">
            Hủy
          </button>
        </div>
      </fieldset>
    </form>

    <p v-if="loading">Đang tải danh sách mượn...</p>

    <p v-else-if="!errorMessage && displayedLoans.length === 0">Không có lượt mượn phù hợp.</p>

    <div v-else-if="displayedLoans.length" class="table-responsive">
      <table class="table table-bordered table-hover align-middle">
        <thead class="table-brand">
          <tr>
            <th>Độc giả</th>
            <th>Sách</th>
            <th>Thời gian</th>
            <th>Phạt / bồi thường</th>
            <th>Thanh toán / sửa chữa</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="loan in pageItems" :key="loan.MaTheoDoiMuon || loan._id">
            <td>{{ getReaderName(loan.MaDocGia) }}</td>

            <td>
              <div class="fw-semibold">
                {{ loan.TenSach || loan.MaSach }}
              </div>

              <div class="small text-secondary mb-2">
                {{ loan.MaSach }}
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

              <div v-if="loan.TrangThai === 'lost'">Xử lý mất: {{ formatDate(loan.NgayXuLy) }}</div>

              <div v-else>Ngày trả: {{ formatDate(loan.NgayTra) }}</div>
            </td>

            <td>
              <div>
                {{ conditions[loan.TinhTrangSach] || 'Chưa ghi nhận xử lý' }}
              </div>

              <template v-if="hasSettlement(loan)">
                <div class="small">Quá hạn: {{ formatMoney(loan.TienPhatQuaHan) }}</div>

                <div class="small">Bồi thường: {{ formatMoney(loan.TienBoiThuong) }}</div>

                <div class="fw-semibold">Tổng: {{ formatMoney(loan.TongTien) }}</div>
              </template>

              <div v-else-if="loan.TrangThai === 'borrowing'" class="small">
                Phạt quá hạn dự kiến:
                {{ formatMoney(loan.TienPhatQuaHanDuKien) }}
              </div>

              <div v-else class="small text-secondary">Chưa ghi nhận khoản thu</div>

              <div v-if="loan.GhiChuXuLy" class="small mt-1 text-break">
                {{ loan.GhiChuXuLy }}
              </div>
            </td>

            <td>
              <span
                v-if="hasSettlement(loan)"
                class="badge"
                :class="
                  loan.TrangThaiThanhToan === 'unpaid' ? 'text-bg-warning' : 'text-bg-success'
                "
              >
                {{ paymentLabels[loan.TrangThaiThanhToan] || 'Chưa ghi nhận' }}
              </span>

              <span v-else class="text-secondary small"> Chưa ghi nhận thanh toán </span>

              <div v-if="loan.TrangThaiThanhToan === 'paid'" class="small mt-1">
                Thu: {{ formatDate(loan.NgayThanhToan) }}
              </div>

              <div
                v-if="loan.TrangThaiSuaChua === 'pending'"
                class="text-warning-emphasis small mt-2"
              >
                Đang chờ sửa
              </div>

              <div v-if="loan.TrangThaiSuaChua === 'completed'" class="text-success small mt-2">
                Đã sửa xong: {{ formatDate(loan.NgaySuaXong) }}
              </div>
            </td>

            <td>
              <details class="mb-3">
                <summary class="text-success text-nowrap">Người thực hiện</summary>

                <div class="small mt-2">
                  <div class="mb-2">
                    <strong>Người giao sách:</strong>
                    <div>{{ loan.MSNVGiao || 'Chưa ghi nhận' }}</div>
                    <div class="text-secondary">
                      {{ formatDate(loan.NgayMuon) }}
                    </div>
                  </div>

                  <div v-if="loan.TrangThai === 'returned' || loan.MSNVNhanTra" class="mb-2">
                    <strong>Người nhận trả:</strong>
                    <div>{{ loan.MSNVNhanTra || 'Chưa ghi nhận' }}</div>
                    <div class="text-secondary">
                      {{ formatDate(loan.NgayTra) }}
                    </div>
                  </div>

                  <div v-if="loan.MSNVXuLy || loan.NgayXuLy" class="mb-2">
                    <strong>Người ghi nhận xử lý:</strong>
                    <div>{{ loan.MSNVXuLy || 'Chưa ghi nhận' }}</div>
                    <div class="text-secondary">
                      {{ formatDate(loan.NgayXuLy) }}
                    </div>
                  </div>

                  <div v-if="loan.TrangThaiThanhToan === 'paid'" class="mb-2">
                    <strong>Người xác nhận thu tiền:</strong>
                    <div>{{ loan.MSNVThuTien || 'Chưa ghi nhận' }}</div>
                    <div class="text-secondary">
                      {{ formatDate(loan.NgayThanhToan) }}
                    </div>
                  </div>

                  <div v-if="loan.TrangThaiSuaChua === 'completed'">
                    <strong>Người xác nhận sửa xong:</strong>
                    <div>{{ loan.MSNVSuaXong || 'Chưa ghi nhận' }}</div>
                    <div class="text-secondary">
                      {{ formatDate(loan.NgaySuaXong) }}
                    </div>
                  </div>
                </div>
              </details>

              <div class="d-flex flex-column gap-2">
                <button
                  v-if="loan.TrangThai === 'borrowing' && !loan.DangGhiXuLy"
                  class="btn btn-outline-success btn-sm"
                  :disabled="busy"
                  @click="openProcess(loan)"
                >
                  Xử lý trả / mất
                </button>

                <button
                  v-if="loan.TrangThai === 'borrowing' && loan.DangGhiXuLy"
                  class="btn btn-outline-warning btn-sm"
                  :disabled="busy"
                  @click="resumeProcess(loan)"
                >
                  Tiếp tục xử lý
                </button>

                <button
                  v-if="canPay(loan)"
                  class="btn btn-success btn-sm"
                  :disabled="busy"
                  @click="collectPayment(loan)"
                >
                  Xác nhận thu tiền
                </button>

                <button
                  v-if="canRepair(loan)"
                  class="btn btn-outline-success btn-sm"
                  :disabled="busy"
                  @click="finishRepair(loan)"
                >
                  Đã sửa xong
                </button>

                <span v-if="loan.TrangThai !== 'borrowing' && !canPay(loan) && !canRepair(loan)">
                  —
                </span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div
      v-if="!loading && !errorMessage && displayedLoans.length > 0"
      class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3"
    >
      <p class="mb-0 text-secondary" role="status">
        {{ displayedLoans.length }} lượt mượn · Trang {{ page }}/{{ totalPages }}
      </p>

      <nav v-if="totalPages > 1" aria-label="Phân trang lượt mượn" class="d-flex gap-2">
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
