// Lógica Global - CrossHearts | Emilys & WuLliBer

// --- ESTADOS DE LA APLICACIÓN ---
let currentRole = 'guest'; // 'guest', 'emilys', 'admin'
let currentTab = 'home'; // 'home', 'gallery', 'guestbook', 'playlist'
let currentEmilysSection = 'carousel'; // 'carousel', 'contact', 'surprises'
let currentAdminModule = 'moderation'; // 'moderation', 'notes', 'gallery', 'private'

// In-memory cache for custom assets (stickers + backgrounds)
let loadedAssetsMemory = [];

let playlistTracks = [];
let currentTrackIndex = 0;
let isPlaying = false;
let isVideoLoaded = false;

let ytAudioPlayer = null;
let globalPlaylist = [];
let progressTrackerInterval = null;

let carouselImages = [];
let currentCarouselIndex = 0;
let carouselAutoplayInterval;
let guestbookSubmitMode = 'public'; // 'public' | 'private'
let cachedContactMessages = [];
let contactGalleryPhotos = [];
let contactPollInterval = null;

// --- CONFIGURACIÓN DE FECHA INICIAL (ANIVERSARIO) ---
const ANNIVERSARY_DATE = new Date('2025-07-05T00:00:00'); // Fecha de inicio de la relación



// --- CACHÉ INSTANTÁNEO (Stale-While-Revalidate) ---
const CH_CACHE_KEY = 'ch_appdata_v1';

function writeAppCache(data) {
    try {
        localStorage.setItem(CH_CACHE_KEY, JSON.stringify({ ts: Date.now(), ...data }));
    } catch (e) { /* storage lleno, ignorar */ }
}

function readAppCache() {
    try {
        const raw = localStorage.getItem(CH_CACHE_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch { return null; }
}

// Aplica datos cacheados a las variables globales y renderiza la UI
function applyDataAndRender(d) {
    if (!d) return false;
    playlistTracks = d.playlistTracks || [];
    cachedCongrats = d.cachedCongrats || [];
    cachedPrivateGuestbook = d.cachedPrivateGuestbook || [];
    cachedNotes = d.cachedNotes || [];
    cachedGallery = d.cachedGallery || [];
    cachedPrivateSurprises = d.cachedPrivateSurprises || [];
    loadedAssetsMemory = d.loadedAssetsMemory || [];

    globalPlaylist = playlistTracks;

    // Restaurar portada del vinilo desde cache
    if (globalPlaylist.length > 0) {
        const track = globalPlaylist[0];
        const titleEl = document.getElementById('current-track-title');
        const artistEl = document.getElementById('current-track-artist');
        const fName = document.getElementById('floating-track-name');
        const fArtist = document.getElementById('floating-track-artist');
        if (titleEl) titleEl.innerText = track.title;
        if (artistEl) artistEl.innerText = track.artist;
        if (fName) fName.innerText = track.title;
        if (fArtist) fArtist.innerText = track.artist;

        if (d.cachedCoverUrl) {
            const vinylDisc = document.getElementById('vinyl-disc');
            const fVinyl = document.getElementById('floating-vinyl-disc');
            if (vinylDisc) { vinylDisc.style.backgroundImage = `url('${d.cachedCoverUrl}')`; vinylDisc.style.backgroundSize = 'cover'; vinylDisc.style.backgroundPosition = 'center'; }
            if (fVinyl) { fVinyl.style.backgroundImage = `url('${d.cachedCoverUrl}')`; fVinyl.style.backgroundSize = 'cover'; fVinyl.style.backgroundPosition = 'center'; }
        }
    }
    return true;
}

// --- INICIALIZACIÓN ---
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});



async function initApp() {
    // 1. Iniciar contador
    startCountdown();

    // 2. Efecto de partículas (corazones)
    startAmbientHearts();
    initCanvasParticles();
    document.addEventListener('click', spawnClickHeart);

    // 3. Vincular botón de login único
    const btnLoginTrigger = document.getElementById('btn-login-trigger');
    if (btnLoginTrigger) {
        btnLoginTrigger.addEventListener('click', triggerLoginModal);
    }

    // Vincular cierres de modal
    document.getElementById('modal-login-close').addEventListener('click', closeLoginModal);
    document.getElementById('modal-congrats-close').addEventListener('click', closeCongratsModal);
    document.getElementById('modal-letter-close').addEventListener('click', closeLetterModal);
    document.getElementById('modal-lightbox-close').addEventListener('click', closeLightboxModal);
    document.getElementById('modal-lightbox').addEventListener('click', (e) => {
        if (e.target.id === 'modal-lightbox') closeLightboxModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !document.getElementById('modal-lightbox').classList.contains('hidden')) {
            closeLightboxModal();
        }
    });
    document.getElementById('btn-open-congrats-modal').addEventListener('click', openCongratsModal);

    // Vinculación de formularios
    document.getElementById('form-role-login').addEventListener('submit', handleRoleLogin);
    document.getElementById('form-guestbook').addEventListener('submit', handleCongratsSubmit);
    document.getElementById('form-manage-gallery').addEventListener('submit', handleGallerySubmit);
    document.getElementById('admin-gallery-file').addEventListener('change', previewGalleryFiles);

    document.getElementById('btn-admin-logout').addEventListener('click', logoutAdmin);

    // 4. Inicializar reproductor de música
    initAudioPlayer();

    // Restablecer el vinilo a su estado por defecto al limpiar la sesión
    const vinylDisc = document.getElementById('vinyl-disc');
    if (vinylDisc) {
        vinylDisc.style.backgroundImage = 'none';
        vinylDisc.style.backgroundColor = '#333f58';
    }

    // 5. CARGA RÁPIDA: intentar mostrar desde caché instantáneamente
    const cached = readAppCache();
    const hasCache = applyDataAndRender(cached);

    if (hasCache) {
        // ✅ Cache disponible → mostrar página al instante
        document.getElementById('view-loading').classList.add('hidden');
        switchRole('guest');

        // 6. Actualizar datos frescos en segundo plano (sin bloquear UI)
        loadInitialData().then(() => {
            // Refrescar vistas activas con datos nuevos si cambiaron
            if (currentTab === 'home') renderHomeCollage();
            if (currentTab === 'gallery') renderGallery();
            if (currentTab === 'guestbook') renderGuestbook();
            if (currentTab === 'playlist') loadPublicPlaylist(true);
        });
        // updateGuestbookFormOptions se ejecuta al abrir el modal (lazy)
    } else {
        // ⏳ Primera visita: cargar todo y luego mostrar
        await loadInitialData();
        // updateGuestbookFormOptions no bloquea el loader
        updateGuestbookFormOptions(); // sin await
        document.getElementById('view-loading').classList.add('hidden');
        switchRole('guest');
    }
}

