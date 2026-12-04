<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'
import NhatKyService from '@/services/nhatky.service'

const router = useRouter()
const staff = useStaffAuthStore()

const emptyFilters = {
  msnv: '',
  chucnang: '',
  hanhdong: '',
  trangthai: '',
  tungay: '',
  denngay: '',
}

const filters = reactive({ ...emptyFilters })
const appliedFilters = ref({ ...emptyFilters })

const items = ref([])
const total = ref(0)
const page = ref(1)
const totalPages = ref(1)
const limit = 10

const loading = ref(true)
const errorMessage = ref('')
const forbidden = ref(false)

let requestId = 0

const moduleLabels = {
  sach: 'Sách',
  nhaxuatban: 'Nhà xuất bản',
  docgia: 'Độc giả',
  nhanvien: 'Nhân viên',
}

const actionLabels = {
  create: 'Thêm mới',
  update: 'Cập nhật',
  delete: 'Xóa',
  block: 'Khóa tài khoản',
  unblock: 'Mở khóa tài khoản',
}

const statusLabels = {
  success: 'Thành công',
  pending: 'Chưa chốt kết quả',
  failed: 'Thất bại',
  unconfirmed: 'Chưa xác nhận',
}

const statusClasses = {
  success: 'text-bg-success',
  pending: 'text-bg-warning',
  failed: 'text-bg-danger',
  unconfirmed: 'text-bg-secondary',
}

const fieldLabels = {
  MaSach: 'Mã sách',
  TenSach: 'Tên sách',
  DonGia: 'Đơn giá (đồng)',
  SoQuyen: 'Số quyển',
  NamXuatBan: 'Năm xuất bản',
  MaNXB: 'Mã nhà xuất bản',
  TacGia: 'Tác giả',
  AnhBia: 'Ảnh bìa',
  MoTa: 'Mô tả',
  TenNXB: 'Tên nhà xuất bản',
  DiaChi: 'Địa chỉ',
  MSNV: 'Mã nhân viên',
  HoTenNV: 'Họ tên nhân viên',
  NgaySinh: 'Ngày sinh',
  Phai: 'Giới tính',
  NgayVaoLam: 'Ngày vào làm',
  ChucVu: 'Chức vụ',
  SoDienThoai: 'Số điện thoại',
  TrangThai: 'Trạng thái tài khoản',
}

const firstItem = computed(() => (total.value ? (page.value - 1) * limit + 1 : 0))

const lastItem = computed(() => Math.min(page.value * limit, total.value))

function formatDate(value) {
  const date = value ? new Date(value) : null

  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'Asia/Ho_Chi_Minh',
      }).format(date)
    : '—'
}

function formatValue(value, field) {
  if (value === null || value === undefined) return '—'
  if (value === '') return '(trống)'

  if (field === 'TrangThai') {
    return (
      {
        active: 'Hoạt động',
        blocked: 'Đã khóa',
      }[value] || String(value)
    )
  }

  return String(value)
}

function changesOf(item) {
  return item.TrangThai === 'success' ? item.ThayDoi || [] : item.ThayDoiDuKien || []
}

async function loadData(targetPage = 1) {
  const currentRequest = ++requestId

  loading.value = true
  errorMessage.value = ''
  forbidden.value = false
  items.value = []

  try {
    const data = await NhatKyService.getAll(staff.token, {
      ...appliedFilters.value,
      page: targetPage,
      limit,
    })

    if (currentRequest !== requestId) return

    if (
      !Array.isArray(data?.items) ||
      !Number.isSafeInteger(data.total) ||
      data.total < 0 ||
      !Number.isSafeInteger(data.page) ||
      data.page < 1 ||
      !Number.isSafeInteger(data.totalPages) ||
      data.totalPages < 1
    ) {
      throw new Error('Invalid audit response')
    }

    items.value = data.items
    total.value = data.total
    page.value = data.page
    totalPages.value = data.totalPages
  } catch (error) {
    if (currentRequest !== requestId) return

    total.value = 0

    if (error.response?.status === 401) {
      staff.logout()
      await router.replace({ name: 'nhanvien-dangnhap' })
      return
    }

    forbidden.value = error.response?.status === 403

    errorMessage.value = error.response?.data?.message || 'Không thể tải nhật ký. Vui lòng thử lại.'

    if (forbidden.value) {
      await staff.restoreSession()

      if (!staff.token && currentRequest === requestId) {
        await router.replace({ name: 'nhanvien-dangnhap' })
      }
    }
  } finally {
    if (currentRequest === requestId) {
      loading.value = false
    }
  }
}

