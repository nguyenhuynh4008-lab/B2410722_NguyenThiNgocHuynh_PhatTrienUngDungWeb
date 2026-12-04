<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'
import DocGiaService from '@/services/docgia.service'

const router = useRouter()
const staff = useStaffAuthStore()

// Danh sách và từ khóa tìm kiếm.
const readers = ref([])
const keyword = ref('')

// Độc giả đang được xem chi tiết.
const selectedReader = ref(null)

// Trạng thái xử lý.
const loading = ref(true)
const detailLoading = ref(false)
const updatingCode = ref('')

const errorMessage = ref('')
const successMessage = ref('')

const busy = computed(() => {
  return loading.value || detailLoading.value || updatingCode.value !== ''
})

const statusLabels = {
  active: 'Hoạt động',
  blocked: 'Đã khóa',
}

// Ngày sinh đang lưu dưới dạng YYYY-MM-DD.
function formatBirthDate(value) {
  if (!value) {
    return '—'
  }

  return value.slice(0, 10).split('-').reverse().join('/')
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

// Lấy danh sách theo từ khóa.
async function loadReaders() {
  loading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  selectedReader.value = null

  try {
    readers.value = await DocGiaService.getAll(staff.token, keyword.value)
  } catch (error) {
    handleError(error, 'Không thể tải danh sách độc giả. Vui lòng thử lại.')
  } finally {
    loading.value = false
  }
}

// Xóa từ khóa và xem lại toàn bộ danh sách.
function resetSearch() {
  keyword.value = ''
  loadReaders()
}

// Lấy thông tin mới nhất của độc giả được chọn.
async function viewReader(reader) {
  detailLoading.value = true
  selectedReader.value = null
  errorMessage.value = ''
  successMessage.value = ''

  try {
    selectedReader.value = await DocGiaService.getByCode(staff.token, reader.MaDocGia)
  } catch (error) {
    handleError(error, 'Không thể tải thông tin độc giả. Vui lòng thử lại.')
  } finally {
    detailLoading.value = false
  }
}

// Đổi trạng thái giữa active và blocked.
async function changeStatus(reader) {
  if (!['active', 'blocked'].includes(reader.TrangThai)) {
    return
  }

  const nextStatus = reader.TrangThai === 'active' ? 'blocked' : 'active'

  const action = nextStatus === 'blocked' ? 'Khóa' : 'Mở khóa'
  const fullName = `${reader.HoLot} ${reader.Ten}`

  const accepted = window.confirm(`${action} tài khoản của độc giả "${fullName}"?`)

  if (!accepted) {
    return
  }

  updatingCode.value = reader.MaDocGia
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const data = await DocGiaService.updateStatus(staff.token, reader.MaDocGia, nextStatus)

    // Cập nhật trạng thái tại dòng trong bảng.
    reader.TrangThai = nextStatus

    // Đồng bộ bảng chi tiết nếu đang xem cùng độc giả.
    if (selectedReader.value?.MaDocGia === reader.MaDocGia) {
      selectedReader.value.TrangThai = nextStatus
    }

    successMessage.value =
      data.message ||
      (nextStatus === 'blocked' ? 'Đã khóa tài khoản độc giả.' : 'Đã mở khóa tài khoản độc giả.')
  } catch (error) {
    handleError(error, 'Không thể thay đổi trạng thái tài khoản. Vui lòng thử lại.')
  } finally {
    updatingCode.value = ''
  }
}

onMounted(loadReaders)
</script>

