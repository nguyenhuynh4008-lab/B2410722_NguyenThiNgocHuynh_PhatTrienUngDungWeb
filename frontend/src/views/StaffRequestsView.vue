<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'
import YeuCauMuonService from '@/services/yeucaumuon.service'
import DocGiaService from '@/services/docgia.service'

const router = useRouter()
const staff = useStaffAuthStore()

// Dữ liệu và bộ lọc.
const requests = ref([])
const readers = ref([])
const filterStatus = ref('pending')

// Trạng thái xử lý.
const loading = ref(true)
const processingCode = ref('')

const busy = computed(() => {
  return loading.value || processingCode.value !== ''
})

const errorMessage = ref('')
const successMessage = ref('')

// Biểu mẫu từ chối yêu cầu.
const rejectingRequest = ref(null)
const rejectionReason = ref('')

const statusLabels = {
  pending: 'Chờ duyệt',
  approved: 'Chờ nhận',
  rejected: 'Bị từ chối',
  cancelled: 'Đã hủy',
  expired: 'Hết hạn nhận',
  collected: 'Đã nhận sách',
}

const statusClasses = {
  pending: 'text-bg-warning',
  approved: 'text-bg-primary',
  rejected: 'text-bg-danger',
  cancelled: 'text-bg-secondary',
  expired: 'text-bg-secondary',
  collected: 'text-bg-success',
}

const page = ref(1)
const pageSize = 10

const totalPages = computed(() => Math.max(1, Math.ceil(requests.value.length / pageSize)))

const pageItems = computed(() => {
  const start = (page.value - 1) * pageSize
  return requests.value.slice(start, start + pageSize)
})

// Đổi trạng thái lọc thì về trang 1.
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

// Tìm tên độc giả từ mã được lưu trong yêu cầu.
function getReaderName(maDocGia) {
  const reader = readers.value.find((item) => item.MaDocGia === maDocGia)

  return reader ? `${reader.HoLot} ${reader.Ten}` : maDocGia
}

// Định dạng thời gian.
function formatDateTime(value) {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date)
}

// Xử lý lỗi API.
function handleError(error, fallbackMessage) {
  const status = error.response?.status

  if (status === 401 || status === 403) {
    staff.logout()
    router.replace({ name: 'nhanvien-dangnhap' })
    return
  }

  errorMessage.value = error.response?.data?.message || fallbackMessage
}

// Tải yêu cầu và thông tin để hiển thị tên độc giả.
async function loadData() {
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  rejectingRequest.value = null
  rejectionReason.value = ''

  try {
    const [requestList, readerList] = await Promise.all([
      YeuCauMuonService.getAllForStaff(staff.token, filterStatus.value),
      DocGiaService.getAll(staff.token),
    ])

    requests.value = requestList
    readers.value = readerList
  } catch (error) {
    handleError(error, 'Không thể tải danh sách yêu cầu. Vui lòng thử lại.')
  } finally {
    loading.value = false
  }
}

// Hàm dùng chung để gửi quyết định duyệt hoặc từ chối.
async function submitDecision(request, dongY, lyDo = '') {
  processingCode.value = request.MaYeuCau
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const data = await YeuCauMuonService.decide(staff.token, request.MaYeuCau, dongY, lyDo)

    await loadData()

    successMessage.value = data.message || (dongY ? 'Đã duyệt yêu cầu.' : 'Đã từ chối yêu cầu.')
  } catch (error) {
    handleError(error, 'Không thể xử lý yêu cầu. Vui lòng thử lại.')
  } finally {
    processingCode.value = ''
  }
}

// Xác nhận trước khi duyệt.
async function approveRequest(request) {
  const accepted = window.confirm(
    `Duyệt yêu cầu mượn sách "${request.TenSach}" của ${getReaderName(request.MaDocGia)}?`,
  )

  if (!accepted) {
    return
  }

  await submitDecision(request, true)
}

// Mở biểu mẫu nhập lý do từ chối.
function openReject(request) {
  rejectingRequest.value = request
  rejectionReason.value = ''
  errorMessage.value = ''
  successMessage.value = ''
}

// Gửi quyết định từ chối.
async function rejectRequest() {
  if (!rejectingRequest.value) {
    return
  }

  const reason = rejectionReason.value.trim()

  if (!reason) {
    errorMessage.value = 'Vui lòng nhập lý do từ chối.'
    return
  }

  await submitDecision(rejectingRequest.value, false, reason)
}

// Xác nhận độc giả đã nhận sách trực tiếp.
async function handoverRequest(request) {
  const accepted = window.confirm(
    `Xác nhận đã giao sách "${request.TenSach}" cho ${getReaderName(request.MaDocGia)}?`,
  )

  if (!accepted) {
    return
  }

  processingCode.value = request.MaYeuCau
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const data = await YeuCauMuonService.handover(staff.token, request.MaYeuCau)

    await loadData()

    successMessage.value = data.message || 'Đã xác nhận giao sách.'
  } catch (error) {
    handleError(error, 'Không thể xác nhận giao sách. Vui lòng thử lại.')
  } finally {
    processingCode.value = ''
  }
}

onMounted(loadData)
</script>

