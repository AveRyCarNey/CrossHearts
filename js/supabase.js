// [Seguro] Inicialización del cliente de Supabase
const SUPABASE_URL = "https://bkrtkqkevklorwokywvt.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJrcnRrcWtldmtsb3J3b2t5d3Z0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIwNzI0NTUsImV4cCI6MjA5NzY0ODQ1NX0.TvVIsTgPRpyJSjLmxpEV0xFPkpmFUAnR-719FURBx9k";

// Implementación del Mock Query Builder para encadenamiento de métodos de Supabase
class MockQuery {
    constructor(table) {
        this.table = table;
        this.data = JSON.parse(localStorage.getItem(`db_${table}`) || '[]');
        this.filters = [];
        this.orderBy = null;
    }

    select(columns) {
        // Retorna todas las columnas para simplificar el mock
        return this;
    }

    eq(field, value) {
        this.filters.push(item => item[field] === value);
        return this;
    }

    order(field, { ascending } = { ascending: true }) {
        this.orderBy = { field, ascending };
        return this;
    }

    async insert(records) {
        const newRecords = Array.isArray(records) ? records : [records];
        const withIds = newRecords.map(r => ({
            id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
            created_at: new Date().toISOString(),
            ...r
        }));

        this.data.push(...withIds);
        localStorage.setItem(`db_${this.table}`, JSON.stringify(this.data));
        return { data: withIds, error: null };
    }

    async update(changes) {
        let updated = [];
        this.data = this.data.map(item => {
            const matches = this.filters.every(filter => filter(item));
            if (matches) {
                const newItem = { ...item, ...changes };
                updated.push(newItem);
                return newItem;
            }
            return item;
        });
        localStorage.setItem(`db_${this.table}`, JSON.stringify(this.data));
        return { data: updated, error: null };
    }

    async delete() {
        let deleted = [];
        this.data = this.data.filter(item => {
            const matches = this.filters.every(filter => filter(item));
            if (matches) {
                deleted.push(item);
                return false; // Eliminar
            }
            return true; // Conservar
        });
        localStorage.setItem(`db_${this.table}`, JSON.stringify(this.data));
        return { data: deleted, error: null };
    }

    // Habilita el await directo en la consulta
    then(onfulfilled) {
        let result = [...this.data];

        // Aplicar filtros eq()
        for (const filter of this.filters) {
            result = result.filter(filter);
        }

        // Aplicar ordenación order()
        if (this.orderBy) {
            const { field, ascending } = this.orderBy;
            result.sort((a, b) => {
                if (a[field] < b[field]) return ascending ? -1 : 1;
                if (a[field] > b[field]) return ascending ? 1 : -1;
                return 0;
            });
        }

        return Promise.resolve({ data: result, error: null }).then(onfulfilled);
    }
}

class MockSupabaseClient {
    from(table) {
        return new MockQuery(table);
    }

