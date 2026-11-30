<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getPartById, getPartContact } from '../services/partService'

const route = useRoute()
const part = ref(null)
const loading = ref(true)
const error = ref('')
const notFound = ref(false)
const imageUnavailable = ref(false)
const contacts = ref(null)
const contactsLoading = ref(false)
const contactsError = ref('')
let requestVersion = 0

async function loadPart(id) {
  const requestId = ++requestVersion
  part.value = null
  error.value = ''
  notFound.value = false
  imageUnavailable.value = false
  contacts.value = null
  contactsLoading.value = false
  contactsError.value = ''

  if (typeof id !== 'string' || !id.trim()) {
    loading.value = false
    notFound.value = true
    return
  }

  loading.value = true

  try {
    const result = await getPartById(id)

    if (requestId !== requestVersion) return

    if (
      !result ||
      typeof result !== 'object' ||
      Array.isArray(result) ||
      result._id === undefined ||
      String(result._id) !== id
    ) {
      notFound.value = true
      return
    }

    part.value = result
    void loadSellerContacts(id, requestId)
  } catch (requestError) {
    if (requestId !== requestVersion) return

    if (requestError.status === 404) {
      notFound.value = true
    } else {
      error.value =
        requestError.message || 'Не успяхме да заредим обявата за част.'
    }
  } finally {
    if (requestId === requestVersion) {
      loading.value = false
    }
  }
}

async function loadSellerContacts(id, requestId) {
  contacts.value = null
  contactsError.value = ''
  contactsLoading.value = true

  try {
    const result = await getPartContact(id)
    if (requestId !== requestVersion) return

    if (!result || typeof result !== 'object' || Array.isArray(result)) {
      throw new Error('Невалиден отговор за контактите на продавача.')
    }

    const publicContacts = {}
    if (typeof result.email === 'string' && result.email.trim()) {
      publicContacts.email = result.email.trim()
    }
    if (typeof result.phone === 'string' && result.phone.trim()) {
      publicContacts.phone = result.phone.trim()
    }
    contacts.value = publicContacts
  } catch {
    if (requestId !== requestVersion) return
    contacts.value = {}
    contactsError.value = 'Контактите временно не са налични.'
  } finally {
    if (requestId === requestVersion) {
      contactsLoading.value = false
    }
  }
}

function getPhoneHref(phone) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

function getEmailHref(email) {
  return `mailto:${encodeURIComponent(email)}`
}

function retryLoad() {
  void loadPart(route.params.id)
}

watch(
  () => route.params.id,
  (id) => {
    void loadPart(id)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  requestVersion += 1
})
</script>

<template>
  <main class="part-details-page">
    <div class="details-shell">
      <RouterLink class="back-link" :to="{ name: 'parts' }">
        <span aria-hidden="true">←</span>
        Назад към частите
      </RouterLink>

      <div v-if="loading" class="details-state" role="status" aria-busy="true">
        <h1>Зареждаме обявата...</h1>
      </div>

      <section v-else-if="notFound" class="details-state" role="status">
        <h1>Обявата не е намерена</h1>
        <p>Тази обява за авточаст не съществува или вече не е налична.</p>
      </section>

      <section v-else-if="error" class="details-state details-error" role="alert">
        <h1>Възникна проблем</h1>
        <p>{{ error }}</p>
        <button class="retry-button" type="button" @click="retryLoad">
          Опитай отново
        </button>
      </section>

      <article
        v-else-if="part"
        class="details-card"
        aria-labelledby="part-details-title"
      >
        <div class="details-image-frame">
          <img
            v-if="part.imageUrl && !imageUnavailable"
            class="details-image"
            :src="part.imageUrl"
            :alt="`Снимка на ${part.title || 'авточаст'}`"
            @error="imageUnavailable = true"
          />
          <div
            v-else
            class="image-placeholder"
            role="img"
            :aria-label="
              imageUnavailable ? 'Снимката не е налична' : 'Няма добавена снимка'
            "
          >
            {{ imageUnavailable ? 'Снимката не е налична' : 'Снимка не е добавена' }}
          </div>
        </div>

        <div class="details-content">
          <div class="details-heading">
            <div>
              <p class="details-brand">{{ part.brand || 'Марка не е посочена' }}</p>
              <h1 id="part-details-title">
                {{ part.title || 'Заглавие не е посочено' }}
              </h1>
            </div>
            <p class="details-price">
              <span>Цена</span>
              {{ part.price ?? '—' }}
            </p>
          </div>

          <dl class="specifications">
            <div class="specification">
              <dt>Категория</dt>
              <dd>{{ part.category || '—' }}</dd>
            </div>
            <div class="specification">
              <dt>Съвместим автомобил</dt>
              <dd>{{ part.compatibleVehicle || '—' }}</dd>
            </div>
            <div class="specification">
              <dt>Състояние</dt>
              <dd>
                {{
                  part.condition === 'new'
                    ? 'Нова'
                    : part.condition === 'used'
                      ? 'Употребявана'
                      : '—'
                }}
              </dd>
            </div>
          </dl>

          <section class="description-section" aria-labelledby="description-title">
            <h2 id="description-title">Описание</h2>
            <p class="description-text">
              {{ part.description?.trim() || 'Описание не е добавено.' }}
            </p>
          </section>

          <section class="contact-section" aria-labelledby="contact-title">
            <h2 id="contact-title">Контакт с продавача</h2>
            <p v-if="contactsLoading" class="contact-message" role="status">
              Зареждаме контактите...
            </p>
            <p v-else-if="contactsError" class="contact-message" role="status">
              {{ contactsError }}
            </p>
            <div
              v-else-if="contacts && (contacts.email || contacts.phone)"
              class="contact-links"
            >
              <a
                v-if="contacts.email"
                class="contact-link"
                :href="getEmailHref(contacts.email)"
              >
                {{ contacts.email }}
              </a>
              <a
                v-if="contacts.phone"
                class="contact-link"
                :href="getPhoneHref(contacts.phone)"
              >
                {{ contacts.phone }}
              </a>
            </div>
            <p v-else class="contact-message">
              Продавачът не е предоставил публични контакти.
            </p>
          </section>
        </div>
      </article>
    </div>
  </main>
