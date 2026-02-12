/**
 * Encarrila - Asistente de Automatizaciones para Adultos Mayores
 *
 * Arquitectura:
 * - AutomationRegistry: funciones pre-armadas con sus definiciones de parámetros
 * - WhatsAppAPI: envío directo de mensajes vía WhatsApp Business Cloud API
 * - ConfigManager: persistencia en localStorage, import/export
 * - MosaicRenderer: renderiza tiles en la pantalla principal
 * - CameraController: orquesta cámara + hand/gaze tracking
 * - HandTracker: detección de mano (dedo índice) vía MediaPipe Hands
 * - GazeTracker: seguimiento de mirada (iris) vía MediaPipe FaceMesh
 * - DwellEngine: motor compartido de activación por permanencia
 * - ActionExecutor: ejecuta la acción asociada a cada tile
 * - ScreenManager: navegación entre pantallas
 */

(function () {
    'use strict';

    // =====================================================================
    // WHATSAPP BUSINESS CLOUD API
    // =====================================================================
    const WhatsAppAPI = {
        isConfigured() {
            return !!(config.settings.waPhoneNumberId && config.settings.waAccessToken);
        },

        async sendMessage(phone, text) {
            if (!this.isConfigured()) {
                return { success: false, error: 'API no configurada' };
            }

            const cleanPhone = phone.replace(/[^0-9]/g, '');
            const url = `https://graph.facebook.com/v21.0/${config.settings.waPhoneNumberId}/messages`;

            try {
                const resp = await fetch(url, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${config.settings.waAccessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        messaging_product: 'whatsapp',
                        to: cleanPhone,
                        type: 'text',
                        text: { body: text }
                    })
                });

                const data = await resp.json();

                if (resp.ok && data.messages && data.messages.length > 0) {
                    return { success: true, messageId: data.messages[0].id };
                } else {
                    const errMsg = data.error?.message || 'Error desconocido';
                    return { success: false, error: errMsg };
                }
            } catch (err) {
                return { success: false, error: err.message };
            }
        },

        async testConnection() {
            if (!this.isConfigured()) {
                return { success: false, error: 'Completá Phone Number ID y Access Token' };
            }

            const url = `https://graph.facebook.com/v21.0/${config.settings.waPhoneNumberId}`;
            try {
                const resp = await fetch(url, {
                    headers: { 'Authorization': `Bearer ${config.settings.waAccessToken}` }
                });
                const data = await resp.json();
                if (resp.ok && data.id) {
                    return { success: true, name: data.verified_name || data.display_phone_number || 'OK' };
                } else {
                    return { success: false, error: data.error?.message || 'Token inválido' };
                }
            } catch (err) {
                return { success: false, error: err.message };
            }
        }
    };

    // =====================================================================
    // AUTOMATION REGISTRY - Funciones pre-desarrolladas
    // =====================================================================
    const AutomationRegistry = {
        types: {
            whatsapp_call: {
                name: 'Llamar por WhatsApp',
                defaultIcon: '📞',
                defaultColor: '#4CAF50',
                icons: ['📞', '☎️', '📱', '🤙'],
                params: [
                    { key: 'name', label: 'Nombre del contacto', type: 'text', placeholder: 'Ej: María', required: true },
                    { key: 'phone', label: 'Teléfono (con código país)', type: 'tel', placeholder: 'Ej: 5491155551234', required: true }
                ],
                defaultLabel: (p) => `Llamar a ${p.name || '...'}`,
                async execute(params) {
                    const phone = params.phone.replace(/[^0-9]/g, '');
                    window.location.href = `tel:${phone}`;
                    return { success: true, message: `Llamando a ${params.name}...` };
                }
            },

            whatsapp_message: {
                name: 'Enviar mensaje por WhatsApp',
                defaultIcon: '💬',
                defaultColor: '#4CAF50',
                icons: ['💬', '✉️', '📨', '💌'],
                params: [
                    { key: 'name', label: 'Nombre del contacto', type: 'text', placeholder: 'Ej: Juan', required: true },
                    { key: 'phone', label: 'Teléfono (con código país)', type: 'tel', placeholder: 'Ej: 5491155551234', required: true },
                    { key: 'message', label: 'Mensaje predefinido', type: 'textarea', placeholder: 'Ej: Hola, ¿cómo estás?', required: false }
                ],
                defaultLabel: (p) => `Mensaje a ${p.name || '...'}`,
                async execute(params) {
                    const text = params.message || `Hola ${params.name}`;

                    if (WhatsAppAPI.isConfigured()) {
                        const result = await WhatsAppAPI.sendMessage(params.phone, text);
                        if (result.success) {
                            return { success: true, message: `Mensaje enviado a ${params.name} automáticamente` };
                        }
                        return { success: false, message: `Error al enviar: ${result.error}` };
                    }

                    const phone = params.phone.replace(/[^0-9]/g, '');
                    let url = `https://wa.me/${phone}`;
                    if (params.message) {
                        url += `?text=${encodeURIComponent(params.message)}`;
                    }
                    window.open(url, '_blank');
                    return { success: true, message: `Abriendo WhatsApp para ${params.name} (configurá la API para envío automático)` };
                }
            },

            alert_group: {
                name: 'Avisar a varios (emergencia)',
                defaultIcon: '🚨',
                defaultColor: '#F44336',
                icons: ['🚨', '🆘', '⚠️', '🔔'],
                params: [
                    { key: 'message', label: 'Mensaje de emergencia', type: 'textarea', placeholder: 'Ej: Necesito ayuda, por favor vengan', required: true },
                    { key: 'contacts', label: 'Contactos a avisar', type: 'contact_list', required: true }
                ],
                defaultLabel: () => 'Pedir ayuda',
                async execute(params) {
                    const contacts = params.contacts || [];
                    const message = params.message || 'Necesito ayuda';

                    if (WhatsAppAPI.isConfigured()) {
                        let sent = 0;
                        let errors = [];
                        for (const contact of contacts) {
                            const result = await WhatsAppAPI.sendMessage(contact.phone, message);
                            if (result.success) {
                                sent++;
                            } else {
                                errors.push(`${contact.name}: ${result.error}`);
                            }
                        }
                        if (sent === contacts.length) {
                            return { success: true, message: `Alerta enviada a ${sent} contacto(s) automáticamente` };
                        } else if (sent > 0) {
                            return { success: true, message: `Enviado a ${sent}/${contacts.length}. Errores: ${errors.join(', ')}` };
                        }
                        return { success: false, message: `No se pudo enviar: ${errors.join(', ')}` };
                    }

                    const encoded = encodeURIComponent(message);
                    contacts.forEach((contact, i) => {
                        const phone = contact.phone.replace(/[^0-9]/g, '');
                        setTimeout(() => {
                            window.open(`https://wa.me/${phone}?text=${encoded}`, '_blank');
                        }, i * 800);
                    });
                    return {
                        success: true,
                        message: `Abriendo WhatsApp para ${contacts.length} contacto(s) (configurá la API para envío automático)`
                    };
                }
            },

            pedidosya: {
                name: 'Pedir comida (PedidosYa)',
                defaultIcon: '🍔',
                defaultColor: '#FF5722',
                icons: ['🍔', '🍕', '🥘', '🍗', '🍲', '🥗'],
                params: [
                    { key: 'restaurant', label: 'Restaurante o búsqueda', type: 'text', placeholder: 'Ej: pizzería, sushi', required: false },
                    { key: 'url', label: 'Link directo (opcional)', type: 'url', placeholder: 'https://www.pedidosya.com.ar/...', required: false }
                ],
                defaultLabel: (p) => p.restaurant ? `Pedir ${p.restaurant}` : 'Pedir comida',
                async execute(params) {
                    if (params.url) {
                        window.open(params.url, '_blank');
                    } else {
                        const query = params.restaurant ? `?q=${encodeURIComponent(params.restaurant)}` : '';
                        window.open(`https://www.pedidosya.com.ar/restaurantes${query}`, '_blank');
                    }
                    return { success: true, message: 'Abriendo PedidosYa...' };
                }
            },

            pharmacy: {
                name: 'Pedir medicamentos (Farmacia)',
                defaultIcon: '💊',
                defaultColor: '#9C27B0',
                icons: ['💊', '🏥', '💉', '🩺', '🩹'],
                params: [
                    { key: 'pharmacy_name', label: 'Nombre de la farmacia', type: 'text', placeholder: 'Ej: Farmacity', required: false },
                    { key: 'url', label: 'Link de la farmacia online', type: 'url', placeholder: 'https://www.farmacity.com/...', required: false },
                    { key: 'medication', label: 'Medicamento habitual', type: 'text', placeholder: 'Ej: Ibuprofeno 400mg', required: false },
                    { key: 'notify_contact', label: 'Avisar a familiar (teléfono)', type: 'tel', placeholder: 'Ej: 5491155551234', required: false },
                    { key: 'notify_name', label: 'Nombre del familiar', type: 'text', placeholder: 'Ej: Carlos', required: false }
                ],
                defaultLabel: () => 'Pedir medicamentos',
                async execute(params) {
                    if (params.url) {
                        window.open(params.url, '_blank');
                    } else if (params.pharmacy_name) {
                        window.open(`https://www.google.com/search?q=${encodeURIComponent(params.pharmacy_name + ' farmacia online')}`, '_blank');
                    } else {
                        window.open('https://www.pedidosya.com.ar/farmacias', '_blank');
                    }

                    if (params.notify_contact) {
                        const med = params.medication || 'medicamentos';
                        const msg = `Hola ${params.notify_name || ''}, estoy pidiendo ${med} por la farmacia.`;

                        if (WhatsAppAPI.isConfigured()) {
                            await WhatsAppAPI.sendMessage(params.notify_contact, msg);
                        } else {
                            const phone = params.notify_contact.replace(/[^0-9]/g, '');
                            setTimeout(() => {
                                window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
                            }, 1000);
                        }
                    }
                    return { success: true, message: 'Abriendo farmacia...' };
                }
            },

            phone_call: {
                name: 'Llamar por teléfono',
                defaultIcon: '📱',
                defaultColor: '#2196F3',
                icons: ['📱', '📞', '☎️', '🤙'],
                params: [
                    { key: 'name', label: 'Nombre', type: 'text', placeholder: 'Ej: Doctor López', required: true },
                    { key: 'phone', label: 'Teléfono', type: 'tel', placeholder: 'Ej: 1155551234', required: true }
                ],
                defaultLabel: (p) => `Llamar a ${p.name || '...'}`,
                async execute(params) {
                    window.location.href = `tel:${params.phone}`;
                    return { success: true, message: `Llamando a ${params.name}...` };
                }
            },

            open_url: {
                name: 'Abrir página web',
                defaultIcon: '🌐',
                defaultColor: '#607D8B',
                icons: ['🌐', '📺', '🎵', '📰', '🎮', '📖'],
                params: [
                    { key: 'name', label: 'Nombre de la página', type: 'text', placeholder: 'Ej: YouTube', required: true },
                    { key: 'url', label: 'Dirección web (URL)', type: 'url', placeholder: 'https://www.youtube.com', required: true }
                ],
                defaultLabel: (p) => `Abrir ${p.name || '...'}`,
                async execute(params) {
                    window.open(params.url, '_blank');
                    return { success: true, message: `Abriendo ${params.name}...` };
                }
            }
        },

        getType(typeId) {
            return this.types[typeId] || null;
        },

        getTypeList() {
            return Object.entries(this.types).map(([id, t]) => ({ id, ...t }));
        }
    };

    // =====================================================================
    // CONFIG MANAGER - Persistencia
    // =====================================================================
    const STORAGE_KEY = 'encarrila_config';

    const ConfigManager = {
        _default: {
            tiles: [],
            settings: {
                tileSize: 'large',
                confirmBeforeExecute: 'always',
                inputMethod: 'hand',          // 'hand' | 'gaze'
                dwellTime: 3000,
                gazeSensitivity: 1.5,
                smoothing: 0.3,
                waPhoneNumberId: '',
                waAccessToken: ''
            }
        },

        load() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    return { ...this._default, ...parsed, settings: { ...this._default.settings, ...(parsed.settings || {}) } };
                }
            } catch (e) {
                console.error('Error loading config:', e);
            }
            return JSON.parse(JSON.stringify(this._default));
        },

        save(cfg) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
            } catch (e) {
                console.error('Error saving config:', e);
            }
        },

        exportJSON(cfg) {
            const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'encarrila-config.json';
            a.click();
            URL.revokeObjectURL(url);
        },

        importJSON(file) {
            return new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const cfg = JSON.parse(e.target.result);
                        if (cfg && Array.isArray(cfg.tiles)) {
                            resolve(cfg);
                        } else {
                            reject(new Error('Formato inválido'));
                        }
                    } catch (err) {
                        reject(err);
                    }
                };
                reader.onerror = () => reject(new Error('Error leyendo archivo'));
                reader.readAsText(file);
            });
        },

        loadDemoConfig() {
            return {
                tiles: [
                    {
                        id: 'demo1',
                        type: 'whatsapp_call',
                        label: 'Llamar a María',
                        icon: '📞',
                        color: '#4CAF50',
                        params: { name: 'María', phone: '5491155550001' }
                    },
                    {
                        id: 'demo2',
                        type: 'whatsapp_message',
                        label: 'Mensaje a Juan',
                        icon: '💬',
                        color: '#2196F3',
                        params: { name: 'Juan', phone: '5491155550002', message: 'Hola hijo, ¿cómo estás?' }
                    },
                    {
                        id: 'demo3',
                        type: 'alert_group',
                        label: 'Pedir ayuda',
                        icon: '🚨',
                        color: '#F44336',
                        params: {
                            message: 'Necesito ayuda urgente, por favor vengan o llamen.',
                            contacts: [
                                { name: 'María', phone: '5491155550001' },
                                { name: 'Juan', phone: '5491155550002' },
                                { name: 'Carlos', phone: '5491155550003' }
                            ]
                        }
                    },
                    {
                        id: 'demo4',
                        type: 'pedidosya',
                        label: 'Pedir comida',
                        icon: '🍔',
                        color: '#FF5722',
                        params: { restaurant: '', url: '' }
                    },
                    {
                        id: 'demo5',
                        type: 'pharmacy',
                        label: 'Pedir remedios',
                        icon: '💊',
                        color: '#9C27B0',
                        params: { pharmacy_name: 'Farmacity', medication: '', url: '', notify_contact: '', notify_name: '' }
                    },
                    {
                        id: 'demo6',
                        type: 'phone_call',
                        label: 'Llamar al Doctor',
                        icon: '🩺',
                        color: '#009688',
                        params: { name: 'Dr. López', phone: '1140001234' }
                    }
                ],
                settings: {
                    tileSize: 'large',
                    confirmBeforeExecute: 'always',
                    inputMethod: 'hand',
                    dwellTime: 3000,
                    gazeSensitivity: 1.5,
                    smoothing: 0.3,
                    waPhoneNumberId: '',
                    waAccessToken: ''
                }
            };
        }
    };

    // =====================================================================
    // SCREEN MANAGER
    // =====================================================================
    const ScreenManager = {
        show(screenId) {
            document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
            document.getElementById(screenId).classList.add('active');
        }
    };

    // =====================================================================
    // APP STATE
    // =====================================================================
    let config = ConfigManager.load();
    let cameraActive = false;
    let editingTileId = null;

    if (config.tiles.length === 0) {
        config = ConfigManager.loadDemoConfig();
        ConfigManager.save(config);
    }

    // =====================================================================
    // MOSAIC RENDERER
    // =====================================================================
    const MosaicRenderer = {
        render() {
            const mosaic = document.getElementById('mosaic');
            mosaic.className = `mosaic-grid size-${config.settings.tileSize}`;
            mosaic.innerHTML = '';

            if (config.tiles.length === 0) {
                mosaic.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">📋</div>
                        <p>No hay funciones configuradas</p>
                        <p class="hint">Tocá ⚙️ para agregar funciones</p>
                    </div>`;
                return;
            }

            config.tiles.forEach((tile) => {
                const el = document.createElement('div');
                el.className = 'tile dwell-clickable';
                el.dataset.tileId = tile.id;
                el.dataset.dwellId = 'tile-' + tile.id;
                el.style.background = tile.color || '#2196F3';
                el.innerHTML = `
                    <div class="tile-icon">${tile.icon || '⚡'}</div>
                    <div class="tile-label">${this._escapeHTML(tile.label)}</div>
                    <div class="dwell-progress"></div>
                `;
                el.addEventListener('click', () => handleTileClick(tile));
                mosaic.appendChild(el);
            });
        },

        _escapeHTML(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        }
    };

    // =====================================================================
    // ACTION EXECUTION
    // =====================================================================
    function handleTileClick(tile) {
        const typeDef = AutomationRegistry.getType(tile.type);
        if (!typeDef) return;

        if (config.settings.confirmBeforeExecute === 'always') {
            showConfirmScreen(tile, typeDef);
        } else {
            executeTileAction(tile, typeDef);
        }
    }

    function showConfirmScreen(tile, typeDef) {
        document.getElementById('confirm-icon').textContent = tile.icon || '⚡';
        document.getElementById('confirm-title').textContent = `¿${tile.label}?`;
        document.getElementById('confirm-desc').textContent = typeDef.name;

        document.getElementById('btn-confirm-yes').onclick = () => executeTileAction(tile, typeDef);
        document.getElementById('btn-confirm-no').onclick = () => ScreenManager.show('main-screen');

        ScreenManager.show('confirm-screen');
    }

    async function executeTileAction(tile, typeDef) {
        document.getElementById('executing-title').textContent = tile.label + '...';
        document.getElementById('executing-detail').textContent = '';
        ScreenManager.show('executing-screen');

        try {
            const result = await typeDef.execute(tile.params);
            showResult(result.success, result.message);
        } catch (err) {
            showResult(false, 'Ocurrió un error: ' + err.message);
        }
    }

    let autoReturnTimer = null;

    function showResult(success, message) {
        document.getElementById('result-icon').textContent = success ? '✅' : '❌';
        document.getElementById('result-title').textContent = success ? '¡Listo!' : 'Error';
        document.getElementById('result-detail').textContent = message;
        document.getElementById('btn-result-back').onclick = () => {
            clearTimeout(autoReturnTimer);
            ScreenManager.show('main-screen');
        };
        ScreenManager.show('result-screen');

        clearTimeout(autoReturnTimer);
        autoReturnTimer = setTimeout(() => {
            ScreenManager.show('main-screen');
        }, 5000);
    }

    // =====================================================================
    // DWELL ENGINE - Motor compartido de activación por permanencia
    // =====================================================================
    const DwellEngine = {
        target: null,
        timer: null,

        update(x, y) {
            const el = document.elementFromPoint(x, y);
            const clickableEl = el ? el.closest('.dwell-clickable') : null;

            // Highlight
            document.querySelectorAll('.dwell-clickable.hovered').forEach(t => t.classList.remove('hovered'));
            if (clickableEl) clickableEl.classList.add('hovered');

            if (!clickableEl) {
                this.clear();
                return;
            }

            const dwellId = clickableEl.dataset.dwellId;

            if (this.target !== dwellId) {
                this.clear();
                this.target = dwellId;

                let progress = clickableEl.querySelector('.dwell-progress');
                if (!progress) {
                    progress = document.createElement('div');
                    progress.className = 'dwell-progress';
                    clickableEl.appendChild(progress);
                }
                const dwellMs = config.settings.dwellTime;
                progress.style.transition = `width ${dwellMs}ms linear`;
                progress.offsetWidth; // force reflow
                progress.style.width = '100%';

                this.timer = setTimeout(() => {
                    clickableEl.click();
                    this.clear();
                }, dwellMs);
            }
        },

        clear() {
            if (this.timer) {
                clearTimeout(this.timer);
                this.timer = null;
            }
            this.target = null;

            document.querySelectorAll('.dwell-progress').forEach(p => {
                p.style.transition = 'none';
                p.style.width = '0%';
            });
        }
    };

    // =====================================================================
    // HAND TRACKER - MediaPipe Hands
    // =====================================================================
    const HandTracker = {
        hands: null,

        async init(videoEl, onPosition) {
            if (typeof Hands === 'undefined') {
                throw new Error('MediaPipe Hands no disponible');
            }

            this.hands = new Hands({
                locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4/${file}`
            });

            this.hands.setOptions({
                maxNumHands: 1,
                modelComplexity: 1,
                minDetectionConfidence: 0.7,
                minTrackingConfidence: 0.5
            });

            this.hands.onResults((results) => {
                if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
                    return;
                }
                const tip = results.multiHandLandmarks[0][8]; // index finger tip
                const x = (1 - tip.x) * window.innerWidth;
                const y = tip.y * window.innerHeight;
                onPosition(x, y);
            });

            return this.hands;
        },

        async processFrame(videoEl) {
            if (this.hands) {
                await this.hands.send({ image: videoEl });
            }
        },

        close() {
            if (this.hands) {
                this.hands.close();
                this.hands = null;
            }
        }
    };

    // =====================================================================
    // GAZE TRACKER - MediaPipe FaceMesh (iris landmarks)
    // =====================================================================
    const GazeTracker = {
        faceMesh: null,
        // Smoothing state
        smoothX: 0.5,
        smoothY: 0.5,

        // FaceMesh iris & eye landmark indices
        // Left iris center: 468, Left eye: outer 33, inner 133, top 159, bottom 145
        // Right iris center: 473, Right eye: outer 362, inner 263, top 386, bottom 374
        LEFT_IRIS: 468,
        LEFT_EYE_OUTER: 33,
        LEFT_EYE_INNER: 133,
        LEFT_EYE_TOP: 159,
        LEFT_EYE_BOTTOM: 145,
        RIGHT_IRIS: 473,
        RIGHT_EYE_OUTER: 362,
        RIGHT_EYE_INNER: 263,
        RIGHT_EYE_TOP: 386,
        RIGHT_EYE_BOTTOM: 374,

        async init(videoEl, onPosition) {
            if (typeof FaceMesh === 'undefined') {
                throw new Error('MediaPipe FaceMesh no disponible');
            }

            this.faceMesh = new FaceMesh({
                locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh@0.4/${file}`
            });

            this.faceMesh.setOptions({
                maxNumFaces: 1,
                refineLandmarks: true, // needed for iris landmarks
                minDetectionConfidence: 0.5,
                minTrackingConfidence: 0.5
            });

            this.smoothX = 0.5;
            this.smoothY = 0.5;

            this.faceMesh.onResults((results) => {
                if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
                    return;
                }

                const lm = results.multiFaceLandmarks[0];
                const pos = this._computeGaze(lm);
                if (pos) {
                    onPosition(pos.x, pos.y);
                }
            });

            return this.faceMesh;
        },

        _computeGaze(landmarks) {
            const sensitivity = config.settings.gazeSensitivity || 1.5;
            const smoothFactor = config.settings.smoothing || 0.3;

            // Left eye gaze
            const leftGaze = this._eyeGaze(
                landmarks,
                this.LEFT_IRIS,
                this.LEFT_EYE_OUTER,
                this.LEFT_EYE_INNER,
                this.LEFT_EYE_TOP,
                this.LEFT_EYE_BOTTOM
            );

            // Right eye gaze
            const rightGaze = this._eyeGaze(
                landmarks,
                this.RIGHT_IRIS,
                this.RIGHT_EYE_OUTER,
                this.RIGHT_EYE_INNER,
                this.RIGHT_EYE_TOP,
                this.RIGHT_EYE_BOTTOM
            );

            if (!leftGaze || !rightGaze) return null;

            // Average both eyes
            let gazeX = (leftGaze.x + rightGaze.x) / 2;
            let gazeY = (leftGaze.y + rightGaze.y) / 2;

            // Apply sensitivity (amplify deviation from center)
            gazeX = 0.5 + (gazeX - 0.5) * sensitivity;
            gazeY = 0.5 + (gazeY - 0.5) * sensitivity;

            // Clamp
            gazeX = Math.max(0, Math.min(1, gazeX));
            gazeY = Math.max(0, Math.min(1, gazeY));

            // Smooth (exponential moving average)
            this.smoothX = this.smoothX + smoothFactor * (gazeX - this.smoothX);
            this.smoothY = this.smoothY + smoothFactor * (gazeY - this.smoothY);

            // Mirror horizontally (camera is mirrored) and map to screen
            const screenX = (1 - this.smoothX) * window.innerWidth;
            const screenY = this.smoothY * window.innerHeight;

            return { x: screenX, y: screenY };
        },

        _eyeGaze(landmarks, irisIdx, outerIdx, innerIdx, topIdx, bottomIdx) {
            const iris = landmarks[irisIdx];
            const outer = landmarks[outerIdx];
            const inner = landmarks[innerIdx];
            const top = landmarks[topIdx];
            const bottom = landmarks[bottomIdx];

            if (!iris || !outer || !inner || !top || !bottom) return null;

            // Horizontal: iris position between outer and inner corners (0 = outer, 1 = inner)
            const eyeWidth = inner.x - outer.x;
            if (Math.abs(eyeWidth) < 0.001) return null;
            const hRatio = (iris.x - outer.x) / eyeWidth;

            // Vertical: iris position between top and bottom
            const eyeHeight = bottom.y - top.y;
            if (Math.abs(eyeHeight) < 0.001) return null;
            const vRatio = (iris.y - top.y) / eyeHeight;

            return { x: hRatio, y: vRatio };
        },

        async processFrame(videoEl) {
            if (this.faceMesh) {
                await this.faceMesh.send({ image: videoEl });
            }
        },

        close() {
            if (this.faceMesh) {
                this.faceMesh.close();
                this.faceMesh = null;
            }
        }
    };

    // =====================================================================
    // CAMERA CONTROLLER - Orquesta cámara + tracker activo
    // =====================================================================
    const CameraController = {
        camera: null,
        active: false,
        cursorEl: null,
        previewEl: null,
        videoEl: null,
        activeTracker: null, // 'hand' | 'gaze'

        init() {
            this.cursorEl = document.getElementById('camera-cursor');
            this.previewEl = document.getElementById('camera-preview');
            this.videoEl = document.getElementById('camera-feed');
        },

        async toggle() {
            if (this.active) {
                this.stop();
            } else {
                await this.start();
            }
        },

        _onPosition(x, y) {
            this.cursorEl.style.left = x + 'px';
            this.cursorEl.style.top = y + 'px';
            DwellEngine.update(x, y);
        },

        async start() {
            const method = config.settings.inputMethod || 'hand';

            try {
                // Initialize the selected tracker
                if (method === 'gaze') {
                    await GazeTracker.init(this.videoEl, (x, y) => this._onPosition(x, y));
                    this.activeTracker = 'gaze';
                    this.cursorEl.classList.add('gaze-mode');
                } else {
                    await HandTracker.init(this.videoEl, (x, y) => this._onPosition(x, y));
                    this.activeTracker = 'hand';
                    this.cursorEl.classList.remove('gaze-mode');
                }

                // Start camera
                this.camera = new Camera(this.videoEl, {
                    onFrame: async () => {
                        if (this.activeTracker === 'gaze') {
                            await GazeTracker.processFrame(this.videoEl);
                        } else {
                            await HandTracker.processFrame(this.videoEl);
                        }
                    },
                    width: 320,
                    height: 240
                });

                await this.camera.start();

                this.active = true;
                cameraActive = true;
                this.cursorEl.classList.remove('hidden');
                this.previewEl.classList.remove('hidden');
                document.getElementById('btn-toggle-camera').classList.add('active');

            } catch (err) {
                console.error('Camera error:', err);
                alert('No se pudo iniciar la cámara: ' + err.message);
            }
        },

        stop() {
            if (this.camera) {
                this.camera.stop();
                this.camera = null;
            }
            HandTracker.close();
            GazeTracker.close();

            this.active = false;
            this.activeTracker = null;
            cameraActive = false;
            this.cursorEl.classList.add('hidden');
            this.cursorEl.classList.remove('gaze-mode');
            this.previewEl.classList.add('hidden');
            document.getElementById('btn-toggle-camera').classList.remove('active');
            DwellEngine.clear();
        }
    };

    // =====================================================================
    // CONFIG UI
    // =====================================================================
    function openConfig() {
        renderConfigTilesList();
        applySettingsToUI();
        ScreenManager.show('config-screen');
    }

    function closeConfig() {
        saveSettingsFromUI();
        ConfigManager.save(config);
        MosaicRenderer.render();
        ScreenManager.show('main-screen');
    }

    function applySettingsToUI() {
        document.getElementById('config-tile-size').value = config.settings.tileSize;
        document.getElementById('config-confirm').value = config.settings.confirmBeforeExecute;
        document.getElementById('config-input-method').value = config.settings.inputMethod || 'hand';

        const dwellSec = (config.settings.dwellTime || 3000) / 1000;
        const dwellRange = document.getElementById('config-dwell-time');
        dwellRange.value = dwellSec;
        document.getElementById('dwell-time-display').textContent = dwellSec + 's';

        const gazeRange = document.getElementById('config-gaze-sensitivity');
        gazeRange.value = config.settings.gazeSensitivity || 1.5;
        document.getElementById('gaze-sensitivity-display').textContent = gazeRange.value + 'x';

        const smoothRange = document.getElementById('config-smoothing');
        smoothRange.value = config.settings.smoothing || 0.3;
        document.getElementById('smoothing-display').textContent = smoothRange.value;

        document.getElementById('config-wa-phone-id').value = config.settings.waPhoneNumberId || '';
        document.getElementById('config-wa-token').value = config.settings.waAccessToken || '';
        updateWaApiStatus();
    }

    function saveSettingsFromUI() {
        config.settings.tileSize = document.getElementById('config-tile-size').value;
        config.settings.confirmBeforeExecute = document.getElementById('config-confirm').value;
        config.settings.inputMethod = document.getElementById('config-input-method').value;
        config.settings.dwellTime = parseFloat(document.getElementById('config-dwell-time').value) * 1000;
        config.settings.gazeSensitivity = parseFloat(document.getElementById('config-gaze-sensitivity').value);
        config.settings.smoothing = parseFloat(document.getElementById('config-smoothing').value);
        config.settings.waPhoneNumberId = document.getElementById('config-wa-phone-id').value.trim();
        config.settings.waAccessToken = document.getElementById('config-wa-token').value.trim();
    }

    function updateWaApiStatus() {
        const statusEl = document.getElementById('wa-api-status');
        if (WhatsAppAPI.isConfigured()) {
            statusEl.textContent = 'Configurado';
            statusEl.className = 'wa-api-status ok';
        } else {
            statusEl.textContent = 'No configurado (se usará wa.me)';
            statusEl.className = 'wa-api-status';
        }
    }

    function renderConfigTilesList() {
        const list = document.getElementById('config-tiles-list');
        list.innerHTML = '';

        config.tiles.forEach((tile) => {
            const item = document.createElement('div');
            item.className = 'config-tile-item';
            item.innerHTML = `
                <div class="config-tile-icon" style="background:${tile.color || '#2196F3'}">
                    ${tile.icon || '⚡'}
                </div>
                <div class="config-tile-info">
                    <strong>${MosaicRenderer._escapeHTML(tile.label)}</strong>
                    <span>${AutomationRegistry.getType(tile.type)?.name || tile.type}</span>
                </div>
                <div class="config-tile-handle">✏️</div>
            `;
            item.addEventListener('click', () => openTileEditor(tile.id));
            list.appendChild(item);
        });
    }

    // =====================================================================
    // TILE EDITOR
    // =====================================================================
    function openTileEditor(tileId) {
        editingTileId = tileId || null;
        const tile = tileId ? config.tiles.find(t => t.id === tileId) : null;

        document.getElementById('editor-modal-title').textContent = tile ? 'Editar función' : 'Agregar función';
        document.getElementById('btn-editor-delete').classList.toggle('hidden', !tile);

        const typeSelect = document.getElementById('editor-type');
        const labelInput = document.getElementById('editor-label');

        if (tile) {
            typeSelect.value = tile.type;
            labelInput.value = tile.label;
            renderEditorParams(tile.type, tile.params);
            renderColorPicker(tile.color);
            renderIconPicker(tile.type, tile.icon);
        } else {
            typeSelect.value = '';
            labelInput.value = '';
            document.getElementById('editor-params').innerHTML = '';
            renderColorPicker('#2196F3');
            renderIconPicker('', '');
        }

        document.getElementById('tile-editor-modal').classList.remove('hidden');
    }

    function closeTileEditor() {
        document.getElementById('tile-editor-modal').classList.add('hidden');
        editingTileId = null;
    }

    function renderEditorParams(typeId, values) {
        const container = document.getElementById('editor-params');
        container.innerHTML = '';
        const typeDef = AutomationRegistry.getType(typeId);
        if (!typeDef) return;

        values = values || {};

        typeDef.params.forEach(param => {
            if (param.type === 'contact_list') {
                renderContactListEditor(container, param, values[param.key] || []);
                return;
            }

            const label = document.createElement('label');
            label.className = 'field-label';
            label.textContent = param.label;
            container.appendChild(label);

            let input;
            if (param.type === 'textarea') {
                input = document.createElement('textarea');
                input.className = 'field-input';
            } else {
                input = document.createElement('input');
                input.type = param.type === 'tel' ? 'tel' : param.type === 'url' ? 'url' : 'text';
                input.className = 'field-input';
            }
            input.placeholder = param.placeholder || '';
            input.value = values[param.key] || '';
            input.dataset.paramKey = param.key;
            container.appendChild(input);
        });
    }

    function renderContactListEditor(container, param, contacts) {
        const label = document.createElement('label');
        label.className = 'field-label';
        label.textContent = param.label;
        container.appendChild(label);

        const listDiv = document.createElement('div');
        listDiv.id = 'contacts-list';

        function addContactRow(contact) {
            const row = document.createElement('div');
            row.className = 'contact-row';
            row.innerHTML = `
                <input type="text" class="field-input contact-name" placeholder="Nombre" value="${contact?.name || ''}">
                <input type="tel" class="field-input contact-phone" placeholder="Teléfono" value="${contact?.phone || ''}">
                <button type="button" class="btn-remove-contact">×</button>
            `;
            row.querySelector('.btn-remove-contact').addEventListener('click', () => row.remove());
            listDiv.appendChild(row);
        }

        if (contacts.length === 0) {
            addContactRow(null);
        } else {
            contacts.forEach(c => addContactRow(c));
        }

        container.appendChild(listDiv);

        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-outline';
        addBtn.textContent = '+ Agregar contacto';
        addBtn.style.marginTop = '8px';
        addBtn.addEventListener('click', () => addContactRow(null));
        container.appendChild(addBtn);
    }

    function renderColorPicker(selectedColor) {
        document.querySelectorAll('#editor-colors .color-swatch').forEach(sw => {
            sw.classList.toggle('selected', sw.dataset.color === selectedColor);
        });
    }

    function renderIconPicker(typeId, selectedIcon) {
        const container = document.getElementById('editor-icons');
        container.innerHTML = '';
        const typeDef = AutomationRegistry.getType(typeId);
        const icons = typeDef ? typeDef.icons : ['⚡', '⭐', '❤️', '🔧'];

        icons.forEach(icon => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `icon-option${icon === selectedIcon ? ' selected' : ''}`;
            btn.textContent = icon;
            btn.addEventListener('click', () => {
                container.querySelectorAll('.icon-option').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
            });
            container.appendChild(btn);
        });
    }

    function saveTileFromEditor() {
        const typeId = document.getElementById('editor-type').value;
        if (!typeId) {
            alert('Seleccioná un tipo de función');
            return;
        }

        const typeDef = AutomationRegistry.getType(typeId);
        const params = {};

        document.querySelectorAll('#editor-params [data-param-key]').forEach(input => {
            params[input.dataset.paramKey] = input.value;
        });

        const contactRows = document.querySelectorAll('#contacts-list .contact-row');
        if (contactRows.length > 0) {
            const contacts = [];
            contactRows.forEach(row => {
                const name = row.querySelector('.contact-name').value.trim();
                const phone = row.querySelector('.contact-phone').value.trim();
                if (name || phone) {
                    contacts.push({ name, phone });
                }
            });
            params.contacts = contacts;
        }

        let label = document.getElementById('editor-label').value.trim();
        if (!label) {
            label = typeDef.defaultLabel(params);
        }

        const selectedColor = document.querySelector('#editor-colors .color-swatch.selected');
        const color = selectedColor ? selectedColor.dataset.color : typeDef.defaultColor;

        const selectedIcon = document.querySelector('#editor-icons .icon-option.selected');
        const icon = selectedIcon ? selectedIcon.textContent : typeDef.defaultIcon;

        if (editingTileId) {
            const idx = config.tiles.findIndex(t => t.id === editingTileId);
            if (idx !== -1) {
                config.tiles[idx] = { ...config.tiles[idx], type: typeId, label, icon, color, params };
            }
        } else {
            config.tiles.push({
                id: 'tile_' + Date.now(),
                type: typeId,
                label,
                icon,
                color,
                params
            });
        }

        ConfigManager.save(config);
        renderConfigTilesList();
        closeTileEditor();
    }

    function deleteTileFromEditor() {
        if (!editingTileId) return;
        if (!confirm('¿Eliminar esta función?')) return;
        config.tiles = config.tiles.filter(t => t.id !== editingTileId);
        ConfigManager.save(config);
        renderConfigTilesList();
        closeTileEditor();
    }

    // =====================================================================
    // EVENT LISTENERS
    // =====================================================================
    function bindEvents() {
        // Header
        document.getElementById('btn-open-config').addEventListener('click', openConfig);
        document.getElementById('btn-toggle-camera').addEventListener('click', () => CameraController.toggle());

        // Config
        document.getElementById('btn-close-config').addEventListener('click', closeConfig);
        document.getElementById('btn-add-tile').addEventListener('click', () => openTileEditor(null));

        // Tile editor
        document.getElementById('editor-type').addEventListener('change', function () {
            const typeId = this.value;
            const typeDef = AutomationRegistry.getType(typeId);
            if (typeDef) {
                renderEditorParams(typeId, {});
                renderIconPicker(typeId, typeDef.defaultIcon);
                renderColorPicker(typeDef.defaultColor);
                if (!document.getElementById('editor-label').value.trim()) {
                    document.getElementById('editor-label').placeholder = typeDef.defaultLabel({});
                }
            }
        });

        document.getElementById('btn-editor-save').addEventListener('click', saveTileFromEditor);
        document.getElementById('btn-editor-cancel').addEventListener('click', closeTileEditor);
        document.getElementById('btn-editor-delete').addEventListener('click', deleteTileFromEditor);

        // Color swatches
        document.querySelectorAll('#editor-colors .color-swatch').forEach(sw => {
            sw.addEventListener('click', () => renderColorPicker(sw.dataset.color));
        });

        // Range slider live updates
        document.getElementById('config-dwell-time').addEventListener('input', function () {
            document.getElementById('dwell-time-display').textContent = this.value + 's';
        });
        document.getElementById('config-gaze-sensitivity').addEventListener('input', function () {
            document.getElementById('gaze-sensitivity-display').textContent = this.value + 'x';
        });
        document.getElementById('config-smoothing').addEventListener('input', function () {
            document.getElementById('smoothing-display').textContent = this.value;
        });

        // Export/Import
        document.getElementById('btn-export-config').addEventListener('click', () => ConfigManager.exportJSON(config));
        document.getElementById('btn-import-config').addEventListener('click', () => {
            document.getElementById('import-file-input').click();
        });
        document.getElementById('import-file-input').addEventListener('change', async function () {
            if (this.files.length === 0) return;
            try {
                config = await ConfigManager.importJSON(this.files[0]);
                ConfigManager.save(config);
                renderConfigTilesList();
                applySettingsToUI();
                alert('Configuración importada correctamente');
            } catch (err) {
                alert('Error al importar: ' + err.message);
            }
            this.value = '';
        });

        // WhatsApp API test
        document.getElementById('btn-test-wa-api').addEventListener('click', async () => {
            saveSettingsFromUI();
            ConfigManager.save(config);
            const statusEl = document.getElementById('wa-api-status');
            statusEl.textContent = 'Probando...';
            statusEl.className = 'wa-api-status';

            const result = await WhatsAppAPI.testConnection();
            if (result.success) {
                statusEl.textContent = `Conectado: ${result.name}`;
                statusEl.className = 'wa-api-status ok';
            } else {
                statusEl.textContent = `Error: ${result.error}`;
                statusEl.className = 'wa-api-status error';
            }
        });
    }

    // =====================================================================
    // INIT
    // =====================================================================
    function init() {
        bindEvents();
        CameraController.init();
        MosaicRenderer.render();
        ScreenManager.show('main-screen');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
