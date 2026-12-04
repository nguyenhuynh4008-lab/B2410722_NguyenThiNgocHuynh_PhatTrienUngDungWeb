<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'
import NhanVienService from '@/services/nhanvien.service'
import { dateForInput, formatDateOnly, todayInVietnam } from '@/utils/date-only'

const router = useRouter()
const staff = useStaffAuthStore()
const today = todayInVietnam()

// Danh sách và từ khóa.
const employees = ref([])
const keyword = ref('')
const selectedEmployee = ref(null)
const detailPanel = ref(null)

async function showEmployeeDetails(employee) {
  if (busy.value) return

  selectedEmployee.value = employee

  await nextTick()

  detailPanel.value?.focus({ preventScroll: true })
  detailPanel.value?.scrollIntoView({ block: 'start' })
}

// Trạng thái xử lý.
const loading = ref(true)
const saving = ref(false)
const changingCode = ref('')

const busy = computed(() => {
  return loading.value || saving.value || changingCode.value !== ''
})

const errorMessage = ref('')
const successMessage = ref('')

// Trạng thái biểu mẫu.
const formVisible = ref(false)
const editingMSNV = ref('')
const isEditing = computed(() => editingMSNV.value !== '')
const showPassword = ref(false)

const form = reactive({
  MSNV: '',
  HoTenNV: '',
  ChucVu: 'Nhân viên',
  DiaChi: '',
  SoDienThoai: '',
  Password: '',
})

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

function closeForm() {
  formVisible.value = false
  editingMSNV.value = ''
  form.Password = ''
  showPassword.value = false
}

// Xử lý lỗi và kiểm tra lại phiên khi bị từ chối quyền.
async function handleError(error, fallbackMessage) {
  const status = error.response?.status

  if (status === 401) {
    employees.value = []
    selectedEmployee.value = null
    closeForm()
    staff.logout()

    await router.replace({ name: 'nhanvien-dangnhap' })
    return
  }

  if (status === 403) {
    employees.value = []
    selectedEmployee.value = null
    closeForm()

    // Kiểm tra xem tài khoản bị khóa hay chỉ mất quyền quản lý.
    await staff.restoreSession()

    if (!staff.token) {
      await router.replace({ name: 'nhanvien-dangnhap' })
      return
    }

    // Nhân viên vẫn có phiên hợp lệ thì về trang tài khoản.
    if (!staff.sessionError && !staff.isManager) {
      await router.replace({ name: 'nhanvien-home' })
      return
    }
  }

  errorMessage.value = error.response?.data?.message || fallbackMessage
}

// Lấy danh sách hoặc tìm kiếm.
async function loadEmployees() {
  loading.value = true
  selectedEmployee.value = null
  clearMessages()

  try {
    employees.value = await NhanVienService.getAll(staff.token, keyword.value)

    return true
  } catch (error) {
    await handleError(error, 'Không thể tải danh sách nhân viên. Vui lòng thử lại.')

    return false
  } finally {
    loading.value = false
  }
}

function resetSearch() {
  keyword.value = ''
  loadEmployees()
}

// Mở biểu mẫu thêm tài khoản.
function openCreate() {
  if (busy.value) return
  selectedEmployee.value = null

  editingMSNV.value = ''

  Object.assign(form, {
    MSNV: '',
    HoTenNV: '',
    ChucVu: 'Nhân viên',
    DiaChi: '',
    SoDienThoai: '',
    Password: '',
    NgaySinh: '',
    Phai: '',
    NgayVaoLam: '',
  })

  clearMessages()
  showPassword.value = false
  formVisible.value = true
}

// Điền dữ liệu để sửa hồ sơ.
function openEdit(employee) {
  if (busy.value) return
  selectedEmployee.value = null

  editingMSNV.value = employee.MSNV

  Object.assign(form, {
    MSNV: employee.MSNV,
    HoTenNV: employee.HoTenNV,
    ChucVu: employee.ChucVu,
    DiaChi: employee.DiaChi,
    SoDienThoai: employee.SoDienThoai,
    Password: '',
    NgaySinh: dateForInput(employee.NgaySinh),
    Phai: employee.Phai ?? '',
    NgayVaoLam: dateForInput(employee.NgayVaoLam),
  })

  clearMessages()
  showPassword.value = false
  formVisible.value = true
}

