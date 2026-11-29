<template>
  <main class="my-listings">
    <section>
      <h1>My Listings</h1>
      <p>Your personal listings will be shown here.</p>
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

.my-listings h1 {
  margin: 0;
  font-size: clamp(2rem, 5vw, 2.75rem);
}

.my-listings p {
  color: #5d6678;
  line-height: 1.6;
}
</style>
