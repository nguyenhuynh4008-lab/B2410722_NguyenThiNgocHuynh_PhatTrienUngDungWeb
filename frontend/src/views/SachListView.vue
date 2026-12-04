<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import SachService from '@/services/sach.service'

const keyword = ref('')
const searchedKeyword = ref('')

const books = ref([])
const loading = ref(true)
const errorMessage = ref('')
const failedCovers = ref({})

// Số đầu sách hiển thị trong một trang.
const pageSize = 9

const currentPage = ref(1)
const resultsHeading = ref(null)

const totalPages = computed(() => Math.max(1, Math.ceil(books.value.length / pageSize)))

const paginatedBooks = computed(() =>
  books.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize),
)

const pageStart = computed(() => (books.value.length ? (currentPage.value - 1) * pageSize + 1 : 0))

const pageEnd = computed(() => Math.min(currentPage.value * pageSize, books.value.length))

// Không hiển thị hàng trăm nút nếu có quá nhiều trang.
const pageItems = computed(() => {
  const total = totalPages.value

  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }

  const pages = new Set([1, total, currentPage.value - 1, currentPage.value, currentPage.value + 1])

  if (currentPage.value <= 3) {
    ;[2, 3, 4].forEach((page) => pages.add(page))
  }

  if (currentPage.value >= total - 2) {
    ;[total - 3, total - 2, total - 1].forEach((page) => pages.add(page))
  }

  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b)

  const items = []

  for (const page of sorted) {
    const previous = items.at(-1)

    if (typeof previous === 'number' && page - previous === 2) {
      items.push(previous + 1)
    } else if (typeof previous === 'number' && page - previous > 2) {
      items.push(`gap-${previous}-${page}`)
    }

    items.push(page)
  }

  return items
})

function getCoverUrl(book) {
  return book.AnhBia || ''
}

function markCoverFailed(maSach) {
  failedCovers.value[maSach] = true
}

async function changePage(page) {
  if (
    loading.value ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > totalPages.value ||
    page === currentPage.value
  ) {
    return
  }

  currentPage.value = page

  await nextTick()

  resultsHeading.value?.focus({ preventScroll: true })

  resultsHeading.value?.scrollIntoView({
    block: 'start',
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  })
}

async function loadBooks() {
  loading.value = true
  errorMessage.value = ''

  const search = keyword.value.trim()

  try {
    const data = await SachService.getAll(search)

    if (!Array.isArray(data)) {
      throw new Error('Invalid book response')
    }

    books.value = data
    failedCovers.value = {}
    searchedKeyword.value = search

    // Mỗi lần tìm kiếm thành công đều về trang đầu.
    currentPage.value = 1
  } catch (error) {
    errorMessage.value =
      error.response?.data?.message || 'Không thể tải danh sách sách. Vui lòng thử lại.'
  } finally {
    loading.value = false
  }
}

function resetSearch() {
  keyword.value = ''
  loadBooks()
}

onMounted(loadBooks)
</script>