// --- POP-UP Y SKELETONS PERSONALIZADOS ---
// [Seguro] Control dinámico de apertura del Pop-up con el esquema estético de la web
function showCustomModal(title, message, icon = '💿') {
    const modal = document.getElementById('custom-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalMessage = document.getElementById('modal-message');
    const modalIcon = document.getElementById('modal-icon');

    if (!modal || !modalTitle || !modalMessage) return;

    modalIcon.innerText = icon;
    modalTitle.innerText = title;
    modalMessage.innerText = message;

    // Cambiar clases para mostrar con flex y animación suave
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeCustomModal() {
    const modal = document.getElementById('custom-modal');
    if (modal) {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }
}

// [Seguro] Generar la estructura de carga falsa (Skeleton Animation) adaptada al tamaño del muro
function injectGuestbookSkeleton(containerId, count = 3) {
    const container = document.getElementById(containerId);
    if (!container) return;

    // Replica la estructura de las tarjetas reales pero con bloques opacos animados
    const skeletonHTML = Array(count).fill(0).map(() => `
        <div class="min-h-[160px] h-auto p-5 rounded-2xl border border-neon-pink/30 bg-black/20 animate-pulse flex flex-col justify-between overflow-visible">
            <div class="space-y-3">
                <div class="h-4 bg-neon-cream/20 rounded w-3/4"></div>
                <div class="h-3 bg-neon-cream/15 rounded w-5/6"></div>
                <div class="h-3 bg-neon-cream/15 rounded w-1/2"></div>
            </div>
            <div class="space-y-2 mt-4">
                <div class="h-3 bg-neon-pink/30 rounded w-1/3"></div>
            </div>
        </div>
    `).join('');

    container.innerHTML = skeletonHTML;
}

// --- SISTEMA DE TOASTS ---
function showToast(message, type = 'pink') {
    const toast = document.createElement('div');
    toast.className = `fixed top-6 right-6 z-[100] px-5 py-3 rounded-xl border backdrop-blur text-sm font-semibold animate-fade-in shadow-lg select-none pointer-events-none transition-all duration-300`;

    if (type === 'pink') {
        toast.classList.add('bg-neon-navy/95', 'border-neon-pink/50', 'text-neon-pink', 'shadow-neon-pink-glow');
    } else if (type === 'blue') {
        toast.classList.add('bg-neon-navy/95', 'border-neon-blue/50', 'text-neon-blue', 'shadow-neon-blue-glow');
    } else {
        toast.classList.add('bg-neon-navy/95', 'border-neon-cream/50', 'text-neon-cream');
    }

    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

// --- TIMER DE ANIVERSARIO ---
function startCountdown() {
    const daysEl = document.getElementById('counter-days');
    const hoursEl = document.getElementById('counter-hours');
    const minsEl = document.getElementById('counter-minutes');
    const secsEl = document.getElementById('counter-seconds');

    function updateCounter() {
        const now = new Date();
        const diff = now - ANNIVERSARY_DATE; // Tiempo transcurrido en ms

        if (diff < 0) {
            // Si la fecha inicial está en el futuro (no debería ser el caso)
            daysEl.textContent = '00';
            hoursEl.textContent = '00';
            minsEl.textContent = '00';
            secsEl.textContent = '00';
            return;
        }

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((diff / 1000 / 60) % 60);
        const seconds = Math.floor((diff / 1000) % 60);

        daysEl.textContent = String(days).padStart(2, '0');
        hoursEl.textContent = String(hours).padStart(2, '0');
        minsEl.textContent = String(minutes).padStart(2, '0');
        secsEl.textContent = String(seconds).padStart(2, '0');
    }

    updateCounter();
    setInterval(updateCounter, 1000);
}

// --- PARTÍCULAS FLOTANTES Y BURST CLICKS ---
function startAmbientHearts() {
    const container = document.getElementById('ambient-hearts-container');
    const heartSymbols = ['❤️', '💖', '💕', '✨', '🌸'];

    setInterval(() => {
        if (document.hidden) return;
        const heart = document.createElement('div');
        heart.className = 'ambient-heart';
        heart.textContent = heartSymbols[Math.floor(Math.random() * heartSymbols.length)];
        heart.style.left = Math.random() * 100 + 'vw';

        const size = Math.random() * 15 + 12; // 12px a 27px
        heart.style.fontSize = size + 'px';

        const duration = Math.random() * 10 + 10; // 10s a 20s
        heart.style.animationDuration = duration + 's';

        // Ajustamos la opacidad de los destellos y corazones
        heart.style.opacity = Math.random() * 0.4 + 0.2;

        container.appendChild(heart);

        setTimeout(() => heart.remove(), duration * 1000);
    }, 1200);
}

function spawnClickHeart(e) {
    // Si se hace clic en elementos interactivos, no dispersamos corazones para no saturar
    const interactive = ['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'LABEL'];
    if (interactive.includes(e.target.tagName) || e.target.closest('button') || e.target.closest('form')) {
        return;
    }

    const container = document.getElementById('ambient-hearts-container');
    const symbols = ['❤️', '💖', '💕', '✨'];

    for (let i = 0; i < 6; i++) {
        const p = document.createElement('div');
        p.textContent = symbols[Math.floor(Math.random() * symbols.length)];
        p.className = 'absolute pointer-events-none z-[1] select-none text-base text-neon-pink transition-all duration-1000';
        p.style.left = e.clientX + 'px';
        p.style.top = e.clientY + 'px';

        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 80 + 30;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;

        container.appendChild(p);

        requestAnimationFrame(() => {
            p.style.transform = `translate(${vx}px, ${vy}px) scale(0)`;
            p.style.opacity = '0';
        });

        setTimeout(() => p.remove(), 1000);
    }
}

// --- NAVEGACIÓN Y ROLES ---
function switchTab(tabId) {
    currentTab = tabId;

    document.getElementById('section-home').classList.add('hidden');
    document.getElementById('section-gallery').classList.add('hidden');
    document.getElementById('section-guestbook').classList.add('hidden');
    document.getElementById('section-playlist').classList.add('hidden');

    const emilysView = document.getElementById('view-emilys-private');

    // Emilys: "Inicio" = zona privada de bienvenida con sus apartados
    if (currentRole === 'emilys' && tabId === 'home') {
        emilysView.classList.remove('hidden');
        switchEmilysSection(currentEmilysSection || 'carousel');
        renderEmilysContent();
    } else {
        emilysView.classList.add('hidden');
        document.getElementById(`section-${tabId}`).classList.remove('hidden');
    }

    // Actualizar botones de pestaña
    const tabs = ['home', 'gallery', 'guestbook', 'playlist'];
    tabs.forEach(t => {
        const btn = document.getElementById(`tab-${t}`);
        if (t === tabId) {
            btn.className = "px-4 py-2 border-b-2 border-neon-pink text-neon-pink font-semibold text-sm cursor-pointer whitespace-nowrap transition duration-300";
        } else {
            btn.className = "px-4 py-2 border-b-2 border-transparent text-neon-cream/60 hover:text-neon-cream text-sm cursor-pointer whitespace-nowrap transition duration-300";
        }
    });


    if (tabId === 'home') renderHomeCollage();
    if (tabId === 'gallery') renderGallery();
    if (tabId === 'guestbook') renderGuestbook();
    if (tabId === 'playlist') loadPublicPlaylist();

    if (currentRole === 'emilys' && tabId === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function switchRole(role) {
    currentRole = role;

    // Ocultar vistas principales
    document.getElementById('view-guest').classList.add('hidden');
    document.getElementById('view-emilys-private').classList.add('hidden');
    document.getElementById('view-admin-panel').classList.add('hidden');

    // Actualizar estados del Navbar
    const btnTrigger = document.getElementById('btn-login-trigger');

    if (role === 'guest') {
        document.getElementById('view-guest').classList.remove('hidden');
        if (btnTrigger) {
            btnTrigger.innerText = "Eres Emilys?";
            btnTrigger.className = "px-4 py-2 rounded bg-neon-pink text-neon-cream font-bold hover:opacity-90 transition cursor-pointer shadow-neon-pink-glow";
        }
        stopContactPoll();
        // Fix #2: galería ya cargada en loadInitialData, no re-fetchar aquí
        if (currentTab === 'gallery') renderGallery();
        switchTab('home');
    } else if (role === 'emilys') {
        document.getElementById('view-guest').classList.remove('hidden');
        if (btnTrigger) {
            btnTrigger.innerText = "Cerrar Sesión";
            btnTrigger.className = "px-4 py-2 rounded border border-neon-pink text-neon-pink hover:bg-neon-pink/10 transition cursor-pointer font-bold";
        }
        (async () => {
            await loadInitialData();
            await loadGalleryData(true);
            switchTab('home');
        })();
    } else if (role === 'admin') {
        document.getElementById('view-admin-panel').classList.remove('hidden');
        if (btnTrigger) {
            btnTrigger.innerText = "Cerrar Sesión";
            btnTrigger.className = "px-4 py-2 rounded border border-neon-pink text-neon-pink hover:bg-neon-pink/10 transition cursor-pointer font-bold";
        }
        switchAdminTab('moderation');
        loadAdminData();
    }
}

// Ir a la Home
function goToHome() {
    if (currentRole === 'admin') {
        switchRole('guest');
    } else {
        switchTab('home');
    }
}

// --- MODALES DE ACCESO (LOGIN DE ROL) ---
function triggerLoginModal() {
    // Si ya está en algún rol, al dar clic cierra sesión
    if (currentRole !== 'guest') {
        logoutRole();
        return;
    }

    const loginRoleTarget = document.getElementById('login-role-target');
    if (loginRoleTarget) {
        loginRoleTarget.value = '';
    }
    document.getElementById('login-password-input').value = '';
    document.getElementById('login-error-msg').classList.add('hidden');

    const titleEl = document.getElementById('modal-login-title');
    const descEl = document.getElementById('modal-login-desc');

    if (titleEl) titleEl.textContent = "Acceso a la Novia";
    if (descEl) descEl.textContent = "Introduce la contraseña correspondiente";

    document.getElementById('modal-login').classList.remove('hidden');
    document.getElementById('login-password-input').focus();
}

function closeLoginModal() {
    document.getElementById('modal-login').classList.add('hidden');
}

function logoutRole() {
    const prevRole = currentRole;
    sessionStorage.removeItem('admin_token');
    sessionStorage.removeItem('user_role');
    if (prevRole === 'admin') {
        showToast("Sesión de administrador cerrada.");
    } else if (prevRole === 'emilys') {
        showToast("Sesión cerrada.");
    }
    switchRole('guest');
}

async function handleRoleLogin(e) {
    e.preventDefault();
    const passcode = document.getElementById('login-password-input').value.trim();
    const errorMsg = document.getElementById('login-error-msg');

    // 1. Guardar token temporalmente para intentar la validación
    sessionStorage.setItem('admin_token', passcode);

    try {
        let isEmilys = false;
        let isAdmin = false;

        // 2. Intentar validar contra el rol de Emilys via RPC (la BD decide)
        try {
            const { data: isValidEmilys, error: errorEmilys } = await supabaseClient.rpc('verify_passcode', {
                role_name: 'emilys',
                passcode: passcode
            });
            if (errorEmilys) throw errorEmilys;
            isEmilys = isValidEmilys;
        } catch (rpcErr) {
            // Sin fallback local: si el RPC falla, el acceso de Emilys no puede validarse
            console.warn("Error RPC para emilys:", rpcErr.message);
            isEmilys = false;
        }

        // 3. Si no es Emilys, intentar validar contra el rol de Administrador via RPC
        if (!isEmilys) {
            try {
                const { data: isValidAdmin, error: errorAdmin } = await supabaseClient.rpc('verify_passcode', {
                    role_name: 'wulliber',
                    passcode: passcode
                });
                if (errorAdmin) throw errorAdmin;
                isAdmin = isValidAdmin;
            } catch (rpcErr) {
                // Sin fallback local: si el RPC falla, el acceso de admin no puede validarse
                console.warn("Error RPC para wulliber:", rpcErr.message);
                isAdmin = false;
            }
        }

        if (isEmilys) {
            sessionStorage.setItem('user_role', 'emilys');
            closeLoginModal();
            switchRole('emilys');
            showToast('¡Acceso correcto! Rol cambiado a: Emilys ♡', 'blue');
        } else if (isAdmin) {
            sessionStorage.setItem('user_role', 'admin');
            // Si no estamos en modo Mock, iniciar sesión nativa en Supabase Auth para administrador
            if (typeof isMock !== 'undefined' && !isMock) {
                try {
                    await supabaseClient.auth.signInWithPassword({
                        email: 'wulliberyepez920@gmail.com',
                        password: passcode
                    });
                } catch (authErr) {
                    console.error("Error al iniciar sesión nativa en Supabase Auth:", authErr);
                }
            }
            closeLoginModal();
            switchRole('admin');
            showToast('¡Acceso correcto! Panel de Administración Activo.', 'blue');
        } else {
            // Código incorrecto: limpiar token de sesión
            sessionStorage.removeItem('admin_token');
            sessionStorage.removeItem('user_role');
            errorMsg.classList.remove('hidden');
            document.getElementById('login-password-input').select();
        }
    } catch (err) {
        console.error("Login verification failed:", err);
        sessionStorage.removeItem('admin_token');
        sessionStorage.removeItem('user_role');
        errorMsg.classList.remove('hidden');
    }
}

// --- GESTIÓN DE DATOS INICIALES (SUPABASE / LOCAL) ---
let cachedNotes = [];
let cachedGallery = [];
let cachedCongrats = [];
let cachedPrivateGuestbook = [];
let cachedPrivateSurprises = [];

async function loadGalleryData(includePrivate = false) {
    try {
        let query = supabaseClient.from('carousel_media').select('*');
        if (!includePrivate) {
            query = query.eq('is_private', false);
        }
        const { data, error } = await query.order('display_order', { ascending: true });
        if (error) throw error;
        cachedGallery = data || [];
    } catch (e) {
        console.error('Error al cargar galería:', e);
        cachedGallery = [];
    }
}

async function loadInitialData() {
    // Fix #7: Eliminado el round-trip de "test" — el fallback se activa directamente en el catch principal
    try {
        // Fix #1: Todas las queries en paralelo con Promise.all (ahorra 500–1800ms)
        const [
            songsResult,
            felicitacionesResult,
            privateCardsResult,
            notasResult,
            galleryResult,
            sorpresasResult
        ] = await Promise.all([
            supabaseClient.from('playlist').select('*').order('created_at', { ascending: true }),
            supabaseClient.from('guestbook').select('*').eq('is_approved', true).eq('is_private', false),
            supabaseClient.from('guestbook').select('*').eq('is_private', true).eq('is_approved', true).order('created_at', { ascending: false }),
            supabaseClient.from('love_notes').select('*').eq('is_private', false),
            supabaseClient.from('carousel_media').select('*').eq('is_private', false).order('display_order', { ascending: true }),
            supabaseClient.from('love_notes').select('*').eq('is_private', true)
        ]);

        // Verificar si Supabase está caído (todos retornan error)
        if (songsResult.error && !(supabaseClient instanceof MockSupabaseClient)) {
            console.warn("La base de datos Supabase no responde o está pausada. Activando base de datos Mock local...", songsResult.error);
            supabaseClient = new MockSupabaseClient();
            if (typeof window.seedDefaultData === 'function') window.seedDefaultData();
            // Re-ejecutar con el cliente Mock
            return loadInitialData();
        }

        playlistTracks = songsResult.data || [];
        cachedCongrats = felicitacionesResult.data || [];
        cachedPrivateGuestbook = privateCardsResult.data || [];
        cachedNotes = notasResult.data || [];
        cachedGallery = galleryResult.data || [];  // Fix #2: galería en el mismo Promise.all, sin doble carga
        cachedPrivateSurprises = sorpresasResult.data || [];

        // Inicializar reproductor de audio con primera canción
        if (playlistTracks.length > 0) {
            globalPlaylist = playlistTracks;
            currentTrackIndex = 0;
            const track = globalPlaylist[0];
            const titleEl = document.getElementById('current-track-title');
            const artistEl = document.getElementById('current-track-artist');
            if (titleEl) titleEl.innerText = track.title;
            if (artistEl) artistEl.innerText = track.artist;

            // Actualizar información en el reproductor flotante inicial
            const floatingTrackName = document.getElementById('floating-track-name');
            const floatingTrackArtist = document.getElementById('floating-track-artist');
            if (floatingTrackName) floatingTrackName.innerText = track.title;
            if (floatingTrackArtist) floatingTrackArtist.innerText = track.artist;

            // Fix #5: Aplicar thumbnail de YouTube inmediatamente (no await iTunes)
            const urlIdRegex = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|\/shorts\/)([^#\&\?]*).*/;
            const match = track.track_url.match(urlIdRegex);
            if (match && match[2].length === 11) {
                const videoId = match[2];
                const fallbackCoverUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

                const applyCovers = (url) => {
                    const vinylDisc = document.getElementById('vinyl-disc');
                    if (vinylDisc) {
                        vinylDisc.style.backgroundImage = `url('${url}')`;
                        vinylDisc.style.backgroundSize = 'cover';
                        vinylDisc.style.backgroundPosition = 'center';
                    }
                    const floatingVinyl = document.getElementById('floating-vinyl-disc');
                    if (floatingVinyl) {
                        floatingVinyl.style.backgroundImage = `url('${url}')`;
                        floatingVinyl.style.backgroundSize = 'cover';
                        floatingVinyl.style.backgroundPosition = 'center';
                    }
                };

                // Portada YouTube inmediata (no bloquea)
                applyCovers(fallbackCoverUrl);

                // Portada oficial de iTunes en segundo plano (no await)
                fetchOfficialAlbumCover(track.title, track.artist).then(officialCover => {
                    if (officialCover) {
                        applyCovers(officialCover);
                        // Guardar portada en caché para la próxima visita
                        try {
                            const cached = readAppCache();
                            if (cached) {
                                cached.cachedCoverUrl = officialCover;
                                localStorage.setItem(CH_CACHE_KEY, JSON.stringify(cached));
                            }
                        } catch (e) { }
                    }
                });
            }
        }

        // ✅ Guardar todos los datos en caché para carga instantánea en próximas visitas
        writeAppCache({
            playlistTracks,
            cachedCongrats,
            cachedPrivateGuestbook,
            cachedNotes,
            cachedGallery,
            cachedPrivateSurprises,
            loadedAssetsMemory,
            cachedCoverUrl: (() => {
                if (playlistTracks.length > 0) {
                    const urlIdRegex = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|\/shorts\/)([^#\&\?]*).*/;
                    const m = playlistTracks[0].track_url.match(urlIdRegex);
                    return (m && m[2].length === 11) ? `https://img.youtube.com/vi/${m[2]}/hqdefault.jpg` : null;
                }
                return null;
            })()
        });
    } catch (e) {
        console.error("Error al cargar datos de Supabase:", e);
        // Fallback a Mock si hay error de red
        if (!(supabaseClient instanceof MockSupabaseClient)) {
            console.warn("Activando base de datos Mock local...");
            supabaseClient = new MockSupabaseClient();
            if (typeof window.seedDefaultData === 'function') window.seedDefaultData();
            return loadInitialData();
        }
    }
}


// --- RENDERIZADO: COLLAGE DE INICIO ALEATORIO ---
function renderHomeCollage() {
    const container = document.getElementById('home-collage-container');
    if (!container) return;
    container.innerHTML = '';

    const fallbackPhotos = [
        { url: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=400', caption: 'El inicio ♡' },
        { url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=400', caption: 'Primeros recuerdos' },
        { url: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=400', caption: 'Te amo ♡' }
    ];

    let sourcePhotos = (cachedGallery || []).filter(img => !img.is_private);
    if (sourcePhotos.length === 0) {
        sourcePhotos = fallbackPhotos;
    }

    // Mezclar aleatoriamente y seleccionar hasta 3
    const shuffled = [...sourcePhotos].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, 3);

    // Rellenar con los fallbacks si no hay suficientes fotos en la galería para llegar a 3
    while (selected.length < 3) {
        const nextFallback = fallbackPhotos.find(fb => !selected.some(sel => sel.url === fb.url));
        if (nextFallback) {
            selected.push(nextFallback);
        } else {
            break;
        }
    }

    const layoutConfigs = [
        {
            wrapperClass: 'collage-card collage-card-1',
            imgClass: 'w-full h-24 sm:h-40 object-cover bg-neon-navy/10 rounded'
        },
        {
            wrapperClass: 'collage-card collage-card-2',
            imgClass: 'w-full h-24 sm:h-40 object-cover bg-neon-navy/10 rounded'
        },
        {
            wrapperClass: 'collage-card collage-card-3',
            imgClass: 'w-full h-24 sm:h-40 object-cover bg-neon-navy/10 rounded'
        }
    ];

    selected.forEach((photo, idx) => {
        const config = layoutConfigs[idx];
        const polaroidDiv = document.createElement('div');
        polaroidDiv.className = config.wrapperClass;

        polaroidDiv.innerHTML = `
            <img src="${photo.url}" alt="${photo.caption || 'Recuerdo'}" class="${config.imgClass}">
            <p class="font-script text-neon-cream text-lg sm:text-2xl text-center mt-2 sm:mt-3 select-none">${photo.caption || 'Nosotros ♡'}</p>
        `;

        polaroidDiv.addEventListener('click', () => {
            if (polaroidDiv.dataset.dragged === 'true') {
                polaroidDiv.dataset.dragged = 'false';
                return;
            }
            openLightbox(photo.url, photo.caption || '');
        });

        container.appendChild(polaroidDiv);
        makeDraggable(polaroidDiv, container);
    });
}

// --- DRAG & DROP PARA POLAROIDS ---
function makeDraggable(element, container) {
    let startX, startY, initialLeft, initialTop;
    let isDragging = false;

    element.addEventListener('mousedown', dragStart);
    element.addEventListener('touchstart', dragStart, { passive: false });

    function dragStart(e) {
        if (e.target.tagName === 'BUTTON' || e.target.tagName === 'A') return;

        isDragging = true;
        element.dataset.dragged = 'false';
        element.style.transition = 'none';

        const rect = element.getBoundingClientRect();
        const parentRect = container.getBoundingClientRect();

        initialLeft = rect.left - parentRect.left;
        initialTop = rect.top - parentRect.top;

        element.style.left = `${initialLeft}px`;
        element.style.top = `${initialTop}px`;
        element.style.right = 'auto';
        element.style.bottom = 'auto';
        element.style.margin = '0';

        if (e.type === 'touchstart') {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
        } else {
            startX = e.clientX;
            startY = e.clientY;
        }

        document.addEventListener('mousemove', dragMove);
        document.addEventListener('mouseup', dragEnd);
        document.addEventListener('touchmove', dragMove, { passive: false });
        document.addEventListener('touchend', dragEnd);
    }

    function dragMove(e) {
        if (!isDragging) return;

        if (e.type === 'touchmove' && e.cancelable) {
            e.preventDefault();
        }

        let clientX, clientY;
        if (e.type === 'touchmove') {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }

        const dx = clientX - startX;
        const dy = clientY - startY;

        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
            element.dataset.dragged = 'true';
        }

        let newLeft = initialLeft + dx;
        let newTop = initialTop + dy;

        const parentWidth = container.clientWidth;
        const parentHeight = container.clientHeight;
        const cardWidth = element.offsetWidth;
        const cardHeight = element.offsetHeight;

        const minX = -64;
        const maxX = parentWidth - cardWidth + 64;
        const minY = -48;
        const maxY = parentHeight - cardHeight + 48;

        newLeft = Math.max(minX, Math.min(newLeft, maxX));
        newTop = Math.max(minY, Math.min(newTop, maxY));

        element.style.left = `${newLeft}px`;
        element.style.top = `${newTop}px`;
    }

    function dragEnd() {
        if (!isDragging) return;
        isDragging = false;

        element.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';

        document.removeEventListener('mousemove', dragMove);
        document.removeEventListener('mouseup', dragEnd);
        document.removeEventListener('touchmove', dragMove);
        document.removeEventListener('touchend', dragEnd);
    }
}

// --- RENDERIZADO: GALERÍA ---
function renderGallery() {
    const container = document.getElementById('gallery-container');
    container.innerHTML = '';

    // Solo imágenes públicas en la galería compartida (privadas van a Zona Privada de Emilys)
    const viewableImages = cachedGallery
        .filter(img => !img.is_private)
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));

    if (viewableImages.length === 0) {
        container.innerHTML = `
            <div class="col-span-full text-center py-12 text-neon-cream/40">
                No hay imágenes disponibles en este momento. ✨
            </div>
        `;
        return;
    }

    viewableImages.forEach((img, index) => {
        const itemEl = document.createElement('div');
        itemEl.className = `polaroid-frame animate-fade-in select-none cursor-pointer h-full flex flex-col`;
        itemEl.style.animationDelay = `${index * 100}ms`;

        itemEl.innerHTML = `
            <div class="polaroid-image overflow-hidden rounded aspect-square bg-neon-navy/10 relative group shrink-0">
                <img src="${img.url}" alt="${img.caption || 'Foto'}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500">
                ${img.is_private ? `<span class="absolute top-2 right-2 px-2 py-0.5 rounded bg-neon-pink text-neon-cream text-[10px] font-bold shadow-md">Privado</span>` : ''}
            </div>
            <p class="polaroid-caption font-script text-neon-cream text-lg text-center mt-3 px-2 pb-1">${img.caption || 'Nuestros momentos'}</p>
        `;

        itemEl.addEventListener('click', () => openLightbox(img.url, img.caption || ''));
        container.appendChild(itemEl);
    });
}

// Lightbox modal para la Galería
function openLightbox(url, caption) {
    const modal = document.getElementById('modal-lightbox');
    const img = document.getElementById('lightbox-img');
    const captionEl = document.getElementById('lightbox-caption');

    img.src = url;
    captionEl.textContent = caption;
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeLightboxModal() {
    const modal = document.getElementById('modal-lightbox');
    modal.classList.add('hidden');
    document.getElementById('lightbox-img').src = '';
    document.body.style.overflow = '';
}

// --- RENDERIZADO: LIBRO DE INVITADOS (MURO) ---
function getCardStyleInfo(cardColor, legacyColor) {
    let finalColor = cardColor;
    if (!finalColor) {
        // Fallback to legacy color name
        if (legacyColor === 'blue') finalColor = '#0001d5';
        else if (legacyColor === 'cream') finalColor = '#fff6fd';
        else if (legacyColor === 'purple') finalColor = '#d1c4e9';
        else finalColor = '#ff17ca'; // pink
    }

    let textColor = 'text-white';
    let borderColor = 'border-white/20';
    let badgeColor = 'bg-white/20 text-white';
    let shadowClass = 'hover:shadow-[0_0_15px_rgba(255,23,202,0.4)]';

    if (finalColor === '#0001d5') {
        textColor = 'text-white';
        borderColor = 'border-white/20';
        badgeColor = 'bg-white/20 text-white';
        shadowClass = 'hover:shadow-[0_0_15px_rgba(0,1,213,0.4)]';
    } else if (finalColor === '#fff6fd') {
        textColor = 'text-[#00002a]';
        borderColor = 'border-[#00002a]/20';
        badgeColor = 'bg-[#00002a]/10 text-[#00002a]';
        shadowClass = 'hover:shadow-[0_0_15px_rgba(0,0,42,0.15)]';
    } else if (finalColor === '#d1c4e9') {
        textColor = 'text-[#00002a]';
        borderColor = 'border-[#00002a]/20';
        badgeColor = 'bg-[#00002a]/10 text-[#00002a]';
        shadowClass = 'hover:shadow-[0_0_15px_rgba(209,196,233,0.4)]';
    }

    return { finalColor, textColor, borderColor, badgeColor, shadowClass };
}

function createGuestbookCardElement(c, index = 0) {
    const itemEl = document.createElement('div');
    const fontClass = c.font_style || 'font-sans';
    const fontSize = c.font_size;
    let fontSizeStyle = '';
    let fontSizeClass = '';

    if (typeof fontSize === 'number' || (typeof fontSize === 'string' && !isNaN(parseInt(fontSize)))) {
        fontSizeStyle = `font-size: ${parseInt(fontSize)}px;`;
    } else {
        fontSizeClass = fontSize || 'text-sm';
    }

    const textColor = c.card_color || '#fff6fd';
    const nameColor = c.name_color || '#ff17ca';

    const customBgData = (c.background_id && c.background_id !== 'none')
        ? getAssetDataById(loadedAssetsMemory, c.background_id)
        : 'none';
    const hasBg = customBgData !== 'none';

    const bgStyle = hasBg
        ? `background-image: url('${customBgData}'); background-size: cover; background-position: center;`
        : `background-color: rgba(23, 23, 23, 0.8); border-color: rgba(255, 23, 202, 0.3);`;

    const corner = c.sticker_corner || 'top-right';
    const cornerClass = `msg-sticker-container ${corner}`;
    const rotationClass = c.sticker_rotated ? 'rotate-12 scale-110' : '';

    let stickerHTML = '';
    if (c.sticker_id && c.sticker_id !== 'none') {
        const stickerSrc = getAssetDataById(loadedAssetsMemory, c.sticker_id);
        if (stickerSrc !== 'none') {
            const stickerSize = c.sticker_size || 64;
            stickerHTML = `
                <div class="absolute pointer-events-none z-20 ${cornerClass} ${rotationClass}" 
                     style="--sticker-size: ${stickerSize}px; width: ${stickerSize}px; height: ${stickerSize}px;">
                    <img src="${stickerSrc}" class="w-full h-full object-contain" alt="Sticker">
                </div>
            `;
        }
    }

    itemEl.className = `min-h-[144px] sm:min-h-[160px] h-auto w-full p-5 rounded-2xl border relative flex flex-row items-center gap-4 overflow-hidden transition-all duration-300 shadow-lg animate-fade-in`;
    itemEl.style.cssText = bgStyle;
    itemEl.style.animationDelay = `${index * 80}ms`;

    // En layout horizontal el sticker está en posición absoluta en la esquina,
    // el texto ocupa la zona izquierda y respeta el espacio del sticker si está a la derecha.
    const stickerExists = c.sticker_id && c.sticker_id !== 'none' && stickerHTML !== '';
    const stickerSize = c.sticker_size || 64;
    const reservedRight = (stickerExists && (corner === 'top-right' || corner === 'bottom-right'))
        ? `padding-right: ${Math.round(stickerSize * 0.85)}px;`
        : '';
    const reservedLeft = (stickerExists && (corner === 'top-left' || corner === 'bottom-left'))
        ? `padding-left: ${Math.round(stickerSize * 0.85)}px;`
        : '';

    itemEl.innerHTML = `
        ${stickerHTML}
        <div class="flex flex-col justify-between min-h-[104px] sm:min-h-[120px] h-full flex-1 min-w-0" style="${reservedRight}${reservedLeft}">
            <p class="break-words ${fontClass} ${fontSizeClass} leading-snug" style="color: ${textColor}; ${fontSizeStyle}">
                "${c.message}"
            </p>
            <span class="text-xs font-bold uppercase tracking-wider mt-2 block truncate" style="color: ${nameColor};">
                ${c.guest_name}
            </span>
        </div>
    `;

    return itemEl;
}



async function loadPublicGuestbook() {
    const container = document.getElementById('guestbook-container');
    if (!container) return;

    // 1. Mostrar siluetas inmediatamente al invocar el método, antes de cualquier await
    injectGuestbookSkeleton('guestbook-container', 3);

    if (loadedAssetsMemory.length === 0) {
        await updateGuestbookFormOptions();
    }

    const { data: approvedMessages, error } = await supabaseClient
        .from('guestbook')
        .select('*')
        .eq('is_approved', true)
        .eq('is_private', false)
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = `<p class="text-neon-pink text-center py-4 text-xs">Error al cargar el libro de invitados.</p>`;
        return;
    }

    // 2. Reemplazar los skeletons con las tarjetas reales de los invitados
    if (approvedMessages.length === 0) {
        container.innerHTML = `
            <div class="col-span-full text-center py-12 border border-dashed border-neon-cream/20 rounded-2xl text-neon-cream/40">
                Aún no hay felicitaciones. ¡Sé el primero en dejar un mensaje!
            </div>
        `;
        return;
    }
    
    container.innerHTML = '';
    approvedMessages.forEach((c, index) => {
        container.appendChild(createGuestbookCardElement(c, index));
    });
}

async function renderGuestbook() {
    await loadPublicGuestbook();
}

// Modal de Felicitación / Nota Privada
function updateGuestbookModalCopy() {
    const titleEl = document.getElementById('modal-congrats-title');
    const descEl = document.getElementById('modal-congrats-desc');
    const submitBtn = document.getElementById('modal-congrats-submit');

    if (guestbookSubmitMode === 'private') {
        titleEl.textContent = 'Crear Nota Privada para Emilys';
        descEl.textContent = 'Diseña la tarjeta igual que en el muro. Se guardará directamente en su Zona Privada.';
        submitBtn.textContent = 'Guardar en Zona Privada';
    } else {
        titleEl.textContent = 'Crear nota';
        descEl.textContent = 'Tu mensaje se enviará para moderación antes de aparecer en el muro.';
        submitBtn.textContent = 'Enviar nota';
    }
}

function openCongratsModal() {
    guestbookSubmitMode = 'public';
    document.getElementById('form-guestbook').reset();
    document.getElementById('modal-congrats').classList.remove('hidden');
    updateGuestbookModalCopy();
    bindGuestbookPreviewListeners();
    updateLivePreview();
    // Fix #4: Refrescar assets (stickers/fondos) al abrir el modal para mostrar los recién subidos
    updateGuestbookFormOptions().then(() => updateLivePreview());
}

function openPrivateGuestbookModal() {
    guestbookSubmitMode = 'private';
    document.getElementById('form-guestbook').reset();
    document.getElementById('modal-congrats').classList.remove('hidden');
    updateGuestbookModalCopy();
    document.getElementById('guest-name').value = 'WuLliBer ❤️';
    bindGuestbookPreviewListeners();
    updateLivePreview();
    // Fix #4: Refrescar assets (stickers/fondos) al abrir el modal para mostrar los recién subidos
    updateGuestbookFormOptions().then(() => updateLivePreview());
}

function bindGuestbookPreviewListeners() {
    const ids = ['guest-name', 'guest-message', 'guest-font', 'guest-font-size', 'guest-sticker', 'guest-sticker-corner', 'guest-sticker-rotate', 'guest-sticker-size'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.removeEventListener('input', updateLivePreview);
            el.removeEventListener('change', updateLivePreview);
            el.addEventListener('input', updateLivePreview);
            el.addEventListener('change', updateLivePreview);
        }
    });

    document.querySelectorAll('input[name="text-color"]').forEach(r => {
        r.removeEventListener('change', updateLivePreview);
        r.addEventListener('change', updateLivePreview);
    });

    document.querySelectorAll('input[name="name-color"]').forEach(r => {
        r.removeEventListener('change', updateLivePreview);
        r.addEventListener('change', updateLivePreview);
    });
}

function closeCongratsModal() {
    document.getElementById('modal-congrats').classList.add('hidden');
    guestbookSubmitMode = 'public';
}

async function handleCongratsSubmit(e) {
    e.preventDefault();

    // Captura de datos de los inputs
    const inputName = document.getElementById('guest-name').value.trim();
    const inputMessage = document.getElementById('guest-message').value.trim();

    // Capturar personalización visual
    const selectedColor = document.getElementById('text-color-input')?.value || '#fff6fd';
    const selectedNameColor = document.getElementById('name-color-input')?.value || '#ff17ca';
    const selectedFont = document.getElementById('guest-font')?.value || 'font-sans';
    const selectedFontSize = parseInt(document.getElementById('guest-font-size')?.value) || 14;
    const selectedSticker = document.querySelector('input[name="card-sticker"]:checked')?.value || 'none';
    const selectedCorner = document.getElementById('guest-sticker-corner')?.value || 'top-right';
    const selectedRotated = document.getElementById('guest-sticker-rotate')?.checked || false;
    const selectedBg = document.querySelector('input[name="card-bg"]:checked')?.value || 'none';
    const selectedStyle = 'classic';
    const stickerSize = parseInt(document.getElementById('guest-sticker-size')?.value) || 64;

    const isPrivate = guestbookSubmitMode === 'private';

    try {
        const { data, error } = await supabaseClient
            .from('guestbook')
            .insert([
                {
                    guest_name: inputName,
                    message: inputMessage,
                    card_color: selectedColor,
                    name_color: selectedNameColor,
                    font_style: selectedFont,
                    font_size: selectedFontSize,
                    sticker_id: selectedSticker,
                    card_style: selectedStyle,
                    sticker_corner: selectedCorner,
                    sticker_rotated: selectedRotated,
                    background_id: selectedBg,
                    sticker_size: stickerSize,
                    is_private: isPrivate,
                    is_approved: isPrivate
                }
            ]);

        if (error) {
            console.error("--- DIAGNÓSTICO DE ERROR SUPABASE (GUESTBOOK) ---");
            console.error("Código de estado de Postgres:", error.code);
            console.error("Mensaje directo del servidor:", error.message);
            console.error("Detalles técnicos:", error.details);
            console.error("Pista (Hint) de solución:", error.hint);
            alert('Error al enviar: ' + error.message);
            throw error;
        }

        await loadInitialData();

        document.getElementById('form-guestbook').reset();
        if (typeof updateLivePreview === 'function') updateLivePreview(); // Reset de vista previa
        closeCongratsModal();

        if (isPrivate) {
            showToast('¡Nota privada guardada en la Zona de Emilys! 💌', 'blue');
            if (currentAdminModule === 'private') loadAdminPrivate();
            if (currentRole === 'emilys') renderEmilysSurprises();
        } else {
            // Desplegar advertencia regulada de moderación
            showCustomModal(
                '¡Nota Recibida! ', 
                'Tu dedicatoria ha sido registrada correctamente. Para mantener la seguridad de la zona privada, el mensaje le llegará primero al novio para su moderación; una vez aprobado, aparecerá en la sección de notas.',
                '💌'
            );
        }
    } catch (err) {
        console.error("Error al enviar felicitación:", err);
        showToast("Error al enviar el mensaje. Inténtalo de nuevo.", "pink");
    }
}

// [Seguro] Extrae el ID de 11 caracteres de cualquier URL de YouTube
function getYouTubeEmbedUrl(url) {
    if (!url) return null;
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|\/shorts\/)([^#\&\?]*).*/;
    const match = url.match(regExp);

    if (match && match[2].length === 11) {
        const videoId = match[2];
        // Retorna la URL optimizada para el iframe con parámetros para ocultar controles innecesarios
        return `https://www.youtube.com/embed/${videoId}?modestbranding=1&rel=0`;
    }

    return null; // URL inválida
}

// --- REPRODUCTOR DE MÚSICA DE AMOR ---
// Cargar el script de YouTube Iframe API dinámicamente si no está presente
if (!window.YT) {
    const tag = document.createElement('script');
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScriptTag = document.getElementsByTagName('script')[0];
    firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
}

// Inicialización de la API de Iframe de YouTube
window.onYouTubeIframeAPIReady = function () {
    ytAudioPlayer = new YT.Player('yt-hidden-player', {
        height: '1',
        width: '1',
        videoId: '',
        playerVars: {
            'playsinline': 1,
            'controls': 0,
            'disablekb': 1,
            'rel': 0
        },
        events: {
            'onStateChange': onPlayerStateChange,
            'onError': onPlayerError
        }
    });
};

// [Seguro] Escuchador de cambios de estado del reproductor de YouTube
function onPlayerStateChange(event) {
    const toggleBtn = document.getElementById('btn-player-toggle');
    const svgIcon = document.getElementById('play-svg-icon');
    const vinyl = document.getElementById('vinyl-disc');
    const floatingVinyl = document.getElementById('floating-vinyl-disc');
    const floatingMusicBar = document.getElementById('floating-music-bar');
    const floatingTrackName = document.getElementById('floating-track-name');
    const floatingTrackArtist = document.getElementById('floating-track-artist');
    const floatingPlayIcon = document.getElementById('floating-play-icon');
    const floatingPauseIcon = document.getElementById('floating-pause-icon');

    if (event.data === YT.PlayerState.PLAYING) {
        isPlaying = true;
        // Estado: Reproduciendo (Cambiar a icono de Pausa y arrancar animación de rotación)
        if (svgIcon) {
            svgIcon.innerHTML = `<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>`;
        }
        if (vinyl) {
            vinyl.classList.add('animate-spin');
            vinyl.style.animationDuration = '3s';
            vinyl.style.animationPlayState = 'running';
        }
        if (floatingVinyl) {
            floatingVinyl.classList.add('animate-spin');
            floatingVinyl.style.animationDuration = '3s';
            floatingVinyl.style.animationPlayState = 'running';
        }

        // Mostrar minicontrol flotante
        if (floatingMusicBar) {
            floatingMusicBar.classList.remove('hidden');
            floatingMusicBar.classList.remove('paused');
        }
        if (floatingPlayIcon) floatingPlayIcon.classList.add('hidden');
        if (floatingPauseIcon) floatingPauseIcon.classList.remove('hidden');

        const track = globalPlaylist[currentTrackIndex];
        if (track) {
            const titleEl = document.getElementById('current-track-title');
            const artistEl = document.getElementById('current-track-artist');
            if (titleEl) titleEl.innerText = track.title;
            if (artistEl) artistEl.innerText = track.artist;
            if (floatingTrackName) floatingTrackName.textContent = track.title;
            if (floatingTrackArtist) floatingTrackArtist.textContent = track.artist;
        }

        // Iniciar mapeo del contador de tiempo
        startProgressTimer();
    } else {
        isPlaying = false;
        // Estado: Pausado o Detenido
        if (svgIcon) {
            svgIcon.innerHTML = `<path d="M8 5v14l11-7z"/>`;
        }
        if (vinyl) {
            vinyl.style.animationPlayState = 'paused';
        }
        if (floatingVinyl) {
            floatingVinyl.style.animationPlayState = 'paused';
        }

        // Pausar minicontrol flotante
        if (floatingPlayIcon) floatingPlayIcon.classList.remove('hidden');
        if (floatingPauseIcon) floatingPauseIcon.classList.add('hidden');
        if (floatingMusicBar) {
            floatingMusicBar.classList.add('paused');
        }

        clearInterval(progressTrackerInterval);
    }

    // Auto-reproducción de la siguiente canción al terminar la actual
    if (event.data === YT.PlayerState.ENDED) {
        playNextSong();
    }
}

// [Seguro] Manejador de errores del reproductor de YouTube
function onPlayerError(event) {
    console.error("YouTube Player Error:", event.data);
    let message = "No se pudo reproducir esta canción.";
    if (event.data === 101 || event.data === 150) {
        message = "El autor de este video no permite reproducirlo en otros sitios web. Intenta con otro enlace.";
    } else if (event.data === 100) {
        message = "El video de esta canción no existe, es privado o fue eliminado.";
    } else if (event.data === 2) {
        message = "El enlace de YouTube tiene un formato incorrecto.";
    }

    showToast(message, 'pink');

    // Pasar a la siguiente canción tras un retraso de 4 segundos
    setTimeout(() => {
        if (isPlaying) return; // Si el usuario reprodujo otra cosa, no interrumpir
        playNextSong();
    }, 4000);
}

// [Seguro] Sincronizador de la barra de progreso de la interfaz
function startProgressTimer() {
    clearInterval(progressTrackerInterval);

    const formatTime = (time) => {
        const mins = Math.floor(time / 60);
        const secs = Math.floor(time % 60);
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    progressTrackerInterval = setInterval(() => {
        if (!ytAudioPlayer || typeof ytAudioPlayer.getCurrentTime !== 'function') return;

        const current = ytAudioPlayer.getCurrentTime();
        const total = ytAudioPlayer.getDuration();

        if (total > 0) {
            const percentage = (current / total) * 100;
            const progress = document.getElementById('track-progress-bar');
            const timeCurrent = document.getElementById('track-time-current');
            const timeTotal = document.getElementById('track-time-total');

            if (progress) progress.style.width = `${percentage}%`;
            if (timeCurrent) timeCurrent.innerText = formatTime(current);
            if (timeTotal) timeTotal.innerText = formatTime(total);
        }
    }, 500);
}

function initAudioPlayer() {
    const floatingMusicBar = document.getElementById('floating-music-bar');

    if (floatingMusicBar) {
        floatingMusicBar.addEventListener('click', (e) => {
            if (e.target.closest('button')) return;
            switchTab('playlist');
        });
    }
}

// [Seguro] Busca la portada oficial de un álbum en iTunes usando el artista y título
async function fetchOfficialAlbumCover(title, artist) {
    try {
        const query = encodeURIComponent(`${artist} ${title}`);
        const response = await fetch(`https://itunes.apple.com/search?term=${query}&entity=song&limit=1`);

        if (!response.ok) return null;

        const data = await response.json();

        if (data.results && data.results.length > 0) {
            const trackInfo = data.results[0];
            // La API devuelve por defecto una imagen de 100x100. 
            // Modificamos el string para solicitar la versión de alta resolución (600x600)
            return trackInfo.artworkUrl100.replace('100x100bb.jpg', '600x600bb.jpg');
        }
    } catch (error) {
        console.warn("No se pudo recuperar la portada de iTunes, usando fallback:", error);
    }
    return null; // Retorna null si no hay coincidencias o hay un fallo de red
}

// [Seguro] Versión optimizada para flujo de gestos en dispositivos móviles
async function selectAndPlayTrack(index) {
    if (index < 0 || index >= globalPlaylist.length) return;

    currentTrackIndex = index;
    const track = globalPlaylist[index];

    const urlIdRegex = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|\/shorts\/)([^#\&\?]*).*/;
    const match = track.track_url.match(urlIdRegex);

    if (match && match[2].length === 11) {
        const videoId = match[2];

        // 1. ACCIÓN INMEDIATA SÍNCRONA: Despertar el reproductor antes de los awaits
        if (ytAudioPlayer && typeof ytAudioPlayer.loadVideoById === 'function') {
            ytAudioPlayer.loadVideoById(videoId);
        }

        // Actualizar textos básicos al instante
        document.getElementById('current-track-title').innerText = track.title;
        document.getElementById('current-track-artist').innerText = track.artist;
        const fName = document.getElementById('floating-track-name');
        const fArtist = document.getElementById('floating-track-artist');
        if (fName) fName.textContent = track.title;
        if (fArtist) fArtist.textContent = track.artist;
        loadPublicPlaylist();

        // 2. ACCIÓN ASÍNCRONA SECUNDARIA: Cargar la portada de iTunes en segundo plano
        // Portada de YouTube como fallback inmediato
        const youtubeCoverUrl = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

        const applyTrackCovers = (url) => {
            const vinylDisc = document.getElementById('vinyl-disc');
            if (vinylDisc) {
                vinylDisc.style.backgroundImage = `url('${url}')`;
                vinylDisc.style.backgroundSize = 'cover';
                vinylDisc.style.backgroundPosition = 'center';
            }
            const floatingVinyl = document.getElementById('floating-vinyl-disc');
            if (floatingVinyl) {
                floatingVinyl.style.backgroundImage = `url('${url}')`;
                floatingVinyl.style.backgroundSize = 'cover';
                floatingVinyl.style.backgroundPosition = 'center';
            }
        };

        // Aplicar portada de YouTube de inmediato
        applyTrackCovers(youtubeCoverUrl);

        // Buscar portada oficial de iTunes en segundo plano
        fetchOfficialAlbumCover(track.title, track.artist).then(officialCover => {
            if (officialCover) applyTrackCovers(officialCover);
        });
    }
}

// [Seguro] Controladores del flujo del reproductor
function togglePlayback() {
    if (!ytAudioPlayer || currentTrackIndex === -1) return;

    const state = ytAudioPlayer.getPlayerState();

    // Si el player aún no ha cargado ningún video (-1 = UNSTARTED, 5 = CUED),
    // iniciar la canción actual desde cero.
    if (state === -1 || state === 5 || state === YT.PlayerState.ENDED) {
        selectAndPlayTrack(currentTrackIndex);
        return;
    }

    // Si ya hay video cargado, simplemente pausar o resumir sin reiniciar.
    if (state === YT.PlayerState.PLAYING) {
        ytAudioPlayer.pauseVideo();
    } else {
        ytAudioPlayer.playVideo();
    }
}

function playNextSong() {
    if (globalPlaylist.length === 0) return;
    let nextIndex = currentTrackIndex + 1;
    if (nextIndex >= globalPlaylist.length) nextIndex = 0; // Bucle cíclico
    selectAndPlayTrack(nextIndex);
}

function playPreviousSong() {
    if (globalPlaylist.length === 0) return;
    let prevIndex = currentTrackIndex - 1;
    if (prevIndex < 0) prevIndex = globalPlaylist.length - 1;
    selectAndPlayTrack(prevIndex);
}

// [Seguro] Permitir al usuario saltar a un segundo específico haciendo clic en la barra
function seekTrack(event) {
    if (!ytAudioPlayer || currentTrackIndex === -1) return;

    const container = document.getElementById('track-progress-container');
    const rect = container.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const width = rect.width;

    const percentage = clickX / width;
    const totalDuration = ytAudioPlayer.getDuration();

    if (totalDuration > 0) {
        const newTime = percentage * totalDuration;
        ytAudioPlayer.seekTo(newTime, true);
    }
}

// --- VISTA PRIVADA DE EMILYS (CARRUSEL, CARTAS, SORPRESAS) ---
function switchEmilysSection(sect) {
    currentEmilysSection = sect;

    document.getElementById('emilys-section-carousel').classList.add('hidden');
    document.getElementById('emilys-section-contact').classList.add('hidden');
    document.getElementById('emilys-section-surprises').classList.add('hidden');

    document.getElementById(`emilys-section-${sect}`).classList.remove('hidden');

    const sections = ['carousel', 'contact', 'surprises'];
    sections.forEach(s => {
        const btn = document.getElementById(`btn-emilys-${s}`);
        if (s === sect) {
            btn.className = "px-3 py-2 border-b-2 border-neon-pink text-neon-pink cursor-pointer transition font-bold";
        } else {
            btn.className = "px-3 py-2 border-b-2 border-transparent text-neon-cream/50 hover:text-neon-cream cursor-pointer transition";
        }
    });

    if (sect === 'carousel') initCarousel();
    if (sect === 'contact') initContactChat('emilys');
    else stopContactPoll();
}

function renderEmilysContent() {
    renderEmilysSurprises();
    if (currentEmilysSection === 'contact') initContactChat('emilys');
}

// --- CHAT PRIVADO (CONTACT) ---

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}

function getContactSenderRole() {
    return currentRole === 'admin' ? 'wulliber' : 'emilys';
}

function stopContactPoll() {
    if (contactPollInterval) {
        clearInterval(contactPollInterval);
        contactPollInterval = null;
    }
}

function buildContactChatUI(prefix) {
    const root = document.getElementById(`${prefix}-contact-root`);
    if (!root || root.dataset.built === '1') return;

    root.innerHTML = `
        <div class="contact-chat-panel">
            <div id="${prefix}-contact-messages" class="contact-messages scrollbar-thin">
                <p class="text-center text-neon-cream/40 text-sm py-8">Cargando mensajes...</p>
            </div>
            <div id="${prefix}-contact-picker" class="hidden border-t border-neon-pink/20 p-2"></div>
            <div class="border-t border-neon-pink/20 p-3 space-y-2 bg-neon-navy/30">
                <div class="flex gap-2">
                    <button type="button" id="${prefix}-contact-btn-sticker" title="Enviar sticker"
                        class="px-3 py-2 rounded-lg border border-neon-pink/30 text-neon-pink hover:bg-neon-pink/10 transition cursor-pointer flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5">
                            <path d="M12 2a10 10 0 1 0 10 10" />
                            <path d="m12 22 .88-6.12 5.24-5.24L22 12Z" />
                            <path d="M9 10h.01M15 10h.01" />
                            <path d="M9 14.5a3.5 3.5 0 0 0 6 0" />
                        </svg>
                    </button>
                    <button type="button" id="${prefix}-contact-btn-photo" title="Enviar foto de galería"
                        class="px-3 py-2 rounded-lg border border-neon-blue/30 text-neon-blue hover:bg-neon-blue/10 transition cursor-pointer flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5">
                            <rect x="4" y="3" width="16" height="18" rx="1.5" />
                            <rect x="6" y="5" width="12" height="11" rx="0.5" />
                            <path d="M12 13s-2-1.5-2-2.5a1 1 0 0 1 2 0 1 1 0 0 1 2 0c0 1-2 2.5-2 2.5Z" fill="currentColor" />
                            <line x1="8" y1="18" x2="16" y2="18" />
                        </svg>
                    </button>
                    <input type="text" id="${prefix}-contact-input" maxlength="500" placeholder="Escribe un mensaje..."
                        class="flex-1 bg-neon-navy border border-neon-cream/20 rounded-lg px-3 py-2 text-sm focus:border-neon-pink focus:outline-none">
                    <button type="button" id="${prefix}-contact-btn-send"
                        class="px-4 py-2 rounded-lg bg-neon-pink text-white font-bold hover:brightness-110 transition cursor-pointer text-sm shrink-0">Enviar</button>
                </div>
            </div>
        </div>
    `;

    root.dataset.built = '1';
    document.getElementById(`${prefix}-contact-btn-send`).addEventListener('click', () => sendContactText(prefix));
    document.getElementById(`${prefix}-contact-input`).addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendContactText(prefix);
        }
    });
    document.getElementById(`${prefix}-contact-btn-sticker`).addEventListener('click', () => toggleContactPicker(prefix, 'sticker'));
    document.getElementById(`${prefix}-contact-btn-photo`).addEventListener('click', () => toggleContactPicker(prefix, 'photo'));
}

async function loadContactMessages() {
    try {
        const { data, error } = await supabaseClient
            .from('contact')
            .select('*')
            .order('created_at', { ascending: true });
        if (error) throw error;
        cachedContactMessages = data || [];
    } catch (e) {
        console.error('Error al cargar chat:', e);
        cachedContactMessages = [];
    }
}

async function loadContactGalleryPhotos() {
    try {
        const { data, error } = await supabaseClient
            .from('carousel_media')
            .select('id, url, caption, is_private')
            .order('display_order', { ascending: true });
        if (error) throw error;
        contactGalleryPhotos = data || [];
    } catch (e) {
        console.error('Error al cargar fotos para chat:', e);
        contactGalleryPhotos = cachedGallery.length ? [...cachedGallery] : [];
    }
}

function getGalleryPhotoById(id) {
    return contactGalleryPhotos.find(p => p.id === id) || cachedGallery.find(p => p.id === id);
}

function formatContactTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function renderContactMessages(prefix) {
    const container = document.getElementById(`${prefix}-contact-messages`);
    if (!container) return;

    const myRole = getContactSenderRole();

    if (cachedContactMessages.length === 0) {
        container.innerHTML = `<p class="text-center text-neon-cream/40 text-sm py-8">Aún no hay mensajes. ¡Envía el primero! 💌</p>`;
        return;
    }

    container.innerHTML = '';
    cachedContactMessages.forEach(msg => {
        const bubble = document.createElement('div');
        bubble.className = `contact-bubble ${msg.sender_role === 'emilys' ? 'emilys' : 'wulliber'}`;

        let inner = '';
        if (msg.message_type === 'sticker') {
            const src = getAssetDataById(loadedAssetsMemory, msg.sticker_id);
            inner = src !== 'none'
                ? `<img src="${src}" alt="Sticker" class="w-20 h-20 object-contain mx-auto">`
                : `<p class="text-xs opacity-80">Sticker no disponible</p>`;
        } else if (msg.message_type === 'photo') {
            const photo = getGalleryPhotoById(msg.carousel_media_id);
            if (photo) {
                const cap = photo.caption || 'Recuerdo';
                const img = document.createElement('img');
                img.src = photo.url;
                img.alt = cap;
                img.className = 'max-w-[220px] rounded-lg cursor-pointer mb-1 mx-auto block';
                img.addEventListener('click', () => openLightbox(photo.url, cap));
                bubble.appendChild(img);
                const capEl = document.createElement('p');
                capEl.className = 'text-xs opacity-90 text-center';
                capEl.textContent = cap;
                bubble.appendChild(capEl);
                const timeEl = document.createElement('span');
                timeEl.className = 'contact-time';
                timeEl.textContent = `${msg.sender_role === 'emilys' ? 'Emilys' : 'WuLliBer'} · ${formatContactTime(msg.created_at)}`;
                bubble.appendChild(timeEl);
                container.appendChild(bubble);
                return;
            }
            inner = `<p class="text-xs opacity-80">Foto no disponible</p>`;
        } else {
            inner = `<p class="whitespace-pre-wrap">${escapeHtml(msg.content)}</p>`;
        }

        const label = msg.sender_role === 'emilys' ? 'Emilys' : 'WuLliBer';
        bubble.innerHTML = `${inner}<span class="contact-time">${label} · ${formatContactTime(msg.created_at)}</span>`;
        container.appendChild(bubble);
    });

    container.scrollTop = container.scrollHeight;
}

function toggleContactPicker(prefix, type) {
    const picker = document.getElementById(`${prefix}-contact-picker`);
    if (!picker) return;

    if (!picker.classList.contains('hidden') && picker.dataset.type === type) {
        picker.classList.add('hidden');
        return;
    }

    picker.dataset.type = type;
    picker.classList.remove('hidden');
    picker.innerHTML = '';

    if (type === 'sticker') {
        const stickers = loadedAssetsMemory.filter(a => a.asset_type === 'sticker');
        if (stickers.length === 0) {
            picker.innerHTML = `<p class="text-xs text-neon-cream/50 col-span-full text-center py-2">No hay stickers. Créalos en Gestionar Diseños.</p>`;
            return;
        }
        picker.className = 'contact-picker border-t border-neon-pink/20 p-2';
        stickers.forEach(s => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'contact-picker-item';
            btn.innerHTML = `<img src="${s.file_data}" alt="${escapeHtml(s.name)}" class="w-full h-12 object-contain">`;
            btn.addEventListener('click', () => sendContactSticker(prefix, s.id));
            picker.appendChild(btn);
        });
    } else {
        if (contactGalleryPhotos.length === 0) {
            picker.innerHTML = `<p class="text-xs text-neon-cream/50 text-center py-2">No hay fotos en la galería.</p>`;
            return;
        }
        picker.className = 'contact-picker border-t border-neon-pink/20 p-2';
        contactGalleryPhotos.forEach(photo => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'contact-picker-item';
            btn.title = photo.caption || 'Foto';
            btn.innerHTML = `<img src="${photo.url}" alt="" class="w-full h-12 object-cover rounded">`;
            btn.addEventListener('click', () => sendContactPhoto(prefix, photo.id));
            picker.appendChild(btn);
        });
    }
}

async function sendContactMessage(payload, prefix) {
    try {
        const { error } = await supabaseClient.from('contact').insert([payload]);
        if (error) throw error;
        await loadContactMessages();
        renderContactMessages(prefix);
        const picker = document.getElementById(`${prefix}-contact-picker`);
        if (picker) picker.classList.add('hidden');
    } catch (e) {
        console.error(e);
        showToast('No se pudo enviar el mensaje.', 'pink');
    }
}

async function sendContactText(prefix) {
    const input = document.getElementById(`${prefix}-contact-input`);
    const text = input.value.trim();
    if (!text) return;

    await sendContactMessage({
        sender_role: getContactSenderRole(),
        message_type: 'text',
        content: text
    }, prefix);
    input.value = '';
}

async function sendContactSticker(prefix, stickerId) {
    await sendContactMessage({
        sender_role: getContactSenderRole(),
        message_type: 'sticker',
        sticker_id: stickerId
    }, prefix);
}

async function sendContactPhoto(prefix, mediaId) {
    await sendContactMessage({
        sender_role: getContactSenderRole(),
        message_type: 'photo',
        carousel_media_id: mediaId
    }, prefix);
}

async function initContactChat(prefix) {
    if (currentRole !== 'emilys' && currentRole !== 'admin') return;

    buildContactChatUI(prefix);
    await loadContactGalleryPhotos();
    await loadContactMessages();
    renderContactMessages(prefix);

    stopContactPoll();
    contactPollInterval = setInterval(async () => {
        if ((prefix === 'emilys' && currentRole !== 'emilys') || (prefix === 'admin' && currentRole !== 'admin')) return;
        const section = document.getElementById(prefix === 'emilys' ? 'emilys-section-contact' : 'admin-module-contact');
        if (!section || section.classList.contains('hidden')) return;
        await loadContactMessages();
        renderContactMessages(prefix);
    }, 8000);
}

// A. Carrusel de Fotos con degradado rosa-crema (HU-01)
function initCarousel() {
    carouselImages = cachedGallery
        .filter(img => !img.is_private && img.is_carousel !== false)
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));

    const container = document.getElementById('carousel-slides-container');
    const dotsEl = document.getElementById('carousel-dots');

    container.innerHTML = '';
    dotsEl.innerHTML = '';

    if (carouselImages.length === 0) {
        container.innerHTML = `
            <div class="w-full h-full flex flex-col justify-center items-center text-neon-cream/40 p-12">
                <p>No hay fotos asignadas al carrusel aún.</p>
                <p class="text-xs mt-1">WuLliBer puede agregar fotos y marcarlas para carrusel en el Panel.</p>
            </div>
        `;
        return;
    }

    carouselImages.forEach((img, index) => {
        // Crear Slide
        const slide = document.createElement('div');
        slide.className = 'w-full h-full flex-shrink-0 relative';
        slide.innerHTML = `
            <img src="${img.url}" alt="${img.caption || 'Carrusel'}" class="w-full h-full object-cover">
        `;
        container.appendChild(slide);

        // Crear Dot
        const dot = document.createElement('button');
        dot.className = `w-2.5 h-2.5 rounded-full transition cursor-pointer ${index === 0 ? 'bg-neon-pink shadow-neon-pink-text w-6' : 'bg-neon-cream/30'}`;
        dot.addEventListener('click', () => showSlide(index));
        dotsEl.appendChild(dot);
    });

    currentCarouselIndex = 0;
    showSlide(0);

    // Controles manuales
    document.getElementById('carousel-prev').onclick = () => {
        let idx = currentCarouselIndex - 1;
        if (idx < 0) idx = carouselImages.length - 1;
        showSlide(idx);
        resetAutoplay();
    };

    document.getElementById('carousel-next').onclick = () => {
        let idx = currentCarouselIndex + 1;
        if (idx >= carouselImages.length) idx = 0;
        showSlide(idx);
        resetAutoplay();
    };

    // Autoplay
    resetAutoplay();
}

