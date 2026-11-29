<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import CarCard from '../components/cars/CarCard.vue'
import { getMyCars } from '../services/carService'
import { useAuthStore } from '../stores/authStore'

const authStore = useAuthStore()
const cars = ref([])
const loading = ref(false)
const error = ref('')
let requestVersion = 0
let isViewActive = true

function isCurrentRequest(requestId, ownerId, accessToken) {
  return (
    isViewActive &&
    requestId === requestVersion &&
    authStore.isAuthenticated &&
    authStore.user?._id === ownerId &&
    authStore.accessToken === accessToken
  )
}

async function loadMyCars() {
  const requestId = ++requestVersion
  const ownerId = authStore.user?._id
  const accessToken = authStore.accessToken

  cars.value = []
  error.value = ''

  if (!authStore.isAuthenticated || !ownerId || !accessToken) {
    loading.value = false
    error.value = 'Your session is not valid. Please log in to view your listings.'
    return
  }

  loading.value = true

  try {
    const responseCars = await getMyCars(ownerId, accessToken)

    if (!isCurrentRequest(requestId, ownerId, accessToken)) return

    if (!Array.isArray(responseCars)) {
      throw new Error('The server returned an invalid listings response.')
    }

    cars.value = responseCars.filter(
      (car) => car && car._ownerId === authStore.user._id,
    )
  } catch (requestError) {
    if (!isCurrentRequest(requestId, ownerId, accessToken)) return

    cars.value = []
    error.value =
      requestError.message || 'We could not load your listings. Please try again.'
  } finally {
    if (isViewActive && requestId === requestVersion) {
      loading.value = false
    }
  }
}

watch(
  [
    () => authStore.isAuthenticated,
    () => authStore.user?._id,
    () => authStore.accessToken,
  ],
  () => {
    void loadMyCars()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  isViewActive = false
  requestVersion += 1
  cars.value = []
})
</script>

<template>
  <main class="my-listings">
    <section class="listings-section" aria-labelledby="my-listings-title">
      <div class="listings-heading">
        <div>
          <h1 id="my-listings-title">My Listings</h1>
          <p>Your personal car listings.</p>
        </div>
        <p v-if="!loading && !error" class="listing-count" aria-live="polite">
          {{ cars.length }} {{ cars.length === 1 ? 'listing' : 'listings' }}
        </p>
      </div>

      <div v-if="loading" class="listings-state" role="status">
        <h2>Loading your listings...</h2>
      </div>

      <div v-else-if="error" class="listings-state listings-error" role="alert">
        <p>{{ error }}</p>
        <button class="retry-button" type="button" @click="loadMyCars">
          Retry
        </button>
      </div>

      <div v-else-if="cars.length === 0" class="listings-state">
        <h2>No listings yet</h2>
        <p>You have not published any car listings.</p>
      </div>

      <div v-else class="cars-grid" aria-label="Your car listings">
        <CarCard v-for="car in cars" :key="car._id" :car="car" />
      </div>
    </section>
  </main>
</template>

<style scoped>
.my-listings {
  width: min(1120px, calc(100% - 2rem));
  min-height: 60vh;
  margin: 0 auto;
  padding: 3rem 0;
  color: #172033;
}

.listings-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.my-listings h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 2.75rem);
}

.my-listings p {
  color: #5d6678;
  line-height: 1.6;
}

.listings-heading p {
  margin: 0.6rem 0 0;
}

.listing-count {
  flex: 0 0 auto;
  border: 1px solid #cadbf4;
  border-radius: 999px;
  background: #edf4ff;
  color: #245ed8 !important;
  padding: 0.45rem 0.8rem;
  font-weight: 700;
}

.listings-state {
  margin-top: 1.5rem;
  border: 1px dashed #b9c9de;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.72);
  padding: clamp(2rem, 5vw, 3.5rem);
  text-align: center;
}

.listings-state h2 {
  margin: 0;
  font-size: 1.3rem;
}

.listings-state p {
  margin: 0.75rem 0 0;
}

.listings-error {
  border-color: #e8b4b4;
  color: #9c2f2f;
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

.retry-button:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.24);
  outline-offset: 2px;
}

.cars-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
  gap: 1rem;
  margin-top: 1.5rem;
}

@media (max-width: 480px) {
  .listings-heading {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
