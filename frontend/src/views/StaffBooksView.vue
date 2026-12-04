<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useStaffAuthStore } from '@/stores/staff-auth'
import SachService from '@/services/sach.service'
import NhaXuatBanService from '@/services/nhaxuatban.service'
import BookDemandForecast from '@/components/BookDemandForecast.vue'

const router = useRouter()
const staff = useStaffAuthStore()

const currentYear = new Date().getFullYear()

// Danh sách và từ khóa tìm kiếm.
const books = ref([])
const page = ref(1)
const pageSize = 10

const totalPages = computed(() => Math.max(1, Math.ceil(books.value.length / pageSize)))

const pageItems = computed(() => {
  const start = (page.value - 1) * pageSize
  return books.value.slice(start, start + pageSize)
})
const publishers = ref([])
const keyword = ref('')

// Trạng thái tải, lưu và hiển thị biểu mẫu.
const loading = ref(true)
const saving = ref(false)
const deletingCode = ref('')
const busy = computed(() => loading.value || saving.value || deletingCode.value !== '')
const forecastVisible = ref(false)
const formVisible = ref(false)

// Có mã tại đây nghĩa là đang sửa sách đã tồn tại.
const editingCode = ref('')
const isEditing = computed(() => editingCode.value !== '')

const errorMessage = ref('')
const successMessage = ref('')

// Dữ liệu của biểu mẫu thêm/sửa.
const form = reactive({
  MaSach: '',
  TenSach: '',
  DonGia: 0,
  SoQuyen: 0,
  NamXuatBan: currentYear,
  MaNXB: '',
  TacGia: '',
  AnhBia: '',
  MoTa: '',
})

// Định dạng đơn giá để hiển thị.
function formatPrice(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(value)
}

// Xử lý lỗi từ backend.
function handleError(error, fallbackMessage) {
  const status = error.response?.status

  if (status === 401 || status === 403) {
    staff.logout()
    router.replace({ name: 'nhanvien-dangnhap' })
    return
  }

  errorMessage.value = error.response?.data?.message || fallbackMessage
}

// Tải sách và danh sách nhà xuất bản.
async function loadData() {
  loading.value = true
  errorMessage.value = ''

  try {
    const [bookList, publisherList] = await Promise.all([
      SachService.getAll(keyword.value),
      NhaXuatBanService.getAll(),
    ])

    books.value = bookList
    page.value = Math.min(page.value, totalPages.value)
    publishers.value = publisherList
  } catch (error) {
    handleError(error, 'Không thể tải dữ liệu. Vui lòng thử lại.')
  } finally {
    loading.value = false
  }
}

function changePage(target) {
  if (!loading.value && !saving.value && target >= 1 && target <= totalPages.value) {
    page.value = target
  }
}

function searchBooks() {
  page.value = 1
  return loadData()
}

function resetSearch() {
  page.value = 1
  keyword.value = ''
  loadData()
}

// Mở biểu mẫu trống để thêm sách.
function openCreate() {
  editingCode.value = ''

  Object.assign(form, {
    MaSach: '',
    TenSach: '',
    DonGia: 0,
    SoQuyen: 0,
    NamXuatBan: currentYear,
    MaNXB: '',
    TacGia: '',
    AnhBia: '',
    MoTa: '',
  })

  errorMessage.value = ''
  successMessage.value = ''
  formVisible.value = true
}

// Điền thông tin sách vào biểu mẫu để chỉnh sửa.
function openEdit(book) {
  editingCode.value = book.MaSach

  Object.assign(form, {
    MaSach: book.MaSach,
    TenSach: book.TenSach,
    DonGia: book.DonGia,
    SoQuyen: book.SoQuyen,
    NamXuatBan: book.NamXuatBan,
    MaNXB: book.MaNXB,
    TacGia: book.TacGia,
    AnhBia: book.AnhBia ?? '',
    MoTa: book.MoTa ?? '',
  })

  errorMessage.value = ''
  successMessage.value = ''
  formVisible.value = true
}

// Gửi dữ liệu thêm hoặc sửa sách.
async function saveBook() {
  saving.value = true
  errorMessage.value = ''
  successMessage.value = ''

  try {
    // Chỉ gửi các thuộc tính được phép thay đổi.
    const data = {
      TenSach: form.TenSach,
      DonGia: form.DonGia,
      SoQuyen: form.SoQuyen,
      NamXuatBan: form.NamXuatBan,
      MaNXB: form.MaNXB,
      TacGia: form.TacGia,
      AnhBia: form.AnhBia,
      MoTa: form.MoTa,
    }

    const wasEditing = isEditing.value

    if (wasEditing) {
      await SachService.update(staff.token, editingCode.value, data)
    } else {
      await SachService.create(staff.token, {
        MaSach: form.MaSach.trim().toUpperCase(),
        ...data,
      })
    }

    formVisible.value = false

    // Hiện toàn bộ danh sách sau khi lưu.
    keyword.value = ''
    await loadData()

    successMessage.value = wasEditing ? 'Đã cập nhật thông tin sách.' : 'Đã thêm sách thành công.'
  } catch (error) {
    handleError(error, 'Không thể lưu sách. Vui lòng thử lại.')
  } finally {
    saving.value = false
  }
}

