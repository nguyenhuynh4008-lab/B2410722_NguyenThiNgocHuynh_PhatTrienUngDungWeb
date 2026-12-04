<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import SachService from '@/services/sach.service'
import YeuCauMuonService from '@/services/yeucaumuon.service'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

// Dữ liệu sách và trạng thái tải.
const book = ref(null)
const loading = ref(true)
const errorMessage = ref('')

// Ảnh bìa lấy từ dữ liệu sách.
const coverFailed = ref(false)
const coverUrl = computed(() => book.value?.AnhBia || '')

// Trạng thái gửi yêu cầu mượn.
const sendingRequest = ref(false)
const requestError = ref('')
const requestSuccess = ref('')

// Khi đổi mã sách nhanh, chỉ nhận kết quả của lần tải mới nhất.
let loadSequence = 0

async function loadBook(maSach) {
  const currentLoad = ++loadSequence

  loading.value = true
  errorMessage.value = ''
  book.value = null
  coverFailed.value = false
  requestError.value = ''
  requestSuccess.value = ''

  try {
    const data = await SachService.getByCode(maSach)

    if (currentLoad === loadSequence) {
      book.value = data
    }
  } catch (error) {
    if (currentLoad === loadSequence) {
      errorMessage.value =
        error.response?.data?.message || 'Không thể tải thông tin sách. Vui lòng thử lại.'
    }
  } finally {
    if (currentLoad === loadSequence) {
      loading.value = false
    }
  }
}

// Tải ngay khi mở trang và tải lại nếu mã sách thay đổi.
watch(
  () => route.params.maSach,
  (maSach) => loadBook(maSach),
  { immediate: true },
)

// Gửi yêu cầu mượn sách.
async function requestLoan() {
  if (!book.value || loading.value || sendingRequest.value || auth.checking) {
    return
  }

  requestError.value = ''
  requestSuccess.value = ''

  if (!auth.isLoggedIn) {
    await router.push({ name: 'dangnhap' })
    return
  }

  const maSach = book.value.MaSach
  sendingRequest.value = true

  try {
    const data = await YeuCauMuonService.create(auth.token, maSach)

    if (book.value?.MaSach === maSach) {
      requestSuccess.value = data.message || 'Đã gửi yêu cầu mượn sách. Vui lòng chờ duyệt.'
    }
  } catch (error) {
    const status = error.response?.status

    if (status === 401 || status === 403) {
      auth.logout()
      await router.replace({ name: 'dangnhap' })
      return
    }

    if (book.value?.MaSach === maSach) {
      requestError.value =
        error.response?.data?.message || 'Không thể gửi yêu cầu mượn. Vui lòng thử lại.'
    }
  } finally {
    sendingRequest.value = false
  }
}
</script>

<template>
  <section>
    <RouterLink :to="{ name: 'sach' }" class="btn btn-outline-success mb-4">
      <i class="bi bi-arrow-left me-1" aria-hidden="true"></i>
      Quay lại danh sách
    </RouterLink>

    <p v-if="loading" role="status">Đang tải thông tin sách...</p>

    <div v-else-if="errorMessage" class="alert alert-danger" role="alert">
      <p class="mb-2">{{ errorMessage }}</p>

      <button type="button" class="btn btn-outline-danger" @click="loadBook(route.params.maSach)">
        Thử lại
      </button>
    </div>

    <article v-else-if="book" class="card shadow-sm book-detail">
      <div class="card-body p-4">
        <div class="row g-4">
          <!-- Ảnh bìa bên trái. -->
          <div class="col-12 col-md-4">
            <div class="book-cover-area">
              <img
                v-if="coverUrl && !coverFailed"
                :src="coverUrl"
                :alt="`Bìa sách ${book.TenSach}`"
                class="book-cover"
                width="240"
                height="340"
                @error="coverFailed = true"
              />

              <div v-else class="book-cover-placeholder">
                <i class="bi bi-book" aria-hidden="true"></i>
                <span>{{ book.TenSach }}</span>
              </div>
            </div>
          </div>

          <!-- Thông tin và nút yêu cầu mượn bên phải. -->
          <div class="col-12 col-md-8">
            <h1 class="h3 mb-4">{{ book.TenSach }}</h1>

            <dl class="row mb-0">
              <dt class="col-sm-4">Mã sách</dt>
              <dd class="col-sm-8">{{ book.MaSach }}</dd>

              <dt class="col-sm-4">Tác giả</dt>
              <dd class="col-sm-8">
                {{ book.TacGia }}
              </dd>

              <dt class="col-sm-4">Năm xuất bản</dt>
              <dd class="col-sm-8">{{ book.NamXuatBan }}</dd>

              <dt class="col-sm-4">Nhà xuất bản</dt>
              <dd class="col-sm-8">
                {{ book.TenNXB || book.MaNXB }}
              </dd>

              <dt class="col-sm-4">Tổng số quyển</dt>
              <dd class="col-sm-8">{{ book.SoQuyen }}</dd>
            </dl>

            <div class="mt-4">
              <div v-if="requestError" class="alert alert-danger" role="alert">
                {{ requestError }}
              </div>

              <div v-if="requestSuccess" class="alert alert-success" role="status">
                <p class="mb-2">{{ requestSuccess }}</p>

                <RouterLink :to="{ name: 'yeucau-muon' }" class="alert-link">
                  Xem yêu cầu của tôi
                </RouterLink>
              </div>

              <button
                type="button"
                class="btn btn-success"
                :disabled="sendingRequest || auth.checking"
                @click="requestLoan"
              >
                {{
                  sendingRequest
                    ? 'Đang gửi...'
                    : auth.isLoggedIn
                      ? 'Yêu cầu mượn'
                      : 'Đăng nhập để yêu cầu mượn'
                }}
              </button>
            </div>
          </div>
        </div>

        <!-- Mô tả sách bên dưới. -->
        <div class="border-top mt-4 pt-4">
          <h2 class="h5 mb-3">Giới thiệu sách</h2>

          <p class="book-description mb-0">
            {{ book.MoTa || 'Thư viện chưa cập nhật giới thiệu cho cuốn sách này.' }}
          </p>
        </div>
      </div>
    </article>
  </section>
</template>

<style scoped>
.book-detail {
  border: 1px solid #dce8df;
  border-radius: 1rem;
}

.book-cover-area {
  display: flex;
  justify-content: center;
  padding: 1.25rem;
  background: #edf4ee;
  border-radius: 0.75rem;
}

.book-cover,
.book-cover-placeholder {
  width: 100%;
  max-width: 240px;
  height: 340px;
  border-radius: 0.35rem;
  box-shadow: 5px 8px 16px rgb(20 44 26 / 15%);
}

.book-cover {
  display: block;
  object-fit: contain;
}

.book-cover-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1.5rem;
  background: linear-gradient(145deg, #286343, #123a29);
  color: #fff;
  text-align: center;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.book-cover-placeholder i {
  font-size: 2.5rem;
  color: #d9e9b8;
}

.book-description {
  color: #47564b;
  line-height: 1.8;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
</style>