function showSlide(index) {
    if (carouselImages.length === 0) return;
    currentCarouselIndex = index;

    const container = document.getElementById('carousel-slides-container');
    const captionEl = document.getElementById('carousel-caption');
    const dots = document.getElementById('carousel-dots').children;

    container.style.transform = `translateX(-${index * 100}%)`;
    captionEl.textContent = carouselImages[index].caption || '';

    // Actualizar dots
    for (let i = 0; i < dots.length; i++) {
        if (i === index) {
            dots[i].className = "w-2.5 h-2.5 rounded-full transition cursor-pointer bg-neon-pink shadow-neon-pink-text w-6";
        } else {
            dots[i].className = "w-2.5 h-2.5 rounded-full transition cursor-pointer bg-neon-cream/30";
        }
    }
}

function resetAutoplay() {
    clearInterval(carouselAutoplayInterval);
    carouselAutoplayInterval = setInterval(() => {
        if (document.hidden) return;
        let next = currentCarouselIndex + 1;
        if (next >= carouselImages.length) next = 0;
        showSlide(next);
    }, 5000);
}

// B. Cartas y notas virtuales (HU-02)
function createNoteCardElement(note, index = 0, { clickable = true } = {}) {
    const item = document.createElement('div');

    if (note.type === 'envelope') {
        item.className = 'envelope-card envelope-paper p-5 h-44 flex flex-col justify-between animate-fade-in select-none';
        item.style.animationDelay = `${index * 80}ms`;

        let themeColor = 'text-neon-pink border-neon-pink/20';
        if (note.color === 'blue') themeColor = 'text-neon-blue border-neon-blue/20';
        else if (note.color === 'purple') themeColor = 'text-purple-500 border-purple-500/20';
        else if (note.color === 'cream') themeColor = 'text-neon-cream/70 border-neon-cream/10';

        item.innerHTML = `
            <div class="w-full flex justify-between items-center pb-2 border-b border-neon-navy/10 ${themeColor}">
                <span class="text-xs font-serif font-bold italic text-neutral-500">Carta Secreta</span>
                <span class="text-sm">💌</span>
            </div>
            <div class="flex-1 flex items-center justify-center py-2">
                <h4 class="font-serif font-bold text-center text-neutral-800 text-lg line-clamp-2">${note.title}</h4>
            </div>
            <div class="w-full flex justify-center text-[10px] text-neutral-400 font-serif pt-2 border-t border-neon-navy/5">
                ${clickable ? 'Hacer clic para abrir' : 'Vista previa'}
            </div>
        `;
    } else {
        item.className = 'sticky-note-card p-5 h-44 flex flex-col justify-between animate-fade-in select-none';
        item.style.animationDelay = `${index * 80}ms`;

        item.innerHTML = `
            <div class="flex justify-between items-start">
                <h4 class="font-bold text-neon-cream text-base truncate pr-3 max-w-[85%]">${note.title}</h4>
                <span class="text-sm">📌</span>
            </div>
            <p class="text-xs text-neon-cream/80 italic leading-relaxed line-clamp-4 text-justify mt-2 flex-1 whitespace-pre-line">${note.content}</p>
            <div class="text-[9px] text-neon-cream/40 text-right pt-2 border-t border-neon-cream/5">
                Nota Adhesiva
            </div>
        `;
    }

    if (clickable) {
        item.classList.add('cursor-pointer');
        item.addEventListener('click', () => openLetter(note));
    }

    return item;
}

