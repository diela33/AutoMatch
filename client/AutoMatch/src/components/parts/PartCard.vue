<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  part: {
    type: Object,
    required: true,
  },
})

const imageUnavailable = ref(false)

watch(
  () => props.part.imageUrl,
  () => {
    imageUnavailable.value = false
  },
)
</script>

<template>
  <RouterLink
    class="part-card-link"
    :to="`/parts/${encodeURIComponent(part._id)}`"
    :aria-label="`Подробности за ${part.title || 'авточаст'}`"
  >
    <article class="part-card">
      <div class="part-image-frame">
        <img
          v-if="part.imageUrl && !imageUnavailable"
          class="part-image"
          :src="part.imageUrl"
          :alt="`Снимка на ${part.title || 'авточаст'}`"
          @error="imageUnavailable = true"
        />
        <div
          v-else
          class="part-image-placeholder"
          role="img"
          :aria-label="
            imageUnavailable ? 'Снимката не е налична' : 'Няма добавена снимка'
          "
        >
          {{ imageUnavailable ? 'Снимката не е налична' : 'Няма снимка' }}
        </div>
      </div>

      <div class="part-details">
        <p class="part-brand">{{ part.brand || 'Марка не е посочена' }}</p>
        <h2>{{ part.title || 'Заглавие не е посочено' }}</h2>
        <p>Категория: {{ part.category || '—' }}</p>
        <p>Съвместим автомобил: {{ part.compatibleVehicle || '—' }}</p>
        <p class="part-price">Цена: {{ part.price ?? '—' }}</p>
        <p>
          Състояние:
          {{
            part.condition === 'new'
              ? 'Нова'
              : part.condition === 'used'
                ? 'Употребявана'
                : '—'
          }}
        </p>
      </div>
    </article>
  </RouterLink>
</template>

<style scoped>
.part-card-link {
  display: block;
  border-radius: 20px;
  color: inherit;
  text-decoration: none;
}

.part-card-link:focus-visible {
  outline: 3px solid rgba(36, 94, 216, 0.7);
  outline-offset: 4px;
}

.part-card {
  overflow: hidden;
  border: 1px solid #dde7f4;
  border-radius: 20px;
  background: #fff;
  box-shadow: 0 12px 34px rgba(49, 78, 125, 0.07);
}

.part-image-frame {
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #edf3fb;
}

.part-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.part-image-placeholder {
  display: grid;
  width: 100%;
  height: 100%;
  place-items: center;
  color: #68738a;
  font-size: 0.9rem;
}

.part-details {
  padding: 1.25rem;
}

.part-details h2 {
  margin: 0.25rem 0 0.75rem;
  color: #172033;
  font-size: 1.25rem;
}

.part-details p {
  margin: 0.45rem 0 0;
  color: #68738a;
  line-height: 1.5;
}

.part-details .part-brand {
  color: #245ed8;
  font-size: 0.9rem;
  font-weight: 750;
}

.part-details .part-price {
  color: #172033;
  font-weight: 750;
}

@media (max-width: 480px) {
  .part-details {
    padding: 1rem;
  }
}
</style>