function applyFilters() {
  appliedFilters.value = {
    ...filters,
    msnv: filters.msnv.trim().toUpperCase(),
  }

  return loadData(1)
}

function resetFilters() {
  Object.assign(filters, emptyFilters)
  appliedFilters.value = { ...emptyFilters }

  return loadData(1)
}

function changePage(targetPage) {
  if (!loading.value && targetPage >= 1 && targetPage <= totalPages.value) {
    return loadData(targetPage)
  }
}

onMounted(() => loadData())

onBeforeUnmount(() => {
  requestId += 1
})
</script>

<template>
  <section :aria-busy="loading">
    <h1 class="h3 mb-3">Nhật ký thao tác</h1>

    <p class="text-secondary">
      Theo dõi người thực hiện và nội dung thay đổi. Thời gian hiển thị theo giờ Việt Nam.
    </p>

    <form v-if="!forbidden" class="card card-body mb-4" @submit.prevent="applyFilters">
      <fieldset :disabled="loading">
        <div class="row g-3">
          <div class="col-sm-6 col-lg-3">
            <label for="audit-staff" class="form-label"> Mã nhân viên thực hiện </label>
            <input
              id="audit-staff"
              v-model="filters.msnv"
              class="form-control"
              maxlength="30"
              placeholder="Ví dụ: NV002"
            />
          </div>

          <div class="col-sm-6 col-lg-3">
            <label for="audit-module" class="form-label"> Chức năng </label>
            <select id="audit-module" v-model="filters.chucnang" class="form-select">
              <option value="">Tất cả</option>
              <option v-for="(label, value) in moduleLabels" :key="value" :value="value">
                {{ label }}
              </option>
            </select>
          </div>

          <div class="col-sm-6 col-lg-3">
            <label for="audit-action" class="form-label"> Hành động </label>
            <select id="audit-action" v-model="filters.hanhdong" class="form-select">
              <option value="">Tất cả</option>
              <option v-for="(label, value) in actionLabels" :key="value" :value="value">
                {{ label }}
              </option>
            </select>
          </div>

          <div class="col-sm-6 col-lg-3">
            <label for="audit-status" class="form-label"> Kết quả </label>
            <select id="audit-status" v-model="filters.trangthai" class="form-select">
              <option value="">Tất cả</option>
              <option v-for="(label, value) in statusLabels" :key="value" :value="value">
                {{ label }}
              </option>
            </select>
          </div>

          <div class="col-sm-6 col-lg-3">
            <label for="audit-from" class="form-label"> Từ ngày </label>
            <input id="audit-from" v-model="filters.tungay" type="date" class="form-control" />
          </div>

          <div class="col-sm-6 col-lg-3">
            <label for="audit-to" class="form-label"> Đến ngày </label>
            <input
              id="audit-to"
              v-model="filters.denngay"
              type="date"
              class="form-control"
              :min="filters.tungay || undefined"
            />
          </div>

          <div class="col-lg-6 d-flex flex-wrap align-items-end gap-2">
            <button type="submit" class="btn btn-success">Lọc</button>

            <button type="button" class="btn btn-outline-secondary" @click="resetFilters">
              Xóa bộ lọc
            </button>

            <button type="button" class="btn btn-outline-success" @click="loadData(page)">
              Làm mới
            </button>
          </div>
        </div>
      </fieldset>
    </form>

    <div v-if="errorMessage" class="alert alert-danger" role="alert">
      {{ errorMessage }}

      <div class="mt-2">
        <RouterLink
          v-if="forbidden"
          :to="{ name: 'nhanvien-home' }"
          class="btn btn-outline-secondary btn-sm"
        >
          Về tài khoản nhân viên
        </RouterLink>

        <button
          v-else
          type="button"
          class="btn btn-outline-danger btn-sm"
          :disabled="loading"
          @click="loadData(page)"
        >
          Thử lại
        </button>
      </div>
    </div>

    <p v-if="loading" role="status">Đang tải nhật ký...</p>

    <p v-else-if="!errorMessage && !items.length">Không có nhật ký phù hợp với bộ lọc.</p>

    <template v-if="!loading && !errorMessage && items.length">
      <div class="table-responsive">
        <table class="table table-bordered align-middle">
          <thead class="table-brand">
            <tr>
              <th>Thời gian</th>
              <th>Người thực hiện</th>
              <th>Chức năng</th>
              <th>Hành động</th>
              <th>Đối tượng</th>
              <th>Kết quả</th>
              <th>Chi tiết</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="item in items" :key="item.MaNhatKy || item._id">
              <td class="small text-nowrap">
                {{ formatDate(item.ThoiGian) }}
              </td>

              <td>
                <div class="fw-semibold">
                  {{ item.NguoiThucHien?.MSNV || 'Chưa ghi nhận' }}
                </div>
                <div class="small">
                  {{ item.NguoiThucHien?.HoTenNV }}
                </div>
                <div class="small text-secondary">
                  {{ item.NguoiThucHien?.ChucVu }}
                </div>
              </td>

              <td>
                {{ moduleLabels[item.ChucNang] || 'Khác' }}
              </td>

              <td>
                {{ actionLabels[item.HanhDong] || 'Khác' }}
              </td>

              <td class="text-break">
                <div>{{ item.TenDoiTuong }}</div>
                <div class="small text-secondary">
                  {{ item.MaDoiTuong }}
                </div>
              </td>

              <td>
                <span class="badge" :class="statusClasses[item.TrangThai] || 'text-bg-secondary'">
                  {{ statusLabels[item.TrangThai] || 'Chưa xác định' }}
                </span>
              </td>

              <td>
                <details>
                  <summary class="text-success text-nowrap">Xem thay đổi</summary>

                  <p v-if="item.TrangThai !== 'success'" class="small text-warning-emphasis mt-2">
                    Đây là thay đổi dự kiến; chưa xác nhận đã được áp dụng.
                  </p>

                  <div v-if="changesOf(item).length" class="table-responsive mt-2">
                    <table class="table table-sm table-bordered small mb-0">
                      <thead>
                        <tr>
                          <th>Thông tin</th>
                          <th>Trước</th>
                          <th>Sau</th>
                        </tr>
                      </thead>

                      <tbody>
                        <tr v-for="change in changesOf(item)" :key="change.Truong">
                          <td>
                            {{ fieldLabels[change.Truong] || 'Thông tin khác' }}
                          </td>
                          <td class="text-break">
                            {{ formatValue(change.Truoc, change.Truong) }}
                          </td>
                          <td class="text-break">
                            {{ formatValue(change.Sau, change.Truong) }}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p v-else class="small text-secondary mt-2">Không có chi tiết thay đổi.</p>

                  <div v-if="item.ThoiGianHoanTat" class="small text-secondary mt-2">
                    Chốt kết quả: {{ formatDate(item.ThoiGianHoanTat) }}
                  </div>
                </details>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mt-3">
        <p class="text-secondary mb-0" role="status">
          Hiển thị {{ firstItem }}–{{ lastItem }} trong tổng số {{ total }} bản ghi
        </p>

        <nav v-if="totalPages > 1" aria-label="Phân trang nhật ký">
          <ul class="pagination mb-0">
            <li class="page-item" :class="{ disabled: page <= 1 }">
              <button
                class="page-link text-success"
                type="button"
                :disabled="page <= 1 || loading"
                @click="changePage(page - 1)"
              >
                Trước
              </button>
            </li>

            <li class="page-item disabled">
              <span class="page-link"> Trang {{ page }}/{{ totalPages }} </span>
            </li>

            <li class="page-item" :class="{ disabled: page >= totalPages }">
              <button
                class="page-link text-success"
                type="button"
                :disabled="page >= totalPages || loading"
                @click="changePage(page + 1)"
              >
                Sau
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </template>
  </section>
</template>