function renderEmilysLetters() {
    const container = document.getElementById('letters-container');
    container.innerHTML = '';

    if (cachedNotes.length === 0) {
        container.innerHTML = `<div class="col-span-full text-center text-neon-cream/40 py-8">No hay cartas ni notas configuradas.</div>`;
        return;
    }

    cachedNotes.forEach((note, index) => {
        container.appendChild(createNoteCardElement(note, index));
    });
}

function openLetter(note) {
    const modal = document.getElementById('modal-letter');
    const contentBox = document.getElementById('letter-content-box');
    const titleEl = document.getElementById('modal-letter-title');
    const bodyEl = document.getElementById('modal-letter-body');

    titleEl.textContent = note.title;
    bodyEl.textContent = note.content;

    // Cambiar estilos de fondo si es nota adhesiva o carta
    if (note.type === 'sticky') {
        contentBox.className = "border border-neon-pink/30 bg-neon-navy/95 text-neon-cream p-6 md:p-8 rounded-2xl w-full max-w-xl space-y-6 shadow-neon-pink-glow relative overflow-hidden transform duration-500 scale-95";
        bodyEl.className = "whitespace-pre-line text-neon-cream/90 font-sans text-sm leading-relaxed max-h-[50vh] overflow-y-auto pr-2 scrollbar-thin";
        document.getElementById('modal-letter-close').className = "absolute top-4 left-4 text-neon-cream/50 hover:text-neon-pink transition cursor-pointer p-1";
        titleEl.className = "text-2xl font-bold text-neon-pink border-b border-neon-pink/20 pb-2 mb-4 font-sans text-center";
    } else {
        contentBox.className = "border border-neon-pink/30 bg-[#fff6fd] text-neon-cream p-6 md:p-8 rounded-2xl w-full max-w-xl space-y-6 shadow-neon-pink-glow relative overflow-hidden transform duration-500 scale-95";
        bodyEl.className = "whitespace-pre-line text-neutral-800 font-serif text-lg leading-relaxed max-h-[50vh] overflow-y-auto pr-2 scrollbar-thin text-justify";
        document.getElementById('modal-letter-close').className = "absolute top-4 left-4 text-neon-cream/50 hover:text-neon-pink transition cursor-pointer p-1";
        titleEl.className = "text-3xl font-semibold text-neon-cream border-b border-neon-cream/10 pb-2 mb-4 font-serif text-center";
    }

    modal.classList.remove('hidden');
    setTimeout(() => {
        contentBox.classList.remove('scale-95');
        contentBox.classList.add('scale-100');
    }, 50);
}

