<script lang="ts">
let unlockedInPage = false
let pagehideBound = false
function markUnlocked() {
  unlockedInPage = true
  if (!pagehideBound) {
    pagehideBound = true
    window.addEventListener('pagehide', () => {
      if (unlockedInPage) {
        navigator.sendBeacon('/api/admin-auth', new Blob([JSON.stringify({ action: 'logout' })], { type: 'application/json' }))
      }
    })
  }
}
</script>
<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { startAuthentication, startRegistration, WebAuthnAbortService } from '@simplewebauthn/browser'
import type { PublicKeyCredentialCreationOptionsJSON, PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/browser'
import AnalyticsCharts, { type Insights } from './AnalyticsCharts.vue'
import { setCursorSuppressed } from '@/composables/useMasterTicker'

type Challenge = { step:'register', options:PublicKeyCredentialCreationOptionsJSON } | { step:'authenticate', options:PublicKeyCredentialRequestOptionsJSON }
const emit = defineEmits<{ close:[] }>()
const dialog = ref<HTMLDialogElement>(), nameField = ref<HTMLInputElement>(), scanButton = ref<HTMLButtonElement>()
const stage = ref<'loading'|'password'|'scan'|'dashboard'>('loading')
const username = ref(''), password = ref(''), message = ref(''), busy = ref(false), enrolling = ref(false)
const range = ref('7d'), excludeOwner = ref(true), insights = shallowRef<Insights>()
const challenge = shallowRef<Challenge>()
const controller = new AbortController()
let requestId = 0
let previous: HTMLElement | null = null
function lock(locked:boolean) {
  window.dispatchEvent(new CustomEvent('continuum:scroll-lock',{ detail:{ source:'vault',locked } }))
}
async function api(path:string, body?:unknown) {
  const res = await fetch(path,{ method:body ? 'POST':'GET', cache:'no-store', signal:controller.signal,
    ...(body ? { headers:{ 'Content-Type':'application/json' },body:JSON.stringify(body) } : {}) })
  if (!res.ok) {
    if (res.status === 401 && stage.value === 'dashboard') reset()
    throw new Error(res.status === 429 ? 'Too many attempts. Try again in 15 minutes.' :
      res.status === 401 ? 'Verification failed. Sign in again.' : 'Service unavailable. Try again.')
  }
  return res.json()
}
const auth = (body?:unknown) => api('/api/admin-auth',body)
function report(e:unknown) {
  if (!controller.signal.aborted) message.value = e instanceof Error ? e.message : 'Request failed.'
}
function reset() {
  requestId++
  stage.value = 'password'
  challenge.value = undefined
  insights.value = undefined
  password.value = ''
  enrolling.value = false
  void nextTick(()=>nameField.value?.focus())
}
async function refresh() {
  const id = ++requestId
  insights.value = undefined
  message.value = ''
  try {
    const params = new URLSearchParams({ range:range.value,excludeOwner:String(excludeOwner.value),includeOwnerLogs:String(!excludeOwner.value) })
    const data = await api('/api/insights?' + params)
    if (id === requestId) insights.value = data
  } catch(e) { if (id === requestId || stage.value === 'password') report(e) }
}
watch([range,excludeOwner],()=>{ if (stage.value === 'dashboard') void refresh() })
const nowStatus = ref(''), nowNote = ref(''), nowBusy = ref(false)
async function loadStatus() {
  try {
    // unique query skips the CDN copy
    const data = await api('/api/now?fresh=' + Date.now())
    if (!nowStatus.value) nowStatus.value = data.status?.text ?? ''
  } catch { /* the form still works without a prefill */ }
}
async function saveStatus() {
  nowBusy.value = true
  nowNote.value = ''
  message.value = ''
  try {
    nowStatus.value = (await api('/api/now',{ status:nowStatus.value })).status
    nowNote.value = 'Saved. Public page may take a few minutes to update.'
  } catch(e) { report(e) } finally { nowBusy.value = false }
}
async function dashboard() {
  stage.value = 'dashboard'
  enrolling.value = false
  void loadStatus()
  await refresh()
}
async function scan() {
  const current = challenge.value
  if (!current || busy.value) return
  busy.value = true
  message.value = ''
  let submitted = false
  try {
    const register = current.step === 'register'
    const response = current.step === 'register' ? await startRegistration({ optionsJSON:current.options })
      : await startAuthentication({ optionsJSON:current.options })
    submitted = true
    await auth({ action:register ? 'register_verify':'auth_verify',response })
    markUnlocked()
    await dashboard()
  } catch(e) {
    if (controller.signal.aborted) return
    if (submitted) {
      if (enrolling.value) await dashboard()
      else reset()
      report(e)
    } else message.value = 'Scan incomplete. Retry the scan or return to sign-in.'
  } finally { busy.value = false }
}
async function begin(enroll = false) {
  if (busy.value) return
  busy.value = true
  message.value = ''
  try {
    challenge.value = await auth(enroll ? { action:'enroll_start' } : { action:'password',username:username.value,password:password.value })
    enrolling.value = enroll
    stage.value = 'scan'
  } catch(e) { report(e); return }
  finally { password.value = ''; busy.value = false }
  await nextTick()
  scanButton.value?.focus()
  await scan()
}
async function passkeyStart() {
  const res = await auth({ action:'passkey_start' })
  if (res.step === 'authenticate') {
    challenge.value = res
    enrolling.value = false
    stage.value = 'scan'
    await nextTick()
    scanButton.value?.focus()
    await scan()
  } else {
    reset()
  }
}
async function logout() {
  busy.value = true
  try { await auth({ action:'logout' }); unlockedInPage = false; username.value = ''; message.value = ''; reset() }
  catch(e) { report(e) } finally { busy.value = false }
}
onMounted(async ()=>{
  previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  dialog.value?.showModal()
  lock(true)
  setCursorSuppressed('vault', true)
  try {
    if (unlockedInPage && (await auth()).authenticated) await dashboard()
    else await passkeyStart()
  }
  catch(e) { reset(); report(e) }
})
onUnmounted(()=>{ controller.abort(); WebAuthnAbortService.cancelCeremony(); lock(false); setCursorSuppressed('vault', false); previous?.focus({preventScroll:true}) })
</script>
<template>
  <Teleport to="body">
    <dialog ref="dialog" role="dialog" aria-modal="true" aria-labelledby="vault-title" class="vault max-h-[90dvh]"
      :class="{wide:stage==='dashboard'}" data-lenis-prevent @cancel.prevent="emit('close')" @wheel.stop @touchmove.stop>
      <header><h2 id="vault-title">{{ stage==='dashboard' ? 'Visitor analytics' : 'Private access' }}</h2>
        <button type="button" @click="emit('close')">Close</button></header>
      <p role="alert" class="error">{{ message }}</p>
      <p v-if="stage==='loading'" role="status">Checking session…</p>
      <form v-if="stage==='password'" @submit.prevent="begin()">
        <label>Username<input ref="nameField" v-model="username" name="username" autocomplete="username" required></label>
        <label>Password<input v-model="password" name="password" type="password" autocomplete="current-password" required></label>
        <button class="primary" :disabled="busy">Continue</button>
      </form>
      <div v-if="stage==='scan'"><p>Verify with your device to {{ enrolling ? 'enroll this passkey' : 'continue' }}.</p>
        <button ref="scanButton" class="primary" :disabled="busy" @click="scan">Scan Fingerprint</button>
        <button :disabled="busy" @click="enrolling ? dashboard() : reset()">{{ enrolling ? 'Back' : 'Use password' }}</button></div>
      <template v-if="stage==='dashboard'">
        <div class="toolbar"><label for="vault-range">Range</label>
          <select id="vault-range" v-model="range"><option v-for="r in ['24h','7d','30d','all']" :key="r">{{ r }}</option></select>
          <label><input type="checkbox" v-model="excludeOwner"> Exclude owner</label>
          <button @click="refresh">Refresh</button><button :disabled="busy" @click="begin(true)">Enroll device</button>
          <button :disabled="busy" @click="logout">Sign out</button></div>
        <form class="now-form" @submit.prevent="saveStatus">
          <label for="vault-now">Update Right Now Status</label>
          <div class="toolbar"><input id="vault-now" v-model="nowStatus" maxlength="140" autocomplete="off" placeholder="Empty clears the line">
            <button :disabled="nowBusy">Save status</button></div>
          <p role="status">{{ nowNote }}</p>
        </form>
        <AnalyticsCharts v-if="insights" :data="insights" :exclude-owner="excludeOwner"/>
        <p v-else-if="!message" role="status">Loading analytics…</p>
      </template>
    </dialog>
  </Teleport>
</template>
<style scoped>
.vault { margin:auto; width:min(28rem,94vw); max-height:90dvh; overflow:auto; overscroll-behavior:contain; color-scheme:dark;
  padding:clamp(1.1rem,3vw,2.5rem); color:#F3F1EC; background:#111115; border:1px solid #26262E;
  font:1rem/1.5 'Instrument Sans',sans-serif; font-variant-numeric:tabular-nums }
.vault.wide { width:min(76rem,95vw) } .vault::backdrop { background:rgb(8 8 10 / .88) }
header,.toolbar { display:flex; align-items:center; gap:.7rem; flex-wrap:wrap }
header { justify-content:space-between; margin-bottom:1.2rem }
h2 { font:clamp(1.85rem,4vw,3rem)/1.1 Fraunces,serif; margin:0 }
button,select,input:not([type=checkbox]) { border:1px solid #56565e; color:#F3F1EC; background:#18181E; padding:.45rem .8rem; border-radius:3px }
button,select { min-height:40px; cursor:pointer } button:disabled { opacity:.6 }
.primary { background:#FF6A45; color:#08080A; font-weight:650 }
form,form label { display:grid; gap:.4rem } form { gap:1rem } .toolbar { margin:1rem 0 }
.toolbar label { display:flex; align-items:center; gap:.4rem } input[type=checkbox] { accent-color:#FF6A45 }
.vault :deep(:focus-visible) { outline:2px solid #E5C07B; outline-offset:2px }
.error { color:#E5C07B } .error:empty { display:none }
.now-form { gap:.2rem } .now-form .toolbar { margin:0 } .now-form input { flex:1; min-width:12rem; min-height:40px }
.now-form p { margin:0; color:#9A989E }
.vault:is(:hover, :focus-within) { border-color: var(--ds-accent); }
.vault :is(button:enabled, input, select):is(:hover, :focus-visible) {
  border-color: var(--ds-particle-gold); box-shadow: inset 0 -2px var(--ds-particle-gold);
}
.vault :is(label, h2, p):is(:hover, :focus-within) { color: var(--ds-particle-gold); }
@media (prefers-reduced-motion: no-preference) {
  .vault :is(button:enabled, select):active { scale: .97; }
}

/* ── Ice (light) theme ── */
:root[data-theme='light'] .vault {
  color-scheme: light; color: var(--ds-text); background: var(--ds-glass-strong); border-color: var(--ds-border);
  -webkit-backdrop-filter: blur(20px) saturate(180%); backdrop-filter: blur(20px) saturate(180%);
  box-shadow: var(--ds-shadow-lift);
}
:root[data-theme='light'] .vault:is(:hover, :focus-within) { border-color: var(--ds-accent); }
:root[data-theme='light'] .vault::backdrop { background: rgb(228 238 248 / 0.86); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
:root[data-theme='light'] :where(button, select, input:not([type=checkbox])) { border-color: #9fb3c8; color: var(--ds-text); background: var(--ds-surface-elevated); }
:root[data-theme='light'] .primary { background: var(--ds-accent); border-color: var(--ds-accent); color: var(--ds-on-accent); }
:root[data-theme='light'] input[type=checkbox] { accent-color: var(--ds-accent); }
:root[data-theme='light'] .vault :deep(:focus-visible) { outline-color: var(--ds-focus); }
:root[data-theme='light'] .error { color: #b45309; }
:root[data-theme='light'] .now-form p { color: var(--ds-text-muted); }

:root[data-theme='light'] .vault {
  isolation: isolate;
  background: var(--ds-ice-glass-bg);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] :where(button:not(.primary), select, input:not([type=checkbox])) {
  isolation: isolate;
  background: var(--ds-ice-glass-control);
  -webkit-backdrop-filter: var(--ds-ice-filter);
  backdrop-filter: var(--ds-ice-filter);
  border: 1px solid var(--ds-ice-border);
  border-top-color: var(--ds-ice-border-top);
  border-left-color: var(--ds-ice-border-left);
  box-shadow: var(--ds-ice-glass-shadow);
}

:root[data-theme='light'] .vault:hover,
:root[data-theme='light'] :where(button:not(.primary), select, input:not([type=checkbox])):hover {
  box-shadow: var(--ds-ice-glass-shadow-hover);
}

:root:not([data-theme='light']) .vault:hover,
:root:not([data-theme='light']) :where(button:not(.primary), select, input:not([type=checkbox])):hover,
:root:not([data-theme='light']) button:enabled:hover {
  border-color: #ffc355 #f06019 #86152b #ffe5a4;
  box-shadow: inset 0 0 0 1px #f06019, 0 0 12px rgb(255 105 33 / 0.58);
}
</style>
