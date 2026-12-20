<script setup lang="ts">
// Static shell only: useMasterTicker mutates these attributes while a hold/click distortion is live.
</script>

<template>
  <svg
    class="screen-distortion"
    width="0"
    height="0"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <filter id="continuum-warp" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
        <feTurbulence
          id="continuum-warp-noise"
          type="fractalNoise"
          base-frequency="0.006 0.02"
          num-octaves="2"
          seed="3"
          result="noise"
        />
        <feDisplacementMap
          id="continuum-warp-map"
          in="SourceGraphic"
          in2="noise"
          scale="0"
          x-channel-selector="R"
          y-channel-selector="G"
        />
      </filter>
    </defs>
  </svg>
</template>

<style scoped>
.screen-distortion {
  position: fixed;
  width: 0;
  height: 0;
  pointer-events: none;
}
</style>