function closeLetterModal() {
    const modal = document.getElementById('modal-letter');
    const contentBox = document.getElementById('letter-content-box');
    contentBox.classList.remove('scale-100');
    contentBox.classList.add('scale-95');

    setTimeout(() => {
        modal.classList.add('hidden');
    }, 150);
}

// C. Sorpresas y cartas cifradas de la Zona Privada (HU-03, HU-12)
async function renderEmilysSurprises() {
    const container = document.getElementById('private-surprises-container');
    container.innerHTML = '';

    try {
        const notes = cachedPrivateGuestbook || [];
        const privatePhotos = (cachedGallery || []).filter(img => img.is_private);

        if (notes.length === 0 && privatePhotos.length === 0) {
            container.innerHTML = `
                <div class="col-span-full text-center py-12 border border-dashed border-neon-pink/20 rounded-2xl text-neon-cream/40">
                    No hay sorpresas creadas en la zona privada aún. ✨
                </div>
            `;
            return;
        }

        privatePhotos.forEach((img, index) => {
            const wrap = document.createElement('div');
            wrap.className = 'polaroid-frame animate-fade-in select-none cursor-pointer h-full flex flex-col';
            wrap.style.animationDelay = `${index * 80}ms`;

            const caption = img.caption || 'Recuerdo privado';
            wrap.innerHTML = `
                <div class="polaroid-image overflow-hidden rounded aspect-square bg-neon-navy/10 relative group shrink-0">
                    <img src="${img.url}" alt="${caption}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500">
                    <span class="absolute top-2 right-2 px-2 py-0.5 rounded bg-neon-pink text-neon-cream text-[9px] font-bold shadow-md">Privada</span>
                </div>
                <p class="polaroid-caption font-script text-neon-cream text-lg text-center mt-3 px-2 pb-1">${caption}</p>
            `;
            wrap.addEventListener('click', () => openLightbox(img.url, caption));
            container.appendChild(wrap);
        });

        notes.forEach((card, index) => {
            container.appendChild(createGuestbookCardElement(card, privatePhotos.length + index));
        });
    } catch (e) {
        console.error("Error al cargar la zona privada:", e);
    }
}

// --- VISTA ADMINISTRADOR: WULLIBER ---