    async rpc(fn, args) {
        if (fn === 'verify_passcode') {
            const role = args.role_name;
            const code = args.passcode;

            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const defaultCodes = {
                emilys: '0507',
                wulliber: 'AnaisGabriela.11'
            };

            const stored = config[role] || defaultCodes[role];
            return { data: stored === code, error: null };
        }
        if (fn === 'add_playlist_song') {
            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const stored = config['wulliber'] || 'AnaisGabriela.11';
            if (stored !== args.admin_passcode) {
                return { data: null, error: { message: 'Passcode incorrecto' } };
            }
            const playlist = JSON.parse(localStorage.getItem('db_playlist') || '[]');
            const newSong = {
                id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
                created_at: new Date().toISOString(),
                title: args.song_title,
                artist: args.song_artist,
                track_url: args.song_url
            };
            playlist.push(newSong);
            localStorage.setItem('db_playlist', JSON.stringify(playlist));
            return { data: newSong, error: null };
        }
        if (fn === 'delete_playlist_song') {
            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const stored = config['wulliber'] || 'AnaisGabriela.11';
            if (stored !== args.admin_passcode) {
                return { data: null, error: { message: 'Passcode incorrecto' } };
            }
            let playlist = JSON.parse(localStorage.getItem('db_playlist') || '[]');
            playlist = playlist.filter(song => song.id !== args.song_id);
            localStorage.setItem('db_playlist', JSON.stringify(playlist));
            return { data: true, error: null };
        }
        if (fn === 'approve_playlist_recommendation') {
            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const stored = config['wulliber'] || 'AnaisGabriela.11';
            if (stored !== args.admin_passcode) {
                return { data: null, error: { message: 'Passcode incorrecto' } };
            }
            
            let recommendations = JSON.parse(localStorage.getItem('db_playlist_recommendations') || '[]');
            const rec = recommendations.find(r => r.id === args.rec_id);
            if (!rec) {
                return { data: null, error: { message: 'Recomendación no encontrada' } };
            }
            
            let playlist = JSON.parse(localStorage.getItem('db_playlist') || '[]');
            const newSong = {
                id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 11),
                created_at: new Date().toISOString(),
                title: rec.title,
                artist: rec.artist,
                track_url: rec.track_url
            };
            playlist.push(newSong);
            localStorage.setItem('db_playlist', JSON.stringify(playlist));
            
            recommendations = recommendations.filter(r => r.id !== args.rec_id);
            localStorage.setItem('db_playlist_recommendations', JSON.stringify(recommendations));
            
        }
        if (fn === 'get_pending_guestbook') {
            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const stored = config['wulliber'] || 'AnaisGabriela.11';
            if (stored !== args.admin_passcode) {
                return { data: null, error: { message: 'Passcode incorrecto' } };
            }
            const guestbook = JSON.parse(localStorage.getItem('db_guestbook') || '[]');
            const pending = guestbook.filter(item => !item.is_approved && !item.is_private);
            // Ordenar por created_at descendiente
            pending.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            return { data: pending, error: null };
        }
        if (fn === 'approve_guestbook_entry') {
            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const stored = config['wulliber'] || 'AnaisGabriela.11';
            if (stored !== args.admin_passcode) {
                return { data: null, error: { message: 'Passcode incorrecto' } };
            }
            let guestbook = JSON.parse(localStorage.getItem('db_guestbook') || '[]');
            const entry = guestbook.find(item => item.id === args.entry_id);
            if (!entry) {
                return { data: null, error: { message: 'Entrada no encontrada' } };
            }
            entry.is_approved = true;
            localStorage.setItem('db_guestbook', JSON.stringify(guestbook));
            return { data: true, error: null };
        }
        if (fn === 'get_all_love_notes') {
            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const stored = config['wulliber'] || 'AnaisGabriela.11';
            if (stored !== args.admin_passcode) {
                return { data: null, error: { message: 'Passcode incorrecto' } };
            }
            const notes = JSON.parse(localStorage.getItem('db_love_notes') || '[]');
            const mappedNotes = notes.map(note => ({
                id: note.id,
                title: note.title,
                message: note.content || note.message,
                is_private: note.is_private,
                type: note.type,
                color: note.color,
                created_at: note.created_at
            }));
            mappedNotes.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            return { data: mappedNotes, error: null };
        }
        if (fn === 'delete_love_note') {
            const config = JSON.parse(localStorage.getItem('db_config') || '{}');
            const stored = config['wulliber'] || 'AnaisGabriela.11';
            if (stored !== args.admin_passcode) {
                return { data: null, error: { message: 'Passcode incorrecto' } };
            }
            let notes = JSON.parse(localStorage.getItem('db_love_notes') || '[]');
            notes = notes.filter(n => n.id !== args.note_id);
            localStorage.setItem('db_love_notes', JSON.stringify(notes));
            return { data: true, error: null };
        }
        return { data: null, error: { message: 'Function not found' } };
    }
}

let supabaseClient;

// Verificamos si se están usando credenciales de prueba o reales
const isMock = SUPABASE_URL === "" || SUPABASE_URL.startsWith("TU_") || SUPABASE_ANON_KEY === "" || SUPABASE_ANON_KEY.startsWith("TU_");

// seedDefaultData: vacía intencionalmente — no se siembran datos genéricos.
// Toda la información real proviene de Supabase.
const seedDefaultData = () => {};

window.seedDefaultData = seedDefaultData;

// Si Supabase real está activo, limpiar claves mock que pudieron haber quedado
// de visitas anteriores con datos genéricos sembrados.
const MOCK_KEYS = ['db_playlist', 'db_love_notes', 'db_carousel_media', 'db_guestbook',
    'db_playlist_recommendations', 'db_config', 'ch_appdata_v1'];

if (!isMock) {
    MOCK_KEYS.forEach(key => localStorage.removeItem(key));
}

if (isMock) {
    console.warn("Utilizando base de datos Mock local (localStorage) porque no se han configurado las credenciales reales de Supabase.");

    supabaseClient = new MockSupabaseClient();
    seedDefaultData();
} else {
    // Cliente de Supabase Oficial (usando CDN de la cabecera)
    try {
        supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log("Cliente oficial de Supabase conectado con éxito.");
    } catch (err) {
        console.error("Error al instanciar el cliente oficial de Supabase, recurriendo a Mock:", err);
        supabaseClient = new MockSupabaseClient();
        seedDefaultData();
    }
}