<template>
  <section class="catalog" aria-labelledby="catalog-title">
    <!-- Phần giới thiệu và tìm kiếm. -->
    <div class="catalog-hero">
      <p class="catalog-eyebrow">
        <i class="bi bi-book me-2" aria-hidden="true"></i>
        Không gian đọc của bạn
      </p>

      <h1 id="catalog-title">Khám phá sách</h1>

      <p class="catalog-intro">Tìm cuốn sách bạn muốn đọc và gửi yêu cầu mượn tại thư viện.</p>

      <form class="catalog-search" @submit.prevent="loadBooks">
        <div class="catalog-search-input">
          <label for="book-keyword" class="visually-hidden"> Tìm theo tên sách hoặc tác giả </label>

          <i class="bi bi-search" aria-hidden="true"></i>

          <input
            id="book-keyword"
            v-model="keyword"
            type="search"
            class="form-control"
            placeholder="Nhập tên sách hoặc tác giả..."
            maxlength="100"
            :disabled="loading"
          />
        </div>

        <button type="submit" class="btn btn-success" :disabled="loading">Tìm kiếm</button>

        <button
          type="button"
          class="btn btn-outline-success"
          :disabled="loading"
          @click="resetSearch"
        >
          Xem tất cả
        </button>
      </form>
    </div>

    <!-- Tiêu đề danh sách và số kết quả. -->
    <div ref="resultsHeading" id="catalog-results" class="catalog-heading" tabindex="-1">
      <h2>
        {{ searchedKeyword ? 'Kết quả tìm kiếm' : 'Sách tại thư viện' }}
      </h2>

      <p v-if="!loading && !errorMessage" class="mb-0" role="status">
        {{ books.length }} đầu sách
        <span v-if="searchedKeyword"> cho “{{ searchedKeyword }}” </span>
      </p>
    </div>

    <!-- Đang tải. -->
    <div v-if="loading" class="catalog-empty" role="status">
      <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
      Đang tải danh sách sách...
    </div>

    <!-- Tải thất bại. -->
    <div v-else-if="errorMessage" class="alert alert-danger" role="alert">
      <p class="mb-2">{{ errorMessage }}</p>

      <button type="button" class="btn btn-outline-danger" @click="loadBooks">Thử lại</button>
    </div>

    <!-- Không có kết quả. -->
    <div v-else-if="books.length === 0" class="catalog-empty">
      <i class="bi bi-search catalog-empty-icon" aria-hidden="true"></i>

      <h3>Không tìm thấy sách phù hợp</h3>
      <p>Bạn thử từ khóa khác hoặc xem lại toàn bộ sách nhé.</p>

      <button type="button" class="btn btn-outline-success" @click="resetSearch">
        Xem tất cả sách
      </button>
    </div>

    <!-- Danh sách sách dạng thẻ. -->
    <div v-else class="row g-4">
      <div v-for="book in paginatedBooks" :key="book.MaSach" class="col-12 col-md-6 col-lg-4">
        <article class="catalog-card h-100">
          <div class="catalog-cover-area">
            <!-- Hiển thị ảnh nếu sách có ảnh và ảnh không bị lỗi. -->
            <img
              v-if="getCoverUrl(book) && !failedCovers[book.MaSach]"
              :src="getCoverUrl(book)"
              :alt="`Bìa minh họa sách ${book.TenSach}`"
              class="catalog-cover-image"
              width="240"
              height="340"
              loading="lazy"
              @error="markCoverFailed(book.MaSach)"
            />

            <!-- Bìa thay thế dành cho sách chưa có ảnh. -->
            <div v-else class="catalog-cover-fallback">
              <i class="bi bi-book" aria-hidden="true"></i>

              <span class="catalog-cover-title">
                {{ book.TenSach }}
              </span>

              <span class="catalog-cover-author"> {{ book.TacGia }} </span>
            </div>
          </div>

          <div class="catalog-card-body">
            <h3 class="catalog-book-title">
              {{ book.TenSach }}
            </h3>

            <p class="catalog-book-author">
              {{ book.TacGia }}
            </p>

            <RouterLink
              :to="{
                name: 'sach-chitiet',
                params: { maSach: book.MaSach },
              }"
              class="btn btn-outline-success w-100 mt-auto"
              :aria-label="`Xem chi tiết sách ${book.TenSach}`"
            >
              Xem chi tiết
              <i class="bi bi-arrow-right ms-1" aria-hidden="true"></i>
            </RouterLink>
          </div>
        </article>
      </div>
    </div>
    <div v-if="!loading && !errorMessage && books.length" class="catalog-pagination">
      <p class="mb-0" role="status">
        Hiển thị {{ pageStart }}–{{ pageEnd }} trong tổng số {{ books.length }} đầu sách
      </p>

      <nav v-if="totalPages > 1" aria-label="Phân trang danh sách sách">
        <ul class="pagination mb-0">
          <li class="page-item" :class="{ disabled: currentPage === 1 }">
            <button
              type="button"
              class="page-link"
              aria-label="Trang trước"
              :disabled="currentPage === 1"
              @click="changePage(currentPage - 1)"
            >
              Trước
            </button>
          </li>

          <li
            v-for="item in pageItems"
            :key="item"
            class="page-item"
            :class="{
              active: item === currentPage,
              disabled: typeof item !== 'number',
            }"
          >
            <button
              v-if="typeof item === 'number'"
              type="button"
              class="page-link"
              :aria-label="`Đến trang ${item}`"
              :aria-current="item === currentPage ? 'page' : undefined"
              @click="changePage(item)"
            >
              {{ item }}
            </button>

            <span v-else class="page-link" aria-hidden="true"> … </span>
          </li>

          <li
            class="page-item"
            :class="{
              disabled: currentPage === totalPages,
            }"
          >
            <button
              type="button"
              class="page-link"
              aria-label="Trang sau"
              :disabled="currentPage === totalPages"
              @click="changePage(currentPage + 1)"
            >
              Sau
            </button>
          </li>
        </ul>
      </nav>
    </div>
  </section>
</template>

<style scoped>
.catalog {
  padding-bottom: 2rem;
}

