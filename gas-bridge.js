/**
 * Bridge kompatibilitas google.script.run untuk Frontend yang di-host di GitHub Pages / Static Hosting.
 * Meneruskan panggilan fungsi ke Google Apps Script Web App (doPost) via Fetch API.
 */
(function () {
    // Jika berjalan di dalam iframe Google Apps Script asli, gunakan google.script.run bawaan.
    if (typeof window.google !== 'undefined' && window.google.script && window.google.script.run) {
        return;
    }

    const STORAGE_KEY = 'admguru-gas-api-url';
    let missingUrlNotified = false;

    function isValidGasUrl(url) {
        if (!url || typeof url !== 'string') return false;
        const trimmed = url.trim();
        return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(\?.*)?$/i.test(trimmed) ||
            /^https?:\/\/.+/i.test(trimmed);
    }

    function getGasApiUrl() {
        const configured = window.ADMGURU_CONFIG && window.ADMGURU_CONFIG.GAS_API_URL
            ? String(window.ADMGURU_CONFIG.GAS_API_URL).trim()
            : '';
        if (isValidGasUrl(configured)) {
            return configured;
        }

        try {
            const saved = localStorage.getItem(STORAGE_KEY) || '';
            if (isValidGasUrl(saved)) {
                return saved.trim();
            }
        } catch (_e) {
            // Abaikan jika localStorage diblokir
        }

        return '';
    }

    function promptConfigureGasUrl() {
        if (missingUrlNotified) return;
        missingUrlNotified = true;

        const showDialog = () => {
            if (typeof Swal === 'undefined') {
                console.warn('AdmGuru: GAS_API_URL belum diatur di config.js.');
                return;
            }
            Swal.fire({
                icon: 'info',
                title: 'Koneksi Database GAS Belum Diatur',
                html: 'Isi <code>GAS_API_URL</code> di file <code>config.js</code> dengan URL Web App Google Apps Script (<code>/exec</code>), atau masukkan sementara di bawah ini:',
                input: 'url',
                inputPlaceholder: 'https://script.google.com/macros/s/.../exec',
                showCancelButton: true,
                confirmButtonText: 'Simpan & Hubungkan',
                cancelButtonText: 'Nanti Saja',
                inputValidator: (value) => {
                    if (!value || !isValidGasUrl(value)) {
                        return 'Masukkan URL Web App Google Apps Script yang valid (https://script.google.com/macros/s/.../exec)';
                    }
                    return null;
                }
            }).then((result) => {
                if (result.isConfirmed && result.value) {
                    try {
                        localStorage.setItem(STORAGE_KEY, result.value.trim());
                        window.location.reload();
                    } catch (_e) {
                        Swal.fire('Info', 'Silakan simpan URL tersebut langsung ke dalam file config.js.', 'info');
                    }
                }
            });
        };

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', showDialog, { once: true });
        } else {
            setTimeout(showDialog, 150);
        }
    }

    function invokeGasAction(action, args, state) {
        const apiUrl = getGasApiUrl();
        if (!apiUrl) {
            promptConfigureGasUrl();
            setTimeout(() => {
                if (typeof state.failureHandler === 'function') {
                    state.failureHandler(
                        new Error('URL Web App Google Apps Script (GAS_API_URL) belum dikonfigurasi di config.js.'),
                        state.userObject
                    );
                }
            }, 0);
            return;
        }

        // Gunakan Content-Type text/plain agar browser tidak mengirim CORS preflight OPTIONS (tidak didukung GAS)
        fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'text/plain;charset=utf-8'
            },
            redirect: 'follow',
            body: JSON.stringify({
                action: action,
                args: args
            })
        })
            .then(async (response) => {
                const rawText = await response.text();
                let parsed;
                try {
                    parsed = JSON.parse(rawText);
                } catch (_parseErr) {
                    const looksLikeHtml = /<!DOCTYPE html|<html/i.test(rawText);
                    if (looksLikeHtml) {
                        throw new Error(
                            'Google Apps Script mengembalikan halaman HTML, bukan JSON. ' +
                            'Pastikan Web App di-deploy ulang dengan akses "Anyone" (Siapa saja) dan Code.gs sudah memiliki fungsi doPost(e).'
                        );
                    }
                    throw new Error('Respons server GAS tidak valid (bukan JSON).');
                }

                if (!response.ok || !parsed || parsed.ok !== true) {
                    throw new Error((parsed && parsed.error) || ('HTTP Error ' + response.status));
                }

                if (typeof state.successHandler === 'function') {
                    state.successHandler(parsed.result, state.userObject);
                }
            })
            .catch((err) => {
                console.error(`[GAS Bridge] Gagal memanggil ${action}:`, err);
                if (typeof state.failureHandler === 'function') {
                    state.failureHandler(err, state.userObject);
                }
            });
    }

    function createRunner(state) {
        const currentState = {
            successHandler: state && state.successHandler ? state.successHandler : null,
            failureHandler: state && state.failureHandler ? state.failureHandler : null,
            userObject: state && state.userObject !== undefined ? state.userObject : undefined
        };

        return new Proxy(function () {}, {
            get(_target, prop) {
                if (prop === 'withSuccessHandler') {
                    return function (fn) {
                        return createRunner({
                            ...currentState,
                            successHandler: typeof fn === 'function' ? fn : null
                        });
                    };
                }
                if (prop === 'withFailureHandler') {
                    return function (fn) {
                        return createRunner({
                            ...currentState,
                            failureHandler: typeof fn === 'function' ? fn : null
                        });
                    };
                }
                if (prop === 'withUserObject') {
                    return function (obj) {
                        return createRunner({
                            ...currentState,
                            userObject: obj
                        });
                    };
                }
                if (typeof prop === 'symbol' || prop === 'then') {
                    return undefined;
                }
                return function (...args) {
                    invokeGasAction(String(prop), args, currentState);
                };
            }
        });
    }

    window.google = window.google || {};
    window.google.script = window.google.script || {};
    window.google.script.run = createRunner();

    // Helper global opsional untuk memperbarui/reset URL GAS dari console atau UI
    window.AdmGuruBridge = {
        getUrl: getGasApiUrl,
        setUrl: function (url) {
            localStorage.setItem(STORAGE_KEY, String(url || '').trim());
        },
        clearSavedUrl: function () {
            localStorage.removeItem(STORAGE_KEY);
        }
    };
})();