// Thêm hoặc cập nhật hồ sơ.
async function saveEmployee() {
  if (busy.value) return

  clearMessages()

  // Chỉ yêu cầu mật khẩu khi thêm tài khoản.
  if (
    !isEditing.value &&
    (!form.Password.trim() ||
      form.Password.length < 8 ||
      new TextEncoder().encode(form.Password).length > 72)
  ) {
    errorMessage.value = 'Mật khẩu phải có ít nhất 8 ký tự và không quá 72 byte UTF-8.'
    return
  }

  const wasEditing = isEditing.value
  const targetMSNV = editingMSNV.value

  const data = {
    HoTenNV: form.HoTenNV,
    NgaySinh: form.NgaySinh,
    Phai: form.Phai,
    NgayVaoLam: form.NgayVaoLam,
    ChucVu: form.ChucVu,
    DiaChi: form.DiaChi,
    SoDienThoai: form.SoDienThoai,
  }

  saving.value = true

  try {
    let result

    if (wasEditing) {
      result = await NhanVienService.update(staff.token, targetMSNV, data)

      // Nếu sửa chính mình, đồng bộ tên và chức vụ trên giao diện.
      if (targetMSNV === staff.nhanVien?.MSNV) {
        staff.nhanVien = result.nhanvien
      }
    } else {
      result = await NhanVienService.create(staff.token, {
        MSNV: form.MSNV.trim().toUpperCase(),
        ...data,
        Password: form.Password,
      })
    }

    closeForm()

    // Nếu vừa đổi chính mình thành Nhân viên, về trang tài khoản.
    if (!staff.isManager) {
      await router.replace({ name: 'nhanvien-home' })
      return
    }

    keyword.value = ''
    const refreshed = await loadEmployees()

    if (refreshed) {
      successMessage.value = result.message || 'Đã lưu thông tin nhân viên.'
    }
  } catch (error) {
    await handleError(error, 'Không thể lưu thông tin nhân viên. Vui lòng thử lại.')
  } finally {
    saving.value = false
  }
}

// Khóa hoặc mở khóa.
async function changeStatus(employee) {
  if (busy.value) return

  const status = employee.TrangThai === 'active' ? 'blocked' : 'active'

  if (employee.MSNV === staff.nhanVien?.MSNV && status === 'blocked') {
    return
  }

  const action = status === 'blocked' ? 'Khóa' : 'Mở khóa'

  const confirmed = window.confirm(`${action} tài khoản ${employee.MSNV} — ${employee.HoTenNV}?`)

  if (!confirmed) return

  changingCode.value = employee.MSNV
  clearMessages()

  try {
    const result = await NhanVienService.updateStatus(staff.token, employee.MSNV, status)

    const refreshed = await loadEmployees()

    if (refreshed) {
      successMessage.value = result.message || 'Đã cập nhật trạng thái nhân viên.'
    }
  } catch (error) {
    await handleError(error, 'Không thể thay đổi trạng thái. Vui lòng thử lại.')
  } finally {
    changingCode.value = ''
  }
}

onMounted(loadEmployees)
</script>