</template>

<style scoped>
.part-details-page {
  min-height: calc(100vh - 76px);
  background:
    radial-gradient(circle at 85% 4%, rgba(47, 123, 255, 0.12), transparent 22rem),
    #f5f8fd;
  color: #172033;
  padding: clamp(2rem, 6vw, 4.5rem) 1.5rem;
  box-sizing: border-box;
}

.details-shell {
  width: min(1120px, 100%);
  margin: 0 auto;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1.25rem;
  color: #245ed8;
  font-weight: 700;
  text-decoration: none;
}

.back-link:hover {
  text-decoration: underline;
}

.back-link:focus-visible,
.retry-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.28);
  outline-offset: 3px;
}

.details-card,
.details-state {
  overflow: hidden;
  border: 1px solid #dde7f4;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 12px 34px rgba(49, 78, 125, 0.07);
}

.details-card {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
}

.details-image-frame {
  min-height: 100%;
  background: #edf3fb;
}

.details-image {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 420px;
  object-fit: cover;
}

.image-placeholder {
  display: grid;
  min-height: 420px;
  place-items: center;
  color: #68738a;
  font-weight: 650;
}

.details-content {
  padding: clamp(1.25rem, 4vw, 2.5rem);
}

.details-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.details-brand {
  margin: 0 0 0.35rem;
  color: #245ed8;
  font-size: 0.9rem;
  font-weight: 750;
}

.details-heading h1 {
  margin: 0;
  font-size: clamp(1.8rem, 4vw, 2.6rem);
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.details-price {
  flex: 0 0 auto;
  margin: 0;
  color: #172033;
  font-size: 1.25rem;
  font-weight: 800;
  text-align: right;
}

.details-price span {
  display: block;
  margin-bottom: 0.25rem;
  color: #68738a;
  font-size: 0.82rem;
  font-weight: 650;
}

.specifications {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
  margin: 1.75rem 0;
}

.specification {
  min-width: 0;
  border: 1px solid #e3ebf5;
  border-radius: 12px;
  background: #f8faff;
  padding: 0.8rem;
}

.specification dt {
  color: #68738a;
  font-size: 0.82rem;
}

.specification dd {
  margin: 0.3rem 0 0;
  color: #172033;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.description-section {
  border-top: 1px solid #e3ebf5;
  padding-top: 1.25rem;
}

.description-section h2 {
  margin: 0;
  font-size: 1.1rem;
}

.description-text {
  margin: 0.65rem 0 0;
  color: #5d6678;
  line-height: 1.7;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.contact-section {
  margin-top: 1.5rem;
  border-top: 1px solid #e3ebf5;
  padding-top: 1.25rem;
}

.contact-section h2 {
  margin: 0;
  font-size: 1.1rem;
}

.contact-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 0.75rem;
}

.contact-link {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  border: 1px solid #cbd9ed;
  border-radius: 10px;
  background: #f8faff;
  color: #245ed8;
  padding: 0.55rem 0.8rem;
  font-weight: 700;
  overflow-wrap: anywhere;
  text-decoration: none;
}

.contact-link:hover {
  background: #edf3ff;
  text-decoration: underline;
}

.contact-link:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.contact-message {
  margin: 0.65rem 0 0;
  color: #68738a;
  line-height: 1.6;
}

.details-state {
  padding: clamp(2rem, 5vw, 3.5rem);
  text-align: center;
}

.details-state h1 {
  margin: 0;
  font-size: clamp(1.4rem, 4vw, 2rem);
}

.details-state p {
  margin: 0.75rem 0 0;
  color: #68738a;
  line-height: 1.6;
}

.details-error {
  border-color: #e8b4b4;
}

.retry-button {
  min-height: 42px;
  margin-top: 1rem;
  border: 1px solid #245ed8;
  border-radius: 10px;
  background: #245ed8;
  color: #fff;
  padding: 0.6rem 1rem;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 760px) {
  .details-card {
    grid-template-columns: 1fr;
  }

  .details-image,
  .image-placeholder {
    min-height: 0;
    aspect-ratio: 16 / 9;
  }
}

@media (max-width: 480px) {
  .part-details-page {
    padding-right: 1.25rem;
    padding-left: 1.25rem;
  }

  .details-heading {
    flex-direction: column;
  }

  .details-price {
    text-align: left;
  }
}
</style>
