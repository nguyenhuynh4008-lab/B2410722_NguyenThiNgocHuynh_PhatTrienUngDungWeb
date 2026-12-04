<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useStaffAuthStore } from '@/stores/staff-auth'
import DuBaoService from '@/services/dubao.service'
import { formatDateOnly } from '@/utils/date-only'
import { useRouter } from 'vue-router'

const props = defineProps({ disabled: Boolean })
const emit = defineEmits(['visibility-change'])
const router = useRouter()
const staff = useStaffAuthStore()
const loading = ref(false)
const errorMessage = ref('')
const result = ref(null)
watch(
  () => loading.value || Boolean(result.value),
  (visible) => emit('visibility-change', visible),
)
const keyword = ref('')
const page = ref(1)
const forbidden = ref(false)
const pageSize = 10
let disposed = false
let request = null

const filtered = computed(() => {
  const text = keyword.value.trim().toLocaleLowerCase('vi')
  return (result.value?.items || []).filter((row) =>
    `${row.MaSach} ${row.TenSach}`.toLocaleLowerCase('vi').includes(text),
  )
})
const totalPages = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)))
const visibleRows = computed(() =>
  filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize),
)
const number = (value) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(value)

function time(value) {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(value))
}

async function predict() {
  if (loading.value || props.disabled || !staff.isManager || forbidden.value) return
  loading.value = true
  errorMessage.value = ''
  result.value = null
  keyword.value = ''
  page.value = 1
  request = new AbortController()
  try {
    const data = await DuBaoService.predict(staff.token, request.signal)
    if (disposed) return
    if (!Array.isArray(data?.items) || !data?.KhoangDuBao || !data?.DanhGia) {
      throw new Error('Phản hồi dự báo không hợp lệ')
    }
    result.value = data
  } catch (error) {
    if (disposed) return
    const status = error.response?.status
    if (status === 401) {
      staff.logout()
      await router.replace({ name: 'nhanvien-dangnhap' })
      return
    }
    errorMessage.value =
      error.response?.data?.message || 'Chưa thể dự đoán nhu cầu. Vui lòng thử lại.'
    if (status === 403) {
      forbidden.value = true
      await staff.restoreSession()
      if (disposed) return
      if (!staff.token) await router.replace({ name: 'nhanvien-dangnhap' })
    }
  } finally {
    if (!disposed) loading.value = false
  }
}

onBeforeUnmount(() => {
  disposed = true
  request?.abort()
  emit('visibility-change', false)
})
</script>

<template>
  <section class="mb-4" aria-labelledby="demand-heading">
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
      <div>
        <h2 id="demand-heading" class="h5 mb-1">Tham khảo nhu cầu mượn</h2>
        <p class="text-secondary mb-0">Xem dự báo để cân nhắc kế hoạch bổ sung sách.</p>
      </div>
      <button
        type="button"
        class="btn btn-outline-success"
        :disabled="loading || disabled || forbidden"
        @click="predict"
      >
        <span
          v-if="loading"
          class="spinner-border spinner-border-sm me-2"
          aria-hidden="true"
        ></span>
        {{ loading ? 'Đang dự đoán...' : 'Dự đoán nhu cầu' }}
      </button>
    </div>

    <p v-if="loading" class="mt-3 mb-0 text-secondary" role="status">
      Đang phân tích lịch sử mượn sách...
    </p>
    <div v-if="errorMessage" class="alert alert-danger mt-3 mb-0" role="alert">
      {{ errorMessage }}
    </div>

    <div v-if="result" class="card shadow-sm mt-3">
      <div class="card-body p-3 p-md-4">
        <div class="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
          <div>
            <h3 class="h5">Kết quả dự đoán nhu cầu</h3>
            <p class="mb-1">
              Từ {{ formatDateOnly(result.KhoangDuBao.TuNgay) }} đến
              {{ formatDateOnly(result.KhoangDuBao.DenNgay) }}
            </p>
            <p class="small text-secondary mb-0">
              Dữ liệu đến hết {{ formatDateOnly(result.DuLieuDenNgay) }} · Tính lúc
              {{ time(result.DuDoanLuc) }}
            </p>
          </div>
          <button type="button" class="btn btn-outline-secondary btn-sm" @click="result = null">
            Đóng kết quả
          </button>
        </div>
        <label for="forecast-keyword" class="visually-hidden">Tìm trong kết quả dự đoán</label>
        <input
          id="forecast-keyword"
          v-model="keyword"
          type="search"
          class="form-control mb-3"
          placeholder="Nhập mã hoặc tên sách..."
          maxlength="100"
          @input="page = 1"
        />
        <p v-if="!filtered.length" class="text-secondary">Không tìm thấy sách phù hợp.</p>
        <div v-else class="table-responsive">
          <table class="table table-bordered align-middle mb-3">
            <thead class="table-brand">
              <tr>
                <th scope="col">Mã sách</th>
                <th scope="col">Tên sách</th>
                <th scope="col">Tổng quyển</th>
                <th scope="col">Đang mượn</th>
                <th scope="col">Đang sửa</th>
                <th scope="col">Lượt mượn kỳ gần nhất</th>
                <th scope="col">Trung bình 4 kỳ</th>
                <th scope="col">Dự kiến 7 ngày tới</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in visibleRows" :key="row.MaSach">
                <td>{{ row.MaSach }}</td>
                <td>{{ row.TenSach }}</td>
                <td>{{ row.SoQuyen }}</td>
                <td>{{ row.DangMuon }}</td>
                <td>{{ row.DangSua }}</td>
                <td>{{ row.LuotMuonGanNhat }}</td>
                <td>{{ number(row.TrungBinh4Ky) }}</td>
                <td class="fw-bold text-success">{{ number(row.LuotMuonDuKien) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <p class="mb-0 small text-secondary">
            {{ filtered.length }} đầu sách · Trang {{ page }}/{{ totalPages }}
          </p>
          <nav v-if="totalPages > 1" aria-label="Phân trang kết quả dự đoán" class="d-flex gap-2">
            <button
              type="button"
              class="btn btn-outline-success btn-sm"
              :disabled="page === 1"
              @click="page--"
            >
              Trước
            </button>
            <button
              type="button"
              class="btn btn-outline-success btn-sm"
              :disabled="page === totalPages"
              @click="page++"
            >
              Sau
            </button>
          </nav>
        </div>
      </div>
    </div>
  </section>
</template>