async function removeBook(book) {
  if (busy.value) return
  const accepted = window.confirm(`Xóa sách "${book.TenSach}" (${book.MaSach})?`)

  if (!accepted) return

  deletingCode.value = book.MaSach
  errorMessage.value = ''
  successMessage.value = ''

  try {
    const result = await SachService.remove(staff.token, book.MaSach)
    books.value = books.value.filter((item) => item.MaSach !== book.MaSach)

    page.value = Math.min(page.value, totalPages.value)

    if (editingCode.value === book.MaSach) {
      formVisible.value = false
      editingCode.value = ''
    }

    successMessage.value = result.message || 'Đã xóa sách thành công.'
  } catch (error) {
    handleError(error, 'Không thể xóa sách. Vui lòng thử lại.')
  } finally {
    deletingCode.value = ''
  }
}

onMounted(loadData)
</script>

<template>
  <section>
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
      <h1 class="h3 mb-0">Quản lý sách</h1>

      <button type="button" class="btn btn-success" :disabled="busy" @click="openCreate">
        <i class="bi bi-plus-lg me-1"></i>
        Thêm sách
      </button>
    </div>

    <BookDemandForecast
      v-if="staff.isManager"
      :disabled="busy"
      @visibility-change="forecastVisible = $event"
    />
    <div v-show="!forecastVisible">
      <!-- Tìm kiếm danh sách. -->
      <form v-if="!formVisible" class="row g-2 mb-4" @submit.prevent="searchBooks">
        <div class="col-12 col-md">
          <label for="staff-book-keyword" class="visually-hidden"> Từ khóa tìm sách </label>

          <input
            id="staff-book-keyword"
            v-model="keyword"
            type="search"
            class="form-control"
            placeholder="Nhập tên sách hoặc tác giả..."
            maxlength="100"
            :disabled="busy"
          />
        </div>

        <div class="col-auto">
          <button type="submit" class="btn btn-success" :disabled="busy">Tìm kiếm</button>
        </div>

        <div class="col-auto">
          <button
            type="button"
            class="btn btn-outline-success"
            :disabled="busy"
            @click="resetSearch"
          >
            Xem tất cả
          </button>
        </div>
      </form>

      <div v-if="errorMessage" class="alert alert-danger" role="alert">
        {{ errorMessage }}

        <button
          v-if="!formVisible"
          type="button"
          class="btn btn-outline-danger btn-sm ms-2"
          :disabled="busy"
          @click="loadData"
        >
          Thử lại
        </button>
      </div>

      <div v-if="successMessage" class="alert alert-success" role="status">
        {{ successMessage }}
      </div>

      <p v-if="!loading && !errorMessage && publishers.length === 0" class="alert alert-warning">
        Cần có nhà xuất bản trước khi thêm sách.
      </p>

      <!-- Biểu mẫu dùng chung cho thêm và sửa. -->
      <div v-if="formVisible" class="card shadow-sm mb-4">
        <div class="card-body p-4">
          <h2 class="h5 mb-3">
            {{ isEditing ? 'Sửa thông tin sách' : 'Thêm sách' }}
          </h2>

          <form @submit.prevent="saveBook">
            <fieldset :disabled="busy">
              <div class="row g-3">
                <div class="col-md-6">
                  <label for="book-code" class="form-label"> Mã sách </label>

                  <input
                    id="book-code"
                    v-model="form.MaSach"
                    type="text"
                    class="form-control"
                    maxlength="30"
                    :readonly="isEditing"
                    required
                  />
                </div>

                <div class="col-md-6">
                  <label for="book-title" class="form-label"> Tên sách </label>

                  <input
                    id="book-title"
                    v-model="form.TenSach"
                    type="text"
                    class="form-control"
                    required
                  />
                </div>

                <div class="col-md-4">
                  <label for="book-price" class="form-label"> Đơn giá (đồng) </label>

                  <input
                    id="book-price"
                    v-model.number="form.DonGia"
                    type="number"
                    class="form-control"
                    min="0"
                    step="1"
                    required
                  />
                </div>

                <div class="col-md-4">
                  <label for="book-quantity" class="form-label"> Tổng số quyển </label>

                  <input
                    id="book-quantity"
                    v-model.number="form.SoQuyen"
                    type="number"
                    class="form-control"
                    min="0"
                    step="1"
                    required
                  />
                </div>

                <div class="col-md-4">
                  <label for="book-year" class="form-label"> Năm xuất bản </label>

                  <input
                    id="book-year"
                    v-model.number="form.NamXuatBan"
                    type="number"
                    class="form-control"
                    min="1000"
                    :max="currentYear"
                    step="1"
                    required
                  />
                </div>

                <div class="col-md-6">
                  <label for="book-publisher" class="form-label"> Nhà xuất bản </label>

                  <select id="book-publisher" v-model="form.MaNXB" class="form-select" required>
                    <option value="" disabled>Chọn nhà xuất bản</option>

                    <option
                      v-for="publisher in publishers"
                      :key="publisher.MaNXB"
                      :value="publisher.MaNXB"
                    >
                      {{ publisher.TenNXB }}
                      ({{ publisher.MaNXB }})
                    </option>
                  </select>
                </div>

                <div class="col-md-6">
                  <label for="book-author" class="form-label"> Tác giả </label>

                  <input
                    id="book-author"
                    v-model="form['TacGia']"
                    type="text"
                    class="form-control"
                    required
                  />
                </div>

                <div class="col-12 d-flex gap-2">
                  <button type="submit" class="btn btn-success">
                    {{ saving ? 'Đang lưu...' : 'Lưu sách' }}
                  </button>

                  <button
                    type="button"
                    class="btn btn-outline-secondary"
                    @click="formVisible = false"
                  >
                    Đóng biểu mẫu
                  </button>
                </div>

                <div class="col-12">
                  <label for="book-cover" class="form-label"> Đường dẫn ảnh bìa </label>

                  <input
                    id="book-cover"
                    v-model="form.AnhBia"
                    type="text"
                    class="form-control"
                    maxlength="500"
                    placeholder="/images/books/de-men-phieu-luu-ky.jpg"
                  />

                  <div class="form-text">
                    Ảnh đặt trong frontend/public/images/books. Nhập đường dẫn bắt đầu bằng
                    /images/books/.
                  </div>
                </div>

                <div class="col-12">
                  <label for="book-description" class="form-label"> Giới thiệu sách </label>

                  <textarea
                    id="book-description"
                    v-model="form.MoTa"
                    class="form-control"
                    rows="5"
                    maxlength="5000"
                    placeholder="Nhập vài câu giới thiệu nội dung sách..."
                  ></textarea>
                </div>
              </div>
            </fieldset>
          </form>
        </div>
      </div>

      <template v-if="!formVisible">
        <p v-if="loading">Đang tải danh sách sách...</p>

        <p v-else-if="!errorMessage && books.length === 0">Không tìm thấy sách phù hợp.</p>

        <div v-else-if="books.length > 0" class="table-responsive">
          <table class="table table-bordered table-hover align-middle">
            <thead class="table-brand">
              <tr>
                <th>Mã sách</th>
                <th>Tên sách</th>
                <th>Tác giả</th>
                <th>Đơn giá</th>
                <th>Tổng số quyển</th>
                <th>Năm xuất bản</th>
                <th>Mã NXB</th>
                <th>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              <tr v-for="book in pageItems" :key="book.MaSach">
                <td>{{ book.MaSach }}</td>
                <td>{{ book.TenSach }}</td>
                <td>{{ book.TacGia }}</td>
                <td>{{ formatPrice(book.DonGia) }}</td>
                <td>{{ book.SoQuyen }}</td>
                <td>{{ book.NamXuatBan }}</td>
                <td>{{ book.MaNXB }}</td>

                <td>
                  <div class="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      class="btn btn-outline-success btn-sm"
                      :disabled="busy"
                      @click="openEdit(book)"
                    >
                      Sửa
                    </button>

                    <button
                      type="button"
                      class="btn btn-outline-danger btn-sm"
                      :disabled="busy"
                      @click="removeBook(book)"
                    >
                      {{ deletingCode === book.MaSach ? 'Đang xóa...' : 'Xóa' }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div
          v-if="!loading && !errorMessage && books.length > 0"
          class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3"
        >
          <p class="mb-0 text-secondary" role="status">
            {{ books.length }} đầu sách · Trang {{ page }}/{{ totalPages }}
          </p>

          <nav v-if="totalPages > 1" aria-label="Phân trang đầu sách" class="d-flex gap-2">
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
      </template>
    </div>
  </section>
</template>