// [Seguro] Enrutador de pestañas del panel de administración
async function switchAdminTab(tabId) {
    currentAdminModule = tabId;

    // Ocultar todas las secciones admin
    const views = [
        'admin-module-moderation',
        'admin-module-gallery',
        'admin-module-private',
        'admin-module-contact',
        'view-manage-playlist',
        'view-manage-assets'
    ];
    views.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });

    // Mostrar sección activa
    if (tabId === 'playlist') {
        const el = document.getElementById('view-manage-playlist');
        if (el) el.classList.remove('hidden');
        loadAdminPlaylist();
        loadAdminRecommendations();
    } else if (tabId === 'assets') {
        const el = document.getElementById('view-manage-assets');
        if (el) el.classList.remove('hidden');
        loadAdminAssets();
    } else {
        const el = document.getElementById(`admin-module-${tabId}`);
        if (el) el.classList.remove('hidden');

        if (tabId === 'moderation') {
            await loadAdminPendingMessages();
            await loadAdminApprovedMessages();
        }
        if (tabId === 'gallery') loadAdminGallery();
        if (tabId === 'private') loadAdminPrivate();
        if (tabId === 'contact') initContactChat('admin');
        else stopContactPoll();
    }

    // Actualizar clases de botones
    const modules = [
        { id: 'tab-admin-moderation', key: 'moderation', activeBorder: 'border-neon-blue', activeText: 'text-neon-blue' },
        { id: 'tab-admin-gallery', key: 'gallery', activeBorder: 'border-neon-blue', activeText: 'text-neon-blue' },
        { id: 'tab-admin-private', key: 'private', activeBorder: 'border-neon-blue', activeText: 'text-neon-blue' },
        { id: 'tab-manage-playlist', key: 'playlist', activeBorder: 'border-neon-pink', activeText: 'text-neon-pink' },
        { id: 'tab-manage-assets', key: 'assets', activeBorder: 'border-neon-pink', activeText: 'text-neon-pink' }
    ];

    modules.forEach(m => {
        const btn = document.getElementById(m.id);
        if (!btn) return;

        if (m.key === tabId) {
            btn.classList.remove('border-transparent', 'text-neon-cream/60');
            btn.classList.add(m.activeBorder, m.activeText, 'font-bold');
        } else {
            btn.classList.remove(m.activeBorder, m.activeText, 'font-bold');
            btn.classList.add('border-transparent', 'text-neon-cream/60');
        }
    });
}

// Modificar Pestañas de Módulos Admin (Compatibilidad)
function switchAdminModule(mod) {
    switchAdminTab(mod);
}

async function loadAdminData() {
    // Carga de contadores rápidos
    try {
        const { data: allCongrats } = await supabaseClient.from('guestbook').select('*');
        const total = allCongrats ? allCongrats.length : 0;

        // Cargar pendientes mediante el RPC seguro
        const adminPasscode = sessionStorage.getItem('admin_token');
        if (!adminPasscode) return;
        const { data: pendingMessages } = await supabaseClient.rpc('get_pending_guestbook', {
            admin_passcode: adminPasscode
        });
        const pending = pendingMessages ? pendingMessages.length : 0;

        const { data: allGallery } = await supabaseClient.from('carousel_media').select('*');
        const totalGallery = allGallery ? allGallery.length : 0;

        const statPending = document.getElementById('stat-pending-congrats');
        const statTotal = document.getElementById('stat-total-congrats');
        const statGallery = document.getElementById('stat-total-gallery');

        if (statPending) statPending.textContent = pending;
        if (statTotal) statTotal.textContent = total;
        if (statGallery) statGallery.textContent = totalGallery;
    } catch (e) {
        console.error("Error al cargar estadísticas:", e);
    }
}

// 1. Módulo: Moderación (HU-10)
// [Seguro] Cargar mensajes pendientes en el panel de WuLliBer usando RPC seguro
async function loadAdminPendingMessages() {
    if (loadedAssetsMemory.length === 0) {
        await updateGuestbookFormOptions();
    }

    const container = document.getElementById('admin-pending-congrats-container');
    const counterDisplay = document.getElementById('stat-pending-congrats');
    const emptyEl = document.getElementById('no-pending-congrats');

    if (container) {
        container.innerHTML = '';
    }

    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        console.warn('Sesión administrativa expirada. Recarga y vuelve a iniciar sesión.');
        return;
    }

    try {
        // Llamada al RPC seguro para evadir el RLS de forma controlada
        const { data: pendingMessages, error } = await supabaseClient.rpc('get_pending_guestbook', {
            admin_passcode: adminPasscode
        });

        if (error) {
            console.error('Error al recuperar mensajes de moderación:', error.message);
            return;
        }

        // Actualizar el contador de la tarjeta métrica de tu panel
        if (counterDisplay) {
            counterDisplay.innerText = pendingMessages.length;
        }

        if (!container) return;

        if (pendingMessages.length === 0) {
            if (emptyEl) emptyEl.classList.remove('hidden');
            return;
        }
        if (emptyEl) emptyEl.classList.add('hidden');

        // Renderizar las tarjetas con su personalización nativa usando la misma función del muro
        pendingMessages.forEach((item, index) => {
            const cardWrapper = document.createElement('div');
            cardWrapper.className = "flex flex-col gap-2 p-2 rounded-2xl border border-neon-blue/10 bg-neon-navy/5 backdrop-blur-sm";

            const card = createGuestbookCardElement(item, index);
            card.classList.remove('shadow-lg'); // Evitar doble sombra

            const actionContainer = document.createElement('div');
            actionContainer.className = "flex gap-2 relative z-30 px-1 pb-1";

            actionContainer.innerHTML = `
                <button class="flex-1 py-2 text-xs rounded font-bold hover:brightness-110 transition cursor-pointer bg-[#fbbbad] text-[#292831]" onclick="handleApproveMessage('${item.id}')">Aceptar</button>
                <button class="flex-1 py-2 text-xs rounded border border-[#ee8695] text-[#ee8695] hover:bg-[#ee8695] hover:text-white transition cursor-pointer" onclick="handleRejectMessage('${item.id}')">Rechazar</button>
            `;

            cardWrapper.appendChild(card);
            cardWrapper.appendChild(actionContainer);
            container.appendChild(cardWrapper);
        });
    } catch (e) {
        console.error("Error al cargar pendientes de moderación:", e);
    }
}

// [Seguro] Aprobar mensaje mediante el RPC seguro
async function handleApproveMessage(id) {
    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }

    const { data, error } = await supabaseClient.rpc('approve_guestbook_entry', {
        entry_id: id,
        admin_passcode: adminPasscode
    });

    if (error) {
        alert('Error al aprobar el mensaje: ' + error.message);
    } else {
        showToast("Mensaje aprobado y publicado.", "blue");
        await loadInitialData(); // Refresca la lista de la cache / muro público
        await loadAdminData(); // Refresca las estadísticas
        await loadAdminPendingMessages(); // Refresca la lista de pendientes del admin
        await loadAdminApprovedMessages(); // Refresca la lista de aprobados del admin
        if (typeof renderGuestbook === 'function') renderGuestbook(); // Refresca el muro público
    }
}

async function handleRejectMessage(id) {
    if (!confirm('¿Estás seguro de que deseas eliminar permanentemente esta felicitación?')) return;

    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }

    const { data, error } = await supabaseClient.rpc('delete_guestbook_entry', {
        entry_id: id,
        admin_passcode: adminPasscode
    });

    if (error) {
        alert('Error al eliminar mensaje: ' + error.message);
    } else {
        alert('Mensaje rechazado y eliminado con éxito.');
        // Refrescar inmediatamente el contenedor de pendientes del admin
        if (typeof loadAdminPendingMessages === 'function') await loadAdminPendingMessages();
        await loadAdminApprovedMessages();
    }
}

// [Seguro] Cargar mensajes ya aprobados en el panel de WuLliBer para permitir su eliminación
async function loadAdminApprovedMessages() {
    if (loadedAssetsMemory.length === 0) {
        await updateGuestbookFormOptions();
    }

    const container = document.getElementById('admin-approved-messages-container');
    if (!container) return;

    // Consultar directamente los mensajes aprobados (ya que el RLS público permite verlos)
    const { data: approvedMessages, error } = await supabaseClient
        .from('guestbook')
        .select('*')
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error al recuperar mensajes aprobados para admin:', error.message);
        return;
    }

    if (!approvedMessages || approvedMessages.length === 0) {
        container.innerHTML = `<div class="text-center py-4 text-neon-cream/40 text-sm">No hay mensajes activos visibles en el muro público.</div>`;
        return;
    }

    const publicMessages = approvedMessages.filter(msg => !msg.is_private);

    if (publicMessages.length === 0) {
        container.innerHTML = `<div class="text-center py-4 text-neon-cream/40 text-sm">No hay mensajes activos visibles en el muro público.</div>`;
        return;
    }

    container.innerHTML = '';

    publicMessages.forEach((msg, index) => {
        const cardWrapper = document.createElement('div');
        cardWrapper.className = "flex flex-col gap-2 p-2 rounded-2xl border border-neon-blue/10 bg-neon-navy/5 backdrop-blur-sm w-full";

        const card = createGuestbookCardElement(msg, index);
        card.classList.remove('shadow-lg'); // Evitar doble sombra

        const actionContainer = document.createElement('div');
        actionContainer.className = "relative z-30 text-center px-1 pb-1 w-full";
        actionContainer.innerHTML = `
            <button onclick="handleDeleteApprovedMessage('${msg.id}')" class="w-full text-xs border border-rose-500/80 text-rose-500 bg-black/40 backdrop-blur-sm py-2 rounded hover:bg-rose-500 hover:text-white transition cursor-pointer font-bold tracking-wide shadow">
                Eliminar del Muro
            </button>
        `;

        cardWrapper.appendChild(card);
        cardWrapper.appendChild(actionContainer);
        container.appendChild(cardWrapper);
    });
}

// [Seguro] Procesar la eliminación de un mensaje activo usando el RPC seguro
async function handleDeleteApprovedMessage(id) {
    if (!confirm('¿Estás seguro de que deseas eliminar permanentemente esta felicitación del muro público?')) return;

    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }

    const { data, error } = await supabaseClient.rpc('delete_guestbook_entry', {
        entry_id: id,
        admin_passcode: adminPasscode
    });

    if (error) {
        alert('Error al eliminar mensaje: ' + error.message);
    } else {
        alert('Mensaje removido del muro con éxito.');
        await loadInitialData(); // Refrescar caché local
        await loadAdminData(); // Refrescar estadísticas
        await loadAdminApprovedMessages(); // Refrescar este contenedor
        if (typeof loadAdminPendingMessages === 'function') await loadAdminPendingMessages(); // Sincronizar contadores de pendientes
        if (typeof renderGuestbook === 'function') renderGuestbook(); // Refrescar el muro público de invitados
    }
}



// El módulo "Notas Virtuales" del admin ha sido removido

// 3. Módulo: Galería y Multimedia (HU-11)

function previewGalleryFiles() {
    const input = document.getElementById('admin-gallery-file');
    const preview = document.getElementById('admin-gallery-preview');
    preview.innerHTML = '';

    if (!input.files || input.files.length === 0) {
        preview.classList.add('hidden');
        return;
    }

    preview.classList.remove('hidden');
    Array.from(input.files).forEach(file => {
        const img = document.createElement('img');
        img.className = 'w-full h-16 object-cover rounded border border-neon-cream/10';
        img.src = URL.createObjectURL(file);
        preview.appendChild(img);
    });
}

function compressImageForGallery(file, maxWidth = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                let w = img.width;
                let h = img.height;
                if (w > maxWidth) {
                    h = Math.round((h * maxWidth) / w);
                    w = maxWidth;
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
        reader.readAsDataURL(file);
    });
}

async function getNextGalleryOrder() {
    const { data } = await supabaseClient
        .from('carousel_media')
        .select('display_order')
        .order('display_order', { ascending: false })
        .limit(1);
    if (data && data.length > 0 && data[0].display_order != null) {
        return data[0].display_order + 1;
    }
    return 0;
}

async function loadAdminGallery() {
    const container = document.getElementById('admin-gallery-list');
    container.innerHTML = '';

    try {
        const { data } = await supabaseClient
            .from('carousel_media')
            .select('*')
            .order('display_order', { ascending: true });
        const list = data || [];

        if (list.length === 0) {
            container.innerHTML = `<div class="col-span-full text-center py-6 text-neon-cream/40">No hay imágenes.</div>`;
            return;
        }

        list.forEach((img, index) => {
            const div = document.createElement('div');
            div.className = 'border border-neon-cream/10 rounded-lg p-3 bg-neon-navy/30 flex gap-3 items-start';

            const thumb = document.createElement('div');
            thumb.className = 'w-20 h-20 flex-shrink-0 rounded overflow-hidden bg-black/20';
            thumb.innerHTML = `<img src="${img.url}" class="w-full h-full object-cover" alt="">`;

            const body = document.createElement('div');
            body.className = 'flex-1 min-w-0 space-y-2';

            const captionInput = document.createElement('input');
            captionInput.type = 'text';
            captionInput.value = img.caption || '';
            captionInput.placeholder = 'Descripción...';
            captionInput.className = 'w-full bg-neon-navy border border-neon-cream/20 rounded px-2 py-1 text-xs focus:border-neon-blue focus:outline-none';
            captionInput.addEventListener('change', () => updateGalleryItem(img.id, { caption: captionInput.value.trim() }));

            const badges = document.createElement('div');
            badges.className = 'flex flex-wrap gap-2 items-center';

            const carouselLabel = document.createElement('label');
            carouselLabel.className = 'flex items-center gap-1 cursor-pointer select-none';
            const carouselCheck = document.createElement('input');
            carouselCheck.type = 'checkbox';
            carouselCheck.className = 'accent-neon-pink';
            carouselCheck.checked = img.is_carousel !== false;
            carouselCheck.addEventListener('change', () => updateGalleryItem(img.id, { is_carousel: carouselCheck.checked }));
            carouselLabel.append(carouselCheck, Object.assign(document.createElement('span'), { className: 'text-[10px] text-neon-cream/70', textContent: 'Carrusel' }));

            const privateLabel = document.createElement('label');
            privateLabel.className = 'flex items-center gap-1 cursor-pointer select-none';
            const privateCheck = document.createElement('input');
            privateCheck.type = 'checkbox';
            privateCheck.className = 'accent-neon-pink';
            privateCheck.checked = !!img.is_private;
            privateCheck.addEventListener('change', () => updateGalleryItem(img.id, { is_private: privateCheck.checked }));
            privateLabel.append(privateCheck, Object.assign(document.createElement('span'), { className: 'text-[10px] text-neon-cream/70', textContent: 'Privada' }));

            badges.append(carouselLabel, privateLabel);

            const orderRow = document.createElement('div');
            orderRow.className = 'flex gap-2 items-center';

            const orderLabel = document.createElement('span');
            orderLabel.className = 'text-[10px] text-neon-cream/40 mr-1';
            orderLabel.textContent = `#${index + 1}`;

            const btnUp = document.createElement('button');
            btnUp.type = 'button';
            btnUp.textContent = '↑';
            btnUp.disabled = index === 0;
            btnUp.className = 'px-2 py-0.5 text-xs rounded border border-neon-cream/20 hover:bg-neon-cream/10 disabled:opacity-30 cursor-pointer';
            btnUp.addEventListener('click', () => moveGalleryItem(img.id, 'up'));

            const btnDown = document.createElement('button');
            btnDown.type = 'button';
            btnDown.textContent = '↓';
            btnDown.disabled = index === list.length - 1;
            btnDown.className = 'px-2 py-0.5 text-xs rounded border border-neon-cream/20 hover:bg-neon-cream/10 disabled:opacity-30 cursor-pointer';
            btnDown.addEventListener('click', () => moveGalleryItem(img.id, 'down'));

            const btnDelete = document.createElement('button');
            btnDelete.type = 'button';
            btnDelete.textContent = 'Eliminar';
            btnDelete.className = 'ml-auto px-2 py-0.5 text-[10px] rounded bg-neon-pink text-neon-cream font-bold hover:brightness-110 cursor-pointer';
            btnDelete.addEventListener('click', () => deleteGalleryItem(img.id));

            orderRow.append(orderLabel, btnUp, btnDown, btnDelete);
            body.append(captionInput, badges, orderRow);
            div.append(thumb, body);
            container.appendChild(div);
        });
    } catch (e) {
        console.error(e);
        container.innerHTML = `<div class="text-center py-6 text-rose-400 text-sm">Error al cargar la galería.</div>`;
    }
}

