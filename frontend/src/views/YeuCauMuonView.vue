<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import YeuCauMuonService from '@/services/yeucaumuon.service'

const router = useRouter()
const auth = useAuthStore()

// Danh sách yêu cầu của độc giả hiện tại.
const requests = ref([])

// Trạng thái tải và mã yêu cầu đang được hủy.
const loading = ref(true)
const cancelingCode = ref('')

const errorMessage = ref('')
const successMessage = ref('')
const busy = computed(() => loading.value || cancelingCode.value !== '')

const page = ref(1)
const pageSize = 10

const totalPages = computed(() => Math.max(1, Math.ceil(requests.value.length / pageSize)))

const pageItems = computed(() => {
  const start = (page.value - 1) * pageSize
  return requests.value.slice(start, start + pageSize)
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

// Chuyển trạng thái lưu trong database thành chữ dễ đọc.
const statusLabels = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt – chờ nhận',
  rejected: 'Bị từ chối',
  cancelled: 'Đã hủy',
  expired: 'Hết hạn nhận',
  collected: 'Đã nhận sách',
}

// Màu nhãn trạng thái của Bootstrap.
const statusClasses = {
  pending: 'text-bg-warning',
  approved: 'text-bg-primary',
  rejected: 'text-bg-danger',
  cancelled: 'text-bg-secondary',
  expired: 'text-bg-secondary',
  collected: 'text-bg-success',
}

// Định dạng thời gian để người dùng dễ đọc.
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

// Xử lý lỗi của API yêu cầu đăng nhập.
function handleError(error, fallbackMessage) {
  const status = error.response?.status

  if (status === 401 || status === 403) {
    auth.logout()
    router.replace({ name: 'dangnhap' })
    return
  }

  errorMessage.value = error.response?.data?.message || fallbackMessage
}

// Lấy danh sách yêu cầu của chính độc giả.
async function loadRequests() {
  loading.value = true
  errorMessage.value = ''

  try {
    requests.value = await YeuCauMuonService.getMine(auth.token)
  } catch (error) {
    handleError(error, 'Không thể tải danh sách yêu cầu. Vui lòng thử lại.')
  } finally {
    loading.value = false
  }
}

// Hủy yêu cầu và tải lại danh sách mới nhất.
async function cancelRequest(request) {
  errorMessage.value = ''
  successMessage.value = ''
  cancelingCode.value = request.MaYeuCau

  try {
    const data = await YeuCauMuonService.cancel(auth.token, request.MaYeuCau)

    await loadRequests()

    successMessage.value = data.message || 'Đã hủy yêu cầu mượn sách.'
  } catch (error) {
    handleError(error, 'Không thể hủy yêu cầu. Vui lòng thử lại.')
  } finally {
    cancelingCode.value = ''
  }
}

onMounted(loadRequests)
</script>

<template>
  <section>
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <h1 class="h3 mb-0">Yêu cầu mượn của tôi</h1>

      <button
        type="button"
        class="btn btn-outline-success"
        :disabled="loading || cancelingCode !== ''"
        @click="loadRequests"
      >
        <i class="bi bi-arrow-clockwise me-1"></i>
        Làm mới
      </button>
    </div>

    <p class="text-muted">Bạn chỉ có thể hủy yêu cầu đang chờ duyệt.</p>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <p v-if="loading">Đang tải danh sách yêu cầu...</p>

    <div v-else-if="!errorMessage">
      <div v-if="requests.length === 0">
        <p>Bạn chưa có yêu cầu mượn sách.</p>

        <RouterLink :to="{ name: 'sach' }" class="btn btn-success"> Khám phá sách </RouterLink>
      </div>

      <div v-else class="table-responsive">
        <table class="table table-bordered align-middle">
          <thead class="table-brand">
            <tr>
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
              <td>{{ request.TenSach }}</td>

              <td>
                {{ formatDateTime(request.NgayTao) }}
              </td>

              <td>
                <span
                  class="badge"
                  :class="statusClasses[request.TrangThai] || 'text-bg-secondary'"
                >
                  {{ statusLabels[request.TrangThai] || request.TrangThai }}
                </span>
              </td>

              <td>
                {{ formatDateTime(request.HanNhan) }}
              </td>

              <td>{{ request.LyDo || '—' }}</td>

              <td>
                <button
                  v-if="request.TrangThai === 'pending' && request.ConHieuLuc === true"
                  type="button"
                  class="btn btn-outline-danger btn-sm text-nowrap"
                  :disabled="cancelingCode !== ''"
                  @click="cancelRequest(request)"
                >
                  {{ cancelingCode === request.MaYeuCau ? 'Đang hủy...' : 'Hủy yêu cầu' }}
                </button>

                <span v-else>—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <div
      v-if="!loading && !errorMessage && requests.length > 0"
      class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3"
    >
      <p class="mb-0 text-secondary" role="status">
        {{ requests.length }} yêu cầu · Trang {{ page }}/{{ totalPages }}
      </p>

      <nav v-if="totalPages > 1" aria-label="Phân trang yêu cầu của tôi" class="d-flex gap-2">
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