<template>
  <section>
    <h1 class="h3 mb-4">Quản lý độc giả</h1>

    <!-- Tìm kiếm theo thông tin backend hỗ trợ. -->
    <form
      v-show="!selectedReader && !detailLoading"
      class="row g-2 mb-4"
      @submit.prevent="loadReaders"
    >
      <div class="col-12 col-md">
        <label for="reader-keyword" class="visually-hidden"> Từ khóa tìm độc giả </label>

        <input
          id="reader-keyword"
          v-model="keyword"
          type="search"
          class="form-control"
          placeholder="Nhập họ, tên, email hoặc mã độc giả..."
          maxlength="100"
          :disabled="busy"
        />
      </div>

      <div class="col-auto">
        <button type="submit" class="btn btn-success" :disabled="busy">Tìm kiếm</button>
      </div>

      <div class="col-auto">
        <button type="button" class="btn btn-outline-success" :disabled="busy" @click="resetSearch">
          Xem tất cả
        </button>
      </div>
    </form>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}

      <button
        type="button"
        class="btn btn-outline-danger btn-sm ms-2"
        :disabled="busy"
        @click="loadReaders"
      >
        Tải lại danh sách
      </button>
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <!-- Thông tin chi tiết chỉ được xem. -->
    <p v-if="detailLoading">Đang tải thông tin độc giả...</p>

    <article v-else-if="selectedReader" class="card shadow-sm mb-4">
      <div class="card-body p-4">
        <div class="d-flex align-items-center justify-content-between gap-3 mb-3">
          <h2 class="h5 mb-0">Chi tiết độc giả</h2>

          <button
            type="button"
            class="btn btn-outline-secondary btn-sm"
            :disabled="busy"
            @click="selectedReader = null"
          >
            Đóng
          </button>
        </div>

        <dl class="row mb-0">
          <dt class="col-sm-4">Mã độc giả</dt>
          <dd class="col-sm-8 text-break">
            {{ selectedReader.MaDocGia }}
          </dd>

          <dt class="col-sm-4">Họ tên</dt>
          <dd class="col-sm-8">
            {{ selectedReader.HoLot }}
            {{ selectedReader.Ten }}
          </dd>

          <dt class="col-sm-4">Email</dt>
          <dd class="col-sm-8 text-break">
            {{ selectedReader.Email }}
          </dd>

          <dt class="col-sm-4">Ngày sinh</dt>
          <dd class="col-sm-8">
            {{ formatBirthDate(selectedReader.NgaySinh) }}
          </dd>

          <dt class="col-sm-4">Phái</dt>
          <dd class="col-sm-8">
            {{ selectedReader.Phai }}
          </dd>

          <dt class="col-sm-4">Địa chỉ</dt>
          <dd class="col-sm-8">
            {{ selectedReader.DiaChi }}
          </dd>

          <dt class="col-sm-4">Điện thoại</dt>
          <dd class="col-sm-8">
            {{ selectedReader.DienThoai }}
          </dd>

          <dt class="col-sm-4">Trạng thái</dt>
          <dd class="col-sm-8">
            {{ statusLabels[selectedReader.TrangThai] || 'Chưa xác định' }}
          </dd>
        </dl>
      </div>
    </article>
    <div v-show="!selectedReader && !detailLoading">
      <p v-if="loading">Đang tải danh sách độc giả...</p>

      <p v-else-if="!errorMessage && readers.length === 0">Không tìm thấy độc giả phù hợp.</p>

      <div v-else-if="readers.length > 0" class="table-responsive">
        <table class="table table-bordered table-hover align-middle">
          <thead class="table-brand">
            <tr>
              <th>Họ tên</th>
              <th>Email</th>
              <th>Điện thoại</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="reader in readers" :key="reader.MaDocGia">
              <td>{{ reader.HoLot }} {{ reader.Ten }}</td>
              <td>{{ reader.Email }}</td>
              <td>{{ reader.DienThoai }}</td>

              <td>
                <span
                  class="badge"
                  :class="reader.TrangThai === 'active' ? 'text-bg-success' : 'text-bg-secondary'"
                >
                  {{ statusLabels[reader.TrangThai] || 'Chưa xác định' }}
                </span>
              </td>

              <td>
                <div class="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="btn btn-outline-success btn-sm"
                    :disabled="busy"
                    @click="viewReader(reader)"
                  >
                    Xem chi tiết
                  </button>

                  <button
                    v-if="reader.TrangThai === 'active' || reader.TrangThai === 'blocked'"
                    type="button"
                    class="btn btn-sm"
                    :class="
                      reader.TrangThai === 'active' ? 'btn-outline-danger' : 'btn-outline-success'
                    "
                    :disabled="busy"
                    @click="changeStatus(reader)"
                  >
                    {{
                      updatingCode === reader.MaDocGia
                        ? 'Đang xử lý...'
                        : reader.TrangThai === 'active'
                          ? 'Khóa'
                          : 'Mở khóa'
                    }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