async function handleGallerySubmit(e) {
    e.preventDefault();

    const fileInput = document.getElementById('admin-gallery-file');
    const caption = document.getElementById('admin-gallery-caption').value.trim();
    const isCarousel = document.getElementById('admin-gallery-carousel').checked;
    const isPrivate = document.getElementById('admin-gallery-private').checked;
    const submitBtn = document.getElementById('btn-gallery-submit');

    if (!fileInput.files || fileInput.files.length === 0) {
        showToast('Selecciona al menos una imagen.', 'pink');
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Subiendo...';

    try {
        let nextOrder = await getNextGalleryOrder();
        const files = Array.from(fileInput.files);

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.size > 2 * 1024 * 1024) {
                showToast(`"${file.name}" supera 2 MB. Se omitió.`, 'pink');
                continue;
            }

            const dataUrl = await compressImageForGallery(file);
            if (dataUrl.length > 2.5 * 1024 * 1024) {
                showToast(`"${file.name}" es muy pesada tras comprimir. Se omitió.`, 'pink');
                continue;
            }

            const itemCaption = files.length === 1 ? caption : (caption || file.name.replace(/\.[^.]+$/, ''));

            const { error } = await supabaseClient.from('carousel_media').insert({
                url: dataUrl,
                caption: itemCaption,
                display_order: nextOrder,
                is_carousel: isCarousel,
                is_private: isPrivate
            });

            if (error) throw error;
            nextOrder++;
        }

        showToast('Imagen(es) subida(s) correctamente.', 'blue');
        document.getElementById('form-manage-gallery').reset();
        document.getElementById('admin-gallery-preview').classList.add('hidden');

        await loadGalleryData(false);
        await loadAdminData();
        loadAdminGallery();
        renderGallery();
    } catch (err) {
        console.error('Error submitting gallery item:', err);
        showToast('Error al guardar la imagen: ' + (err.message || ''), 'pink');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Subir Imagen(es)';
    }
}

async function updateGalleryItem(id, changes) {
    try {
        const { error } = await supabaseClient.from('carousel_media').update(changes).eq('id', id);
        if (error) throw error;

        await loadGalleryData(currentRole === 'emilys');
        loadAdminGallery();
        renderGallery();
        if ('is_private' in changes) loadAdminPrivate();
        if (currentRole === 'emilys') {
            initCarousel();
            renderEmilysSurprises();
        }
    } catch (err) {
        console.error(err);
        showToast('Error al actualizar la imagen.', 'pink');
    }
}

async function moveGalleryItem(id, direction) {
    try {
        const { data: list } = await supabaseClient
            .from('carousel_media')
            .select('id, display_order')
            .order('display_order', { ascending: true });

        if (!list) return;

        const index = list.findIndex(item => item.id === id);
        const swapIndex = direction === 'up' ? index - 1 : index + 1;
        if (index < 0 || swapIndex < 0 || swapIndex >= list.length) return;

        const currentOrder = list[index].display_order ?? index;
        const swapOrder = list[swapIndex].display_order ?? swapIndex;

        await supabaseClient.from('carousel_media').update({ display_order: swapOrder }).eq('id', list[index].id);
        await supabaseClient.from('carousel_media').update({ display_order: currentOrder }).eq('id', list[swapIndex].id);

        await loadGalleryData(currentRole === 'emilys');
        loadAdminGallery();
        renderGallery();
        if (currentRole === 'emilys') initCarousel();
    } catch (err) {
        console.error(err);
        showToast('Error al reordenar.', 'pink');
    }
}

async function deleteGalleryItem(id) {
    if (!confirm('¿Deseas eliminar esta imagen de la galería?')) return;
    try {
        const { error } = await supabaseClient.from('carousel_media').delete().eq('id', id);
        if (error) throw error;

        showToast('Imagen eliminada.', 'blue');

        await loadGalleryData(currentRole === 'emilys');
        await loadAdminData();
        loadAdminGallery();
        renderGallery();
        if (currentRole === 'emilys') {
            initCarousel();
            renderEmilysSurprises();
        }
    } catch (err) {
        console.error(err);
        showToast('Error al eliminar la imagen.', 'pink');
    }
}

// 4. Módulo: Zona Privada de Emilys (HU-12)

function wrapPrivateGuestbookWithAdminControls(cardEl, entry) {
    const wrap = document.createElement('div');
    wrap.className = 'relative group';

    const controls = document.createElement('div');
    controls.className = 'absolute top-2 right-2 z-30 flex gap-1 opacity-0 group-hover:opacity-100 transition';
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.textContent = 'Eliminar';
    deleteBtn.className = 'px-2 py-1 text-[10px] rounded bg-neon-pink text-white font-bold cursor-pointer';
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deletePrivateGuestbookEntry(entry.id);
    });
    controls.appendChild(deleteBtn);

    wrap.appendChild(cardEl);
    wrap.appendChild(controls);
    return wrap;
}

async function loadAdminPrivate() {
    const photosEl = document.getElementById('admin-private-photos');
    const notesGrid = document.getElementById('admin-private-notes-grid');
    if (!photosEl || !notesGrid) return;

    photosEl.innerHTML = '';
    notesGrid.innerHTML = '';

    try {
        const [{ data: photos }, { data: cards }] = await Promise.all([
            supabaseClient.from('carousel_media').select('*').eq('is_private', true).order('display_order', { ascending: true }),
            supabaseClient.from('guestbook').select('*').eq('is_private', true).eq('is_approved', true).order('created_at', { ascending: false })
        ]);

        const photoList = photos || [];
        const cardList = cards || [];

        if (photoList.length === 0) {
            photosEl.innerHTML = `<p class="col-span-full text-center py-4 text-neon-cream/40 text-sm">No hay fotos privadas. Márcalas en Gestionar Galería.</p>`;
        } else {
            photoList.forEach(img => {
                const card = document.createElement('div');
                card.className = 'border border-neon-pink/20 rounded-lg overflow-hidden bg-neon-navy/30 group relative';
                card.innerHTML = `
                    <div class="aspect-square">
                        <img src="${img.url}" alt="${img.caption || 'Foto privada'}" class="w-full h-full object-cover">
                    </div>
                    <p class="text-[10px] text-neon-cream/70 truncate px-2 py-1">${img.caption || 'Sin título'}</p>
                    <button type="button" class="absolute top-1 right-1 px-1.5 py-0.5 text-[9px] rounded bg-neon-pink text-white font-bold opacity-0 group-hover:opacity-100 transition cursor-pointer">Quitar</button>
                `;
                card.querySelector('button').addEventListener('click', () => updateGalleryItem(img.id, { is_private: false }));
                photosEl.appendChild(card);
            });
        }

        if (cardList.length === 0) {
            notesGrid.innerHTML = `<div class="col-span-full text-center py-8 text-neon-cream/40">No hay notas privadas aún. Usa "Crear Nota para Emilys".</div>`;
        } else {
            cardList.forEach((entry, index) => {
                const card = createGuestbookCardElement(entry, index);
                notesGrid.appendChild(wrapPrivateGuestbookWithAdminControls(card, entry));
            });
        }
    } catch (e) {
        console.error(e);
        notesGrid.innerHTML = `<div class="col-span-full text-center py-6 text-rose-400 text-sm">Error al cargar la zona privada.</div>`;
    }
}

async function deletePrivateGuestbookEntry(id) {
    if (!confirm('¿Eliminar esta nota de la Zona Privada?')) return;

    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }
    const { error } = await supabaseClient.rpc('delete_guestbook_entry', {
        entry_id: id,
        admin_passcode: adminPasscode
    });

    if (error) {
        const { error: fallbackError } = await supabaseClient.from('guestbook').delete().eq('id', id);
        if (fallbackError) {
            showToast('Error al eliminar.', 'pink');
            return;
        }
    }

    showToast('Nota privada eliminada.', 'blue');
    await loadInitialData();
    await loadAdminData();
    loadAdminPrivate();
    if (currentRole === 'emilys') renderEmilysSurprises();
}

// Cierre de Sesión del Administrador
function logoutAdmin() {
    logoutRole();
}

// [Seguro] Cargar y renderizar la playlist en el panel de administración
async function loadAdminPlaylist() {
    const container = document.getElementById('admin-playlist-container');
    if (!container) return;

    const { data: songs, error } = await supabaseClient
        .from('playlist')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error al cargar playlist de administración:', error);
        return;
    }

    if (songs.length === 0) {
        container.innerHTML = `<p class="text-neon-cream/40 text-center py-4">No hay canciones agregadas todavía.</p>`;
        return;
    }

    container.innerHTML = songs.map(song => `
        <div class="flex justify-between items-center bg-neon-navy border border-neon-cream/10 p-3 rounded-lg hover:border-neon-blue/50 transition">
            <div>
                <p class="font-bold text-neon-cream">${song.title}</p>
                <p class="text-xs text-neon-cream/60">${song.artist}</p>
            </div>
            <button onclick="handleDeleteSong('${song.id}')" class="text-xs border border-red-500/40 text-red-400 px-2 py-1 rounded hover:bg-red-500/20 transition">
                Eliminar
            </button>
        </div>
    `).join('');
}

async function handleAddSong(event) {
    event.preventDefault();

    const title = document.getElementById('song-title').value;
    const artist = document.getElementById('song-artist').value;
    const track_url = document.getElementById('song-url').value;

    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }

    // LLAMADA CORRECTA VÍA RPC (Sáltate el .from().insert())
    const { data, error } = await supabaseClient.rpc('add_playlist_song', {
        song_title: title,
        song_artist: artist,
        song_url: track_url,
        admin_passcode: adminPasscode
    });

    if (error) {
        console.error("Error devuelto por Postgres:", error);
        alert('Error al guardar la canción: ' + error.message);
    } else {
        alert('Canción guardada con éxito mediante RPC!');
        document.getElementById('form-add-song').reset();
        if (typeof loadAdminPlaylist === 'function') await loadAdminPlaylist();
        // Fix #3: forceRefresh=true para que se re-fetche la playlist tras agregar canción
        if (typeof loadPublicPlaylist === 'function') await loadPublicPlaylist(true);
    }
}

async function handleDeleteSong(id) {
    if (!confirm('Estás seguro de que quieres eliminar esta canción de la playlist?')) return;

    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }

    // Llamada al procedimiento de borrado seguro
    const { error } = await supabaseClient.rpc('delete_playlist_song', {
        song_id: id,
        admin_passcode: adminPasscode
    });

    if (error) {
        alert('Error al eliminar: ' + error.message);
    } else {
        await loadAdminPlaylist();
        // Fix #3: forceRefresh=true tras eliminar canción
        if (typeof loadPublicPlaylist === 'function') loadPublicPlaylist(true);
    }
}

// A. Manejo del envío público (Invitado)
async function handleRecommendSong(event) {
    event.preventDefault();

    const title = document.getElementById('rec-title').value.trim();
    const artist = document.getElementById('rec-artist').value.trim();
    const track_url = document.getElementById('rec-url').value.trim();

    const { error } = await supabaseClient
        .from('playlist_recommendations')
        .insert([{ title, artist, track_url }]);

    if (error) {
        showToast('Error al enviar la recomendación: ' + error.message, 'pink');
    } else {
        document.getElementById('form-recommend-song').reset();

        // Desplegar advertencia regulada para la música
        showCustomModal(
            'Canción Propuesta ', 
            'Tu sugerencia musical ha sido enviada. Le llegará directamente al novio para su revisión técnica antes de ser indexada e inyectada oficialmente en la playlist de aniversario.',
            '💿'
        );
    }
}

// B. Cargar recomendaciones en el panel de administración
async function loadAdminRecommendations() {
    const container = document.getElementById('admin-recommendations-container');
    console.log("loadAdminRecommendations: Iniciando carga. Contenedor encontrado:", !!container);
    if (!container) return;

    const { data: recs, error } = await supabaseClient
        .from('playlist_recommendations')
        .select('*')
        .order('created_at', { ascending: true });

    console.log("loadAdminRecommendations: Resultado Supabase:", { recs, error });

    if (error) {
        console.error('Error al cargar recomendaciones:', error);
        container.innerHTML = `<p class="text-rose-400 text-center py-2 text-xs">Error de políticas RLS: ${error.message}. Por favor ejecuta el archivo SQL.</p>`;
        return;
    }

    if (!recs || recs.length === 0) {
        container.innerHTML = `<p class="text-neon-cream/40 text-center py-2 text-sm">No hay recomendaciones pendientes.</p>`;
        return;
    }

    container.innerHTML = recs.map(rec => `
        <div class="flex justify-between items-center bg-neon-navy border border-neon-blue/20 p-3 rounded-lg">
            <div class="truncate max-w-[70%]">
                <p class="font-bold text-sm text-neon-cream truncate">${rec.title}</p>
                <p class="text-xs text-neon-cream/60 truncate">${rec.artist}  <a href="${rec.track_url}" target="_blank" class="text-neon-pink underline ml-2">Ver enlace</a></p>
            </div>
            <div class="flex gap-2">
                <button onclick="approveRecommendation('${rec.id}')" class="text-xs bg-emerald-600 text-white px-3 py-1 rounded hover:bg-emerald-500 transition cursor-pointer">Aceptar</button>
                <button onclick="rejectRecommendation('${rec.id}')" class="text-xs bg-rose-600 text-white px-3 py-1 rounded hover:bg-rose-500 transition cursor-pointer">Rechazar</button>
            </div>
        </div>
    `).join('');
}

// C. Acción de Aprobar mediante la función RPC segura
async function approveRecommendation(id) {
    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }

    const { data, error } = await supabaseClient.rpc('approve_playlist_recommendation', {
        rec_id: id,
        admin_passcode: adminPasscode
    });

    if (error) {
        showToast('Error al aprobar: ' + error.message, 'pink');
    } else {
        showToast('¡Recomendación aprobada y agregada a la playlist!', 'blue');
        await loadAdminRecommendations();
        await loadAdminPlaylist();
        // Fix #3: forceRefresh=true tras aprobar recomendación
        if (typeof loadPublicPlaylist === 'function') loadPublicPlaylist(true);
    }
}

// D. Acción de Rechazar (Eliminación directa de la tabla de sugerencias)
async function rejectRecommendation(id) {
    if (!confirm('¿Estás seguro de que deseas rechazar y eliminar esta sugerencia?')) return;

    const { error } = await supabaseClient
        .from('playlist_recommendations')
        .delete()
        .eq('id', id);

    if (error) {
        showToast('Error al eliminar sugerencia: ' + error.message, 'pink');
    } else {
        showToast('Recomendación rechazada y eliminada.', 'blue');
        await loadAdminRecommendations();
    }
}