.catalog-hero {
  padding: 2.5rem;
  border: 1px solid #cde5d4;
  border-radius: 1.25rem;
  background: linear-gradient(120deg, #e1f4e6, #f9fdf8);
}

.catalog-eyebrow {
  color: #166534;
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 0.75rem;
}

.catalog-hero h1 {
  color: #173f28;
  font-size: clamp(2rem, 4vw, 3rem);
  font-weight: 700;
  margin-bottom: 0.75rem;
}

.catalog-intro {
  color: #526456;
  line-height: 1.7;
  margin-bottom: 1.5rem;
}

.catalog-search {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.catalog-search-input {
  position: relative;
  flex: 1 1 20rem;
  min-width: 0;
}

.catalog-search-input > i {
  position: absolute;
  top: 50%;
  left: 1rem;
  transform: translateY(-50%);
  color: #647067;
  pointer-events: none;
}

.catalog-search-input .form-control {
  min-height: 3rem;
  padding-left: 2.75rem;
}

.catalog-search > .btn {
  min-height: 3rem;
  padding-inline: 1.25rem;
}

.catalog-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  margin: 2rem 0 1rem;
}

.catalog-heading h2 {
  color: #173f28;
  font-size: 1.35rem;
  font-weight: 700;
  margin: 0;
}

.catalog-heading p {
  color: #647067;
  font-size: 0.9rem;
}

.catalog-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fff;
  border: 1px solid #dce8df;
  border-radius: 1rem;
  box-shadow: 0 4px 16px rgb(24 61 36 / 4%);
}

.catalog-cover-area {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  padding: 1rem;
  background: #fff;
  border-bottom: 1px solid #e3ece5;
}

.catalog-cover-image,
.catalog-cover-fallback {
  width: 156px;
  height: 221px;
  border-radius: 3px 8px 8px 3px;
  box-shadow: 6px 9px 15px rgb(20 44 26 / 16%);
}

.catalog-cover-image {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 260px;
  object-fit: contain;
  border-radius: 0;
  box-shadow: none;
}

.catalog-cover-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 1rem;
  text-align: center;
  color: #fff;
  background: linear-gradient(145deg, #286343, #123a29);
  border-left: 6px solid #0e3020;
}

.catalog-cover-fallback > i {
  color: #d9e9b8;
  font-size: 1.75rem;
}

.catalog-cover-title {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1.05rem;
  font-weight: 700;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 5;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.catalog-cover-author {
  font-size: 0.65rem;
  max-height: 2rem;
  overflow: hidden;
}

.catalog-card-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 1.25rem;
}

.catalog-book-code {
  color: #647067;
  font-size: 0.75rem;
  margin-bottom: 0.5rem;
}

.catalog-book-title {
  color: #203b2a;
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
  margin-bottom: 0.5rem;
}

.catalog-book-author {
  color: #647067;
  font-size: 0.95rem;
  margin-bottom: 1.25rem;
  overflow-wrap: anywhere;
}

.catalog-book-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 1rem;
  margin-top: auto;
  margin-bottom: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid #edf1ee;
}

.catalog-book-meta dt {
  color: #647067;
  font-size: 0.75rem;
  font-weight: 400;
}

.catalog-book-meta dd {
  color: #203b2a;
  font-weight: 600;
  margin: 0.25rem 0 0;
}

.catalog-empty {
  padding: 3rem 1.25rem;
  text-align: center;
  color: #647067;
  background: #fff;
  border: 1px solid #dce8df;
  border-radius: 1rem;
}

.catalog-empty-icon {
  display: block;
  color: #166534;
  font-size: 2rem;
  margin-bottom: 1rem;
}

.catalog-empty h3 {
  color: #203b2a;
  font-size: 1.2rem;
}

@media (max-width: 575.98px) {
  .catalog-hero {
    padding: 1.5rem 1rem;
  }

  .catalog-search-input {
    flex-basis: 100%;
  }

  .catalog-search > .btn {
    flex: 1;
  }
}
.catalog-heading {
  scroll-margin-top: 1rem;
}

.catalog-heading:focus-visible {
  outline: 2px solid #166534;
  outline-offset: 4px;
}

.catalog-pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  margin-top: 2rem;
  padding-top: 1.25rem;
  border-top: 1px solid #cde5d4;
}

.catalog-pagination > p {
  color: #526456;
  font-size: 0.9rem;
}

.catalog-pagination .pagination {
  flex-wrap: wrap;
  gap: 0.25rem;
}

.catalog-pagination .page-link {
  color: #166534;
  min-width: 2.5rem;
  text-align: center;
}

.catalog-pagination .active > .page-link {
  color: #fff;
  background-color: #166534;
  border-color: #166534;
}

.catalog-pagination .disabled > .page-link {
  color: #6c757d;
}

.catalog-pagination .page-link:focus {
  box-shadow: 0 0 0 0.2rem rgb(22 101 52 / 20%);
}
</style>