<template>
  <section>
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <h1 class="h3 mb-0">Quản lý nhân viên</h1>

      <button type="button" class="btn btn-success" :disabled="busy" @click="openCreate">
        <i class="bi bi-plus-lg me-1" aria-hidden="true"></i>
        Thêm nhân viên
      </button>
    </div>

    <!-- Tìm kiếm. -->
    <form
      v-if="!formVisible && !selectedEmployee"
      class="row g-2 mb-4"
      @submit.prevent="loadEmployees"
    >
      <div class="col-12 col-md">
        <label for="employee-keyword" class="visually-hidden"> Tìm nhân viên </label>

        <input
          id="employee-keyword"
          v-model="keyword"
          type="search"
          class="form-control"
          placeholder="Nhập mã, họ tên, chức vụ hoặc điện thoại..."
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

    <!-- Thông báo. -->
    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}

      <button
        v-if="!formVisible"
        type="button"
        class="btn btn-outline-danger btn-sm ms-2"
        :disabled="busy"
        @click="loadEmployees"
      >
        Thử lại
      </button>
    </div>

    <div v-if="successMessage" class="alert alert-success" role="status">
      {{ successMessage }}
    </div>

    <!-- Biểu mẫu thêm/sửa. -->
    <div v-if="formVisible" class="card shadow-sm mb-4">
      <div class="card-body p-4">
        <h2 class="h5 mb-3">
          {{ isEditing ? 'Sửa thông tin nhân viên' : 'Thêm nhân viên' }}
        </h2>

        <form @submit.prevent="saveEmployee">
          <fieldset :disabled="busy">
            <div class="row g-3">
              <div class="col-md-6">
                <label for="employee-code" class="form-label"> Mã nhân viên </label>

                <input
                  id="employee-code"
                  v-model="form.MSNV"
                  type="text"
                  class="form-control"
                  pattern="[A-Za-z0-9_\-]{1,30}"
                  maxlength="30"
                  title="Tối đa 30 ký tự: chữ, số, gạch ngang hoặc gạch dưới"
                  :readonly="isEditing"
                  required
                />
              </div>

              <div class="col-md-6">
                <label for="employee-name" class="form-label"> Họ tên </label>

                <input
                  id="employee-name"
                  v-model="form.HoTenNV"
                  type="text"
                  class="form-control"
                  maxlength="150"
                  required
                />
              </div>

              <div class="col-md-4">
                <label for="employee-birthday" class="form-label"> Ngày sinh </label>

                <input
                  id="employee-birthday"
                  v-model="form.NgaySinh"
                  type="date"
                  class="form-control"
                  :max="today"
                />
              </div>

              <div class="col-md-4">
                <label for="employee-gender" class="form-label"> Giới tính </label>

                <select id="employee-gender" v-model="form.Phai" class="form-select">
                  <option value="">Chưa cập nhật</option>
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>

              <div class="col-md-4">
                <label for="employee-start-date" class="form-label"> Ngày vào làm </label>

                <input
                  id="employee-start-date"
                  v-model="form.NgayVaoLam"
                  type="date"
                  class="form-control"
                  :min="form.NgaySinh || undefined"
                  :max="today"
                />
              </div>

              <div class="col-md-6">
                <label for="employee-position" class="form-label"> Chức vụ </label>

                <select id="employee-position" v-model="form.ChucVu" class="form-select" required>
                  <option value="Nhân viên">Nhân viên</option>
                  <option value="Quản lý">Quản lý</option>
                </select>
              </div>

              <div class="col-md-6">
                <label for="employee-phone" class="form-label"> Điện thoại </label>

                <input
                  id="employee-phone"
                  v-model="form.SoDienThoai"
                  type="tel"
                  class="form-control"
                  pattern="0[0-9]{9}"
                  maxlength="10"
                  title="Nhập 10 chữ số, bắt đầu bằng số 0"
                  required
                />
              </div>

              <div class="col-12">
                <label for="employee-address" class="form-label"> Địa chỉ </label>

                <input
                  id="employee-address"
                  v-model="form.DiaChi"
                  type="text"
                  class="form-control"
                  maxlength="500"
                  required
                />
              </div>

              <div v-if="!isEditing" class="col-12">
                <label for="employee-password" class="form-label"> Mật khẩu ban đầu </label>

                <div class="input-group">
                  <input
                    id="employee-password"
                    v-model="form.Password"
                    :type="showPassword ? 'text' : 'password'"
                    class="form-control"
                    autocomplete="new-password"
                    minlength="8"
                    maxlength="72"
                    required
                  />

                  <button
                    type="button"
                    class="btn btn-outline-success"
                    :aria-label="showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'"
                    :aria-pressed="showPassword"
                    aria-controls="employee-password"
                    @click="showPassword = !showPassword"
                  >
                    <i
                      :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"
                      aria-hidden="true"
                    ></i>
                  </button>
                </div>

                <div class="form-text">Mật khẩu có ít nhất 8 ký tự.</div>
              </div>

              <div class="col-12">
                <p class="text-secondary small mb-0">
                  Hệ thống luôn cần ít nhất một quản lý đang hoạt động.
                  <span v-if="isEditing">
                    Biểu mẫu này không thay đổi mã nhân viên và mật khẩu.
                  </span>
                </p>
              </div>

              <div class="col-12 d-flex gap-2">
                <button type="submit" class="btn btn-success">
                  {{ saving ? 'Đang lưu...' : 'Lưu nhân viên' }}
                </button>

                <button type="button" class="btn btn-outline-secondary" @click="closeForm">
                  Đóng biểu mẫu
                </button>
              </div>
            </div>
          </fieldset>
        </form>
      </div>
    </div>

    <!-- Chi tiết nhân viên. -->
    <div
      v-if="selectedEmployee"
      ref="detailPanel"
      class="card shadow-sm mb-4"
      tabindex="-1"
      role="region"
      aria-labelledby="employee-detail-title"
    >
      <div class="card-body p-4">
        <div class="d-flex justify-content-between align-items-center gap-3 mb-4">
          <h2 id="employee-detail-title" class="h5 mb-0">Chi tiết nhân viên</h2>

          <button
            type="button"
            class="btn btn-outline-secondary btn-sm"
            @click="selectedEmployee = null"
          >
            Đóng
          </button>
        </div>

        <dl class="row mb-0">
          <dt class="col-sm-4 mb-sm-3">Mã nhân viên</dt>
          <dd class="col-sm-8 mb-3 text-break">
            {{ selectedEmployee.MSNV }}
          </dd>

          <dt class="col-sm-4 mb-sm-3">Họ tên</dt>
          <dd class="col-sm-8 mb-3 text-break">
            {{ selectedEmployee.HoTenNV }}
          </dd>

          <dt class="col-sm-4 mb-sm-3">Ngày sinh</dt>
          <dd class="col-sm-8 mb-3">
            {{ formatDateOnly(selectedEmployee.NgaySinh) }}
          </dd>

          <dt class="col-sm-4 mb-sm-3">Giới tính</dt>
          <dd class="col-sm-8 mb-3">
            {{ selectedEmployee.Phai || 'Chưa cập nhật' }}
          </dd>

          <dt class="col-sm-4 mb-sm-3">Chức vụ</dt>
          <dd class="col-sm-8 mb-3">
            {{ selectedEmployee.ChucVu }}
          </dd>

          <dt class="col-sm-4 mb-sm-3">Ngày vào làm</dt>
          <dd class="col-sm-8 mb-3">
            {{ formatDateOnly(selectedEmployee.NgayVaoLam) }}
          </dd>

          <dt class="col-sm-4 mb-sm-3">Địa chỉ</dt>
          <dd class="col-sm-8 mb-3 text-break">
            {{ selectedEmployee.DiaChi || 'Chưa cập nhật' }}
          </dd>

          <dt class="col-sm-4 mb-sm-3">Điện thoại</dt>
          <dd class="col-sm-8 mb-3">
            {{ selectedEmployee.SoDienThoai || 'Chưa cập nhật' }}
          </dd>

          <dt class="col-sm-4 mb-sm-0">Trạng thái</dt>
          <dd class="col-sm-8 mb-0">
            <span
              class="badge"
              :class="
                selectedEmployee.TrangThai === 'active' ? 'text-bg-success' : 'text-bg-secondary'
              "
            >
              {{ selectedEmployee.TrangThai === 'active' ? 'Hoạt động' : 'Đã khóa' }}
            </span>
          </dd>
        </dl>
      </div>
    </div>

    <template v-if="!formVisible && !selectedEmployee">
      <!-- Danh sách. -->
      <p v-if="loading" role="status">Đang tải danh sách nhân viên...</p>

      <p v-else-if="!errorMessage && employees.length === 0">Không tìm thấy nhân viên phù hợp.</p>

      <div v-else-if="employees.length > 0" class="table-responsive">
        <table class="table table-bordered table-hover align-middle">
          <thead class="table-brand">
            <tr>
              <th>Mã nhân viên</th>
              <th>Họ tên</th>
              <th>Chức vụ</th>
              <th>Điện thoại</th>
              <th>Địa chỉ</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="employee in employees" :key="employee.MSNV">
              <td>{{ employee.MSNV }}</td>

              <td>
                <div>
                  {{ employee.HoTenNV }}

                  <span v-if="employee.MSNV === staff.nhanVien?.MSNV" class="text-secondary small">
                    (Bạn)
                  </span>
                </div>
              </td>

              <td>{{ employee.ChucVu }}</td>
              <td>{{ employee.SoDienThoai }}</td>
              <td>{{ employee.DiaChi }}</td>

              <td>
                <span
                  class="badge"
                  :class="employee.TrangThai === 'active' ? 'text-bg-success' : 'text-bg-secondary'"
                >
                  {{ employee.TrangThai === 'active' ? 'Hoạt động' : 'Đã khóa' }}
                </span>
              </td>

              <td>
                <div class="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="btn btn-outline-success btn-sm"
                    :disabled="busy"
                    @click="showEmployeeDetails(employee)"
                  >
                    Xem chi tiết
                  </button>
                  <button
                    type="button"
                    class="btn btn-outline-success btn-sm"
                    :disabled="busy"
                    @click="openEdit(employee)"
                  >
                    Sửa
                  </button>

                  <button
                    type="button"
                    class="btn btn-sm text-nowrap"
                    :class="
                      employee.TrangThai === 'active' ? 'btn-outline-danger' : 'btn-outline-success'
                    "
                    :disabled="busy || employee.MSNV === staff.nhanVien?.MSNV"
                    :title="
                      employee.MSNV === staff.nhanVien?.MSNV
                        ? 'Không thể tự khóa tài khoản đang sử dụng'
                        : ''
                    "
                    @click="changeStatus(employee)"
                  >
                    {{
                      changingCode === employee.MSNV
                        ? 'Đang xử lý...'
                        : employee.TrangThai === 'active'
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
    </template>
  </section>
</template>
