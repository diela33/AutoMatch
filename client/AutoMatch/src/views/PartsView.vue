<script setup>
import { onMounted, ref } from 'vue'
import PartCard from '../components/parts/PartCard.vue'
import PartForm from '../components/parts/PartForm.vue'
import { createPart, getAllParts } from '../services/partService'
import { useAuthStore } from '../stores/authStore'

const authStore = useAuthStore()
const parts = ref([])
const loading = ref(true)
const error = ref('')
const createFormOpen = ref(false)
const createLoading = ref(false)
const createError = ref('')
const createSuccess = ref('')
const partForm = ref(null)

async function loadParts() {
  loading.value = true
  error.value = ''

  try {
    const responseParts = await getAllParts()
    if (!Array.isArray(responseParts)) {
      throw new Error('Сървърът върна невалиден списък с части.')
    }

    parts.value = responseParts
  } catch (requestError) {
    parts.value = []
    error.value =
      requestError.message ||
      'Не успяхме да заредим обявите за части. Опитай отново по-късно.'
  } finally {
    loading.value = false
  }
}

function toggleCreateForm() {
  if (!authStore.isAuthenticated || createLoading.value) return

  if (createFormOpen.value) {
    partForm.value?.resetForm()
  } else {
    createSuccess.value = ''
  }

  createError.value = ''
  createFormOpen.value = !createFormOpen.value
}

async function handleCreatePart(partData) {
  if (createLoading.value) return

  if (!authStore.isAuthenticated || !authStore.accessToken) {
    createError.value =
      'Сесията ти вече не е валидна. Влез отново, за да публикуваш обява.'
    partForm.value?.releaseSubmission()
    return
  }

  createLoading.value = true
  createError.value = ''
  createSuccess.value = ''

  try {
    const createdPart = await createPart(partData, authStore.accessToken)
    if (
      !createdPart ||
      typeof createdPart !== 'object' ||
      Array.isArray(createdPart) ||
      createdPart._id === undefined ||
      createdPart._id === null
    ) {
      throw new Error('Сървърът върна невалиден отговор за новата обява.')
    }

    parts.value = [...parts.value, createdPart]
    createSuccess.value = 'Обявата за част е публикувана успешно.'
    partForm.value?.resetForm()
    createFormOpen.value = false
  } catch (requestError) {
    createError.value =
      requestError.message || 'Не успяхме да публикуваме обявата за част.'
  } finally {
    createLoading.value = false
  }
}

onMounted(() => {
  void loadParts()
})
</script>

<template>
  <main class="parts-page">
    <section class="page-intro" aria-labelledby="parts-title">
      <span class="eyebrow">Авточасти</span>
      <h1 id="parts-title">Намери нужната авточаст</h1>
      <p>Разгледай публикуваните части или добави своя обява.</p>
    </section>

    <section class="catalog-section" aria-label="Обяви за автомобилни части">
      <div class="catalog-heading">
        <h2>Обяви за части</h2>
        <button
          v-if="authStore.isAuthenticated"
          class="publish-button"
          type="button"
          :disabled="createLoading"
          :aria-expanded="createFormOpen"
          @click="toggleCreateForm"
        >
          {{ createFormOpen ? 'Затвори формата' : 'Публикувай част' }}
        </button>
      </div>

      <div v-if="createFormOpen" class="create-section">
        <PartForm
          ref="partForm"
          :is-submitting="createLoading"
          mode="create"
          @submit="handleCreatePart"
        />
        <p v-if="createError" class="create-feedback create-error" role="alert">
          {{ createError }}
        </p>
      </div>

      <p v-if="createSuccess" class="create-feedback create-success" role="status">
        {{ createSuccess }}
      </p>

      <div v-if="loading" class="catalog-state" role="status" aria-busy="true">
        <h2>Зареждаме обявите за части...</h2>
      </div>

      <div v-else-if="error" class="catalog-state catalog-error" role="alert">
        <h2>{{ error }}</h2>
        <button
          class="retry-button"
          type="button"
          :disabled="loading"
          @click="loadParts"
        >
          Опитай отново
        </button>
      </div>

      <div v-else-if="parts.length === 0" class="catalog-state">
        <h2>Няма публикувани части</h2>
        <p>Провери отново по-късно за нови предложения.</p>
      </div>

      <div v-else class="parts-grid">
        <PartCard
          v-for="part in parts"
          :key="part._id"
          :part="part"
        />
      </div>
    </section>
  </main>
</template>

<style scoped>
.parts-page {
  min-height: calc(100vh - 76px);
  padding: clamp(3rem, 7vw, 5.5rem) 1.5rem;
  background:
    radial-gradient(circle at 85% 4%, rgba(47, 123, 255, 0.12), transparent 22rem),
    #f5f8fd;
  color: #172033;
  box-sizing: border-box;
  font-family:
    Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.page-intro,
.catalog-section {
  width: min(1120px, 100%);
  margin: 0 auto;
}

.page-intro {
  text-align: center;
}

.eyebrow {
  color: #245ed8;
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

.page-intro h1 {
  margin: 0.5rem 0 0;
  font-size: clamp(2.2rem, 5vw, 3.8rem);
  line-height: 1.08;
  letter-spacing: -0.04em;
}

.page-intro p {
  max-width: 620px;
  margin: 1rem auto 0;
  color: #5d6678;
  font-size: 1.1rem;
  line-height: 1.65;
}

.catalog-section {
  margin-top: 3rem;
}

.catalog-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.25rem;
}

.catalog-heading h2 {
  margin: 0;
  font-size: 1.5rem;
}

.publish-button,
.retry-button {
  min-height: 44px;
  border: 1px solid #245ed8;
  border-radius: 10px;
  background: #245ed8;
  color: #fff;
  padding: 0.65rem 1rem;
  font: inherit;
  font-weight: 750;
  cursor: pointer;
}

.publish-button:hover:not(:disabled),
.retry-button:hover:not(:disabled) {
  background: #1d4fb7;
}

.publish-button:focus-visible,
.retry-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 3px;
}

.publish-button:disabled,
.retry-button:disabled {
  cursor: wait;
  opacity: 0.7;
}

.create-section {
  margin-bottom: 1.5rem;
}

.create-feedback {
  margin: 0.75rem 0 0;
  border-radius: 10px;
  padding: 0.75rem 1rem;
  line-height: 1.5;
}

.create-error {
  border: 1px solid #e8b4b4;
  background: #fff7f7;
  color: #9c2f2f;
}

.create-success {
  border: 1px solid #a9d8bd;
  background: #f1fbf5;
  color: #267044;
}

.catalog-state {
  margin-top: 1.5rem;
  border: 1px dashed #b9c9de;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.72);
  padding: clamp(2rem, 5vw, 3.5rem);
  text-align: center;
}

.catalog-state h2 {
  margin: 0;
  font-size: 1.3rem;
}

.catalog-state p {
  margin: 0.75rem 0 0;
  color: #68738a;
  line-height: 1.6;
}

.catalog-error {
  border-color: #e8b4b4;
  color: #9c2f2f;
}

.retry-button {
  margin-top: 1rem;
}

.parts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
  gap: 1rem;
}

@media (max-width: 600px) {
  .catalog-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .publish-button {
    width: 100%;
  }
}
</style>