<template>
  <section>
    <h1 class="h3 mb-4">Quản lý yêu cầu mượn</h1>

    <!-- Lọc theo trạng thái. -->
    <div class="row g-2 align-items-end mb-4">
      <div class="col-md-5">
        <label for="request-status" class="form-label"> Trạng thái yêu cầu </label>

        <select
          id="request-status"
          v-model="filterStatus"
          class="form-select"
          :disabled="busy"
          @change="loadData"
        >
          <option value="">Tất cả</option>
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Chờ nhận</option>
          <option value="collected">Đã nhận sách</option>
          <option value="rejected">Bị từ chối</option>
          <option value="cancelled">Đã hủy</option>
          <option value="expired">Hết hạn nhận</option>
        </select>
      </div>

      <div class="col-auto">
        <button type="button" class="btn btn-outline-success" :disabled="busy" @click="loadData">
          <i class="bi bi-arrow-clockwise me-1"></i>
          Làm mới
        </button>
      </div>
    </div>

    <p class="text-muted">
      Yêu cầu đã duyệt được giữ sách trong 2 ngày. Chỉ xác nhận giao khi độc giả đã nhận sách tại
      thư viện.
    </p>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <!-- Biểu mẫu từ chối. -->
    <div v-if="rejectingRequest" class="card shadow-sm mb-4">
      <div class="card-body p-4">
        <h2 class="h5">Từ chối yêu cầu</h2>

        <p>
          {{ rejectingRequest.TenSach }}
          —
          {{ getReaderName(rejectingRequest.MaDocGia) }}
        </p>

        <form @submit.prevent="rejectRequest">
          <fieldset :disabled="busy">
            <div class="mb-3">
              <label for="rejection-reason" class="form-label"> Lý do từ chối </label>

              <textarea
                id="rejection-reason"
                v-model="rejectionReason"
                class="form-control"
                rows="3"
                maxlength="500"
                required
              ></textarea>
            </div>

            <div class="d-flex gap-2">
              <button type="submit" class="btn btn-danger">Xác nhận từ chối</button>

              <button
                type="button"
                class="btn btn-outline-secondary"
                @click="rejectingRequest = null"
              >
                Đóng
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>

    <p v-if="loading">Đang tải danh sách yêu cầu...</p>

    <p v-else-if="!errorMessage && requests.length === 0">Không có yêu cầu ở trạng thái đã chọn.</p>

    <div v-else-if="requests.length > 0" class="table-responsive">
      <table class="table table-bordered align-middle">
        <thead class="table-brand">
          <tr>
            <th>Độc giả</th>
            <th>Tên sách</th>
            <th>Ngày gửi</th>
            <th>Trạng thái</th>
            <th>Hạn nhận</th>
            <th>Lý do</th>
            <th>Thao tác</th>
          </tr>
        </thead>

        <tbody>
          <tr v-for="request in pageItems" :key="request.MaYeuCau">
            <td class="text-break">
              {{ getReaderName(request.MaDocGia) }}
            </td>

            <td>{{ request.TenSach }}</td>

            <td>
              {{ formatDateTime(request.NgayTao) }}
            </td>

            <td>
              <span class="badge" :class="statusClasses[request.TrangThai] || 'text-bg-secondary'">
                {{ statusLabels[request.TrangThai] || request.TrangThai }}
              </span>
            </td>

            <td>
              {{ formatDateTime(request.HanNhan) }}
            </td>

            <td>{{ request.LyDo || '—' }}</td>

            <td>
              <details class="mb-3">
                <summary class="text-success text-nowrap">Người thực hiện</summary>

                <div class="small mt-2">
                  <div v-if="request.MSNVXuLy || request.NgayXuLy" class="mb-2">
                    <strong>Người duyệt / từ chối:</strong>
                    <div>{{ request.MSNVXuLy || 'Chưa ghi nhận' }}</div>
                    <div class="text-secondary">
                      {{ formatDateTime(request.NgayXuLy) }}
                    </div>
                  </div>

                  <div v-if="request.MSNVGiao || request.NgayNhan">
                    <strong>Người giao sách:</strong>
                    <div>{{ request.MSNVGiao || 'Chưa ghi nhận' }}</div>
                    <div class="text-secondary">
                      {{ formatDateTime(request.NgayNhan) }}
                    </div>
                  </div>

                  <div
                    v-if="
                      !request.MSNVXuLy &&
                      !request.NgayXuLy &&
                      !request.MSNVGiao &&
                      !request.NgayNhan
                    "
                    class="text-secondary"
                  >
                    Chưa ghi nhận thao tác của nhân viên.
                  </div>
                </div>
              </details>
              <!-- Chỉ yêu cầu đang chờ mới được xử lý. -->
              <div
                v-if="request.TrangThai === 'pending' && request.ConHieuLuc === true"
                class="d-flex flex-wrap gap-2"
              >
                <button
                  type="button"
                  class="btn btn-success btn-sm"
                  :disabled="busy"
                  @click="approveRequest(request)"
                >
                  Duyệt
                </button>

                <button
                  type="button"
                  class="btn btn-outline-danger btn-sm"
                  :disabled="busy"
                  @click="openReject(request)"
                >
                  Từ chối
                </button>
              </div>

              <!-- Chỉ yêu cầu đã duyệt mới có nút giao. -->
              <button
                v-else-if="request.TrangThai === 'approved' && request.ConHieuLuc === true"
                type="button"
                class="btn btn-success btn-sm text-nowrap"
                :disabled="busy"
                @click="handoverRequest(request)"
              >
                Giao sách
              </button>

              <span v-else>—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div
      v-if="!loading && !errorMessage && requests.length > 0"
      class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3"
    >
      <p class="mb-0 text-secondary" role="status">
        {{ requests.length }} yêu cầu · Trang {{ page }}/{{ totalPages }}
      </p>

      <nav v-if="totalPages > 1" aria-label="Phân trang yêu cầu" class="d-flex gap-2">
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