// [Seguro] Renderiza la lista pública en formato de filas de reproducción
async function loadPublicPlaylist(forceRefresh = false) {
    const container = document.getElementById('public-playlist-container');
    if (!container) return;

    // Fix #3: Usar cache en memoria si ya existe y no se fuerza recarga
    let songs;
    if (!forceRefresh && globalPlaylist && globalPlaylist.length > 0) {
        songs = globalPlaylist;
    } else {
        const { data, error } = await supabaseClient
            .from('playlist')
            .select('*')
            .order('created_at', { ascending: true });

        if (error || !data) {
            container.innerHTML = `<p class="text-neon-cream/30 text-center py-4">Error al sincronizar canciones.</p>`;
            return;
        }
        songs = data;

        // Guardar referencia de la canción que está sonando antes de actualizar
        let currentTrackId = null;
        if (typeof currentTrackIndex !== 'undefined' && currentTrackIndex !== -1 && globalPlaylist && globalPlaylist[currentTrackIndex]) {
            currentTrackId = globalPlaylist[currentTrackIndex].id;
        }

        globalPlaylist = songs;

        if (currentTrackId) {
            const newIndex = globalPlaylist.findIndex(s => s.id === currentTrackId);
            if (newIndex !== -1) currentTrackIndex = newIndex;
        }
    }

    container.innerHTML = songs.map((song, index) => `
        <div onclick="selectAndPlayTrack(${index})" class="group flex justify-between items-center bg-neon-navy/80 border border-neon-cream/5 p-3 rounded-xl cursor-pointer hover:border-neon-pink/40 transition duration-200 ${currentTrackIndex === index ? 'border-neon-pink bg-neon-blue/10' : ''}">
            <div class="flex items-center gap-4">
                <span class="text-xs font-mono text-neon-cream/30 group-hover:text-neon-pink transition">${index + 1}</span>
                <div>
                    <p class="font-bold text-sm tracking-wide ${currentTrackIndex === index ? 'text-neon-pink' : 'text-neon-cream'}">${song.title}</p>
                    <p class="text-xs text-neon-cream/60">${song.artist}</p>
                </div>
            </div>
            <div class="text-neon-pink/40 group-hover:text-neon-pink transition">
                <svg class="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
            </div>
        </div>
    `).join('');
}

// ============================================================
// SISTEMA DE DISEÑO AVANZADO - LIVE PREVIEW & GESTIÓN DE ACTIVOS
// ============================================================

// [Seguro] Localiza el activo por su ID en el payload en memoria y retorna su file_data (Base64)
function getAssetDataById(assetsArray, id) {
    if (!id || id === 'none') return 'none';
    const asset = assetsArray.find(a => a.id === id);
    return asset ? asset.file_data : 'none';
}

// [Seguro] Actualiza la vista previa en vivo del formulario del libro de invitados
function updateLivePreview() {
    const name = document.getElementById('guest-name')?.value || 'Nombre del Invitado';
    const message = document.getElementById('guest-message')?.value || '"Escribe tu mensaje para ver la previsualización aquí..."';
    const font = document.getElementById('guest-font')?.value || 'font-sans';
    const fontSize = document.getElementById('guest-font-size')?.value || '14';

    // Colores independientes de texto y autor
    const textColor = document.getElementById('text-color-input')?.value || '#fff6fd';
    const nameColor = document.getElementById('name-color-input')?.value || '#ff17ca';

    const textColorHex = document.getElementById('text-color-hex');
    if (textColorHex) textColorHex.innerText = textColor;
    const nameColorHex = document.getElementById('name-color-hex');
    if (nameColorHex) nameColorHex.innerText = nameColor;

    const bgId = document.querySelector('input[name="card-bg"]:checked')?.value || 'none';
    const sticker = document.querySelector('input[name="card-sticker"]:checked')?.value || 'none';
    const corner = document.getElementById('guest-sticker-corner')?.value || 'top-right';
    const isRotated = document.getElementById('guest-sticker-rotate')?.checked || false;
    const stickerSize = document.getElementById('guest-sticker-size')?.value || 64;

    const stickerSizeValueText = document.getElementById('sticker-size-value');
    if (stickerSizeValueText) {
        stickerSizeValueText.innerText = `${stickerSize}px`;
    }

    const previewCard = document.getElementById('card-live-preview');
    const previewText = document.getElementById('preview-text');
    const previewAuthor = document.getElementById('preview-author');
    const stickerContainer = document.getElementById('preview-sticker-container');
    const stickerImg = document.getElementById('preview-sticker-img');

    if (!previewCard) return;

    // A. Control del Fondo de la Tarjeta
    if (bgId !== 'none') {
        const asset = loadedAssetsMemory.find(a => a.id === bgId);
        previewCard.style.backgroundImage = asset ? `url('${asset.file_data}')` : 'none';
        previewCard.style.backgroundSize = 'cover';
        previewCard.style.backgroundPosition = 'center';
        previewCard.style.backgroundColor = 'transparent';
        previewCard.style.borderColor = 'rgba(255, 23, 202, 0.2)';
    } else {
        previewCard.style.backgroundImage = 'none';
        previewCard.style.backgroundColor = 'rgba(23, 23, 23, 0.8)'; // Fondo oscuro base
        previewCard.style.borderColor = 'rgba(255, 23, 202, 0.3)';
    }

    // B. Control y Personalización del Texto (Fuente, Tamaño y Color)
    if (previewText) {
        previewText.className = `break-words select-none ${font}`;
        previewText.style.fontSize = `${fontSize}px`;
        previewText.style.color = textColor;
        previewText.innerText = message;
        // Añadir padding para que el texto y el nombre no queden tapados por el sticker
        const wrapEl = previewText.parentElement;
        if (wrapEl) {
            if (sticker !== 'none') {
                const reservedVal = `${Math.round(stickerSize * 0.85)}px`;
                if (corner === 'top-right' || corner === 'bottom-right') {
                    wrapEl.style.paddingRight = reservedVal;
                    wrapEl.style.paddingLeft = '';
                } else {
                    wrapEl.style.paddingLeft = reservedVal;
                    wrapEl.style.paddingRight = '';
                }
            } else {
                wrapEl.style.paddingRight = '';
                wrapEl.style.paddingLeft = '';
            }
        }
    }

    // C. Control del Nombre del Autor (Color independiente)
    if (previewAuthor) {
        previewAuthor.style.color = nameColor;
        previewAuthor.innerText = name;
    }

    // D. Escalado y Desbordamiento en Esquinas del Sticker PNG
    if (sticker !== 'none' && stickerContainer && stickerImg) {
        const asset = loadedAssetsMemory.find(a => a.id === sticker);
        if (asset) {
            stickerImg.src = asset.file_data;
            stickerContainer.classList.remove('hidden');

            // Re-instanciar clases de tamaño y habilitar desbordamiento tridimensional con márgenes negativos calculados por CSS variables
            stickerContainer.className = `msg-sticker-container ${corner} pointer-events-none transition-all duration-300 z-20`;
            stickerContainer.style.setProperty('--sticker-size', `${stickerSize}px`);
            stickerContainer.style.width = `${stickerSize}px`;
            stickerContainer.style.height = `${stickerSize}px`;

            if (isRotated) {
                stickerContainer.classList.add('rotate-12', 'scale-110');
            }
        } else {
            stickerContainer.classList.add('hidden');
        }
    } else if (stickerContainer) {
        stickerContainer.classList.add('hidden');
    }
}

// [Seguro] Cargar activos desde Supabase y poblar dinámicamente los selectores del formulario
async function updateGuestbookFormOptions() {
    const stickerContainer = document.getElementById('guest-sticker-container');
    const bgRadioContainer = document.getElementById('guest-bg-container');

    try {
        const { data: assets, error } = await supabaseClient.from('custom_assets').select('*');
        if (error) {
            console.warn('custom_assets no disponible (tabla no creada aún):', error.message);
            return;
        }
        if (!assets) return;

        // Guardar en memoria para resolución de previews y renders
        loadedAssetsMemory = assets;

        // A. Poblar el selector de stickers (visual grid)
        if (stickerContainer) {
            const stickers = assets.filter(a => a.asset_type === 'sticker');
            stickerContainer.innerHTML = `
                <label class="flex flex-col items-center justify-between gap-1 bg-neon-navy/60 p-2 rounded border border-neon-cream/20 cursor-pointer text-[10px] text-center hover:border-neon-pink/50 transition opacity-80 hover:opacity-100">
                    <input type="radio" name="card-sticker" value="none" checked onchange="updateLivePreview()" class="hidden peer">
                    <div class="w-8 h-8 flex items-center justify-center text-neon-cream/40 peer-checked:text-neon-pink bg-black/20 rounded-md ring-1 ring-transparent peer-checked:ring-neon-pink transition">🚫</div>
                    <span class="peer-checked:text-neon-pink font-semibold mt-1">Ninguno</span>
                </label>
            ` + stickers.map(s => `
                <label class="flex flex-col items-center justify-between gap-1 bg-neon-navy/60 p-2 rounded border border-neon-cream/10 cursor-pointer text-[10px] text-center hover:border-neon-pink/50 transition opacity-80 hover:opacity-100">
                    <input type="radio" name="card-sticker" value="${s.id}" onchange="updateLivePreview()" class="hidden peer">
                    <div class="w-8 h-8 flex items-center justify-center bg-black/20 rounded-md ring-1 ring-transparent peer-checked:ring-neon-pink transition">
                        <img src="${s.file_data}" class="max-w-full max-h-full object-contain drop-shadow-[0_2px_4px_rgba(255,23,202,0.5)]" alt="${s.name}">
                    </div>
                    <span class="peer-checked:text-neon-pink font-semibold mt-1 truncate w-full" title="${s.name}">${s.name}</span>
                </label>
            `).join('');
        }

        // B. Poblar la galería de radios de fondos (visual grid)
        if (bgRadioContainer) {
            const backgrounds = assets.filter(a => a.asset_type === 'background');
            bgRadioContainer.innerHTML = `
                <label class="flex items-center gap-2 bg-neon-navy/60 p-2 rounded border border-neon-cream/20 cursor-pointer text-[11px] font-semibold hover:border-neon-pink/50 transition opacity-80 hover:opacity-100">
                    <input type="radio" name="card-bg" value="none" checked onchange="updateLivePreview()" class="hidden peer">
                    <div class="w-6 h-6 flex items-center justify-center bg-black/40 rounded border border-neon-cream/10 peer-checked:border-neon-pink transition"></div>
                    <span class="peer-checked:text-neon-pink">Color Plano</span>
                </label>
            ` + backgrounds.map(b => `
                <label class="flex items-center gap-2 bg-neon-navy/60 p-2 rounded border border-neon-cream/10 cursor-pointer text-[11px] font-semibold hover:border-neon-pink/50 transition opacity-80 hover:opacity-100">
                    <input type="radio" name="card-bg" value="${b.id}" onchange="updateLivePreview()" class="hidden peer">
                    <div class="w-6 h-6 flex items-center justify-center bg-black/20 rounded border border-neon-cream/10 peer-checked:border-neon-pink transition overflow-hidden">
                        <img src="${b.file_data}" class="w-full h-full object-cover" alt="${b.name}">
                    </div>
                    <span class="peer-checked:text-neon-pink truncate flex-1" title="${b.name}">${b.name}</span>
                </label>
            `).join('');
        }

        // Actualizar caché con los assets más recientes
        try {
            const cached = readAppCache();
            if (cached) {
                cached.loadedAssetsMemory = assets;
                localStorage.setItem(CH_CACHE_KEY, JSON.stringify(cached));
            }
        } catch (e) { }
    } catch (e) {
        console.warn('Error al cargar opciones del formulario:', e);
    }
}

// [Seguro] Manejar la carga del archivo, conversión a Base64 y envío vía RPC
async function handleAssetUpload(event) {
    event.preventDefault();

    const type = document.getElementById('asset-type').value;
    const name = document.getElementById('asset-name').value;
    const fileInput = document.getElementById('asset-file');

    if (fileInput.files.length === 0) return;
    const file = fileInput.files[0];

    // Restricción preventiva de tamaño (Máx 350KB)
    if (file.size > 350 * 1024) {
        showToast('El archivo es muy pesado (máx. 350KB). Comprímelo antes de subirlo.', 'pink');
        return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onload = async function () {
        const base64Data = reader.result;
        const adminPasscode = sessionStorage.getItem('admin_token');
        if (!adminPasscode) {
            showToast('Sesión administrativa expirada. Inicia sesión de nuevo.', 'pink');
            return;
        }

        const { data, error } = await supabaseClient.rpc('upload_custom_asset', {
            p_type: type,
            p_name: name,
            p_data: base64Data,
            admin_passcode: adminPasscode
        });

        if (error) {
            showToast('Error al subir el activo: ' + error.message, 'pink');
        } else {
            showToast('¡Activo de diseño cargado con éxito!', 'blue');
            document.getElementById('form-upload-asset').reset();
            await loadAdminAssets();
            await updateGuestbookFormOptions();
        }
    };

    reader.onerror = function () {
        showToast('Error al leer el archivo. Inténtalo de nuevo.', 'pink');
    };
}

// [Seguro] Cargar y renderizar la librería de diseños en el panel de administración
async function loadAdminAssets() {
    const container = document.getElementById('admin-assets-container');
    if (!container) return;

    const { data: assets, error } = await supabaseClient
        .from('custom_assets')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = `<p class="col-span-3 text-center py-6 text-sm text-rose-400">Error al cargar activos: ${error.message}</p>`;
        return;
    }

    if (!assets || assets.length === 0) {
        container.innerHTML = `<p class="col-span-3 text-center py-6 text-sm text-neon-cream/40">No hay activos personalizados en la librería.</p>`;
        return;
    }

    container.innerHTML = assets.map(asset => `
        <div class="bg-neon-navy border border-neon-cream/10 p-3 rounded-xl flex flex-col justify-between items-center text-center relative group overflow-hidden">
            <div class="w-full aspect-square flex items-center justify-center bg-black/20 rounded-lg mb-2 p-2">
                <img src="${asset.file_data}" class="max-w-full max-h-full object-contain ${asset.asset_type === 'sticker' ? 'drop-shadow-[0_2px_8px_rgba(255,23,202,0.3)]' : ''}" alt="${asset.name}">
            </div>
            <p class="text-xs font-bold text-neon-cream tracking-wide truncate w-full">${asset.name}</p>
            <p class="text-[9px] uppercase tracking-widest text-neon-pink mt-0.5">${asset.asset_type}</p>
            <button onclick="deleteAdminAsset('${asset.id}')" class="absolute top-2 right-2 bg-red-600/90 hover:bg-red-500 text-white p-1 rounded opacity-0 group-hover:opacity-100 transition cursor-pointer text-[10px] leading-none">
                ✕
            </button>
        </div>
    `).join('');
}

// [Seguro] Eliminar un activo de la biblioteca
async function deleteAdminAsset(id) {
    if (!confirm('¿Deseas eliminar este diseño de la biblioteca? Los mensajes existentes que lo usen podrían dejar de mostrarlo.')) return;

    const adminPasscode = sessionStorage.getItem('admin_token');
    if (!adminPasscode) {
        alert('Sesión administrativa expirada o no autorizada.');
        return;
    }
    const { error } = await supabaseClient.rpc('delete_custom_asset', {
        asset_id: id,
        admin_passcode: adminPasscode
    });

    if (error) {
        showToast('Error al eliminar activo: ' + error.message, 'pink');
    } else {
        showToast('Activo eliminado de la biblioteca.', 'blue');
        await loadAdminAssets();
        await updateGuestbookFormOptions();
    }
}

// --- CANVAS PARTICLE ANIMATION SYSTEM (ESTILO ANTIGRAVITY) ---
function initCanvasParticles() {
    // Replaced by ShaderGradient React component in index.html
}


