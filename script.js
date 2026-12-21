    // Global Safe HTML Escaping Helper
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
    window.escapeHtml = escapeHtml;

    // Standarkan seluruh tanggal ke zona waktu sekolah WIB (Asia/Jakarta, UTC+7)
    // agar selalu sinkron dengan Google Apps Script & Google Sheets meski jam perangkat berbeda zona waktu.
    function getWibNowDate(d) {
        const dt = d instanceof Date ? d : new Date();
        const utcMs = dt.getTime() + (dt.getTimezoneOffset() * 60000);
        return new Date(utcMs + (7 * 3600000));
    }
    function getLocalYmdDate(d) {
        const wib = getWibNowDate(d);
        const z = n => String(n).padStart(2, '0');
        return `${wib.getFullYear()}-${z(wib.getMonth() + 1)}-${z(wib.getDate())}`;
    }
    window.getLocalYmdDate = getLocalYmdDate;

    const AUTH_SESSION_KEY = 'admguru-auth-session';
    const ACTIVE_VIEW_KEY = 'admguru-active-view';
    const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

    function readSavedAuthSession() {
        try {
            const raw = localStorage.getItem(AUTH_SESSION_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.user) return null;
            if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
                localStorage.removeItem(AUTH_SESSION_KEY);
                return null;
            }
            return parsed;
        } catch (_e) {
            return null;
        }
    }

    function saveAuthSession(payload) {
        try {
            const data = {
                mode: payload.mode || 'staff',
                user: payload.user,
                portalData: payload.portalData || null,
                studentCreds: payload.studentCreds || null,
                expiresAt: Date.now() + SESSION_TTL_MS
            };
            localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(data));
        } catch (_e) {}
    }

    function clearSavedAuthSession() {
        try {
            localStorage.removeItem(AUTH_SESSION_KEY);
            localStorage.removeItem(ACTIVE_VIEW_KEY);
        } catch (_e) {}
        document.body.classList.remove('session-restoring');
    }

    function saveActiveView(targetId) {
        if (!targetId || targetId === 'portal-siswa') return;
        try {
            localStorage.setItem(ACTIVE_VIEW_KEY, String(targetId));
        } catch (_e) {}
    }

    function readSavedActiveView() {
        try {
            return localStorage.getItem(ACTIVE_VIEW_KEY) || '';
        } catch (_e) {
            return '';
        }
    }

    // Theme logic (Light clean SaaS default unless user picks dark)
    function syncThemeToggleUI() {
        const isLight = document.body.classList.contains('light-mode');
        const icon = document.getElementById('theme-toggle-icon');
        if (icon) {
            if (isLight) {
                icon.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path>';
            } else {
                icon.innerHTML = '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path>';
            }
        }
        const topIcon = document.getElementById('topbar-theme-icon');
        const topLabel = document.getElementById('topbar-theme-label');
        if (topIcon) topIcon.textContent = isLight ? '🌙' : '☀️';
        if (topLabel) topLabel.textContent = isLight ? 'Gelap' : 'Terang';
    }

    function toggleTheme() {
        const body = document.body;
        body.classList.toggle('light-mode');
        const isLight = body.classList.contains('light-mode');
        try {
            localStorage.setItem('admguru-theme', isLight ? 'light' : 'dark');
        } catch (_e) {}
        syncThemeToggleUI();
        if (window.appData && Array.isArray(window.appData.currentRekap) && window.appData.currentRekap.length > 0
            && document.getElementById('pelaksanaan-rekap')?.classList.contains('active')
            && typeof window.renderRekapStatsAndWA === 'function') {
            window.renderRekapStatsAndWA(window.appData.currentRekap);
        }
    }

    const VIEW_HEADER_META = {
        'dashboard': { section: 'Ringkasan', title: 'Dashboard Utama' },
        'perencanaan-cp': { section: 'Perencanaan', title: 'Capaian & Alur Tujuan Pembelajaran' },
        'pelaksanaan-datasiswa': { section: 'Pelaksanaan', title: 'Data Siswa & Kelas' },
        'pelaksanaan-dataguru': { section: 'Pelaksanaan', title: 'Data Guru & Tenaga Kependidikan' },
        'pelaksanaan-kartu': { section: 'Pelaksanaan', title: 'Cetak Kartu Pelajar & Identitas Guru' },
        'pelaksanaan-jurnal': { section: 'Pelaksanaan', title: 'Jurnal Mengajar Harian' },
        'pelaksanaan-cetak-jurnal': { section: 'Pelaksanaan', title: 'Riwayat & Cetak Jurnal' },
        'pelaksanaan-rekap': { section: 'Pelaksanaan', title: 'Presensi & Rekap Kehadiran' },
        'pelaksanaan-g7kaih': { section: 'Pelaksanaan', title: 'Observasi Karakter G7KAIH' },
        'penilaian-buku-nilai': { section: 'Penilaian', title: 'Buku Nilai & Asesmen' },
        'penilaian-rekap-nilai': { section: 'Penilaian', title: 'Rekapitulasi Nilai Rapor' },
        'penilaian-rapor': { section: 'Penilaian', title: 'Rapor & Deskripsi Capaian' },
        'guru-wali': { section: 'Guru Wali', title: 'Administrasi Guru Wali' },
        'analitik-progress': { section: 'Analitik', title: 'Analitik & Progress Belajar' },
        'pengaturan': { section: 'Sistem', title: 'Pengaturan Admin' },
        'portal-siswa': { section: 'Portal', title: 'Portal Nilai Siswa' }
    };

    function syncMobileBottomNav(targetId) {
        const btns = document.querySelectorAll('#mobile-bottom-nav .mobile-nav-btn[data-target]');
        if (!btns || !btns.length) return;
        let matched = false;
        btns.forEach(btn => {
            const isMatch = btn.getAttribute('data-target') === targetId;
            btn.classList.toggle('active', isMatch);
            if (isMatch) matched = true;
        });
        const moreBtn = document.getElementById('mobile-nav-more');
        if (moreBtn) {
            moreBtn.classList.toggle('active', !matched && Boolean(targetId));
        }
        const bar = document.getElementById('mobile-bottom-nav');
        if (bar) bar.classList.remove('nav-hidden');
    }

    function updateTopbarTitle(targetId) {
        const meta = VIEW_HEADER_META[targetId] || VIEW_HEADER_META['dashboard'];
        const bcEl = document.getElementById('topbar-breadcrumb');
        const titleEl = document.getElementById('topbar-page-title');
        const appTitle = (window.appData && window.appData.pengaturan && window.appData.pengaturan['Judul Aplikasi']) || 'Smart Teacher';
        if (bcEl) {
            bcEl.innerHTML = `${escapeHtml(appTitle)} <span class="bc-sep">›</span> ${escapeHtml(meta.section)} <span class="bc-sep">›</span> <span class="bc-active">${escapeHtml(meta.title)}</span>`;
        }
        if (titleEl) {
            titleEl.textContent = meta.title;
        }
        syncMobileBottomNav(targetId);
    }
    window.updateTopbarTitle = updateTopbarTitle;

    // Initialize theme icon on DOM Load
    document.addEventListener('DOMContentLoaded', () => {
        const savedTheme = localStorage.getItem('admguru-theme');
        if (savedTheme === 'dark') {
            document.body.classList.remove('light-mode');
        } else {
            document.body.classList.add('light-mode');
        }
        syncThemeToggleUI();
        if (window.appData && Array.isArray(window.appData.currentRekap) && window.appData.currentRekap.length > 0
            && document.getElementById('pelaksanaan-rekap')?.classList.contains('active')
            && typeof window.renderRekapStatsAndWA === 'function') {
            window.renderRekapStatsAndWA(window.appData.currentRekap);
        }
        updateTopbarTitle('dashboard');
    });

    window.appData = {
        siswa: [],
        kelasList: [],
        pengaturan: {},
        parsedCP: {},
        atp: [],
        siswaPage: 1,
        siswaPerPage: 10,
        g7Page: 1,
        g7PerPage: 10,
        nilaiPage: 1,
        nilaiPerPage: 10,
        rekapNilaiPage: 1,
        rekapNilaiPerPage: 10,
        userPage: 1,
        userPerPage: 10,
        currentTPs: [''],
        currentTPAssessments: [[]],
        currentDetailScores: {}, // { nis: { tpIdx: { 'Paradigma::Tipe': val } } }
        rincianTPPage: 1,
        nilaiData: [], // Stores Buku Nilai from backend
        currentScores: {}, // Temporary map for synced scores { nis: [scores] }
        activeAsesmenTab: 'Formatif',
        konversiConfigs: [],
        konversiNilai: [],
        konversiAudit: [],
        lastKonversiSyncAt: 0,
        academicPeriods: [],
        activePeriod: null,
        viewingPeriod: null
    };

    const GITHUB_JSON_URL = "https://gist.githubusercontent.com/effendismapi-glitch/5efaa44eeb8a40b6fa673986f4c13b54/raw/389dd0b21208e5b8fd307f97141177d64c5ec8f2/data-cp.json";

    document.addEventListener('DOMContentLoaded', () => {
        // 0. LOGIN LOGIC (Guru/Admin & Portal Siswa)
        const loginForm = document.getElementById('login-form');
        const loginWrapper = document.getElementById('login-wrapper');
        const mainApp = document.getElementById('main-app');
        const btnLoginSubmit = document.getElementById('btn-login-submit');
        window.appData.loginMode = 'staff';
        window.appData.studentDirectory = null;

        window.toggleLoginPassword = function () {
            const passInput = document.getElementById('login-password');
            const btn = document.getElementById('btn-toggle-login-pass');
            if (!passInput) return;
            const show = passInput.type === 'password';
            passInput.type = show ? 'text' : 'password';
            if (btn) {
                btn.textContent = show ? '🙈' : '👁️';
                btn.title = show ? 'Sembunyikan Password' : 'Tampilkan Password';
            }
        };

        function populateStudentKelasOptions() {
            const kelasSelect = document.getElementById('login-student-kelas');
            const menuSelect = document.getElementById('login-student-menu');
            const menuGroup = document.getElementById('login-student-menu-group');
            const namaSelect = document.getElementById('login-student-nama');
            const dir = Array.isArray(window.appData.studentDirectory) ? window.appData.studentDirectory : [];
            if (!kelasSelect) return;

            const uniqueKelas = Array.from(new Set(dir.map(s => s.kelas).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'id'));
            kelasSelect.innerHTML = '';
            if (uniqueKelas.length === 0) {
                kelasSelect.innerHTML = '<option value="">Belum ada data siswa</option>';
                kelasSelect.disabled = true;
            } else {
                kelasSelect.innerHTML = '<option value="">-- Pilih Kelas --</option>';
                uniqueKelas.forEach(k => {
                    const opt = document.createElement('option');
                    opt.value = k;
                    opt.textContent = k;
                    kelasSelect.appendChild(opt);
                });
                kelasSelect.disabled = false;
            }

            const hasAnyMenu = dir.some(s => s.menu && s.menu.trim() !== '');
            const hideMenu = document.body.classList.contains('hide-menu-filter') || !hasAnyMenu;
            if (menuGroup) menuGroup.style.display = hideMenu ? 'none' : '';
            const rowWrap = menuGroup ? menuGroup.parentElement : null;
            if (rowWrap) rowWrap.style.gridTemplateColumns = hideMenu ? '1fr' : '';

            if (menuSelect) {
                menuSelect.innerHTML = '<option value="">Semua Menu</option>';
                menuSelect.disabled = true;
            }
            if (namaSelect) {
                namaSelect.innerHTML = '<option value="">Pilih kelas terlebih dahulu...</option>';
                namaSelect.disabled = true;
            }
        }

        function populateStudentMenuOptions() {
            const kelasSelect = document.getElementById('login-student-kelas');
            const menuSelect = document.getElementById('login-student-menu');
            const menuGroup = document.getElementById('login-student-menu-group');
            const dir = Array.isArray(window.appData.studentDirectory) ? window.appData.studentDirectory : [];
            if (!kelasSelect || !menuSelect) return;

            const selectedKelas = kelasSelect.value;
            if (!selectedKelas) {
                menuSelect.innerHTML = '<option value="">Semua Menu</option>';
                menuSelect.disabled = true;
                return;
            }

            const menusForClass = Array.from(new Set(
                dir.filter(s => s.kelas === selectedKelas && s.menu).map(s => s.menu)
            )).sort((a, b) => a.localeCompare(b, 'id'));

            const hideGlobalMenu = document.body.classList.contains('hide-menu-filter');
            const hasAnyMenuInDir = dir.some(s => s.menu && s.menu.trim() !== '');
            if (menuGroup) {
                const showMenuGroup = !hideGlobalMenu && hasAnyMenuInDir;
                menuGroup.style.display = showMenuGroup ? '' : 'none';
                if (menuGroup.parentElement) {
                    menuGroup.parentElement.style.gridTemplateColumns = showMenuGroup ? '' : '1fr';
                }
            }

            menuSelect.innerHTML = '<option value="">Semua Menu</option>';
            menusForClass.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m;
                opt.textContent = m;
                menuSelect.appendChild(opt);
            });
            menuSelect.disabled = menusForClass.length === 0;
        }

        function populateStudentNamaOptions() {
            const kelasSelect = document.getElementById('login-student-kelas');
            const menuSelect = document.getElementById('login-student-menu');
            const namaSelect = document.getElementById('login-student-nama');
            const dir = Array.isArray(window.appData.studentDirectory) ? window.appData.studentDirectory : [];
            if (!kelasSelect || !namaSelect) return;

            const selectedKelas = kelasSelect.value;
            const selectedMenu = (menuSelect && !menuSelect.disabled) ? menuSelect.value : '';

            if (!selectedKelas) {
                namaSelect.innerHTML = '<option value="">Pilih kelas terlebih dahulu...</option>';
                namaSelect.disabled = true;
                return;
            }

            const filtered = dir.filter(s => {
                if (s.kelas !== selectedKelas) return false;
                if (selectedMenu && s.menu !== selectedMenu) return false;
                return true;
            }).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));

            namaSelect.innerHTML = '';
            if (filtered.length === 0) {
                namaSelect.innerHTML = '<option value="">Tidak ada siswa pada filter ini</option>';
                namaSelect.disabled = true;
                return;
            }

            namaSelect.innerHTML = '<option value="">-- Pilih Nama Anda --</option>';
            filtered.forEach(s => {
                const opt = document.createElement('option');
                opt.value = s.nama;
                opt.textContent = (s.menu && !selectedMenu) ? `${s.nama} (${s.menu})` : s.nama;
                namaSelect.appendChild(opt);
            });
            namaSelect.disabled = false;
        }

        function loadStudentLoginDirectory(forceReload = false) {
            if (!forceReload && Array.isArray(window.appData.studentDirectory)) {
                populateStudentKelasOptions();
                return;
            }
            const kelasSelect = document.getElementById('login-student-kelas');
            const menuSelect = document.getElementById('login-student-menu');
            const namaSelect = document.getElementById('login-student-nama');
            if (kelasSelect) {
                kelasSelect.innerHTML = '<option value="">Memuat daftar kelas...</option>';
                kelasSelect.disabled = true;
            }
            if (menuSelect) {
                menuSelect.innerHTML = '<option value="">Semua Menu</option>';
                menuSelect.disabled = true;
            }
            if (namaSelect) {
                namaSelect.innerHTML = '<option value="">Menunggu daftar kelas...</option>';
                namaSelect.disabled = true;
            }

            if (typeof google === 'undefined' || !google.script || !google.script.run) return;
            google.script.run
                .withSuccessHandler(res => {
                    if (res && res.success) {
                        window.appData.studentDirectory = Array.isArray(res.students) ? res.students : [];
                        populateStudentKelasOptions();
                    } else {
                        window.appData.studentDirectory = null;
                        if (kelasSelect) kelasSelect.innerHTML = '<option value="">Tidak dapat memuat daftar</option>';
                        if (res && res.message) {
                            Swal.fire('Info', res.message, 'warning');
                        }
                    }
                })
                .withFailureHandler(() => {
                    window.appData.studentDirectory = null;
                    if (kelasSelect) kelasSelect.innerHTML = '<option value="">Gagal memuat daftar</option>';
                })
                .getStudentLoginDirectory();
        }

        document.getElementById('login-student-kelas')?.addEventListener('change', () => {
            populateStudentMenuOptions();
            populateStudentNamaOptions();
        });
        document.getElementById('login-student-menu')?.addEventListener('change', () => {
            populateStudentNamaOptions();
        });

        window.setLoginMode = function (mode) {
            const normMode = (mode === 'student' || mode === 'kiosk') ? mode : 'staff';
            const isStudent = normMode === 'student';
            const isKiosk = normMode === 'kiosk';
            const isStaff = normMode === 'staff';
            window.appData.loginMode = normMode;

            const tabStaff = document.getElementById('login-tab-staff');
            const tabStudent = document.getElementById('login-tab-student');
            const tabKiosk = document.getElementById('login-tab-kiosk');
            const staffFields = document.getElementById('login-staff-fields');
            const studentFields = document.getElementById('login-student-fields');
            const kioskFields = document.getElementById('login-kiosk-fields');
            const passGroup = document.getElementById('login-password-group');
            const passLabel = document.getElementById('login-password-label');
            const userInput = document.getElementById('login-username');
            const passInput = document.getElementById('login-password');
            const btnSubmit = document.getElementById('btn-login-submit');
            const kelasSelect = document.getElementById('login-student-kelas');
            const namaSelect = document.getElementById('login-student-nama');
            const subText = document.getElementById('login-subtitle-text');

            if (tabStaff) tabStaff.classList.toggle('active', isStaff);
            if (tabStudent) tabStudent.classList.toggle('active', isStudent);
            if (tabKiosk) tabKiosk.classList.toggle('active', isKiosk);

            if (staffFields) staffFields.style.display = isStaff ? '' : 'none';
            if (studentFields) studentFields.style.display = isStudent ? 'flex' : 'none';
            if (kioskFields) kioskFields.style.display = isKiosk ? 'flex' : 'none';
            if (passGroup) passGroup.style.display = isKiosk ? 'none' : '';
            if (btnSubmit) btnSubmit.style.display = isKiosk ? 'none' : '';

            if (userInput) userInput.required = isStaff;
            if (passInput) passInput.required = !isKiosk;
            if (kelasSelect) kelasSelect.required = isStudent;
            if (namaSelect) namaSelect.required = isStudent;
            if (passInput) passInput.value = '';

            if (isStudent) {
                const passMode = String((window.appData.pengaturan && window.appData.pengaturan['Password Login Siswa']) || 'NISN atau NIS').trim();
                const passLabelText = passMode === 'NISN Wajib' ? 'Password (NISN)' : (passMode === 'Gunakan NIS' ? 'Password (NIS)' : 'Password (NISN / NIS)');
                const passPlaceholder = passMode === 'NISN Wajib' ? 'Masukkan NISN Anda' : (passMode === 'Gunakan NIS' ? 'Masukkan NIS Anda' : 'Masukkan NISN atau NIS Anda');
                if (passLabel) passLabel.textContent = passLabelText;
                if (passInput) passInput.placeholder = passPlaceholder;
                if (subText) subText.textContent = 'Jalur Portal Nilai — Scan QR Kartu Pelajar atau pilih manual';
                loadStudentLoginDirectory();
            } else if (isKiosk) {
                const hasPin = Boolean(String((window.appData.pengaturan && window.appData.pengaturan['PIN Pos Absensi QR']) || '').trim());
                const pinGroup = document.getElementById('login-kiosk-pin-group');
                if (pinGroup) pinGroup.style.display = hasPin ? '' : 'none';
                if (subText) subText.textContent = 'Jalur Pos Absensi QR — Scan Kartu Pelajar untuk mencatat Hadir';
            } else {
                if (passLabel) passLabel.textContent = 'Password';
                if (userInput) userInput.placeholder = 'Masukkan username (admin)';
                if (passInput) passInput.placeholder = 'Masukkan password (admin123)';
                if (subText) subText.textContent = 'Silakan masuk ke akun Anda';
            }
        };

        window.launchKioskQrAttendance = function () {
            const p = window.appData.pengaturan || {};
            const kioskRaw = String(p['Absensi QR Kiosk Aktif'] || 'Aktif').trim().toLowerCase();
            const kioskEnabled = !(kioskRaw === 'nonaktif' || kioskRaw === 'false' || kioskRaw === 'tidak' || kioskRaw === '0');
            if (!kioskEnabled) {
                Swal.fire('Akses Ditutup', 'Pos Absensi QR saat ini dinonaktifkan oleh Admin.', 'warning');
                return;
            }
            const expectedPin = String(p['PIN Pos Absensi QR'] || '').trim();
            const enteredPin = String(document.getElementById('login-kiosk-pin')?.value || '').trim();
            if (expectedPin && enteredPin !== expectedPin) {
                Swal.fire('PIN Salah', 'Masukkan PIN Pos Absensi QR yang benar dari Admin.', 'warning');
                return;
            }
            if (typeof window.openQrScannerModal === 'function') {
                window.openQrScannerModal('kiosk-attendance', { kioskPin: enteredPin });
            }
        };

        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const isStudentMode = window.appData.loginMode === 'student';
                const kelasVal = isStudentMode ? (document.getElementById('login-student-kelas')?.value || '').trim() : '';
                const menuEl = document.getElementById('login-student-menu');
                const menuVal = (isStudentMode && menuEl && !menuEl.disabled) ? (menuEl.value || '').trim() : '';
                const user = isStudentMode
                    ? (document.getElementById('login-student-nama')?.value || '').trim()
                    : (document.getElementById('login-username')?.value || '');
                const pass = document.getElementById('login-password').value;

                if (isStudentMode) {
                    const statusRaw = String((window.appData.pengaturan && window.appData.pengaturan['Login Siswa Aktif']) || 'Nonaktif').trim().toLowerCase();
                    const isEnabled = (statusRaw === 'aktif' || statusRaw === 'true' || statusRaw === 'ya' || statusRaw === '1');
                    if (!isEnabled) {
                        Swal.fire('Akses Ditutup', 'Fitur Login Siswa saat ini dinonaktifkan oleh Admin.', 'warning');
                        window.setLoginMode('staff');
                        return;
                    }
                    if (!kelasVal || !user || !String(pass || '').trim()) {
                        Swal.fire('Lengkapi Data', 'Silakan pilih Kelas, Nama Siswa, dan isi NISN/NIS terlebih dahulu.', 'warning');
                        return;
                    }
                }

                const originalText = btnLoginSubmit.innerHTML;
                btnLoginSubmit.innerHTML = '<span class="icon">⏳</span> Memuat...';
                btnLoginSubmit.disabled = true;

                const onSuccessLogin = (res) => {
                    btnLoginSubmit.innerHTML = originalText;
                    btnLoginSubmit.disabled = false;
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Selamat Datang!', text: res.message, timer: 1500, showConfirmButton: false });
                        loginWrapper.classList.add('hidden');

                        window.appData.currentUser = res.user || { nama: user, role: isStudentMode ? 'Siswa' : 'Admin' };
                        applyUserRoleAccess(window.appData.currentUser);

                        if (isStudentMode || String(window.appData.currentUser.role || '').toLowerCase() === 'siswa') {
                            window.appData.studentPortal = res.portalData || null;
                            window.appData.studentCreds = { nama: user, nisn: pass, kelas: kelasVal, menu: menuVal };
                            saveAuthSession({
                                mode: 'student',
                                user: window.appData.currentUser,
                                portalData: window.appData.studentPortal,
                                studentCreds: window.appData.studentCreds
                            });
                            window.renderStudentPortalView();
                        } else {
                            saveAuthSession({
                                mode: 'staff',
                                user: window.appData.currentUser
                            });
                            // Muat data sekolah hanya setelah Admin/Guru berhasil login
                            initApp();
                        }

                        setTimeout(() => {
                            document.body.classList.remove('session-restoring');
                            loginWrapper.style.display = 'none';
                            mainApp.style.display = 'flex';
                        }, 500);
                    } else {
                        Swal.fire({
                            icon: 'error',
                            title: 'Mohon Maaf...',
                            text: (res && res.message) || 'Username atau password yang Anda masukkan sepertinya kurang tepat. Silakan periksa kembali ya.',
                            showClass: { popup: 'animate__animated animate__headShake' },
                            hideClass: { popup: 'animate__animated animate__fadeOutUp' },
                            confirmButtonColor: '#3b82f6',
                            confirmButtonText: '<span style="font-size: 14px;">Coba Lagi</span>'
                        });
                    }
                };

                const onFailureLogin = () => {
                    btnLoginSubmit.innerHTML = originalText;
                    btnLoginSubmit.disabled = false;
                    Swal.fire({ icon: 'error', title: 'Error', text: 'Terjadi kesalahan jaringan.' });
                };

                if (isStudentMode) {
                    google.script.run
                        .withSuccessHandler(onSuccessLogin)
                        .withFailureHandler(onFailureLogin)
                        .verifyStudentLogin(user, pass, kelasVal, menuVal);
                } else {
                    google.script.run
                        .withSuccessHandler(onSuccessLogin)
                        .withFailureHandler(onFailureLogin)
                        .verifyLogin(user, pass);
                }
            });
        }

        const TENDIK_ALLOWED_VIEWS = new Set([
            'dashboard',
            'pelaksanaan-datasiswa',
            'pelaksanaan-dataguru',
            'pelaksanaan-kartu',
            'pelaksanaan-cetak-jurnal',
            'pelaksanaan-rekap',
            'pelaksanaan-g7kaih',
            'analitik-progress'
        ]);

        function isTendikRole(roleStr) {
            const rl = String(roleStr || '').trim().toLowerCase();
            return rl === 'tenaga kependidikan' || rl === 'tendik';
        }

        // Global function untuk kontrol hak akses Admin vs Guru vs Tenaga Kependidikan vs Siswa
        window.applyUserRoleAccess = function (user) {
            if (!user) return;
            document.body.classList.add('is-authenticated');
            const role = String(user.role || 'Guru').trim();
            const roleLower = role.toLowerCase();
            const isAdmin = roleLower === 'admin';
            const isStudent = roleLower === 'siswa';
            const isTendik = isTendikRole(role);

            // 1. Update Topbar Profile
            const avatarEl = document.getElementById('topbar-avatar');
            const nameEl = document.getElementById('topbar-user-name');
            const roleEl = document.getElementById('topbar-user-role');

            if (avatarEl) avatarEl.textContent = (user.nama || user.username || 'U').charAt(0).toUpperCase();
            if (nameEl) nameEl.textContent = user.nama || user.email || user.username || 'Pengguna';
            if (roleEl) {
                roleEl.textContent = isAdmin ? 'Admin' : (isStudent ? 'Siswa' : (isTendik ? 'Tendik' : 'Guru'));
                roleEl.className = isAdmin
                    ? 'badge-role-admin'
                    : (isStudent ? 'badge-role-siswa' : (isTendik ? 'badge-role-tendik' : 'badge-role-guru'));
                if (user.mapel) roleEl.title = `${role} • ${user.mapel}`;
            }

            if (isStudent) {
                document.body.classList.add('student-portal-mode');
                document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
                document.getElementById('portal-siswa')?.classList.add('active');
                return;
            }

            document.body.classList.remove('student-portal-mode');

            // Reset seluruh item navigasi sebelum filter role
            document.querySelectorAll('.sidebar-nav .nav-item[data-target]').forEach(nav => {
                nav.style.display = 'flex';
            });
            ['nav-section-perencanaan', 'nav-section-pelaksanaan', 'nav-section-penilaian', 'nav-section-guru-wali', 'nav-section-analitik', 'nav-section-pengaturan'].forEach(secId => {
                const secEl = document.getElementById(secId);
                if (secEl) secEl.style.display = 'block';
            });
            document.querySelectorAll('#mobile-bottom-nav .mobile-nav-btn[data-target]').forEach(btn => {
                btn.style.display = 'flex';
            });

            // 2. Kontrol visibilitas menu Pengaturan Admin & tombol Atur KKM & akses Tenaga Kependidikan
            const navSectionPengaturan = document.getElementById('nav-section-pengaturan');
            const navItemPengaturan = document.getElementById('nav-item-pengaturan');
            const btnAdminKkm = document.getElementById('btn-admin-atur-kkm');

            if (isAdmin) {
                if (navSectionPengaturan) navSectionPengaturan.style.display = 'block';
                if (navItemPengaturan) navItemPengaturan.style.display = 'flex';
                if (btnAdminKkm) btnAdminKkm.style.display = 'inline-flex';
            } else if (isTendik) {
                document.querySelectorAll('.sidebar-nav .nav-item[data-target]').forEach(nav => {
                    const tgt = nav.getAttribute('data-target');
                    nav.style.display = TENDIK_ALLOWED_VIEWS.has(tgt) ? 'flex' : 'none';
                });
                ['nav-section-perencanaan', 'nav-section-penilaian', 'nav-section-guru-wali', 'nav-section-pengaturan'].forEach(secId => {
                    const secEl = document.getElementById(secId);
                    if (secEl) secEl.style.display = 'none';
                });
                document.querySelectorAll('#mobile-bottom-nav .mobile-nav-btn[data-target]').forEach(btn => {
                    const tgt = btn.getAttribute('data-target');
                    btn.style.display = TENDIK_ALLOWED_VIEWS.has(tgt) ? 'flex' : 'none';
                });
                if (btnAdminKkm) btnAdminKkm.style.display = 'none';
            } else {
                // Guru: Sembunyikan seluruh fitur/menu Pengaturan Admin & Atur KKM
                if (navSectionPengaturan) navSectionPengaturan.style.display = 'none';
                if (navItemPengaturan) navItemPengaturan.style.display = 'none';
                if (btnAdminKkm) btnAdminKkm.style.display = 'none';
            }

            const activeView = document.querySelector('.view-section.active');
            const blockedForTendik = isTendik && activeView && !TENDIK_ALLOWED_VIEWS.has(activeView.id);
            if (!activeView || activeView.id === 'portal-siswa' || (!isAdmin && activeView.id === 'pengaturan') || blockedForTendik) {
                document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
                document.getElementById('dashboard')?.classList.add('active');
                document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
                document.querySelector('.nav-item[data-target="dashboard"]')?.classList.add('active');
                updateTopbarTitle('dashboard');
            }
        };

        function performClientLogout() {
            const lw = document.getElementById('login-wrapper');
            const ma = document.getElementById('main-app');
            clearSavedAuthSession();
            document.body.classList.remove('is-authenticated');
            if (lw && ma) {
                document.body.classList.remove('student-portal-mode');
                ma.style.display = 'none';
                lw.style.display = 'flex';
                lw.classList.remove('hidden');

                const userInput = document.getElementById('login-username');
                const passInput = document.getElementById('login-password');
                const toggleBtn = document.getElementById('btn-toggle-login-pass');
                const kelasSelect = document.getElementById('login-student-kelas');
                const menuSelect = document.getElementById('login-student-menu');
                const namaSelect = document.getElementById('login-student-nama');
                if (userInput) userInput.value = '';
                if (passInput) {
                    passInput.value = '';
                    passInput.type = 'password';
                }
                if (toggleBtn) {
                    toggleBtn.textContent = '👁️';
                    toggleBtn.title = 'Tampilkan Password';
                }
                if (kelasSelect) kelasSelect.value = '';
                if (menuSelect) menuSelect.value = '';
                if (namaSelect) namaSelect.value = '';

                window.appData.currentUser = null;
                window.appData.studentPortal = null;
                window.appData.studentCreds = null;
                window.appData.studentDirectory = null;
                window.appData.siswa = [];
                window.appData.nilaiData = [];
                window.appData.currentScores = {};
                window.appData.narasiCache = {};

                if (window.appData.loginMode === 'student') {
                    window.setLoginMode('student');
                }
            }
        }

        // Global logout function
        window.logout = function () {
            Swal.fire({
                title: 'Konfirmasi',
                text: "Apakah Anda yakin ingin keluar?",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#ef4444',
                cancelButtonColor: '#6b7280',
                confirmButtonText: 'Ya, Keluar!',
                cancelButtonText: 'Batal'
            }).then((result) => {
                if (result.isConfirmed) {
                    performClientLogout();
                }
            });
        };

        // 1. LOGIKA NAVIGASI SIDEBAR (SPA)
        const navItems = document.querySelectorAll('.nav-item');
        const viewSections = document.querySelectorAll('.view-section');

        // Mobile Sidebar Logic
        const sidebar = document.getElementById('sidebar');
        const hamburgerBtn = document.getElementById('hamburger-btn');
        const sidebarOverlay = document.getElementById('sidebar-overlay');

        function toggleSidebar() {
            if (sidebar) sidebar.classList.toggle('open');
            if (sidebarOverlay) sidebarOverlay.classList.toggle('active');
        }

        if (hamburgerBtn) hamburgerBtn.addEventListener('click', toggleSidebar);
        if (sidebarOverlay) sidebarOverlay.addEventListener('click', toggleSidebar);

        // Mobile Bottom Navigation & Autohide-on-Scroll Logic
        const mobileNavMore = document.getElementById('mobile-nav-more');
        if (mobileNavMore) {
            mobileNavMore.addEventListener('click', () => {
                toggleSidebar();
            });
        }
        document.querySelectorAll('#mobile-bottom-nav .mobile-nav-btn[data-target]').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.getAttribute('data-target');
                const matchedNav = document.querySelector(`.sidebar .nav-item[data-target="${targetId}"]`);
                if (matchedNav) matchedNav.click();
            });
        });

        (function initMobileBottomNavAutoHide() {
            const contentArea = document.getElementById('content-area');
            const bottomBar = document.getElementById('mobile-bottom-nav');
            if (!contentArea || !bottomBar) return;

            let lastScrollTop = 0;
            function handleScroll(currentTop) {
                if (window.innerWidth > 768) {
                    bottomBar.classList.remove('nav-hidden');
                    lastScrollTop = currentTop;
                    return;
                }
                if (sidebar && sidebar.classList.contains('open')) {
                    bottomBar.classList.remove('nav-hidden');
                    lastScrollTop = currentTop;
                    return;
                }
                const delta = currentTop - lastScrollTop;
                if (currentTop <= 20) {
                    bottomBar.classList.remove('nav-hidden');
                    lastScrollTop = currentTop;
                } else if (delta > 8 && currentTop > 44) {
                    bottomBar.classList.add('nav-hidden');
                    lastScrollTop = currentTop;
                } else if (delta < -6) {
                    bottomBar.classList.remove('nav-hidden');
                    lastScrollTop = currentTop;
                }
            }

            contentArea.addEventListener('scroll', () => {
                handleScroll(contentArea.scrollTop || 0);
            }, { passive: true });
            window.addEventListener('scroll', () => {
                handleScroll(window.scrollY || document.documentElement.scrollTop || 0);
            }, { passive: true });
        })();

        navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                const targetId = item.getAttribute('data-target');
                if (!targetId) return;

                e.preventDefault();

                // Proteksi akses menu Pengaturan hanya untuk Admin & pembatasan Tenaga Kependidikan
                const currentUser = window.appData.currentUser;
                const curRoleLower = String(currentUser?.role || '').trim().toLowerCase();
                if (targetId === 'pengaturan' && curRoleLower !== 'admin') {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Akses Terbatas',
                        text: 'Halaman Pengaturan Admin hanya dapat diakses oleh akun Administrator.'
                    });
                    return;
                }
                if (isTendikRole(curRoleLower) && !TENDIK_ALLOWED_VIEWS.has(targetId)) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Akses Terbatas',
                        text: 'Menu pembelajaran/penilaian ini khusus untuk akun Guru & Administrator.'
                    });
                    return;
                }

                if (window.innerWidth <= 900 && sidebar && sidebar.classList.contains('open')) {
                    toggleSidebar();
                }

                navItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');

                viewSections.forEach(section => {
                    section.classList.remove('active');
                });

                const targetSection = document.getElementById(targetId);
                if (targetSection) {
                    targetSection.classList.add('active');
                    saveActiveView(targetId);
                    updateTopbarTitle(targetId);

                    if (targetId === 'analitik-progress') {
                        if (typeof initAnalitikFilters === 'function') {
                            initAnalitikFilters();
                        }
                        if (typeof window.refreshNilaiSilently === 'function') {
                            window.refreshNilaiSilently();
                        }
                    } else if (targetId === 'penilaian-buku-nilai') {
                        if (typeof window.syncBukuNilaiUI === 'function' && !window.appData.bukuNilaiDirty) {
                            window.syncBukuNilaiUI();
                        }
                        if (typeof window.refreshNilaiSilently === 'function') {
                            window.refreshNilaiSilently();
                        }
                    } else if (targetId === 'penilaian-rekap-nilai') {
                        if (typeof renderRekapNilaiTable === 'function') {
                            renderRekapNilaiTable();
                        }
                        if (typeof window.refreshNilaiSilently === 'function') {
                            window.refreshNilaiSilently({ includeNarasi: true });
                        }
                    } else if (targetId === 'penilaian-rapor') {
                        if (window.appData.activeRaporTab === 'cetak' && typeof window.switchRaporTab === 'function') {
                            window.switchRaporTab('cetak');
                        } else if (typeof window.renderRaporTable === 'function') {
                            window.renderRaporTable();
                        }
                        if (typeof window.refreshNilaiSilently === 'function') {
                            window.refreshNilaiSilently({ includeNarasi: true });
                        }
                    } else if (targetId === 'pelaksanaan-rekap') {
                        if (typeof window.switchPresensiTab === 'function') {
                            window.switchPresensiTab(window.appData.activePresensiTab || 'harian');
                        }
                    } else if (targetId === 'pelaksanaan-dataguru') {
                        if (typeof window.initDataGuruView === 'function') {
                            window.initDataGuruView();
                        }
                    } else if (targetId === 'pelaksanaan-kartu') {
                        if (typeof window.initKartuPelajarView === 'function') {
                            window.initKartuPelajarView();
                        }
                    } else if (targetId === 'guru-wali') {
                        if (typeof initGuruWaliView === 'function') {
                            initGuruWaliView();
                        }
                    } else if (targetId === 'pengaturan') {
                        if (typeof loadUserData === 'function') {
                            loadUserData();
                        }
                    }
                } else {
                    console.warn(`View section dengan ID '${targetId}' belum dibuat.`);
                }
            });
        });

        function runStudentAuthRpc(creds, periodOpt, onOk, onErr) {
            if (!creds || typeof google === 'undefined' || !google.script || !google.script.run) return;
            const runner = google.script.run
                .withSuccessHandler(onOk)
                .withFailureHandler(onErr || (() => {}));
            if (creds.qrPayload) {
                runner.verifyStudentQrLogin(creds.qrPayload, periodOpt || null);
            } else {
                runner.verifyStudentLogin(creds.nama, creds.nisn, creds.kelas || '', creds.menu || '', periodOpt || null);
            }
        }
        window.runStudentAuthRpc = runStudentAuthRpc;

        // 1B. RESTORE SESSION SAAT HALAMAN DI-REFRESH
        (function restoreSessionOnReload() {
            const sess = readSavedAuthSession();
            if (!sess || !loginWrapper || !mainApp) {
                clearSavedAuthSession();
                return;
            }

            window.appData.currentUser = sess.user;
            loginWrapper.classList.add('hidden');
            loginWrapper.style.display = 'none';
            mainApp.style.display = 'flex';
            document.body.classList.remove('session-restoring');

            applyUserRoleAccess(sess.user);

            const isStudentSess = sess.mode === 'student' || String(sess.user.role || '').toLowerCase() === 'siswa';
            if (isStudentSess) {
                window.appData.studentPortal = sess.portalData || null;
                window.appData.studentCreds = sess.studentCreds || null;
                if (window.appData.studentPortal) {
                    window.renderStudentPortalView();
                }
                if (typeof google !== 'undefined' && google.script && sess.studentCreds && (sess.studentCreds.qrPayload || (sess.studentCreds.nama && sess.studentCreds.nisn))) {
                    runStudentAuthRpc(
                        sess.studentCreds,
                        null,
                        res => {
                            if (res && res.success) {
                                window.appData.currentUser = res.user;
                                window.appData.studentPortal = res.portalData;
                                saveAuthSession({
                                    mode: 'student',
                                    user: res.user,
                                    portalData: res.portalData,
                                    studentCreds: sess.studentCreds
                                });
                                window.renderStudentPortalView();
                            } else if (res && res.success === false) {
                                performClientLogout();
                                if (res.message) Swal.fire('Sesi Berakhir', res.message, 'info');
                            }
                        },
                        () => {}
                    );
                }
            } else {
                const savedView = readSavedActiveView();
                const isAdmin = String(sess.user.role || '').toLowerCase() === 'admin';
                if (savedView && savedView !== 'portal-siswa' && (savedView !== 'pengaturan' || isAdmin)) {
                    const savedSection = document.getElementById(savedView);
                    const savedNav = document.querySelector(`.nav-item[data-target="${savedView}"]`);
                    if (savedSection && savedNav) {
                        navItems.forEach(nav => nav.classList.remove('active'));
                        savedNav.classList.add('active');
                        viewSections.forEach(sec => sec.classList.remove('active'));
                        savedSection.classList.add('active');
                        updateTopbarTitle(savedView);
                        if (savedView === 'guru-wali' && typeof initGuruWaliView === 'function') {
                            initGuruWaliView();
                        } else if (savedView === 'pelaksanaan-kartu' && typeof window.initKartuPelajarView === 'function') {
                            setTimeout(() => window.initKartuPelajarView(), 120);
                        } else if (savedView === 'pengaturan' && typeof loadUserData === 'function') {
                            loadUserData();
                        } else if (savedView === 'analitik-progress' && typeof initAnalitikFilters === 'function') {
                            setTimeout(() => initAnalitikFilters(), 250);
                        }
                    }
                }
                Promise.resolve().then(() => initApp());
            }
        })();

        // Pagination Event Listeners
        const btnPrev = document.getElementById('datasiswa-prev');
        const btnNext = document.getElementById('datasiswa-next');

        if (btnPrev) {
            btnPrev.addEventListener('click', () => {
                if (window.appData.siswaPage > 1) {
                    window.appData.siswaPage--;
                    renderDataSiswa(document.getElementById('datasiswa-kelas').value);
                }
            });
        }

        if (btnNext) {
            btnNext.addEventListener('click', () => {
                window.appData.siswaPage++;
                renderDataSiswa(document.getElementById('datasiswa-kelas').value);
            });
        }

        const g7BtnPrev = document.getElementById('g7-prev');
        const g7BtnNext = document.getElementById('g7-next');

        if (g7BtnPrev) {
            g7BtnPrev.addEventListener('click', () => {
                if (window.appData.g7Page > 1) {
                    window.appData.g7Page--;
                    renderG7Students(document.getElementById('g7-kelas').value);
                }
            });
        }

        if (g7BtnNext) {
            g7BtnNext.addEventListener('click', () => {
                window.appData.g7Page++;
                renderG7Students(document.getElementById('g7-kelas').value);
            });
        }

        const importSiswaFileInput = document.getElementById('importSiswaFile');
        if (importSiswaFileInput) {
            importSiswaFileInput.addEventListener('change', function (e) {
                const file = e.target.files[0];
                if (!file) return;

                Swal.fire({
                    title: 'Memproses...',
                    text: 'Sedang membaca file Excel...',
                    allowOutsideClick: false,
                    didOpen: () => {
                        Swal.showLoading();
                    }
                });

                const reader = new FileReader();
                reader.onload = function (evt) {
                    try {
                        const data = evt.target.result;
                        const workbook = XLSX.read(data, { type: 'binary' });
                        const firstSheetName = workbook.SheetNames[0];
                        const worksheet = workbook.Sheets[firstSheetName];
                        const json = XLSX.utils.sheet_to_json(worksheet);

                        // Sesuaikan key dengan kebutuhan server
                        const dataArray = json.map(row => ({
                            kelas: row['Kelas'] || row['kelas'] || '',
                            nis: row['NIS'] || row['nis'] || '',
                            nama: row['Nama Siswa'] || row['Nama Santri'] || row['Nama'] || row['nama'] || '',
                            jk: row['Jenis Kelamin'] || row['JK'] || row['L/P'] || '',
                            menu: row['Menu'] || row['menu'] || '',
                            prestasi: row['Prestasi'] || row['Prestasi Santri'] || row['Prestasi Siswa'] || row['prestasi'] || '',
                            nisn: row['NISN'] || row['nisn'] || ''
                        })).filter(s => s.kelas && s.nama);

                        if (dataArray.length === 0) {
                            Swal.fire('Gagal', 'Format file tidak sesuai atau data kosong. Pastikan ada kolom Kelas, NIS, Nama Siswa, Jenis Kelamin, Menu.', 'error');
                            importSiswaFileInput.value = '';
                            return;
                        }

                        if (typeof google !== 'undefined' && google.script) {
                            google.script.run
                                .withSuccessHandler(res => {
                                    if (res.success) {
                                        Swal.fire('Berhasil', res.message, 'success');
                                        initApp();
                                    } else {
                                        Swal.fire('Gagal', res.message, 'error');
                                    }
                                    importSiswaFileInput.value = '';
                                })
                                .withFailureHandler(err => {
                                    Swal.fire('Gagal', err.message, 'error');
                                    importSiswaFileInput.value = '';
                                })
                                .importSiswaBulk(dataArray);
                        } else {
                            // Local test
                            Swal.fire('Mode Dev', `Berhasil membaca ${dataArray.length} baris (mock).`, 'info');
                            importSiswaFileInput.value = '';
                        }
                    } catch (error) {
                        Swal.fire('Error', 'Terjadi kesalahan saat membaca file: ' + error.message, 'error');
                        importSiswaFileInput.value = '';
                    }
                };
                reader.readAsBinaryString(file);
            });
        }

        // Event Listener untuk Jurnal Mengajar
        const btnSimpanJurnal = document.getElementById('btn-simpan-jurnal');
        if (btnSimpanJurnal) {
            btnSimpanJurnal.addEventListener('click', () => {
                if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Jurnal')) return;
                const formJurnal = document.getElementById('form-jurnal');
                if (!formJurnal.checkValidity()) {
                    formJurnal.reportValidity();
                    return;
                }

                const tanggal = document.getElementById('jurnal-tanggal').value;
                const kelas = document.getElementById('jurnal-kelas').value;
                const selectedJurnalMenu = (document.getElementById('jurnal-menu')?.value || '').trim();
                const jam = document.getElementById('jurnal-jam').value;
                const materi = document.getElementById('jurnal-materi').value;

                let jurnalKelasLabel = kelas;
                if (isAggregateKelasSelection(kelas)) {
                    const lvlOnly = String(kelas || '').replace(/^Semua Kelas\s*/i, '').trim() || 'Semua Kelas';
                    jurnalKelasLabel = selectedJurnalMenu ? `${lvlOnly} (Menu ${selectedJurnalMenu})` : kelas;
                } else if (selectedJurnalMenu) {
                    jurnalKelasLabel = `${kelas} (Menu ${selectedJurnalMenu})`;
                }

                const jurnalData = {
                    tanggal,
                    kelas: jurnalKelasLabel,
                    jam,
                    materi,
                    period: typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null
                };

                Swal.fire({
                    title: 'Menyimpan Jurnal...',
                    allowOutsideClick: false,
                    didOpen: () => { Swal.showLoading(); }
                });

                if (typeof google !== 'undefined' && google.script) {
                    google.script.run
                        .withSuccessHandler(res => {
                            if (res.success) {
                                Swal.fire('Berhasil!', res.message || 'Jurnal Mengajar berhasil disimpan.', 'success');
                                formJurnal.reset();
                                const tglEl = document.getElementById('jurnal-tanggal');
                                if (tglEl) tglEl.value = getLocalYmdDate();
                            } else {
                                Swal.fire('Gagal', res.message, 'error');
                            }
                        })
                        .withFailureHandler(err => {
                            Swal.fire('Error', err.message, 'error');
                        })
                        .simpanJurnal(jurnalData, []);
                } else {
                    console.log('Jurnal Data:', jurnalData);
                    setTimeout(() => {
                        Swal.fire('Mode Lokal', 'Jurnal Mengajar berhasil disimulasikan.', 'success');
                        formJurnal.reset();
                        const tglEl = document.getElementById('jurnal-tanggal');
                        if (tglEl) tglEl.value = getLocalYmdDate();
                    }, 500);
                }
            });
        }

        // 1C. MANAJEMEN PERIODE AKADEMIK (TAHUN PELAJARAN & SEMESTER BERKELANJUTAN)
        const WALI_PERIODIC_SHEETS = [
            'Wali_Jurnal_Kelompok',
            'Wali_Jurnal_Individu',
            'Wali_Catatan_Perkembangan',
            'Wali_Rekap_Kehadiran',
            'Wali_Instrumen_Evaluasi'
        ];

        function normPeriodTpKey(val) {
            return String(val || '').replace(/\s*[\/–-]\s*/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
        }
        function normPeriodSemKey(val) {
            const s = String(val || '').replace(/\s+/g, ' ').trim().toLowerCase();
            if (s.includes('ganjil') || s === '1') return 'ganjil';
            if (s.includes('genap') || s === '2') return 'genap';
            return s;
        }
        function formatSemesterLabel(val) {
            const k = normPeriodSemKey(val);
            if (k === 'ganjil') return '1 / Ganjil';
            if (k === 'genap') return '2 / Genap';
            return String(val || '').trim() || '1 / Ganjil';
        }
        function makePeriodKey(tp, sem) {
            return `${normPeriodTpKey(tp)}__${normPeriodSemKey(sem)}`;
        }

        window.getViewingPeriodPayload = function () {
            const vp = window.appData.viewingPeriod;
            if (vp && vp.tahunPelajaran && vp.semester) {
                return { tahunPelajaran: vp.tahunPelajaran, semester: vp.semester };
            }
            const p = window.appData.pengaturan || {};
            return {
                tahunPelajaran: String(p['Tahun Pelajaran'] || '2026-2027').trim(),
                semester: formatSemesterLabel(p['Semester'] || '1 / Ganjil')
            };
        };

        window.getEffectiveMetaPeriod = function () {
            const vp = window.appData.viewingPeriod;
            const p = window.appData.pengaturan || {};
            if (vp && vp.tahunPelajaran && vp.semester) {
                return { tahunPelajaran: vp.tahunPelajaran, semester: vp.semester };
            }
            return {
                tahunPelajaran: p['Tahun Pelajaran'] || '2026-2027',
                semester: p['Semester'] || '1 / Ganjil'
            };
        };

        window.isViewingReadOnlyArchive = function () {
            const vp = window.appData.viewingPeriod;
            return Boolean(vp && (!vp.isActive || vp.isLocked));
        };

        window.guardArchiveWriteAction = function (actionLabel) {
            if (!window.isViewingReadOnlyArchive()) return false;
            const vp = window.appData.viewingPeriod || {};
            const act = window.appData.activePeriod || {};
            Swal.fire({
                icon: 'warning',
                title: 'Mode Arsip (Read-Only)',
                html: `Anda sedang melihat arsip periode <b>${escapeHtml(vp.tahunPelajaran || '-')} (${escapeHtml(vp.semester || '-')})</b>.<br><br>Data arsip tidak dapat diubah${actionLabel ? ' (' + escapeHtml(actionLabel) + ')' : ''}. Kembalikan pemilih periode di bagian atas ke <b>${escapeHtml(act.tahunPelajaran || '')} • ${escapeHtml(act.semester || '')}</b> untuk menyimpan perubahan.`,
                showCancelButton: true,
                confirmButtonText: '↩️ Kembali ke Periode Aktif',
                cancelButtonText: 'Tetap Lihat Arsip'
            }).then(res => {
                if (res.isConfirmed) window.switchToActivePeriod();
            });
            return true;
        };

        function renderTopbarPeriodSwitcher() {
            const sel = document.getElementById('topbar-period-select');
            const badge = document.getElementById('topbar-period-badge');
            const periods = window.appData.academicPeriods || [];
            const vp = window.appData.viewingPeriod || window.appData.activePeriod;
            if (!sel) return;

            if (periods.length === 0) {
                const eff = window.getEffectiveMetaPeriod();
                const key = makePeriodKey(eff.tahunPelajaran, eff.semester);
                sel.innerHTML = `<option value="${escapeHtml(key)}">${escapeHtml(eff.tahunPelajaran)} • ${escapeHtml(eff.semester)}</option>`;
                if (badge) {
                    badge.className = 'period-status-badge period-status-active';
                    badge.textContent = 'AKTIF';
                }
                return;
            }

            const curKey = vp ? makePeriodKey(vp.tahunPelajaran, vp.semester) : '';
            sel.innerHTML = periods.map(pr => {
                const k = makePeriodKey(pr.tahunPelajaran, pr.semester);
                const label = `${pr.tahunPelajaran} • ${pr.semester}${pr.isActive ? ' (Aktif)' : ' [Arsip]'}`;
                return `<option value="${escapeHtml(k)}">${escapeHtml(label)}</option>`;
            }).join('');

            if (curKey && Array.from(sel.options).some(o => o.value === curKey)) {
                sel.value = curKey;
            }

            if (badge) {
                const isRo = window.isViewingReadOnlyArchive();
                badge.className = `period-status-badge ${isRo ? 'period-status-archive' : 'period-status-active'}`;
                badge.textContent = isRo ? 'ARSIP' : 'AKTIF';
            }
        }

        function renderArchiveBannerUI() {
            const banner = document.getElementById('archive-period-banner');
            if (!banner) return;
            const isRo = window.isViewingReadOnlyArchive();
            if (!isRo) {
                banner.style.display = 'none';
                return;
            }
            const vp = window.appData.viewingPeriod || {};
            const titleEl = document.getElementById('archive-banner-title');
            const descEl = document.getElementById('archive-banner-desc');
            if (titleEl) titleEl.textContent = `Mode Lihat Arsip: ${vp.tahunPelajaran || '-'} • ${vp.semester || '-'}`;
            if (descEl) descEl.textContent = 'Anda sedang meninjau data periode sebelumnya (Read-Only). Perubahan data dinonaktifkan untuk melindungi arsip.';
            banner.style.display = 'flex';
        }

        function renderPeriodeManagementTable() {
            const summaryEl = document.getElementById('setting-active-period-summary');
            const tbody = document.getElementById('periode-list-tbody');
            const periods = window.appData.academicPeriods || [];
            const act = window.appData.activePeriod || window.getEffectiveMetaPeriod();

            if (summaryEl) {
                summaryEl.innerHTML = `Periode Aktif Saat Ini: <strong style="color:var(--primary-color);">${escapeHtml(act.tahunPelajaran || '-')} &bull; ${escapeHtml(act.semester || '-')}</strong>`;
            }
            if (!tbody) return;

            if (periods.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:16px; color:var(--text-muted);">Belum ada riwayat periode di Spreadsheet (akan otomatis dibuat saat ganti semester/tahun).</td></tr>';
                return;
            }

            tbody.innerHTML = periods.map(pr => {
                const statusBadge = pr.isActive
                    ? '<span class="period-status-badge period-status-active">AKTIF</span>'
                    : (pr.status === 'TERBUKA'
                        ? '<span class="period-status-badge" style="background:rgba(59,130,246,0.16); color:#3b82f6; border:1px solid rgba(59,130,246,0.4);">TERBUKA</span>'
                        : '<span class="period-status-badge period-status-archive">TERKUNCI</span>');
                const backupCell = pr.backupUrl
                    ? `<a href="${escapeHtml(pr.backupUrl)}" target="_blank" rel="noopener" style="color:var(--primary-color); font-weight:600;">📄 Buka Arsip Drive</a>`
                    : '<span style="color:var(--text-muted);">-</span>';
                const viewKey = escapeHtml(makePeriodKey(pr.tahunPelajaran, pr.semester));
                const lockBtn = !pr.isActive
                    ? `<button type="button" class="btn-secondary" style="padding:3px 8px; font-size:11px;" onclick="handlePeriodeLockAction('${escapeHtml(pr.periodeId)}', ${pr.status === 'TERKUNCI' ? 'false' : 'true'}, false)">${pr.status === 'TERKUNCI' ? '🔓 Buka' : '🔒 Kunci'}</button>
                       <button type="button" class="btn-secondary" style="padding:3px 8px; font-size:11px;" onclick="handlePeriodeLockAction('${escapeHtml(pr.periodeId)}', false, true)">✓ Jadikan Aktif</button>`
                    : '';
                return `
                    <tr>
                        <td style="font-weight:600;">${escapeHtml(pr.tahunPelajaran)}</td>
                        <td>${escapeHtml(pr.semester)}</td>
                        <td style="text-align:center;">${statusBadge}</td>
                        <td>${backupCell}</td>
                        <td style="text-align:center;">
                            <div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
                                <button type="button" class="btn-secondary" style="padding:3px 8px; font-size:11px;" onclick="handleTopbarPeriodChange('${viewKey}')">👁️ Lihat</button>
                                ${lockBtn}
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        const BOOTSTRAP_CACHE_KEY = 'admguru-bootstrap-cache-v1';

        function buildBootstrapPeriodKey(res) {
            if (!res) return '';
            const act = res.activePeriod || {};
            const tp = act.tahunPelajaran || (res.pengaturan && res.pengaturan['Tahun Pelajaran']) || '';
            const sem = act.semester || (res.pengaturan && res.pengaturan['Semester']) || '';
            return (tp || sem) ? makePeriodKey(tp, sem) : '';
        }

        function saveBootstrapCache(res, overridePeriodKey) {
            if (!res || !res.success || typeof localStorage === 'undefined') return;
            const periodKey = overridePeriodKey || buildBootstrapPeriodKey(res);
            try {
                localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify({
                    cachedAt: Date.now(),
                    periodKey: periodKey,
                    data: res
                }));
            } catch (e) {
                try {
                    const slimData = Object.assign({}, res, { analitik: null, narasi: [] });
                    localStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify({
                        cachedAt: Date.now(),
                        periodKey: periodKey,
                        data: slimData
                    }));
                } catch (_err) { /* abaikan jika kuota localStorage penuh */ }
            }
        }

        function loadBootstrapCache(expectedPeriodKey) {
            if (typeof localStorage === 'undefined') return null;
            try {
                const raw = localStorage.getItem(BOOTSTRAP_CACHE_KEY);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                if (!parsed || !parsed.data || !parsed.data.success) return null;
                if (expectedPeriodKey && parsed.periodKey && parsed.periodKey !== expectedPeriodKey) {
                    return null;
                }
                return parsed.data;
            } catch (_e) {
                return null;
            }
        }

        function applyBootstrapPayload(res, opts) {
            if (!res || !res.success) return false;
            const options = opts || {};
            const preserveViewing = Boolean(options.preserveViewing);

            if (res.pengaturan && typeof res.pengaturan === 'object') {
                window.appData.pengaturan = res.pengaturan;
                applyPengaturan(res.pengaturan);
            }

            if (Array.isArray(res.periods) && res.periods.length > 0) {
                const list = res.periods;
                window.appData.academicPeriods = list;
                const actObj = list.find(p => p.isActive) || {
                    periodeId: res.activePeriod?.periodeId || '',
                    tahunPelajaran: res.activePeriod?.tahunPelajaran || '2026-2027',
                    semester: res.activePeriod?.semester || '1 / Ganjil',
                    status: 'AKTIF',
                    isActive: true,
                    isLocked: false
                };
                window.appData.activePeriod = actObj;
                const curVP = window.appData.viewingPeriod;
                if (preserveViewing && curVP) {
                    const matched = list.find(p => makePeriodKey(p.tahunPelajaran, p.semester) === makePeriodKey(curVP.tahunPelajaran, curVP.semester));
                    window.appData.viewingPeriod = matched || actObj;
                } else {
                    window.appData.viewingPeriod = actObj;
                }
            } else if ((window.appData.academicPeriods || []).length === 0) {
                const eff = res.activePeriod && res.activePeriod.tahunPelajaran ? res.activePeriod : window.getEffectiveMetaPeriod();
                const obj = {
                    periodeId: eff.periodeId || makePeriodKey(eff.tahunPelajaran, eff.semester),
                    tahunPelajaran: eff.tahunPelajaran,
                    semester: eff.semester,
                    status: 'AKTIF',
                    isActive: true,
                    isLocked: false
                };
                window.appData.academicPeriods = [obj];
                window.appData.activePeriod = obj;
                if (!preserveViewing || !window.appData.viewingPeriod) window.appData.viewingPeriod = obj;
            }
            renderTopbarPeriodSwitcher();
            renderArchiveBannerUI();
            renderPeriodeManagementTable();

            if (Array.isArray(res.siswaRaw) && res.siswaRaw.length > 1) {
                parseDataSiswa(res.siswaRaw);
            }

            if (Array.isArray(res.atpRaw)) {
                window.appData.atp = parseDataATP(res.atpRaw);
                if (typeof populateAtpMapelAndFaseSelects === 'function') populateAtpMapelAndFaseSelects();
                if (typeof renderGridATP === 'function') renderGridATP();
                if (typeof renderTPManager === 'function') renderTPManager();
            }

            if (res.nilaiData !== undefined) {
                const parsedNilai = parseNilaiResponse(res.nilaiData);
                window.appData.nilaiData = parsedNilai;
                if (typeof buildNilaiSignature === 'function') {
                    window.appData.lastNilaiSignature = buildNilaiSignature(parsedNilai);
                }
                window.appData.lastNilaiSyncAt = Date.now();
            }

            if (res.narasi !== undefined) {
                const narasiArr = Array.isArray(res.narasi)
                    ? res.narasi
                    : (res.narasi && Array.isArray(res.narasi.data) ? res.narasi.data : []);
                window.appData.narasiCache = {};
                narasiArr.forEach(item => {
                    if (item && item.nis !== undefined) {
                        window.appData.narasiCache[item.nis] = item;
                    }
                });
            }

            if (res.konversi && typeof res.konversi === 'object') {
                window.appData.konversiConfigs = Array.isArray(res.konversi.configs) ? res.konversi.configs : [];
                window.appData.konversiNilai = Array.isArray(res.konversi.nilai) ? res.konversi.nilai : [];
                window.appData.konversiAudit = Array.isArray(res.konversi.audit) ? res.konversi.audit : [];
                window.appData.lastKonversiSyncAt = Date.now();
                if (document.getElementById('modalKonversiParalel')?.classList.contains('active')) {
                    if (typeof renderKonversiDatabaseTable === 'function') renderKonversiDatabaseTable();
                    if (typeof renderKonversiAuditTable === 'function') renderKonversiAuditTable();
                }
            }

            if (res.analitik && typeof res.analitik === 'object') {
                window.analitikDataCache = res.analitik.data && !res.analitik.nilai ? res.analitik.data : res.analitik;
            }

            if (typeof refreshActiveNilaiViews === 'function') {
                refreshActiveNilaiViews({ forceBukuNilaiSync: !options.fromCache });
            }
            if (typeof updateDashboardStats === 'function') updateDashboardStats();
            return true;
        }

        function reloadAllPeriodData() {
            window.appData.narasiCache = {};
            window.appData.konversiConfigs = [];
            window.appData.konversiNilai = [];
            window.appData.konversiAudit = [];
            if (window.appData.guruWali && window.appData.guruWali.cache) {
                WALI_PERIODIC_SHEETS.forEach(sh => {
                    window.appData.guruWali.cache[sh] = [];
                });
            }

            const runFallbackReload = () => {
                if (typeof window.refreshNilaiSilently === 'function') {
                    window.refreshNilaiSilently({ force: true, includeNarasi: true, forceBukuNilaiSync: true });
                }
                if (typeof window.loadKonversiDataFromServer === 'function') {
                    window.loadKonversiDataFromServer(false, true);
                }
                if (typeof window.fetchDataAnalitik === 'function') {
                    window.fetchDataAnalitik(true);
                }
            };

            if (typeof google !== 'undefined' && google.script && google.script.run) {
                const payload = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
                google.script.run
                    .withSuccessHandler(res => {
                        if (res && res.success) {
                            applyBootstrapPayload(res, { fromCache: false, preserveViewing: true });
                        } else {
                            runFallbackReload();
                        }
                    })
                    .withFailureHandler(() => {
                        runFallbackReload();
                    })
                    .getBootstrapData(payload);
            } else {
                runFallbackReload();
            }

            if (document.getElementById('guru-wali')?.classList.contains('active') && typeof initGuruWaliView === 'function') {
                initGuruWaliView();
            }
            if (typeof updateDashboardStats === 'function') updateDashboardStats();
        }

        window.loadAcademicPeriods = function (preserveViewing) {
            if (typeof google === 'undefined' || !google.script || !google.script.run) {
                const eff = window.getEffectiveMetaPeriod();
                const obj = { periodeId: makePeriodKey(eff.tahunPelajaran, eff.semester), tahunPelajaran: eff.tahunPelajaran, semester: eff.semester, status: 'AKTIF', isActive: true, isLocked: false };
                window.appData.academicPeriods = [obj];
                window.appData.activePeriod = obj;
                window.appData.viewingPeriod = obj;
                renderTopbarPeriodSwitcher();
                renderArchiveBannerUI();
                renderPeriodeManagementTable();
                return;
            }
            google.script.run
                .withSuccessHandler(res => {
                    if (!res || !res.success) return;
                    const list = Array.isArray(res.periods) ? res.periods : [];
                    window.appData.academicPeriods = list;
                    const actObj = list.find(p => p.isActive) || {
                        periodeId: res.activePeriod?.periodeId || '',
                        tahunPelajaran: res.activePeriod?.tahunPelajaran || '2026-2027',
                        semester: res.activePeriod?.semester || '1 / Ganjil',
                        status: 'AKTIF',
                        isActive: true,
                        isLocked: false
                    };
                    window.appData.activePeriod = actObj;

                    const curVP = window.appData.viewingPeriod;
                    if (preserveViewing && curVP) {
                        const matched = list.find(p => makePeriodKey(p.tahunPelajaran, p.semester) === makePeriodKey(curVP.tahunPelajaran, curVP.semester));
                        window.appData.viewingPeriod = matched || actObj;
                    } else {
                        window.appData.viewingPeriod = actObj;
                    }

                    renderTopbarPeriodSwitcher();
                    renderArchiveBannerUI();
                    renderPeriodeManagementTable();
                    if (typeof updateDashboardStats === 'function') updateDashboardStats();
                })
                .withFailureHandler(() => {
                    if ((window.appData.academicPeriods || []).length === 0) {
                        const eff = window.getEffectiveMetaPeriod();
                        const obj = { periodeId: makePeriodKey(eff.tahunPelajaran, eff.semester), tahunPelajaran: eff.tahunPelajaran, semester: eff.semester, status: 'AKTIF', isActive: true, isLocked: false };
                        window.appData.academicPeriods = [obj];
                        window.appData.activePeriod = obj;
                        if (!window.appData.viewingPeriod) window.appData.viewingPeriod = obj;
                    }
                    renderTopbarPeriodSwitcher();
                    renderArchiveBannerUI();
                    renderPeriodeManagementTable();
                })
                .getPeriodeAkademik();
        };

        window.handleTopbarPeriodChange = function (periodKey) {
            const periods = window.appData.academicPeriods || [];
            const found = periods.find(p => makePeriodKey(p.tahunPelajaran, p.semester) === periodKey);
            if (!found) return;
            window.appData.viewingPeriod = found;
            renderTopbarPeriodSwitcher();
            renderArchiveBannerUI();
            reloadAllPeriodData();
        };

        window.switchToActivePeriod = function () {
            const act = window.appData.activePeriod;
            if (!act) return;
            window.appData.viewingPeriod = act;
            renderTopbarPeriodSwitcher();
            renderArchiveBannerUI();
            reloadAllPeriodData();
        };

        window.buildClassPromotionSuggestion = function (kelasStr) {
            const k = String(kelasStr || '').trim();
            if (!k) return { action: 'keep', target: k };
            if (/^XII(?:\b|[\s\-_/0-9])/i.test(k) || /^12(?:\b|[\s\-_/])/i.test(k)) {
                return { action: 'alumni', target: '__ALUMNI__' };
            }
            if (/^IX(?:\b|[\s\-_/0-9])/i.test(k) || /^9(?:\b|[\s\-_/])/i.test(k)) {
                return { action: 'alumni', target: '__ALUMNI__' };
            }
            if (/^XI(?:\b|[\s\-_/0-9])/i.test(k)) {
                return { action: 'promote', target: k.replace(/^XI/i, 'XII') };
            }
            if (/^X(?:\b|[\s\-_/0-9])/i.test(k)) {
                return { action: 'promote', target: k.replace(/^X/i, 'XI') };
            }
            if (/^VIII(?:\b|[\s\-_/0-9])/i.test(k)) {
                return { action: 'promote', target: k.replace(/^VIII/i, 'IX') };
            }
            if (/^VII(?:\b|[\s\-_/0-9])/i.test(k)) {
                return { action: 'promote', target: k.replace(/^VII/i, 'VIII') };
            }
            if (/^11(?:\b|[\s\-_/])/i.test(k)) {
                return { action: 'promote', target: k.replace(/^11/, '12') };
            }
            if (/^10(?:\b|[\s\-_/])/i.test(k)) {
                return { action: 'promote', target: k.replace(/^10/, '11') };
            }
            return { action: 'keep', target: k };
        };

        function incrementAcademicYearStr(curTahun) {
            const m = String(curTahun || '').match(/(\d{4})\s*([\/–-])\s*(\d{4})/);
            if (m) {
                return `${parseInt(m[1], 10) + 1}${m[2]}${parseInt(m[3], 10) + 1}`;
            }
            return curTahun || '2027-2028';
        }

        function renderPromotionPreviewTable() {
            const tbody = document.getElementById('gp-promotion-tbody');
            if (!tbody) return;
            const siswaList = window.appData.siswa || [];
            const classCounts = {};
            siswaList.forEach(s => {
                const k = String(s.kelas || '').trim();
                if (k) classCounts[k] = (classCounts[k] || 0) + 1;
            });
            const classes = Object.keys(classCounts).sort((a, b) => a.localeCompare(b, 'id'));
            if (classes.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:16px; color:var(--text-muted);">Belum ada data siswa di Data_Siswa.</td></tr>';
                return;
            }
            tbody.innerHTML = classes.map(cls => {
                const sug = window.buildClassPromotionSuggestion(cls);
                const selVal = sug.action === 'alumni' ? '__ALUMNI__' : (sug.action === 'promote' ? 'PROMOTE' : '__KEEP__');
                const inputDisabled = selVal !== 'PROMOTE';
                const inputVal = selVal === 'PROMOTE' ? sug.target : (selVal === '__ALUMNI__' ? 'Arsipkan ke Siswa_Alumni' : cls);
                return `
                    <tr data-orig-kelas="${escapeHtml(cls)}">
                        <td style="font-weight:600;">${escapeHtml(cls)}</td>
                        <td style="text-align:center;">${classCounts[cls]} siswa</td>
                        <td>
                            <select class="gp-promo-action" onchange="onPromotionActionRowChange(this)" style="padding:5px 8px; font-size:12px;">
                                <option value="PROMOTE" ${selVal === 'PROMOTE' ? 'selected' : ''}>Naik ke Kelas Tujuan</option>
                                <option value="__ALUMNI__" ${selVal === '__ALUMNI__' ? 'selected' : ''}>Lulus / Arsipkan (Alumni)</option>
                                <option value="__KEEP__" ${selVal === '__KEEP__' ? 'selected' : ''}>Tetap (Tinggal / Tidak Berubah)</option>
                            </select>
                        </td>
                        <td>
                            <input type="text" class="gp-promo-target" value="${escapeHtml(inputVal)}" ${inputDisabled ? 'disabled' : ''} data-promote-default="${escapeHtml(sug.action === 'promote' ? sug.target : cls)}" style="padding:5px 8px; font-size:12px; width:100%;">
                        </td>
                    </tr>
                `;
            }).join('');
        }

        window.onPromotionActionRowChange = function (selEl) {
            const tr = selEl.closest('tr');
            if (!tr) return;
            const origKelas = tr.getAttribute('data-orig-kelas') || '';
            const inp = tr.querySelector('.gp-promo-target');
            if (!inp) return;
            if (selEl.value === 'PROMOTE') {
                inp.disabled = false;
                inp.value = inp.getAttribute('data-promote-default') || origKelas;
            } else if (selEl.value === '__ALUMNI__') {
                inp.disabled = true;
                inp.value = 'Arsipkan ke Siswa_Alumni';
            } else {
                inp.disabled = true;
                inp.value = origKelas;
            }
        };

        window.togglePromotionTableVisibility = function () {
            const cb = document.getElementById('gp-enable-promotion');
            const body = document.getElementById('gp-promotion-body');
            if (body) body.style.display = (cb && cb.checked) ? 'block' : 'none';
        };

        window.handleGantiPeriodeModeChange = function () {
            const mode = document.querySelector('input[name="gpMode"]:checked')?.value || 'semester';
            const act = window.appData.activePeriod || window.getEffectiveMetaPeriod();
            const tpInput = document.getElementById('gp-target-tahun');
            const semSelect = document.getElementById('gp-target-semester');
            const promoSection = document.getElementById('gp-promotion-section');
            const catInput = document.getElementById('gp-catatan');

            if (mode === 'tahun_pelajaran') {
                if (tpInput) tpInput.value = incrementAcademicYearStr(act.tahunPelajaran || '2026-2027');
                if (semSelect) semSelect.value = '1 / Ganjil';
                if (promoSection) promoSection.style.display = 'block';
                if (catInput) catInput.value = `Tahun Pelajaran Baru ${tpInput?.value || ''}`;
                renderPromotionPreviewTable();
                window.togglePromotionTableVisibility();
            } else {
                const isCurrentlyGanjil = normPeriodSemKey(act.semester) === 'ganjil';
                if (tpInput) tpInput.value = act.tahunPelajaran || '2026-2027';
                if (semSelect) semSelect.value = isCurrentlyGanjil ? '2 / Genap' : '1 / Ganjil';
                if (promoSection) promoSection.style.display = 'none';
                if (catInput) catInput.value = `Ganti Semester (${semSelect?.value || ''})`;
            }
        };

        window.openGantiPeriodeModal = function () {
            const modal = document.getElementById('modalGantiPeriode');
            if (!modal) return;
            const act = window.appData.activePeriod || window.getEffectiveMetaPeriod();
            const banner = document.getElementById('gp-current-banner');
            if (banner) {
                banner.innerHTML = `<span><strong>Periode Aktif Saat Ini:</strong> ${escapeHtml(act.tahunPelajaran || '-')} &bull; ${escapeHtml(act.semester || '-')}</span><span><strong>Total Siswa Aktif:</strong> ${(window.appData.siswa || []).length}</span>`;
            }
            const semRadio = document.querySelector('input[name="gpMode"][value="semester"]');
            if (semRadio) semRadio.checked = true;
            window.handleGantiPeriodeModeChange();
            modal.classList.add('active');
        };

        window.closeGantiPeriodeModal = function () {
            document.getElementById('modalGantiPeriode')?.classList.remove('active');
        };

        window.submitGantiPeriode = function () {
            const mode = document.querySelector('input[name="gpMode"]:checked')?.value || 'semester';
            const targetTahun = String(document.getElementById('gp-target-tahun')?.value || '').trim();
            const targetSemester = String(document.getElementById('gp-target-semester')?.value || '').trim();
            const lockPrevious = Boolean(document.getElementById('gp-lock-previous')?.checked);
            const createBackup = Boolean(document.getElementById('gp-create-backup')?.checked);
            const catatan = String(document.getElementById('gp-catatan')?.value || '').trim();

            if (!targetTahun || !targetSemester) {
                Swal.fire('Peringatan', 'Tahun Pelajaran dan Semester baru wajib diisi.', 'warning');
                return;
            }

            const promotionPlan = { enabled: false, classMapping: {}, syncWaliProfil: true };
            if (mode === 'tahun_pelajaran' && document.getElementById('gp-enable-promotion')?.checked) {
                promotionPlan.enabled = true;
                promotionPlan.syncWaliProfil = Boolean(document.getElementById('gp-sync-wali-profil')?.checked);
                document.querySelectorAll('#gp-promotion-tbody tr[data-orig-kelas]').forEach(tr => {
                    const origK = tr.getAttribute('data-orig-kelas') || '';
                    const actSel = tr.querySelector('.gp-promo-action')?.value || '__KEEP__';
                    const targetInp = String(tr.querySelector('.gp-promo-target')?.value || '').trim();
                    if (actSel === '__ALUMNI__') promotionPlan.classMapping[origK] = '__ALUMNI__';
                    else if (actSel === 'PROMOTE' && targetInp) promotionPlan.classMapping[origK] = targetInp;
                    else promotionPlan.classMapping[origK] = '__KEEP__';
                });
            }

            const user = window.appData.currentUser || {};
            const payload = {
                mode,
                targetTahun,
                targetSemester,
                lockPrevious,
                createBackup,
                catatan,
                promotionPlan,
                actorName: user.nama || user.username || 'Admin'
            };

            if (typeof google === 'undefined' || !google.script || !google.script.run) {
                window.appData.pengaturan['Tahun Pelajaran'] = targetTahun;
                window.appData.pengaturan['Semester'] = targetSemester;
                window.closeGantiPeriodeModal();
                window.loadAcademicPeriods(false);
                reloadAllPeriodData();
                Swal.fire('Simulasi Lokal', `Periode diganti ke ${targetTahun} (${targetSemester}).`, 'success');
                return;
            }

            Swal.fire({
                title: 'Memproses Transisi Periode...',
                html: createBackup ? 'Menandai data lama, membuat backup Drive, dan mengaktifkan periode baru...' : 'Menandai data lama dan mengaktifkan periode baru...',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            google.script.run
                .withSuccessHandler(res => {
                    Swal.close();
                    if (!res || !res.success) {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal mengganti periode.', 'error');
                        return;
                    }
                    window.closeGantiPeriodeModal();
                    window.appData.academicPeriods = res.periods || [];
                    const act = (res.periods || []).find(p => p.isActive) || res.activePeriod;
                    window.appData.activePeriod = act;
                    window.appData.viewingPeriod = act;
                    window.appData.pengaturan = window.appData.pengaturan || {};
                    window.appData.pengaturan['Tahun Pelajaran'] = targetTahun;
                    window.appData.pengaturan['Semester'] = targetSemester;
                    if (document.getElementById('setting-Tahun Pelajaran')) document.getElementById('setting-Tahun Pelajaran').value = targetTahun;
                    if (document.getElementById('setting-Semester')) document.getElementById('setting-Semester').value = targetSemester;

                    renderTopbarPeriodSwitcher();
                    renderArchiveBannerUI();
                    renderPeriodeManagementTable();
                    if (typeof window.initApp === 'function') window.initApp();
                    else reloadAllPeriodData();

                    const detailLines = [`Periode aktif sekarang: <b>${escapeHtml(targetTahun)} (${escapeHtml(targetSemester)})</b>`];
                    if (res.migratedRows > 0) detailLines.push(`• ${res.migratedRows} baris data lama ditandai aman ke periode sebelumnya.`);
                    if (res.backup && res.backup.success) {
                        detailLines.push(`• Backup Drive: <a href="${escapeHtml(res.backup.url)}" target="_blank" rel="noopener">${escapeHtml(res.backup.fileName)}</a>`);
                    } else if (createBackup && res.backup && !res.backup.success) {
                        detailLines.push(`• Catatan Backup: ${escapeHtml(res.backup.message)}`);
                    }
                    if (res.promotionSummary && (res.promotionSummary.promoted > 0 || res.promotionSummary.alumni > 0)) {
                        detailLines.push(`• Kenaikan kelas: <b>${res.promotionSummary.promoted}</b> siswa naik kelas, <b>${res.promotionSummary.alumni}</b> diarsipkan ke Siswa_Alumni.`);
                    }
                    Swal.fire({ icon: 'success', title: 'Transisi Periode Berhasil!', html: detailLines.join('<br>') });
                })
                .withFailureHandler(err => {
                    Swal.close();
                    Swal.fire('Error', (err && err.message) || 'Terjadi kesalahan server saat ganti periode.', 'error');
                })
                .gantiPeriodeAkademik(payload);
        };

        window.triggerManualBackupDrive = function () {
            if (typeof google === 'undefined' || !google.script || !google.script.run) {
                Swal.fire('Info', 'Backup Drive hanya tersedia saat terhubung ke Google Apps Script.', 'info');
                return;
            }
            Swal.fire({ title: 'Membuat Salinan Backup di Drive...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            google.script.run
                .withSuccessHandler(res => {
                    Swal.close();
                    if (res && res.success) {
                        Swal.fire({
                            icon: 'success',
                            title: 'Backup Berhasil!',
                            html: `File arsip <b>${escapeHtml(res.fileName)}</b> berhasil dibuat di Google Drive.<br><br><a href="${escapeHtml(res.url)}" target="_blank" rel="noopener" style="color:var(--primary-color); font-weight:700;">Buka File Backup</a>`
                        });
                    } else {
                        Swal.fire('Gagal Backup', (res && res.message) || 'Tidak dapat membuat salinan di Drive.', 'error');
                    }
                })
                .withFailureHandler(err => {
                    Swal.close();
                    Swal.fire('Error', (err && err.message) || 'Gagal menghubungi server.', 'error');
                })
                .backupSpreadsheetToDrive('');
        };

        window.handlePeriodeLockAction = function (periodeId, locked, setAsActive) {
            if (typeof google === 'undefined' || !google.script || !google.script.run) return;
            const user = window.appData.currentUser || {};
            const confirmMsg = setAsActive
                ? 'Aktifkan kembali periode ini sebagai periode kerja utama?'
                : (locked ? 'Kunci periode ini agar bersifat Read-Only?' : 'Buka kunci periode ini?');
            Swal.fire({
                title: 'Konfirmasi',
                text: confirmMsg,
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Ya, Lanjutkan',
                cancelButtonText: 'Batal'
            }).then(r => {
                if (!r.isConfirmed) return;
                Swal.fire({ title: 'Memperbarui...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                google.script.run
                    .withSuccessHandler(res => {
                        Swal.close();
                        if (res && res.success) {
                            window.appData.academicPeriods = res.periods || [];
                            const act = (res.periods || []).find(p => p.isActive) || res.activePeriod;
                            if (setAsActive && act) {
                                window.appData.activePeriod = act;
                                window.appData.viewingPeriod = act;
                                loadPengaturan();
                                reloadAllPeriodData();
                            } else {
                                window.loadAcademicPeriods(true);
                            }
                            renderTopbarPeriodSwitcher();
                            renderArchiveBannerUI();
                            renderPeriodeManagementTable();
                        } else {
                            Swal.fire('Gagal', (res && res.message) || 'Gagal memperbarui status.', 'error');
                        }
                    })
                    .withFailureHandler(err => {
                        Swal.close();
                        Swal.fire('Error', (err && err.message) || 'Gagal terhubung ke server.', 'error');
                    })
                    .toggleLockPeriode({
                        periodeId,
                        locked,
                        setAsActive,
                        actorName: user.nama || user.username || 'Admin'
                    });
            });
        };

        // 2. INISIALISASI DATA DARI GOOGLE SHEETS
        function initAppLegacyParallel() {
            loadPengaturan(); // Load data pengaturan terlebih dahulu
            if (typeof window.loadAcademicPeriods === 'function') window.loadAcademicPeriods(true);
            loadDataATP(); // Load data ATP
            loadBukuNilai(); // Load Data Nilai
            loadDataNarasi(); // Load Data Narasi
            if (typeof window.loadKonversiDataFromServer === 'function') {
                window.loadKonversiDataFromServer(false, true);
            }
            if (typeof window.fetchDataAnalitik === 'function') {
                window.fetchDataAnalitik(true);
            }

            if (typeof google !== 'undefined' && google.script) {
                google.script.run
                    .withSuccessHandler(function (response) {
                        if (response.success) {
                            parseDataSiswa(response.data);
                        } else {
                            console.error("Gagal memuat data siswa:", response.message);
                            Swal.fire({ title: 'Oops!', text: "Gagal mengambil data siswa: " + response.message, icon: 'error' });
                        }
                    })
                    .withFailureHandler(function (error) {
                        console.error("Terjadi kesalahan koneksi GAS:", error);
                        Swal.fire({ title: 'Koneksi Gagal', text: 'Gagal terhubung ke Google Script.', icon: 'error' });
                    })
                    .getSheetData('Data_Siswa');
            }
        }

        function initApp() {
            console.log("Mengambil data dari Spreadsheet...");
            fetchDataCP(); // Load data CP dinamis dari Gist

            if (typeof google !== 'undefined' && google.script && google.script.run) {
                const vp = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
                const expectedKey = vp ? makePeriodKey(vp.tahunPelajaran, vp.semester) : '';
                const cached = loadBootstrapCache(expectedKey);
                if (cached) {
                    console.log("Menampilkan data cache lokal secara instan sambil sinkronisasi server...");
                    applyBootstrapPayload(cached, { fromCache: true, preserveViewing: true });
                }

                google.script.run
                    .withSuccessHandler(function (res) {
                        if (res && res.success) {
                            applyBootstrapPayload(res, { fromCache: false, preserveViewing: true });
                            if (!vp || !window.isViewingReadOnlyArchive()) {
                                saveBootstrapCache(res, expectedKey);
                            }
                        } else {
                            console.warn("Bootstrap response tidak valid, beralih ke mode paralel:", res && res.message);
                            initAppLegacyParallel();
                        }
                    })
                    .withFailureHandler(function (error) {
                        console.warn("Endpoint getBootstrapData belum tersedia/gagal, beralih ke mode paralel:", error && error.message ? error.message : error);
                        initAppLegacyParallel();
                    })
                    .getBootstrapData(vp);
            } else {
                loadPengaturan();
                if (typeof window.loadAcademicPeriods === 'function') window.loadAcademicPeriods(true);
                loadDataATP();
                loadBukuNilai();
                loadDataNarasi();
                if (typeof window.loadKonversiDataFromServer === 'function') {
                    window.loadKonversiDataFromServer(false, true);
                }
                console.log("Berjalan di mode pengembangan lokal (Simulasi Data).");
                // Simulasi data untuk testing lokal
                const dummyData = [
                    ['Kelas', 'NIS', 'Nama Siswa', 'Jenis Kelamin'],
                    ['X-1', '23001', 'Ahmad Fauzi', 'L'],
                    ['X-1', '23002', 'Budi Santoso', 'L'],
                    ['X-1', '23003', 'Citra Kirana', 'P'],
                    ['X-2', '23030', 'Fajar Nugraha', 'L'],
                    ['X-2', '23031', 'Gita Gutawa', 'P']
                ];
                parseDataSiswa(dummyData);
            }
        }

        function loadPengaturan() {
            if (typeof google !== 'undefined' && google.script) {
                google.script.run
                    .withSuccessHandler(function (response) {
                        if (response.success) {
                            window.appData.pengaturan = response.data;
                            applyPengaturan(response.data);
                        } else {
                            console.error("Gagal load pengaturan:", response.message);
                        }
                    })
                    .getPengaturan();
            } else {
                // Simulasi data untuk testing lokal
                const dummyPengaturan = {
                    'Judul Aplikasi': 'SMART Teacher',
                    'Sub Judul Aplikasi': 'Sistem Manajemen Administrasi Rapih dan Tertib',
                    'Nama Guru': 'Guru Hebat',
                    'Nama Sekolah': 'SMA Negeri 1'
                };
                window.appData.pengaturan = dummyPengaturan;
                applyPengaturan(dummyPengaturan);
            }
        }

        function applyPengaturan(data) {
            // Terapkan ke UI
            if (data['Judul Aplikasi']) {
                const topbarTitle = document.querySelector('.topbar h2');
                if (topbarTitle) topbarTitle.textContent = data['Judul Aplikasi'];
                const sidebarTitle = document.querySelector('.sidebar-header h2');
                if (sidebarTitle) sidebarTitle.textContent = data['Judul Aplikasi'];
                document.title = data['Judul Aplikasi'] + (data['Sub Judul Aplikasi'] ? ' - ' + data['Sub Judul Aplikasi'] : '');
            }

            if (data['Nama Sekolah']) {
                const namaSekolah = data['Nama Sekolah'];
                const loginSchoolName = document.getElementById('login-school-name');
                if (loginSchoolName) {
                    loginSchoolName.textContent = namaSekolah;
                }
                const topbarSchoolName = document.getElementById('topbar-school-name');
                if (topbarSchoolName) {
                    topbarSchoolName.textContent = namaSekolah;
                }

                // Regex for SD/MI, SMP/MTS and equivalents
                const isSDorSMP = /\b(SD|SDN|SDIT|MI|MIN|Ibtidaiyah|SMP|SMPN|SMPIT|MTS|MTSN|Tsanawiyah)\b/i.test(namaSekolah);

                if (isSDorSMP) {
                    document.body.classList.add('hide-menu-filter');
                } else {
                    document.body.classList.remove('hide-menu-filter');
                }

                document.querySelectorAll('.dynamic-menu-select').forEach(el => {
                    if (el.previousElementSibling && el.previousElementSibling.tagName === 'LABEL') {
                        el.previousElementSibling.classList.add('menu-filter-label');
                    }
                });
            }

            if (data['Nama Guru']) {
                const profileName = document.querySelector('.user-profile span');
                if (profileName) profileName.textContent = data['Nama Guru'];
            }

            if (data['Link Logo']) {
                const logoIcon = document.querySelector('.logo-icon');
                if (logoIcon) {
                    logoIcon.innerHTML = `<img src="${data['Link Logo']}" style="width:100%; height:100%; object-fit:cover; border-radius:8px;">`;
                    logoIcon.style.background = 'transparent';
                    logoIcon.style.color = 'transparent';
                }
                const loginSchoolLogo = document.getElementById('login-school-logo');
                const loginSchoolFallback = document.getElementById('login-school-icon-fallback');
                if (loginSchoolLogo) {
                    loginSchoolLogo.src = data['Link Logo'];
                    loginSchoolLogo.style.display = 'block';
                    if (loginSchoolFallback) loginSchoolFallback.style.display = 'none';
                }
            } else {
                const logoIcon = document.querySelector('.logo-icon');
                if (logoIcon) {
                    logoIcon.innerHTML = `ST`;
                    logoIcon.style.background = 'var(--primary-light)';
                    logoIcon.style.color = 'var(--primary-color)';
                }
                const loginSchoolLogo = document.getElementById('login-school-logo');
                const loginSchoolFallback = document.getElementById('login-school-icon-fallback');
                if (loginSchoolLogo) loginSchoolLogo.style.display = 'none';
                if (loginSchoolFallback) loginSchoolFallback.style.display = 'flex';
            }

            if (data['Link Background Image']) {
                const appContainer = document.body;
                if (appContainer) {
                    appContainer.style.backgroundImage = `url('${data['Link Background Image']}')`;
                    appContainer.style.backgroundSize = 'cover';
                    appContainer.style.backgroundPosition = 'center';
                    appContainer.style.backgroundAttachment = 'fixed';
                }
            } else {
                document.body.style.backgroundImage = 'none';
            }

            // Isi form input jika ada
            const keys = [
                'Link Logo', 'Link Background Image', 'Judul Aplikasi', 'Sub Judul Aplikasi',
                'Nama Sekolah', 'Alamat Sekolah', 'Kop Instansi', 'Telp Sekolah',
                'Nama Guru', 'Nama Kepala Sekolah', 'Link TTD Guru', 'Link TTD Kepala Sekolah',
                'ID Folder Drive', 'Storage Provider', 'Semester', 'Tahun Pelajaran', 'KKM',
                'Label Nama Siswa', 'Label Sumatif Semester',
                'Bobot Formatif', 'Bobot Sumatif Materi', 'Bobot Sumatif Semester',
                'Login Siswa Aktif', 'Password Login Siswa',
                'Siswa Tampil Rincian TP', 'Siswa Tampil Deskripsi', 'Siswa Boleh Lihat Arsip',
                'Absensi QR Kiosk Aktif', 'PIN Pos Absensi QR',
                'Mode Validasi GPS', 'Siswa Absen GPS Aktif', 'Izinkan Hadir Online',
                'Koordinat GPS Sekolah', 'Radius GPS Sekolah'
            ];

            keys.forEach(key => {
                const input = document.getElementById('setting-' + key);
                if (input && data[key] !== undefined && data[key] !== '') {
                    if (key === 'Semester') {
                        const fmtSem = formatSemesterLabel(data[key]);
                        if (Array.from(input.options || []).some(o => o.value === fmtSem)) {
                            input.value = fmtSem;
                        } else {
                            input.value = data[key];
                        }
                    } else {
                        input.value = data[key];
                    }
                }
            });

            // Kontrol visibilitas tab Login Siswa (Portal Nilai) & Absensi QR (Kiosk) di halaman login
            const loginModeTabs = document.getElementById('login-mode-tabs');
            const tabStudentBtn = document.getElementById('login-tab-student');
            const tabKioskBtn = document.getElementById('login-tab-kiosk');
            const statusStudentRaw = String(data['Login Siswa Aktif'] || 'Nonaktif').trim().toLowerCase();
            const isStudentLoginEnabled = (statusStudentRaw === 'aktif' || statusStudentRaw === 'true' || statusStudentRaw === 'ya' || statusStudentRaw === '1');
            const statusKioskRaw = String(data['Absensi QR Kiosk Aktif'] || 'Aktif').trim().toLowerCase();
            const isKioskEnabled = !(statusKioskRaw === 'nonaktif' || statusKioskRaw === 'false' || statusKioskRaw === 'tidak' || statusKioskRaw === '0');

            if (tabStudentBtn) tabStudentBtn.style.display = isStudentLoginEnabled ? '' : 'none';
            if (tabKioskBtn) tabKioskBtn.style.display = isKioskEnabled ? '' : 'none';
            if (loginModeTabs) {
                loginModeTabs.style.display = (isStudentLoginEnabled || isKioskEnabled) ? 'grid' : 'none';
            }
            const pinGroup = document.getElementById('login-kiosk-pin-group');
            if (pinGroup) {
                pinGroup.style.display = String(data['PIN Pos Absensi QR'] || '').trim() ? '' : 'none';
            }
            if ((!isStudentLoginEnabled && window.appData.loginMode === 'student') || (!isKioskEnabled && window.appData.loginMode === 'kiosk')) {
                if (typeof window.setLoginMode === 'function') window.setLoginMode('staff');
            }

            if (typeof window.renderSettingsKKMMapelGrid === 'function') {
                window.renderSettingsKKMMapelGrid();
            }
            if (typeof window.syncBobotInputsUI === 'function') {
                window.syncBobotInputsUI();
            }
            if (typeof window.toggleStorageProviderUI === 'function') {
                window.toggleStorageProviderUI();
            }
            if (typeof updateDashboardStats === 'function') {
                updateDashboardStats();
            }
            if ((window.appData.academicPeriods || []).length === 0 && typeof renderTopbarPeriodSwitcher === 'function') {
                renderTopbarPeriodSwitcher();
            }

            if (typeof renderRekapNilaiTable === 'function' &&
                document.getElementById('rekap-nilai-kelas')?.value &&
                document.getElementById('rekap-nilai-mapel')?.value) {
                renderRekapNilaiTable();
            }
        }

        // ==========================================
        // LOGIKA DINAMIS CAPAIAN PEMBELAJARAN (CP)
        // ==========================================

        function fetchDataCP() {
            fetch(GITHUB_JSON_URL)
                .then(response => response.json())
                .then(data => {
                    window.appData.parsedCP = parseRawCP(data);
                    console.log("Data CP berhasil dimuat.");
                    initCPDropdowns();
                })
                .catch(error => {
                    console.error("Gagal memuat data CP:", error);
                    document.getElementById('cp-text-display').textContent = "Gagal memuat data Capaian Pembelajaran. Periksa koneksi internet Anda.";
                });
        }

        function parseRawCP(data) {
            const parsed = {};
            Object.keys(data).forEach(mapel => {
                parsed[mapel] = {};
                let fullText = Object.values(data[mapel]).join('\u200b');

                let regex = /Pada akhir Fase ([A-F])(.*?)(?=Pada akhir Fase [A-F]|$)/gis;
                let matches = [...fullText.matchAll(regex)];

                matches.forEach(m => {
                    let fase = 'Fase ' + m[1].toUpperCase();
                    let block = m[2];
                    let parts = block.split('\u200b').map(s => s.trim()).filter(s => s.length > 0);

                    parsed[mapel][fase] = {};
                    for (let i = 1; i < parts.length; i++) {
                        let p = parts[i].replace(/\s+\d+\.\d*\.?$/, '').replace(/[●\.]+$/, '').trim();
                        if (!p) continue;

                        if (p.length < 50 && i + 1 < parts.length) {
                            let nextP = parts[i + 1].replace(/\s+\d+\.\d*\.?$/, '').replace(/[●\.]+$/, '').trim();
                            if (nextP.length > 50 || i + 2 >= parts.length) {
                                parsed[mapel][fase][p] = nextP;
                                i++;
                                continue;
                            }
                        }

                        let words = p.split(' ');
                        let shortTitle = words.slice(0, 7).join(' ') + (words.length > 7 ? '...' : '');
                        parsed[mapel][fase][shortTitle] = p;
                    }
                });
            });
            return parsed;
        }

        function initCPDropdowns() {
            const selMapel = document.getElementById('filter-mapel');
            const selFase = document.getElementById('filter-fase');
            const inputElemen = document.getElementById('filter-elemen');
            const textDisplay = document.getElementById('cp-text-display');

            // Custom select elements
            const customWrapper = document.getElementById('custom-elemen-wrapper');
            const customTrigger = document.getElementById('custom-elemen-trigger');
            const customText = document.getElementById('custom-elemen-text');
            const customOptions = document.getElementById('custom-elemen-options');

            // 1. Populate Mapel
            selMapel.innerHTML = '<option value="" disabled selected>Pilih Mata Pelajaran...</option>';
            const nilaiMapel = document.getElementById('nilai-mapel');
            if (nilaiMapel) {
                nilaiMapel.innerHTML = '<option value="" disabled selected>Pilih Mata Pelajaran...</option>';
            }

            const raporMapel = document.getElementById('rapor-mapel');
            if (raporMapel) {
                raporMapel.innerHTML = '<option value="" disabled selected>Pilih Mata Pelajaran...</option>';
            }

            Object.keys(window.appData.parsedCP).sort().forEach(mapel => {
                const opt = document.createElement('option');
                opt.value = mapel;
                opt.textContent = mapel;
                selMapel.appendChild(opt);

                if (nilaiMapel) {
                    const optNilai = document.createElement('option');
                    optNilai.value = mapel;
                    optNilai.textContent = mapel;
                    nilaiMapel.appendChild(optNilai);
                }

                if (raporMapel) {
                    const optRapor = document.createElement('option');
                    optRapor.value = mapel;
                    optRapor.textContent = mapel;
                    raporMapel.appendChild(optRapor);
                }

                const rekapMapel = document.getElementById('rekap-nilai-mapel');
                if (rekapMapel) {
                    const optRekap = document.createElement('option');
                    optRekap.value = mapel;
                    optRekap.textContent = mapel;
                    rekapMapel.appendChild(optRekap);
                }
            });

            // Event: Mapel changed -> Populate Fase
            selMapel.addEventListener('change', function (e) {
                const mapel = this.value;
                selFase.innerHTML = '<option value="" disabled selected>Pilih Fase...</option>';
                resetCustomElemen();
                textDisplay.textContent = "Silakan pilih Elemen.";

                if (window.appData.parsedCP[mapel]) {
                    Object.keys(window.appData.parsedCP[mapel]).sort().forEach(fase => {
                        const opt = document.createElement('option');
                        opt.value = fase;
                        opt.textContent = fase;
                        selFase.appendChild(opt);
                    });
                }

                // Sinkronkan filter daftar kartu ATP hanya saat user memilih manual (bukan default awal)
                if (e && e.isTrusted) {
                    const atpFilterMapel = document.getElementById('atpFilterMapel');
                    if (atpFilterMapel) {
                        setSelectValueEnsuringOption(atpFilterMapel, mapel || '');
                        const atpFilterFase = document.getElementById('atpFilterFase');
                        if (atpFilterFase) atpFilterFase.value = '';
                        if (typeof renderGridATP === 'function') renderGridATP();
                    }
                }
            });

            // Event: Fase changed -> Populate Elemen (Custom Select)
            selFase.addEventListener('change', function (e) {
                const mapel = selMapel.value;
                const fase = this.value;
                resetCustomElemen();
                textDisplay.textContent = "Silakan pilih Elemen.";

                if (window.appData.parsedCP[mapel] && window.appData.parsedCP[mapel][fase]) {
                    Object.keys(window.appData.parsedCP[mapel][fase]).forEach(elemen => {
                        const optDiv = document.createElement('div');
                        optDiv.className = 'custom-option';
                        optDiv.textContent = elemen;
                        optDiv.dataset.value = elemen;

                        optDiv.addEventListener('click', function () {
                            inputElemen.value = elemen;
                            customText.textContent = elemen;
                            customOptions.classList.remove('open');

                            // Update CP Text
                            if (window.appData.parsedCP[mapel][fase][elemen]) {
                                textDisplay.textContent = window.appData.parsedCP[mapel][fase][elemen];
                            }
                        });

                        customOptions.appendChild(optDiv);
                    });
                }

                if (e && e.isTrusted) {
                    const atpFilterFase = document.getElementById('atpFilterFase');
                    if (atpFilterFase && fase) {
                        const mappedFase = normalizeFaseOption(fase, true) || fase;
                        setSelectValueEnsuringOption(atpFilterFase, mappedFase);
                        if (typeof renderGridATP === 'function') renderGridATP();
                    }
                }
            });

            // Custom Select Interaction
            customTrigger.addEventListener('click', function (e) {
                e.stopPropagation();
                customOptions.classList.toggle('open');
            });

            document.addEventListener('click', function (e) {
                if (!customWrapper.contains(e.target)) {
                    customOptions.classList.remove('open');
                }
            });

            function resetCustomElemen() {
                customOptions.innerHTML = '';
                customText.textContent = 'Pilih Elemen...';
                inputElemen.value = '';
            }

            if (typeof populateAtpMapelAndFaseSelects === 'function') {
                populateAtpMapelAndFaseSelects();
            }
            if (typeof window.renderSettingsKKMMapelGrid === 'function') {
                window.renderSettingsKKMMapelGrid();
            }

            // Set default ke Bahasa Indonesia jika ada
            if (window.appData.parsedCP['Bahasa Indonesia']) {
                selMapel.value = 'Bahasa Indonesia';
                selMapel.dispatchEvent(new Event('change'));
            }
        }

        // ==========================================
        // LOGIKA DINAMIS ALUR TUJUAN PEMBELAJARAN (ATP)
        // ==========================================

        function loadDataATP() {
            const atpBody = document.getElementById('atp-grid-container');
            if (atpBody) atpBody.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-light); padding: 24px;">Memuat data ATP dari server...</div>';

            if (typeof google !== 'undefined' && google.script) {
                google.script.run.withSuccessHandler(function (response) {
                    if (response.success) {
                        window.appData.atp = parseDataATP(response.data);
                        populateAtpMapelAndFaseSelects();
                        renderGridATP();
                        if (typeof updateDashboardStats === 'function') updateDashboardStats();
                        if (typeof renderTPManager === 'function') renderTPManager();
                        if (typeof renderRekapNilaiTable === 'function' &&
                            document.getElementById('rekap-nilai-kelas')?.value &&
                            document.getElementById('rekap-nilai-mapel')?.value) {
                            renderRekapNilaiTable();
                        }
                    } else {
                        console.error("Gagal memuat ATP:", response.message);
                        if (atpBody) atpBody.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: red; padding: 24px;">Gagal memuat data ATP.</div>';
                    }
                }).getSheetData('Data_ATP');
            } else {
                // Mock data lokal
                window.appData.atp = [
                    { kode: "10.1", tp: "Mengevaluasi informasi yang tidak akurat dan bias...", materi: "Teks Negosiasi", waktu: "4 JP", linkFile: "", mapel: "Bahasa Indonesia", fase: "Fase E / Kelas X" },
                    { kode: "10.2", tp: "Menulis teks negosiasi logis, kritis...", materi: "Teks Negosiasi (Menulis)", waktu: "6 JP", linkFile: "", mapel: "Bahasa Indonesia", fase: "Fase E / Kelas X" }
                ];
                populateAtpMapelAndFaseSelects();
                setTimeout(renderGridATP, 500);
            }
        }

        function parseDataATP(rawData) {
            if (!rawData || rawData.length <= 1) return [];
            let parsed = [];
            for (let i = 1; i < rawData.length; i++) {
                let row = rawData[i];
                parsed.push({
                    kode: row[0] || '',
                    tp: row[1] || '',
                    materi: row[2] || '',
                    waktu: row[3] || '',
                    linkFile: row[4] || '',
                    mapel: row[5] || '',
                    fase: row[6] || ''
                });
            }
            return parsed;
        }

        window.openDriveStorageFolder = function () {
            const p = window.appData.pengaturan || {};
            const provider = String(p['Storage Provider'] || 'Google Drive').trim().toLowerCase();
            if (provider.includes('onedrive')) {
                const odFolderUrl = String(p['OneDrive Folder URL'] || '').trim();
                window.open(odFolderUrl || 'https://onedrive.live.com/', '_blank', 'noopener');
                return;
            }

            const rawFolder = String(p['ID Folder Drive'] || '').trim();
            if (!rawFolder) {
                Swal.fire({
                    icon: 'info',
                    title: 'Folder Penyimpanan Belum Diatur',
                    text: 'Isi ID Folder Google Drive atau hubungkan Microsoft OneDrive terlebih dahulu di menu Pengaturan Admin.'
                });
                return;
            }
            let folderUrl = rawFolder;
            if (!/^https?:\/\//i.test(rawFolder)) {
                folderUrl = `https://drive.google.com/drive/folders/${encodeURIComponent(rawFolder)}`;
            }
            window.open(folderUrl, '_blank', 'noopener');
        };

        window.downloadOneDriveFile = function (itemId, fallbackWebUrl, fileName) {
            if (!itemId || typeof google === 'undefined' || !google.script) {
                if (fallbackWebUrl) window.open(fallbackWebUrl, '_blank', 'noopener');
                return;
            }
            Swal.fire({ title: 'Menyiapkan Unduhan...', text: fileName || 'Mengambil file dari OneDrive', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            google.script.run
                .withSuccessHandler(res => {
                    Swal.close();
                    if (res && res.success && res.downloadUrl) {
                        const a = document.createElement('a');
                        a.href = res.downloadUrl;
                        if (res.name || fileName) a.download = res.name || fileName;
                        a.target = '_blank';
                        a.rel = 'noopener';
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                    } else if (fallbackWebUrl) {
                        window.open(fallbackWebUrl, '_blank', 'noopener');
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal mengunduh file dari OneDrive.', 'error');
                    }
                })
                .withFailureHandler(() => {
                    Swal.close();
                    if (fallbackWebUrl) window.open(fallbackWebUrl, '_blank', 'noopener');
                })
                .getOneDriveDownloadUrl(itemId);
        };

        function parseDriveFileMeta(linkFile) {
            const raw = String(linkFile || '').trim();
            if (!raw) return { provider: '', fileId: '', odId: '', fileName: '', ext: '', downloadUrl: '', previewUrl: '', viewUrl: '', isOneDrive: false };

            let fileName = '';
            const hashMatch = raw.match(/[#&]name=([^&]+)/i);
            if (hashMatch && hashMatch[1]) {
                try { fileName = decodeURIComponent(hashMatch[1]); } catch (_e) { fileName = hashMatch[1]; }
            }

            let odId = '';
            const odMatch = raw.match(/[#&]odid=([^&]+)/i);
            if (odMatch && odMatch[1]) {
                try { odId = decodeURIComponent(odMatch[1]); } catch (_e) { odId = odMatch[1]; }
            }

            const baseNoHash = raw.split('#')[0];
            const isOneDrive = Boolean(odId) || /(1drv\.ms|onedrive\.live\.com|sharepoint\.com)/i.test(baseNoHash);
            const idMatch = !isOneDrive ? (baseNoHash.match(/\/d\/([a-zA-Z0-9_-]+)/) || baseNoHash.match(/[?&]id=([a-zA-Z0-9_-]+)/)) : null;
            const fileId = idMatch ? idMatch[1] : '';

            let ext = '';
            if (fileName) {
                const em = fileName.toLowerCase().match(/\.([a-z0-9]+)$/);
                if (em) ext = em[1];
            } else if (/\.pdf(\?|$)/i.test(baseNoHash)) {
                ext = 'pdf';
            } else if (/\.docx(\?|$)/i.test(baseNoHash)) {
                ext = 'docx';
            } else if (/\.doc(\?|$)/i.test(baseNoHash)) {
                ext = 'doc';
            } else if (/\.xlsx(\?|$)/i.test(baseNoHash)) {
                ext = 'xlsx';
            }

            if (isOneDrive) {
                const dlFallback = baseNoHash.includes('sharepoint.com')
                    ? (baseNoHash + (baseNoHash.includes('?') ? '&download=1' : '?download=1'))
                    : baseNoHash;
                return {
                    provider: 'onedrive',
                    isOneDrive: true,
                    fileId: '',
                    odId: odId,
                    fileName: fileName,
                    ext: ext,
                    downloadUrl: dlFallback,
                    previewUrl: baseNoHash,
                    viewUrl: baseNoHash
                };
            }

            return {
                provider: 'gdrive',
                isOneDrive: false,
                fileId: fileId,
                odId: '',
                fileName: fileName,
                ext: ext,
                downloadUrl: fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : baseNoHash,
                previewUrl: fileId ? `https://drive.google.com/file/d/${fileId}/preview` : baseNoHash,
                viewUrl: fileId ? `https://drive.google.com/file/d/${fileId}/view` : baseNoHash
            };
        }

        function buildAtpFilePreviewHtml(linkFile, fallbackLabel) {
            if (!linkFile) {
                return `<div class="atp-card-preview"><div class="atp-no-file"><svg width="40" height="40" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"></path></svg>Tidak ada file</div></div>`;
            }
            const meta = parseDriveFileMeta(linkFile);
            if (!meta.isOneDrive && meta.ext === 'pdf') {
                return `<div class="atp-card-preview"><iframe src="${escapeHtml(meta.previewUrl)}" loading="lazy"></iframe></div>`;
            }

            const dispName = meta.fileName || fallbackLabel || 'Dokumen Modul Ajar (Word)';
            const isDocx = meta.ext === 'docx';

            if (meta.isOneDrive) {
                const onlineBtnText = meta.ext === 'pdf' ? '🌐 Buka PDF (OneDrive)' : '🌐 Buka di Word Online';
                const dlBtnHtml = meta.odId
                    ? `<button type="button" class="btn-word-download" onclick="downloadOneDriveFile('${escapeHtml(meta.odId)}', '${escapeHtml(meta.viewUrl)}', '${escapeHtml(dispName)}')">📥 Download .docx</button>`
                    : `<a href="${escapeHtml(meta.downloadUrl)}" target="_blank" rel="noopener" class="btn-word-download">📥 Download</a>`;
                return `
                    <div class="atp-word-file-box">
                        <div class="atp-word-file-info">
                            <span class="atp-word-icon">☁️</span>
                            <div style="min-width:0; flex:1;">
                                <div class="atp-word-filename" title="${escapeHtml(dispName)}">${escapeHtml(dispName)}</div>
                                <div class="atp-word-sub">Tersimpan di Microsoft OneDrive • Buka di Word Online atau Download .docx</div>
                            </div>
                        </div>
                        <div class="atp-word-file-actions">
                            <a href="${escapeHtml(meta.viewUrl)}" target="_blank" rel="noopener" class="btn-word-online">${onlineBtnText}</a>
                            ${dlBtnHtml}
                            <button type="button" class="btn-word-drive" onclick="openDriveStorageFolder()" title="Buka folder OneDrive">📁</button>
                        </div>
                    </div>
                `;
            }

            const btnText = isDocx ? '📥 Download .docx (MS Word)' : '📥 Download File Word (MS Word)';
            const hasFolderId = Boolean(window.appData.pengaturan && String(window.appData.pengaturan['ID Folder Drive'] || '').trim());
            const folderBtnHtml = hasFolderId
                ? `<button type="button" class="btn-word-drive" onclick="openDriveStorageFolder()" title="Buka folder penyimpanan di Google Drive">📁 Folder Drive</button>`
                : `<a href="${escapeHtml(meta.viewUrl)}" target="_blank" rel="noopener" class="btn-word-drive" title="Lihat link file di Google Drive">📁 Drive</a>`;
            return `
                <div class="atp-word-file-box">
                    <div class="atp-word-file-info">
                        <span class="atp-word-icon">📘</span>
                        <div style="min-width:0; flex:1;">
                            <div class="atp-word-filename" title="${escapeHtml(dispName)}">${escapeHtml(dispName)}</div>
                            <div class="atp-word-sub">Buka di MS Word setelah terunduh, atau buka langsung Folder Drive</div>
                        </div>
                    </div>
                    <div class="atp-word-file-actions">
                        <a href="${escapeHtml(meta.downloadUrl)}" target="_blank" rel="noopener" class="btn-word-download">${btnText}</a>
                        ${folderBtnHtml}
                    </div>
                </div>
            `;
        }

        const STANDARD_ATP_FASES = [
            'Fase E / Kelas X',
            'Fase F / Kelas XI',
            'Fase F / Kelas XII',
            'Fase D / Kelas VII',
            'Fase D / Kelas VIII',
            'Fase D / Kelas IX'
        ];

        function extractFaseClassMeta(raw) {
            const s = String(raw || '').toUpperCase();
            let faseLetter = '';
            const fm = s.match(/FASE\s*([A-F])\b/);
            if (fm) faseLetter = fm[1];

            let kelasRoman = '';
            if (/\bXII\b|\b12\b/.test(s)) kelasRoman = 'XII';
            else if (/\bXI\b|\b11\b/.test(s)) kelasRoman = 'XI';
            else if (/\bX\b|\b10\b/.test(s)) kelasRoman = 'X';
            else if (/\bIX\b|\b9\b/.test(s)) kelasRoman = 'IX';
            else if (/\bVIII\b|\b8\b/.test(s)) kelasRoman = 'VIII';
            else if (/\bVII\b|\b7\b/.test(s)) kelasRoman = 'VII';

            if (!faseLetter && kelasRoman) {
                if (kelasRoman === 'X') faseLetter = 'E';
                else if (kelasRoman === 'XI' || kelasRoman === 'XII') faseLetter = 'F';
                else faseLetter = 'D';
            }
            if (faseLetter === 'E' && !kelasRoman) kelasRoman = 'X';
            return { faseLetter, kelasRoman };
        }

        function normalizeFaseOption(raw, allowGenericFase) {
            const cleaned = String(raw || '').replace(/\s+/g, ' ').trim();
            if (!cleaned) return '';
            const meta = extractFaseClassMeta(cleaned);
            if (meta.kelasRoman === 'X') return 'Fase E / Kelas X';
            if (meta.kelasRoman === 'XI') return 'Fase F / Kelas XI';
            if (meta.kelasRoman === 'XII') return 'Fase F / Kelas XII';
            if (meta.kelasRoman === 'VII') return 'Fase D / Kelas VII';
            if (meta.kelasRoman === 'VIII') return 'Fase D / Kelas VIII';
            if (meta.kelasRoman === 'IX') return 'Fase D / Kelas IX';
            if (meta.faseLetter) {
                if (allowGenericFase) return `Fase ${meta.faseLetter}`;
                if (meta.faseLetter === 'F') return 'Fase F / Kelas XI';
                if (meta.faseLetter === 'D') return 'Fase D / Kelas VII';
            }
            return cleaned;
        }

        function matchesAtpFaseFilter(itemFase, filterVal) {
            const fStr = String(filterVal || '').trim();
            if (!fStr) return true;
            const iStr = String(itemFase || '').trim();
            if (!iStr) return false;
            if (iStr.toLowerCase() === fStr.toLowerCase()) return true;

            const fMeta = extractFaseClassMeta(fStr);
            const iMeta = extractFaseClassMeta(iStr);
            if (fMeta.kelasRoman) {
                return iMeta.kelasRoman === fMeta.kelasRoman;
            }
            if (fMeta.faseLetter) {
                return iMeta.faseLetter === fMeta.faseLetter;
            }
            return iStr.toLowerCase().includes(fStr.toLowerCase());
        }

        function getAvailableMapelList() {
            const set = new Map();
            Object.keys(window.appData.parsedCP || {}).forEach(m => {
                const t = String(m || '').trim();
                if (t && !set.has(t.toLowerCase())) set.set(t.toLowerCase(), t);
            });
            (window.appData.atp || []).forEach(a => {
                const t = String(a.mapel || '').trim();
                if (t && !set.has(t.toLowerCase())) set.set(t.toLowerCase(), t);
            });
            return Array.from(set.values()).sort((a, b) => a.localeCompare(b, 'id'));
        }

        function getAvailableFaseFilterList() {
            const set = new Map();
            STANDARD_ATP_FASES.forEach(f => set.set(f.toLowerCase(), f));
            (window.appData.atp || []).forEach(a => {
                const t = String(a.fase || '').trim();
                if (!t) return;
                const norm = normalizeFaseOption(t, true);
                if (norm && !set.has(norm.toLowerCase())) set.set(norm.toLowerCase(), norm);
            });
            return Array.from(set.values());
        }

        function resolveAtpMapelOption(rawMapel) {
            const cleaned = String(rawMapel || '').replace(/\s+/g, ' ').trim();
            if (!cleaned) return '';
            const mapels = getAvailableMapelList();
            const lower = cleaned.toLowerCase();
            const exact = mapels.find(m => m.toLowerCase() === lower);
            if (exact) return exact;
            const partial = mapels.filter(m => lower.includes(m.toLowerCase()) || m.toLowerCase().includes(lower));
            if (partial.length === 1) return partial[0];
            return cleaned;
        }

        function setSelectValueEnsuringOption(selectEl, val) {
            if (!selectEl) return;
            const v = String(val || '').trim();
            if (v && !Array.from(selectEl.options).some(o => o.value.toLowerCase() === v.toLowerCase())) {
                const opt = document.createElement('option');
                opt.value = v;
                opt.textContent = v;
                selectEl.appendChild(opt);
                selectEl.value = v;
            } else if (v) {
                const match = Array.from(selectEl.options).find(o => o.value.toLowerCase() === v.toLowerCase());
                selectEl.value = match ? match.value : v;
            } else {
                selectEl.value = '';
            }
        }

        function refillSelectPreservingValue(selectEl, defaultLabel, items) {
            if (!selectEl) return;
            const prev = selectEl.value;
            selectEl.innerHTML = `<option value="">${defaultLabel}</option>`;
            items.forEach(item => {
                const opt = document.createElement('option');
                opt.value = item;
                opt.textContent = item;
                selectEl.appendChild(opt);
            });
            if (prev) setSelectValueEnsuringOption(selectEl, prev);
        }

        function populateAtpMapelAndFaseSelects() {
            const mapels = getAvailableMapelList();
            const fases = getAvailableFaseFilterList();

            refillSelectPreservingValue(document.getElementById('atpFilterMapel'), 'Semua Mata Pelajaran', mapels);
            refillSelectPreservingValue(document.getElementById('atpFilterFase'), 'Semua Fase / Kelas', fases);
            refillSelectPreservingValue(document.getElementById('atpMapel'), 'Pilih Mata Pelajaran...', mapels);
            refillSelectPreservingValue(document.getElementById('editGroupAtpMapel'), '-- Biarkan / Tidak Diubah --', mapels);
        }

        window.resetATPListFilters = function () {
            const mf = document.getElementById('atpFilterMapel');
            const ff = document.getElementById('atpFilterFase');
            if (mf) mf.value = '';
            if (ff) ff.value = '';
            renderGridATP();
        };

        window.onAtpFaseChanged = function () {
            const mode = document.getElementById('atpMode')?.value;
            if (mode === 'add' && !(window.appData.parsedWordATPs && window.appData.parsedWordATPs.length > 0)) {
                window.applyNextUniqueATPKode(true);
            }
        };

        function buildAtpCardTagsHtml(items) {
            const mapelSet = [];
            const faseSet = [];
            items.forEach(it => {
                const m = String(it.mapel || '').trim();
                const f = String(it.fase || '').trim();
                if (m && !mapelSet.some(x => x.toLowerCase() === m.toLowerCase())) mapelSet.push(m);
                if (f && !faseSet.some(x => x.toLowerCase() === f.toLowerCase())) faseSet.push(f);
            });
            if (mapelSet.length === 0 && faseSet.length === 0) return '';
            const mapelHtml = mapelSet.map(m => `<span class="tp-atp-mapel-badge">${escapeHtml(m)}</span>`).join('');
            const faseHtml = faseSet.map(f => `<span class="tp-atp-fase-badge">${escapeHtml(f)}</span>`).join('');
            return `<div class="atp-card-tags">${mapelHtml}${faseHtml}</div>`;
        }

        function renderGridATP() {
            const atpContainer = document.getElementById('atp-grid-container');
            if (!atpContainer) return;

            atpContainer.innerHTML = '';

            if (window.appData.atp.length === 0) {
                atpContainer.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: #64748b; padding: 40px;">Belum ada data Alur Tujuan Pembelajaran.</div>';
                return;
            }

            const filterMapel = (document.getElementById('atpFilterMapel')?.value || '').trim().toLowerCase();
            const filterFase = (document.getElementById('atpFilterFase')?.value || '').trim();

            const filteredAtpList = window.appData.atp.filter(atp => {
                if (filterMapel) {
                    if (String(atp.mapel || '').trim().toLowerCase() !== filterMapel) return false;
                }
                if (filterFase) {
                    if (!matchesAtpFaseFilter(atp.fase, filterFase)) return false;
                }
                return true;
            });

            if (filteredAtpList.length === 0) {
                window.appData.atpGroups = [];
                atpContainer.innerHTML = `
                    <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;">
                        <p style="margin-bottom: 12px;">Tidak ada kartu ATP yang cocok dengan filter Mata Pelajaran / Fase yang dipilih.</p>
                        <button type="button" class="btn-secondary" onclick="resetATPListFilters()" style="padding: 8px 16px;">Tampilkan Semua Kartu</button>
                    </div>`;
                return;
            }

            // Kelompokkan TP yang berbagi file Modul Ajar yang sama agar tidak tampil duplikat
            const groups = [];
            const groupMap = {};
            filteredAtpList.forEach(atp => {
                const rawLink = String(atp.linkFile || '').trim();
                const meta = parseDriveFileMeta(rawLink);
                const groupKey = rawLink ? (meta.odId ? 'od:' + meta.odId : (meta.fileId ? 'drive:' + meta.fileId : 'url:' + rawLink)) : '';
                if (groupKey && groupMap[groupKey]) {
                    groupMap[groupKey].items.push(atp);
                } else {
                    const entry = { linkFile: rawLink, items: [atp] };
                    if (groupKey) groupMap[groupKey] = entry;
                    groups.push(entry);
                }
            });

            window.appData.atpGroups = groups;

            groups.forEach((group, groupIdx) => {
                const items = group.items;
                const card = document.createElement('div');
                const isMulti = items.length > 1;
                card.className = isMulti ? 'atp-card atp-card-grouped' : 'atp-card';

                const meta = parseDriveFileMeta(group.linkFile);
                const actionLink = meta.downloadUrl || group.linkFile;
                const tagsHtml = buildAtpCardTagsHtml(items);

                if (!isMulti) {
                    const atp = items[0];
                    const previewHTML = buildAtpFilePreviewHtml(atp.linkFile, atp.materi);
                    card.innerHTML = `
                    <div class="atp-card-header">
                        <h4>Kode: ${escapeHtml(atp.kode)}</h4>
                        <div class="atp-card-actions">
                            ${atp.linkFile ? `<a href="${escapeHtml(actionLink)}" target="_blank" rel="noopener" class="btn-icon" title="Download / Buka File Word"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg></a>` : ''}
                            <button class="btn-icon btn-edit" onclick="editATP('${escapeHtml(atp.kode)}')" title="Edit"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button>
                            <button class="btn-icon btn-delete" onclick="konfirmasiHapusATP('${escapeHtml(atp.kode)}')" title="Hapus"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                        </div>
                    </div>
                    ${previewHTML}
                    <div class="atp-card-body">
                        ${tagsHtml}
                        <p><strong>Tujuan Pembelajaran:</strong><br>${escapeHtml(atp.tp)}</p>
                        <div class="atp-card-meta">
                            <span><strong>Materi:</strong> ${escapeHtml(atp.materi)}</span>
                            <span><strong>Waktu:</strong> ${escapeHtml(atp.waktu)}</span>
                        </div>
                    </div>
                `;
                } else {
                    const firstKode = items[0].kode;
                    const lastKode = items[items.length - 1].kode;
                    const headerTitle = `Modul ATP: ${firstKode} – ${lastKode} (${items.length} TP)`;
                    const previewHTML = buildAtpFilePreviewHtml(group.linkFile, items[0].materi);

                    const listHtml = items.map(atp => `
                        <div class="atp-grouped-item">
                            <div class="atp-grouped-item-head">
                                <span class="tp-atp-badge">Kode: ${escapeHtml(atp.kode)}</span>
                                <span class="tp-atp-materi-tag" style="flex:1;">${escapeHtml(atp.materi || '-')}</span>
                                <span class="tp-atp-materi-tag">${escapeHtml(atp.waktu || '')}</span>
                                <div class="atp-card-actions" style="gap:4px;">
                                    <button class="btn-icon btn-edit" style="padding:4px;" onclick="editATP('${escapeHtml(atp.kode)}')" title="Edit TP ${escapeHtml(atp.kode)}"><svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button>
                                    <button class="btn-icon btn-delete" style="padding:4px;" onclick="konfirmasiHapusATP('${escapeHtml(atp.kode)}')" title="Hapus TP ${escapeHtml(atp.kode)}"><svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                                </div>
                            </div>
                            <div class="atp-grouped-item-tp">${escapeHtml(atp.tp)}</div>
                        </div>
                    `).join('');

                    card.innerHTML = `
                    <div class="atp-card-header">
                        <h4>${escapeHtml(headerTitle)}</h4>
                        <div class="atp-card-actions">
                            ${group.linkFile ? `<a href="${escapeHtml(actionLink)}" target="_blank" rel="noopener" class="btn-icon" title="Download File Word Modul"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg></a>` : ''}
                            <button class="btn-icon btn-edit" onclick="openEditATPGroup(${groupIdx})" title="Edit Seluruh TP &amp; File Kartu Ini"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button>
                            <button class="btn-icon btn-delete" onclick="konfirmasiHapusATPGroup(${groupIdx})" title="Hapus Seluruh Kartu (${items.length} TP)"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                        </div>
                    </div>
                    ${previewHTML}
                    <div class="atp-card-body">
                        ${tagsHtml}
                        <div class="atp-grouped-list">${listHtml}</div>
                    </div>
                `;
                }
                atpContainer.appendChild(card);
            });
        }

        // Helper Kode ATP Otomatis Unik
        window.appData.parsedWordATPs = [];

        function getActiveAtpPrefix(overridePrefix) {
            if (overridePrefix) return String(overridePrefix).trim();

            const modalFaseVal = document.getElementById('atpFase')?.value || '';
            if (modalFaseVal) {
                const mMeta = extractFaseClassMeta(modalFaseVal);
                if (mMeta.kelasRoman === 'XII') return '12';
                if (mMeta.kelasRoman === 'XI') return '11';
                if (mMeta.kelasRoman === 'X') return '10';
                if (mMeta.kelasRoman === 'IX') return '9';
                if (mMeta.kelasRoman === 'VIII') return '8';
                if (mMeta.kelasRoman === 'VII') return '7';
                if (mMeta.faseLetter === 'F') return '11';
                if (mMeta.faseLetter === 'E') return '10';
                if (mMeta.faseLetter === 'D') return '7';
            }

            const faseSel = document.getElementById('filter-fase');
            const faseVal = faseSel ? String(faseSel.value || '').toUpperCase() : '';
            if (faseVal.includes('E')) return '10';
            if (faseVal.includes('F')) return '11';
            if (faseVal.includes('D')) return '7';

            const existing = (window.appData.atp || []);
            for (let i = existing.length - 1; i >= 0; i--) {
                const m = String(existing[i].kode || '').trim().match(/^(\d+)\.\d+$/);
                if (m) return m[1];
            }
            return '10';
        }

        function generateNextUniqueATPKode(preferredPrefix, reservedSet) {
            const prefix = getActiveAtpPrefix(preferredPrefix);
            const used = reservedSet || new Set();
            if (!reservedSet) {
                (window.appData.atp || []).forEach(a => {
                    const k = String(a.kode || '').trim().toLowerCase();
                    if (k) used.add(k);
                });
            }

            let maxNum = 0;
            used.forEach(k => {
                const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const m = k.match(new RegExp('^' + escaped + '\\.(\\d+)$', 'i'));
                if (m) {
                    const num = parseInt(m[1], 10) || 0;
                    if (num > maxNum) maxNum = num;
                }
            });

            let nextNum = maxNum + 1;
            while (used.has((prefix + '.' + nextNum).toLowerCase())) {
                nextNum++;
            }
            const candidate = prefix + '.' + nextNum;
            used.add(candidate.toLowerCase());
            return candidate;
        }

        window.applyNextUniqueATPKode = function (forceToast) {
            const inp = document.getElementById('atpKode');
            if (!inp) return '';
            const prefix = window.appData.parsedWordPrefix || '';
            const nextKode = generateNextUniqueATPKode(prefix);
            inp.value = nextKode;
            if (forceToast && typeof Swal !== 'undefined') {
                Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: `Kode unik diset: ${nextKode}`, timer: 1400, showConfirmButton: false });
            }
            return nextKode;
        };

        function resetATPParseUI() {
            window.appData.parsedWordATPs = [];
            window.appData.parsedWordPrefix = '';
            const box = document.getElementById('atpAutoParseBox');
            const statusEl = document.getElementById('atpParseStatus');
            const wrap = document.getElementById('atpDetectedTpWrap');
            const chips = document.getElementById('atpTpChips');
            const batchBtn = document.getElementById('btnSimpanATPBatch');
            if (box) box.style.display = 'none';
            if (statusEl) statusEl.textContent = '';
            if (wrap) wrap.style.display = 'none';
            if (chips) chips.innerHTML = '';
            if (batchBtn) batchBtn.style.display = 'none';
        }

        function cleanWordText(str) {
            return String(str || '').replace(/[\u200B-\u200D\uFEFF\u00A0]/g, ' ').replace(/\s+/g, ' ').trim();
        }

        function inferClassPrefixFromText(text) {
            const t = cleanWordText(text);
            if (!t) return '';
            if (/\b(?:kelas\s*xii|fase\s*f\s*\/\s*xii|\/\s*xii)\b/i.test(t) || /\b12\b/.test(t) && /kelas/i.test(t)) return '12';
            if (/\b(?:kelas\s*xi|fase\s*f\s*\/\s*xi|\/\s*xi)\b/i.test(t)) return '11';
            if (/\b(?:kelas\s*x|fase\s*e\s*\/\s*x|\/\s*x)\b/i.test(t)) return '10';
            if (/\bfase\s*f\b/i.test(t)) return '11';
            if (/\bfase\s*e\b/i.test(t)) return '10';
            if (/\bfase\s*d\b/i.test(t)) return '7';
            return '';
        }

        function parseDocxXmlToDom(xmlText) {
            const xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');
            const outDoc = document.implementation.createHTMLDocument('docx');
            const body = xmlDoc.getElementsByTagNameNS('*', 'body')[0] || xmlDoc.documentElement;
            if (!body) return outDoc;

            const getTextFromNode = (node) => {
                const parts = [];
                const walk = (el) => {
                    if (!el) return;
                    const ln = el.localName;
                    if (ln === 't') parts.push(el.textContent || '');
                    else if (ln === 'tab' || ln === 'br') parts.push(' ');
                    if (el.childNodes) {
                        for (let i = 0; i < el.childNodes.length; i++) walk(el.childNodes[i]);
                    }
                };
                walk(node);
                return cleanWordText(parts.join(''));
            };

            Array.from(body.children || []).forEach(child => {
                if (child.localName === 'p') {
                    const txt = getTextFromNode(child);
                    if (txt) {
                        const p = outDoc.createElement('p');
                        p.textContent = txt;
                        outDoc.body.appendChild(p);
                    }
                } else if (child.localName === 'tbl') {
                    const table = outDoc.createElement('table');
                    Array.from(child.children || []).forEach(trNode => {
                        if (trNode.localName !== 'tr') return;
                        const tr = outDoc.createElement('tr');
                        Array.from(trNode.children || []).forEach(tcNode => {
                            if (tcNode.localName !== 'tc') return;
                            const td = outDoc.createElement('td');
                            const cellParts = [];
                            Array.from(tcNode.children || []).forEach(pNode => {
                                if (pNode.localName === 'p') {
                                    const pt = getTextFromNode(pNode);
                                    if (pt) cellParts.push(pt);
                                }
                            });
                            td.textContent = cleanWordText(cellParts.join(' '));
                            tr.appendChild(td);
                        });
                        table.appendChild(tr);
                    });
                    outDoc.body.appendChild(table);
                }
            });
            return outDoc;
        }

        function extractAtpDataFromDocument(doc, fileName) {
            const clean = cleanWordText;
            const stripPrefixLabel = (txt) => clean(txt).replace(/^(?:TP\s*\d+(?:\.\d+)*\s*[:.\-–]?\s*|\d+\.\s+)/i, '').trim();

            const meta = {
                mapel: '',
                faseKelas: '',
                materiUtama: '',
                alokasiUtama: '',
                prefix: ''
            };

            // 1. Cari metadata dari tabel 2-kolom (Komponen | Deskripsi atau Kategori | Deskripsi)
            const tables = Array.from(doc.querySelectorAll('table'));
            tables.forEach(tbl => {
                const rows = Array.from(tbl.querySelectorAll('tr'));
                rows.forEach(tr => {
                    const cells = Array.from(tr.children).filter(c => c.tagName === 'TD' || c.tagName === 'TH');
                    if (cells.length === 2) {
                        const key = clean(cells[0].textContent).toLowerCase();
                        const val = clean(cells[1].textContent);
                        if (!val) return;
                        if (!meta.mapel && /^mata pelajaran$/.test(key)) meta.mapel = val;
                        if (!meta.faseKelas && /(fase\s*\/?\s*kelas|kelas\s*\/?\s*fase|^kelas$|^fase$)/i.test(key)) meta.faseKelas = val;
                        if (!meta.materiUtama && /(topik utama|materi pokok|materi esensial|lingkup materi)/i.test(key)) meta.materiUtama = val;
                        if (!meta.alokasiUtama && /^alokasi waktu/i.test(key)) meta.alokasiUtama = val;
                    }
                });
            });

            // 2. Cari metadata dari paragraf berlabel (misal A. IDENTITAS MODUL: "Materi Pokok: ...", "Alokasi Waktu: ...")
            const blocks = Array.from(doc.querySelectorAll('h1, h2, h3, h4, p, li'));
            blocks.forEach(el => {
                const txt = clean(el.textContent);
                if (!txt) return;
                if (/^H[1-3]$/.test(el.tagName) && !meta.materiUtama) {
                    const mMod = txt.match(/(?:MODUL AJAR|ALUR TUJUAN PEMBELAJARAN\s*\(ATP\))[^:]*:\s*(.+)$/i);
                    if (mMod && mMod[1]) {
                        meta.materiUtama = clean(mMod[1].replace(/\(\s*FASE\s*[A-F]\s*\)\s*$/i, ''));
                    }
                }
                const mLabel = txt.match(/^(Materi Pokok|Topik Utama|Mata Pelajaran|Fase\s*\/?\s*Kelas|Alokasi Waktu)\s*:\s*(.+)$/i);
                if (mLabel) {
                    const k = mLabel[1].toLowerCase();
                    const v = clean(mLabel[2]);
                    if (!v) return;
                    if (k.includes('materi') || k.includes('topik')) meta.materiUtama = meta.materiUtama || v;
                    else if (k.includes('mata pelajaran')) meta.mapel = meta.mapel || v;
                    else if (k.includes('fase') || k.includes('kelas')) meta.faseKelas = meta.faseKelas || v;
                    else if (k.includes('alokasi')) meta.alokasiUtama = meta.alokasiUtama || v;
                }
            });

            meta.prefix = inferClassPrefixFromText(meta.faseKelas + ' ' + blocks.slice(0, 60).map(b => clean(b.textContent)).join(' '));

            // 3. Kumpulkan sub-topik dari C. Uraian Materi Mendetail (jika ada) untuk melengkapi materi tiap TP
            const subTopics = [];
            let inUraian = false;
            for (const el of blocks) {
                const txt = clean(el.textContent);
                if (/Uraian Materi Mendetail/i.test(txt)) {
                    inUraian = true;
                    continue;
                }
                if (inUraian) {
                    if (/^[D-J]\.\s+/i.test(txt) || /^H[12]$/.test(el.tagName)) break;
                    if (/^H[34]$/.test(el.tagName)) {
                        const mSub = txt.match(/^\d+\.\s*(.+)$/);
                        if (mSub) subTopics.push(clean(mSub[1]));
                    }
                }
            }

            // Ringkas materi utama jika terlalu panjang dengan kurung rincian
            const baseMateri = meta.materiUtama
                ? clean(meta.materiUtama.split(/\s*\([^)]{25,}\)\s*/)[0])
                : clean(String(fileName || '').replace(/\.(docx?|pdf)$/i, '').replace(/[_-]+/g, ' '));

            // 4. Cari Tabel ATP terbaik (prioritaskan tabel ATP asli di Section ATP dibanding tabel PROTA)
            let bestTableItems = [];
            let bestScore = -1;

            tables.forEach(tbl => {
                const rows = Array.from(tbl.querySelectorAll('tr'));
                if (rows.length < 2) return;
                const headerCells = Array.from(rows[0].children).map(c => clean(c.textContent).toLowerCase());
                const isProtaTable = headerCells.some(h => /atp\)\s*terkait|semester/.test(h));

                // Utamakan kolom 'Tujuan Pembelajaran (TP)' / 'Rumusan Tujuan Pembelajaran', bukan 'Alur Tujuan Pembelajaran (Sekuens)'
                let tpCol = headerCells.findIndex(h => /(rumusan tujuan pembelajaran|^tujuan pembelajaran)/i.test(h));
                if (tpCol === -1) {
                    tpCol = headerCells.findIndex(h => /(tujuan pembelajaran|\btp\b)/i.test(h));
                }
                if (tpCol === -1) return;

                const waktuCol = headerCells.findIndex(h => /(alokasi waktu|waktu|\bjp\b|alokasi)/i.test(h));
                const waktuHeaderHasJP = waktuCol !== -1 && /\bjp\b/i.test(headerCells[waktuCol]);
                const materiCol = headerCells.findIndex(h => /(materi pokok|materi esensial|lingkup materi|^materi|topik)/i.test(h));
                const kodeCol = headerCells.findIndex(h => /(^kode$|^kode\s*atp)/i.test(h));
                const hasDedicatedAtpCol = headerCells.some(h => /^alur tujuan pembelajaran/i.test(h) && !/terkait/i.test(h));
                const hasElemenOrCp = headerCells.some(h => /^(elemen|capaian pembelajaran)/i.test(h));

                let score = (hasDedicatedAtpCol ? 120 : 10)
                    + (hasElemenOrCp ? 40 : 0)
                    + (isProtaTable ? -100 : 0)
                    + (waktuCol !== -1 ? 20 : 0)
                    + (materiCol !== -1 ? 15 : 0)
                    + Math.min(rows.length, 20);
                const rowItems = [];
                for (let r = 1; r < rows.length; r++) {
                    const cells = Array.from(rows[r].children).filter(c => c.tagName === 'TD' || c.tagName === 'TH');
                    if (cells.length <= tpCol) continue;
                    const rawTp = clean(cells[tpCol].textContent);
                    if (!rawTp || rawTp.length < 8) continue;

                    const tpKodeMatch = rawTp.match(/^TP\s*(\d+(?:\.\d+)*)\s*[:.\-–]/i);
                    const cellKode = (kodeCol !== -1 && cells[kodeCol]) ? clean(cells[kodeCol].textContent) : '';
                    let cellWaktu = (waktuCol !== -1 && cells[waktuCol]) ? clean(cells[waktuCol].textContent) : '';
                    if (cellWaktu && /^\d+$/.test(cellWaktu) && waktuHeaderHasJP) {
                        cellWaktu = `${cellWaktu} JP`;
                    }
                    let cellMateri = (materiCol !== -1 && cells[materiCol]) ? clean(cells[materiCol].textContent) : '';

                    rowItems.push({
                        rawTp: rawTp,
                        tp: stripPrefixLabel(rawTp),
                        tpLabel: tpKodeMatch ? ('TP ' + tpKodeMatch[1]) : ('TP ' + (rowItems.length + 1)),
                        kodeHint: cellKode,
                        waktu: cellWaktu || meta.alokasiUtama || '4 JP',
                        materi: cellMateri
                    });
                }

                if (rowItems.length > 0 && score > bestScore) {
                    bestScore = score;
                    bestTableItems = rowItems;
                }
            });

            if (bestTableItems.length > 0) {
                // Lengkapi kolom materi jika tabel ATP tidak memiliki kolom Materi Pokok tersendiri
                const shortMain = baseMateri.split(':')[0].trim();
                bestTableItems.forEach((it, idx) => {
                    if (!it.materi) {
                        if (subTopics.length === bestTableItems.length && subTopics[idx]) {
                            it.materi = (shortMain && !subTopics[idx].toLowerCase().includes(shortMain.toLowerCase()))
                                ? `${shortMain}: ${subTopics[idx]}`
                                : subTopics[idx];
                        } else {
                            it.materi = baseMateri || 'Materi Modul Ajar';
                        }
                    }
                });
                return { meta, items: bestTableItems, sourceLabel: 'Tabel ATP Dokumen' };
            }

            // 5. Fallback: Ekstrak dari bagian "Tujuan Pembelajaran" (list atau paragraf)
            const collectedTPs = [];
            let captureTP = false;
            for (const el of blocks) {
                const txt = clean(el.textContent);
                if (!txt) continue;
                if (/^(?:[A-Z]\.\s*)?Tujuan Pembelajaran(?:\s*\(TP\))?$/i.test(txt)) {
                    captureTP = true;
                    continue;
                }
                if (captureTP) {
                    if (/^(?:[A-Z]\.\s*|Pemahaman Bermakna|Pertanyaan Pemantik|Materi|Alokasi|Kegiatan|Asesmen)/i.test(txt) || /^H[1-3]$/.test(el.tagName)) {
                        break;
                    }
                    if (txt.length >= 10) collectedTPs.push(stripPrefixLabel(txt));
                } else {
                    const inlineTP = txt.match(/^(?:Tujuan Pembelajaran|TP)\s*[:\-]\s*(.{10,})/i);
                    if (inlineTP) collectedTPs.push(stripPrefixLabel(inlineTP[1]));
                }
            }

            const items = collectedTPs.map((tpText, idx) => ({
                rawTp: tpText,
                tp: tpText,
                tpLabel: 'TP ' + (idx + 1),
                kodeHint: '',
                waktu: meta.alokasiUtama || '4 JP',
                materi: (subTopics.length === collectedTPs.length && subTopics[idx])
                    ? subTopics[idx]
                    : (baseMateri || 'Materi Modul Ajar')
            }));

            return { meta, items, sourceLabel: 'Bagian Tujuan Pembelajaran' };
        }

        function applyParsedATPItemToForm(index) {
            const list = window.appData.parsedWordATPs || [];
            if (!list.length) return;

            const chips = document.querySelectorAll('#atpTpChips .atp-tp-chip');
            chips.forEach(c => c.classList.remove('active'));

            if (index === 'all') {
                const activeChip = document.querySelector('#atpTpChips .atp-tp-chip[data-idx="all"]');
                if (activeChip) activeChip.classList.add('active');
                document.getElementById('atpKode').value = list[0].kode;
                document.getElementById('atpTp').value = list.map((it, i) => `${i + 1}. ${it.tp}`).join('\n');
                document.getElementById('atpMateri').value = list[0].materi;
                document.getElementById('atpWaktu').value = window.appData.parsedWordMainWaktu || list[0].waktu;
                return;
            }

            const item = list[index];
            if (!item) return;
            const activeChip = document.querySelector(`#atpTpChips .atp-tp-chip[data-idx="${index}"]`);
            if (activeChip) activeChip.classList.add('active');

            if (document.getElementById('atpMode').value === 'add') {
                document.getElementById('atpKode').value = item.kode;
            }
            document.getElementById('atpTp').value = item.tp;
            document.getElementById('atpMateri').value = item.materi;
            document.getElementById('atpWaktu').value = item.waktu;
        }
        window.applyParsedATPItemToForm = applyParsedATPItemToForm;

        async function handleATPFileAutoParse(file) {
            resetATPParseUI();
            if (!file) return;

            const box = document.getElementById('atpAutoParseBox');
            const statusEl = document.getElementById('atpParseStatus');
            const wrap = document.getElementById('atpDetectedTpWrap');
            const chips = document.getElementById('atpTpChips');
            const batchBtn = document.getElementById('btnSimpanATPBatch');
            const isAddMode = document.getElementById('atpMode')?.value === 'add';

            const fileNameLower = String(file.name || '').toLowerCase();
            if (fileNameLower.endsWith('.pdf')) {
                if (box) box.style.display = 'block';
                if (statusEl) statusEl.textContent = '📄 File PDF dipilih. Untuk pengisian otomatis TP/Materi/Waktu, gunakan file Word (.doc/.docx).';
                if (isAddMode && !document.getElementById('atpKode').value) window.applyNextUniqueATPKode(false);
                return;
            }

            if (box) box.style.display = 'block';
            if (statusEl) statusEl.textContent = '⏳ Membaca isi dokumen Word modul ajar...';

            try {
                const headBuf = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
                const isZipDocx = headBuf[0] === 0x50 && headBuf[1] === 0x4B;
                const isOleBinaryDoc = headBuf[0] === 0xD0 && headBuf[1] === 0xCF && headBuf[2] === 0x11 && headBuf[3] === 0xE0;

                let parsedDom = null;
                if (isZipDocx) {
                    if (typeof JSZip === 'undefined') {
                        throw new Error('Library pembaca .docx (JSZip) belum dimuat.');
                    }
                    const zip = await JSZip.loadAsync(file);
                    const afChunkFile = zip.file('word/afchunk.html');
                    if (afChunkFile) {
                        const afHtml = await afChunkFile.async('string');
                        parsedDom = new DOMParser().parseFromString(afHtml, 'text/html');
                    } else {
                        const docXmlFile = zip.file('word/document.xml');
                        if (!docXmlFile) throw new Error('Struktur word/document.xml tidak ditemukan di dalam .docx.');
                        const xmlText = await docXmlFile.async('string');
                        parsedDom = parseDocxXmlToDom(xmlText);
                    }
                } else if (!isOleBinaryDoc) {
                    const text = await file.text();
                    if (/<\s*html|<\s*body|<\s*table/i.test(text)) {
                        parsedDom = new DOMParser().parseFromString(text, 'text/html');
                    }
                }

                if (!parsedDom) {
                    if (statusEl) statusEl.textContent = 'ℹ️ Format .doc biner lama terdeteksi. File tetap bisa diupload, atau "Save As .docx" di Word agar form terisi otomatis.';
                    if (isAddMode && !document.getElementById('atpKode').value) window.applyNextUniqueATPKode(false);
                    return;
                }

                const extracted = extractAtpDataFromDocument(parsedDom, file.name);
                window.appData.parsedWordPrefix = extracted.meta.prefix || '';
                window.appData.parsedWordMainWaktu = extracted.meta.alokasiUtama || '';

                if (extracted.meta.mapel) {
                    const resolvedMapel = resolveAtpMapelOption(extracted.meta.mapel);
                    setSelectValueEnsuringOption(document.getElementById('atpMapel'), resolvedMapel);
                }
                if (extracted.meta.faseKelas) {
                    const resolvedFase = normalizeFaseOption(extracted.meta.faseKelas, false);
                    setSelectValueEnsuringOption(document.getElementById('atpFase'), resolvedFase);
                }

                if (!extracted.items || extracted.items.length === 0) {
                    if (statusEl) statusEl.textContent = '⚠️ Tidak menemukan label Tujuan Pembelajaran/Materi di dokumen. Silakan lengkapi manual (kode unik disiapkan).';
                    if (isAddMode) window.applyNextUniqueATPKode(false);
                    return;
                }

                // Berikan kode unik berbeda satu sama lain untuk setiap item
                const reserved = new Set();
                (window.appData.atp || []).forEach(a => {
                    const k = String(a.kode || '').trim().toLowerCase();
                    if (k) reserved.add(k);
                });

                const itemsWithKode = extracted.items.map(it => ({
                    ...it,
                    kode: generateNextUniqueATPKode(extracted.meta.prefix, reserved)
                }));
                window.appData.parsedWordATPs = itemsWithKode;

                if (statusEl) {
                    const infoMapel = extracted.meta.mapel ? ` • ${escapeHtml(resolveAtpMapelOption(extracted.meta.mapel))}` : '';
                    const infoKelas = extracted.meta.faseKelas ? ` (${escapeHtml(extracted.meta.faseKelas)})` : '';
                    statusEl.innerHTML = `✅ Berhasil membaca <b>${itemsWithKode.length} TP</b> dari ${escapeHtml(extracted.sourceLabel)}${infoMapel}${infoKelas}. Setiap kode otomatis unik!`;
                }

                if (itemsWithKode.length > 1 && wrap && chips) {
                    wrap.style.display = 'block';
                    chips.innerHTML = itemsWithKode.map((it, idx) =>
                        `<button type="button" class="atp-tp-chip" data-idx="${idx}" onclick="applyParsedATPItemToForm(${idx})" title="${escapeHtml(it.tp)}">${escapeHtml(it.tpLabel)} (${escapeHtml(it.kode)})</button>`
                    ).join('') +
                        `<button type="button" class="atp-tp-chip" data-idx="all" onclick="applyParsedATPItemToForm('all')">Gabung Semua</button>`;

                    if (batchBtn && isAddMode) {
                        batchBtn.style.display = 'inline-flex';
                        batchBtn.textContent = `✨ Simpan Semua (${itemsWithKode.length} TP) Sekaligus`;
                    }
                }

                applyParsedATPItemToForm(0);
            } catch (err) {
                console.error('ATP Word Parse Error:', err);
                if (statusEl) statusEl.textContent = '⚠️ Gagal membaca otomatis isi file Word (' + (err.message || err) + '). Silakan isi manual.';
                if (isAddMode && !document.getElementById('atpKode').value) window.applyNextUniqueATPKode(false);
            }
        }

        document.getElementById('atpFile')?.addEventListener('change', (e) => {
            const f = e.target.files && e.target.files[0];
            handleATPFileAutoParse(f);
        });

        async function convertHtmlWordToNativeDocxBase64(htmlText) {
            if (typeof JSZip === 'undefined') {
                throw new Error('Library JSZip belum dimuat untuk konversi .docx.');
            }
            const cleanHtml = String(htmlText || '').replace(/^\uFEFF/, '');
            const dom = new DOMParser().parseFromString(cleanHtml, 'text/html');
            const zip = new JSZip();

            const escXml = (s) => String(s || '')
                .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&apos;');

            const mediaEntries = []; // { rId, fileName, ext, mime, base64 }
            const usedExts = new Set();

            const registerDataImage = (src) => {
                const m = String(src || '').match(/^data:image\/(png|jpeg|jpg|gif);base64,(.+)$/i);
                if (!m) return null;
                let ext = m[1].toLowerCase();
                if (ext === 'jpeg') ext = 'jpg';
                const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
                usedExts.add(ext);
                const idx = mediaEntries.length + 1;
                const rId = `rIdImg${idx}`;
                const fileName = `image${idx}.${ext}`;
                mediaEntries.push({ rId, fileName, ext, mime, base64: m[2].replace(/\s+/g, '') });
                zip.file(`word/media/${fileName}`, m[2].replace(/\s+/g, ''), { base64: true });
                return { rId, idx };
            };

            const buildImageRunXml = (imgInfo) => {
                const cx = 4200000; // ~11.6 cm
                const cy = 2400000;
                return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">` +
                    `<wp:extent cx="${cx}" cy="${cy}"/>` +
                    `<wp:docPr id="${imgInfo.idx}" name="Picture ${imgInfo.idx}"/>` +
                    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">` +
                    `<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
                    `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
                    `<pic:nvPicPr><pic:cNvPr id="${imgInfo.idx}" name="Picture ${imgInfo.idx}"/><pic:cNvPicPr/></pic:nvPicPr>` +
                    `<pic:blipFill><a:blip r:embed="${imgInfo.rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
                    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
                    `</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
            };

            const collectInlineRuns = (node, state) => {
                const runs = [];
                if (!node) return runs;
                if (node.nodeType === 3) {
                    const txt = String(node.nodeValue || '').replace(/\s+/g, ' ');
                    if (txt && !(txt === ' ' && state.skipSpace)) {
                        const rPrParts = [];
                        if (state.bold) rPrParts.push('<w:b/>');
                        if (state.italic) rPrParts.push('<w:i/>');
                        if (state.underline) rPrParts.push('<w:u w:val="single"/>');
                        if (state.color) rPrParts.push(`<w:color w:val="${state.color}"/>`);
                        if (state.sz) rPrParts.push(`<w:sz w:val="${state.sz}"/><w:szCs w:val="${state.sz}"/>`);
                        const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';
                        runs.push(`<w:r>${rPr}<w:t xml:space="preserve">${escXml(txt)}</w:t></w:r>`);
                    }
                    return runs;
                }
                if (node.nodeType !== 1) return runs;
                const tag = String(node.tagName || '').toUpperCase();
                if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'HEAD') return runs;
                if (tag === 'BR') {
                    runs.push('<w:r><w:br/></w:r>');
                    return runs;
                }
                if (tag === 'IMG') {
                    const info = registerDataImage(node.getAttribute('src'));
                    if (info) runs.push(buildImageRunXml(info));
                    return runs;
                }
                const nextState = {
                    bold: state.bold || tag === 'STRONG' || tag === 'B' || tag === 'TH',
                    italic: state.italic || tag === 'EM' || tag === 'I',
                    underline: state.underline || tag === 'U',
                    color: state.color,
                    sz: state.sz,
                    skipSpace: false
                };
                Array.from(node.childNodes || []).forEach(ch => {
                    runs.push(...collectInlineRuns(ch, nextState));
                });
                return runs;
            };

            const buildParagraphXml = (nodeOrText, opts = {}) => {
                const pPrParts = [];
                if (opts.style) pPrParts.push(`<w:pStyle w:val="${opts.style}"/>`);
                if (opts.keepNext) pPrParts.push('<w:keepNext/>');
                if (opts.indentLeft) pPrParts.push(`<w:ind w:left="${opts.indentLeft}"${opts.hanging ? ` w:hanging="${opts.hanging}"` : ''}/>`);
                if (opts.spacingBefore !== undefined || opts.spacingAfter !== undefined) {
                    pPrParts.push(`<w:spacing${opts.spacingBefore !== undefined ? ` w:before="${opts.spacingBefore}"` : ''}${opts.spacingAfter !== undefined ? ` w:after="${opts.spacingAfter}"` : ''}/>`);
                }
                if (opts.jc) pPrParts.push(`<w:jc w:val="${opts.jc}"/>`);
                const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join('')}</w:pPr>` : '';

                let runs = [];
                if (typeof nodeOrText === 'string') {
                    if (nodeOrText) {
                        runs.push(`<w:r><w:t xml:space="preserve">${escXml(nodeOrText)}</w:t></w:r>`);
                    }
                } else {
                    if (opts.prefixText) {
                        runs.push(`<w:r>${opts.prefixBold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${escXml(opts.prefixText)}</w:t></w:r>`);
                    }
                    runs.push(...collectInlineRuns(nodeOrText, { bold: !!opts.bold, italic: false, underline: false, color: opts.color || '', sz: opts.sz || '' }));
                }
                return `<w:p>${pPr}${runs.join('')}</w:p>`;
            };

            const buildTableXml = (tblNode) => {
                const trNodes = Array.from(tblNode.querySelectorAll(':scope > tr, :scope > thead > tr, :scope > tbody > tr, :scope > tfoot > tr'));
                if (trNodes.length === 0) return '';

                let maxCols = 0;
                trNodes.forEach(tr => {
                    let spanSum = 0;
                    Array.from(tr.children || []).forEach(c => {
                        if (c.tagName === 'TD' || c.tagName === 'TH') {
                            spanSum += parseInt(c.getAttribute('colspan') || '1', 10) || 1;
                        }
                    });
                    if (spanSum > maxCols) maxCols = spanSum;
                });
                if (maxCols <= 0) return '';

                const usableWidth = 9638; // A4 minus 2cm margins
                const colWidth = Math.max(600, Math.floor(usableWidth / maxCols));
                const gridCols = Array.from({ length: maxCols }, () => `<w:gridCol w:w="${colWidth}"/>`).join('');

                const rowsXml = trNodes.map((tr, rIdx) => {
                    const cells = Array.from(tr.children || []).filter(c => c.tagName === 'TD' || c.tagName === 'TH');
                    if (cells.length === 0) return '';
                    const isHeaderRow = rIdx === 0 || cells.every(c => c.tagName === 'TH') || tr.parentElement?.tagName === 'THEAD';

                    const cellsXml = cells.map(cell => {
                        const isTh = cell.tagName === 'TH' || isHeaderRow;
                        const span = parseInt(cell.getAttribute('colspan') || '1', 10) || 1;
                        const tcW = colWidth * span;
                        const tcPrParts = [`<w:tcW w:w="${tcW}" w:type="dxa"/>`];
                        if (span > 1) tcPrParts.push(`<w:gridSpan w:val="${span}"/>`);
                        if (isTh) tcPrParts.push('<w:shd w:val="clear" w:color="auto" w:fill="E0F2FE"/>');
                        tcPrParts.push('<w:vAlign w:val="top"/>');

                        const cellBlocks = [];
                        const childEls = Array.from(cell.children || []).filter(ch => ['P', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'DIV'].includes(ch.tagName));
                        if (childEls.length > 0 && !cell.querySelector('table')) {
                            childEls.forEach(ch => {
                                if (ch.tagName === 'UL' || ch.tagName === 'OL') {
                                    Array.from(ch.children || []).forEach((li, liIdx) => {
                                        if (li.tagName === 'LI') {
                                            cellBlocks.push(buildParagraphXml(li, {
                                                prefixText: ch.tagName === 'OL' ? `${liIdx + 1}. ` : '• ',
                                                indentLeft: 280,
                                                hanging: 180,
                                                spacingBefore: 20,
                                                spacingAfter: 30,
                                                sz: '19'
                                            }));
                                        }
                                    });
                                } else {
                                    const pXml = buildParagraphXml(ch, { bold: isTh, spacingBefore: 20, spacingAfter: 30, sz: '19' });
                                    if (pXml) cellBlocks.push(pXml);
                                }
                            });
                        } else {
                            cellBlocks.push(buildParagraphXml(cell, { bold: isTh, spacingBefore: 20, spacingAfter: 30, sz: '19' }));
                        }
                        if (cellBlocks.length === 0) cellBlocks.push('<w:p/>');
                        return `<w:tc><w:tcPr>${tcPrParts.join('')}</w:tcPr>${cellBlocks.join('')}</w:tc>`;
                    }).join('');

                    return `<w:tr>${isHeaderRow ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cellsXml}</w:tr>`;
                }).join('');

                return `<w:tbl><w:tblPr>` +
                    `<w:tblW w:w="${usableWidth}" w:type="dxa"/>` +
                    `<w:tblBorders>` +
                    `<w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
                    `<w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
                    `<w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
                    `<w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
                    `<w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
                    `<w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>` +
                    `</w:tblBorders>` +
                    `<w:tblCellMar><w:top w:w="70" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar>` +
                    `</w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>${rowsXml}</w:tbl>` +
                    `<w:p><w:pPr><w:spacing w:before="0" w:after="100"/></w:pPr></w:p>`;
            };

            const bodyBlocks = [];
            const BLOCK_TAGS = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'UL', 'OL', 'TABLE', 'BLOCKQUOTE', 'PRE', 'HR']);

            const walkBody = (container) => {
                if (!container) return;
                Array.from(container.childNodes || []).forEach(node => {
                    if (node.nodeType === 3) {
                        const txt = String(node.nodeValue || '').trim();
                        if (txt) bodyBlocks.push(buildParagraphXml(txt, { spacingAfter: 80 }));
                        return;
                    }
                    if (node.nodeType !== 1) return;
                    const tag = String(node.tagName || '').toUpperCase();
                    if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'HEAD' || tag === 'NOSCRIPT') return;

                    if (tag === 'H1') {
                        bodyBlocks.push(buildParagraphXml(node, { style: 'Heading1', keepNext: true, spacingBefore: 220, spacingAfter: 100 }));
                    } else if (tag === 'H2') {
                        bodyBlocks.push(buildParagraphXml(node, { style: 'Heading2', keepNext: true, spacingBefore: 180, spacingAfter: 80 }));
                    } else if (tag === 'H3') {
                        bodyBlocks.push(buildParagraphXml(node, { style: 'Heading3', keepNext: true, spacingBefore: 140, spacingAfter: 60 }));
                    } else if (tag === 'H4' || tag === 'H5' || tag === 'H6') {
                        bodyBlocks.push(buildParagraphXml(node, { style: 'Heading4', keepNext: true, spacingBefore: 100, spacingAfter: 50 }));
                    } else if (tag === 'TABLE') {
                        const tXml = buildTableXml(node);
                        if (tXml) bodyBlocks.push(tXml);
                    } else if (tag === 'UL' || tag === 'OL') {
                        let liNum = 0;
                        Array.from(node.children || []).forEach(li => {
                            if (li.tagName === 'LI') {
                                liNum++;
                                bodyBlocks.push(buildParagraphXml(li, {
                                    prefixText: tag === 'OL' ? `${liNum}. ` : '• ',
                                    prefixBold: tag === 'OL',
                                    indentLeft: 420,
                                    hanging: 220,
                                    spacingBefore: 20,
                                    spacingAfter: 60
                                }));
                            }
                        });
                    } else if (tag === 'P' || tag === 'BLOCKQUOTE' || tag === 'PRE') {
                        bodyBlocks.push(buildParagraphXml(node, { spacingBefore: 40, spacingAfter: 100, indentLeft: tag === 'BLOCKQUOTE' ? 400 : 0 }));
                    } else if (tag === 'IMG') {
                        const info = registerDataImage(node.getAttribute('src'));
                        if (info) bodyBlocks.push(`<w:p>${buildImageRunXml(info)}</w:p>`);
                    } else if (tag === 'HR') {
                        bodyBlocks.push('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CBD5E1"/></w:pBdr></w:pPr></w:p>');
                    } else {
                        // Container (DIV, SECTION, ARTICLE, MAIN, SPAN, dll.): pecah jika punya child block
                        const hasChildBlock = Array.from(node.children || []).some(c =>
                            BLOCK_TAGS.has(String(c.tagName || '').toUpperCase()) ||
                            ['DIV', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER'].includes(String(c.tagName || '').toUpperCase())
                        );
                        if (hasChildBlock) {
                            walkBody(node);
                        } else if (String(node.textContent || '').trim() || node.querySelector('img')) {
                            bodyBlocks.push(buildParagraphXml(node, { spacingBefore: 30, spacingAfter: 80 }));
                        }
                    }
                });
            };

            walkBody(dom.body);
            if (bodyBlocks.length === 0) {
                bodyBlocks.push(buildParagraphXml('Dokumen Modul Ajar', {}));
            }

            const extDefaults = Array.from(usedExts).map(ext => {
                const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
                return `<Default Extension="${ext}" ContentType="${mime}"/>`;
            }).join('');

            zip.file('[Content_Types].xml',
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
                '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
                '<Default Extension="xml" ContentType="application/xml"/>' +
                extDefaults +
                '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
                '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
                '</Types>'
            );

            zip.file('_rels/.rels',
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
                '</Relationships>'
            );

            const mediaRels = mediaEntries.map(m =>
                `<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.fileName}"/>`
            ).join('');

            zip.file('word/_rels/document.xml.rels',
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
                mediaRels +
                '</Relationships>'
            );

            zip.file('word/styles.xml',
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
                '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault></w:docDefaults>' +
                '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
                '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="32"/><w:szCs w:val="32"/></w:rPr></w:style>' +
                '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:color w:val="1D4ED8"/><w:sz w:val="26"/><w:szCs w:val="26"/></w:rPr></w:style>' +
                '<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:color w:val="1E40AF"/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr></w:style>' +
                '<w:style w:type="paragraph" w:styleId="Heading4"><w:name w:val="heading 4"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:color w:val="334155"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:style>' +
                '</w:styles>'
            );

            zip.file('word/document.xml',
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
                'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
                `<w:body>${bodyBlocks.join('')}` +
                '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr>' +
                '</w:body>' +
                '</w:document>'
            );

            return await zip.generateAsync({
                type: 'base64',
                compression: 'DEFLATE',
                compressionOptions: { level: 6 }
            });
        }
        const wrapHtmlWordAsDocxBase64 = convertHtmlWordToNativeDocxBase64;

        async function prepareATPFilePayload(file) {
            if (!file) return null;
            const headBuf = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
            const isZipDocx = headBuf[0] === 0x50 && headBuf[1] === 0x4B;
            const isOleBinaryDoc = headBuf[0] === 0xD0 && headBuf[1] === 0xCF && headBuf[2] === 0x11 && headBuf[3] === 0xE0;
            const lowerName = String(file.name || '').toLowerCase();

            // Jika file HTML-Word (.doc dari DefenAI), bungkus ke .docx valid tanpa mengubah layout
            if (!isZipDocx && !isOleBinaryDoc && !lowerName.endsWith('.pdf') && typeof JSZip !== 'undefined') {
                const text = await file.text();
                if (/<\s*html|<\s*body|<\s*table/i.test(text)) {
                    const docxBase64 = await wrapHtmlWordAsDocxBase64(text);
                    const docxName = lowerName.endsWith('.docx')
                        ? file.name
                        : (lowerName.endsWith('.doc') ? file.name.slice(0, -4) + '.docx' : file.name + '.docx');
                    return {
                        fileData: docxBase64,
                        fileName: docxName,
                        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                    };
                }
            }

            const base64Data = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = (ev) => resolve(String(ev.target.result || '').split(',')[1] || '');
                reader.onerror = () => reject(new Error('Gagal membaca file.'));
                reader.readAsDataURL(file);
            });

            const fallbackMime = lowerName.endsWith('.pdf')
                ? 'application/pdf'
                : (lowerName.endsWith('.docx')
                    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                    : 'application/msword');

            return {
                fileData: base64Data,
                fileName: file.name,
                mimeType: file.type || fallbackMime
            };
        }

        window.simpanATPBatchFromWord = async function () {
            const list = window.appData.parsedWordATPs || [];
            if (list.length === 0) return;

            const batchMapel = (document.getElementById('atpMapel')?.value || '').trim();
            const batchFase = (document.getElementById('atpFase')?.value || '').trim();
            if (!batchMapel) {
                Swal.fire({ title: 'Perhatian', text: 'Silakan pilih Mata Pelajaran terlebih dahulu sebelum menyimpan.', icon: 'warning' });
                document.getElementById('atpMapel')?.focus();
                return;
            }

            const fileInput = document.getElementById('atpFile');
            const file = fileInput && fileInput.files && fileInput.files[0];
            if (file && file.size > 5 * 1024 * 1024) {
                Swal.fire({ title: 'Perhatian', text: 'Ukuran file tidak boleh lebih dari 5MB.', icon: 'warning' });
                return;
            }

            const btnBatch = document.getElementById('btnSimpanATPBatch');
            const btnSingle = document.getElementById('btnSimpanATP');
            const origBatchText = btnBatch ? btnBatch.textContent : '';
            if (btnBatch) {
                btnBatch.textContent = 'Mengemas .docx & Menyimpan Semua...';
                btnBatch.disabled = true;
            }
            if (btnSingle) btnSingle.disabled = true;

            const restoreBtns = () => {
                if (btnBatch) {
                    btnBatch.textContent = origBatchText;
                    btnBatch.disabled = false;
                }
                if (btnSingle) btnSingle.disabled = false;
            };

            const payloadItems = list.map(it => ({
                kode: it.kode,
                tp: it.tp,
                materi: it.materi,
                waktu: it.waktu,
                mapel: batchMapel,
                fase: batchFase
            }));

            const executeBatch = (filePayload) => {
                if (typeof google !== 'undefined' && google.script) {
                    google.script.run
                        .withSuccessHandler(res => {
                            restoreBtns();
                            if (res && res.success) {
                                closeModalATP();
                                loadDataATP();
                                Swal.fire({
                                    title: 'Berhasil!',
                                    text: `${res.count || payloadItems.length} ATP berhasil disimpan dengan 1 file ${filePayload ? filePayload.fileName : ''} dan kode unik: ${(res.kodes || payloadItems.map(p => p.kode)).join(', ')}`,
                                    icon: 'success'
                                });
                            } else {
                                Swal.fire({ title: 'Gagal', text: (res && res.message) || 'Gagal menyimpan batch ATP.', icon: 'error' });
                            }
                        })
                        .withFailureHandler(err => {
                            restoreBtns();
                            Swal.fire({
                                title: 'Error',
                                text: (err && err.message) ? err.message : 'Gagal menghubungi server. Pastikan Code.gs versi terbaru sudah di-deploy.',
                                icon: 'error'
                            });
                        })
                        .tambahATPBatch(payloadItems, filePayload);
                } else {
                    restoreBtns();
                }
            };

            try {
                const filePayload = file ? await prepareATPFilePayload(file) : null;
                executeBatch(filePayload);
            } catch (err) {
                restoreBtns();
                Swal.fire({ title: 'Error', text: err.message || 'Gagal memproses file Word.', icon: 'error' });
            }
        };

        // Modal Handlers ATP
        window.showModalATP = function () {
            populateAtpMapelAndFaseSelects();
            document.getElementById('atpMode').value = 'add';
            document.getElementById('modalATPTitle').textContent = 'Tambah ATP Baru';
            document.getElementById('formATP').reset();
            resetATPParseUI();

            const activeFilterMapel = (document.getElementById('atpFilterMapel')?.value || '').trim();
            if (activeFilterMapel) {
                setSelectValueEnsuringOption(document.getElementById('atpMapel'), activeFilterMapel);
            }
            const activeFilterFase = (document.getElementById('atpFilterFase')?.value || '').trim();
            if (activeFilterFase && !/^fase\s+[a-f]$/i.test(activeFilterFase)) {
                setSelectValueEnsuringOption(document.getElementById('atpFase'), normalizeFaseOption(activeFilterFase, false));
            }

            window.applyNextUniqueATPKode(false);
            document.getElementById('modalATP').classList.add('active');
        };

        window.closeModalATP = function () {
            document.getElementById('modalATP').classList.remove('active');
        };

        window.editATP = function (kode) {
            const atpData = window.appData.atp.find(a => a.kode == kode);
            if (atpData) {
                populateAtpMapelAndFaseSelects();
                resetATPParseUI();
                document.getElementById('atpMode').value = 'edit';
                document.getElementById('atpKodeLama').value = atpData.kode;
                document.getElementById('modalATPTitle').textContent = 'Edit ATP';

                setSelectValueEnsuringOption(document.getElementById('atpMapel'), atpData.mapel || '');
                const normFase = normalizeFaseOption(atpData.fase || '', false) || atpData.fase || '';
                setSelectValueEnsuringOption(document.getElementById('atpFase'), normFase);

                document.getElementById('atpKode').value = atpData.kode;
                document.getElementById('atpTp').value = atpData.tp;
                document.getElementById('atpMateri').value = atpData.materi;
                document.getElementById('atpWaktu').value = atpData.waktu;

                document.getElementById('modalATP').classList.add('active');
            }
        };

        window.simpanATP = async function () {
            const form = document.getElementById('formATP');
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }

            const mode = document.getElementById('atpMode').value;
            const btn = document.getElementById('btnSimpanATP');
            const originalText = btn.textContent;
            btn.textContent = "Menyimpan...";
            btn.disabled = true;

            const dataBaru = {
                kode: document.getElementById('atpKode').value,
                tp: document.getElementById('atpTp').value,
                materi: document.getElementById('atpMateri').value,
                waktu: document.getElementById('atpWaktu').value,
                mapel: (document.getElementById('atpMapel')?.value || '').trim(),
                fase: (document.getElementById('atpFase')?.value || '').trim()
            };

            const fileInput = document.getElementById('atpFile');
            if (fileInput && fileInput.files.length > 0) {
                const file = fileInput.files[0];
                if (file.size > 5 * 1024 * 1024) { // 5MB limit
                    Swal.fire({ title: 'Perhatian', text: 'Ukuran file tidak boleh lebih dari 5MB.', icon: 'warning' });
                    btn.textContent = originalText;
                    btn.disabled = false;
                    return;
                }

                btn.textContent = "Mengemas .docx & Menyimpan...";
                try {
                    const filePayload = await prepareATPFilePayload(file);
                    if (filePayload) {
                        dataBaru.fileData = filePayload.fileData;
                        dataBaru.fileName = filePayload.fileName;
                        dataBaru.mimeType = filePayload.mimeType;
                    }
                    sendSimpanATPRequest(mode, dataBaru, btn, originalText);
                } catch (err) {
                    btn.textContent = originalText;
                    btn.disabled = false;
                    Swal.fire({ title: 'Error', text: err.message || 'Gagal memproses file.', icon: 'error' });
                }
            } else {
                sendSimpanATPRequest(mode, dataBaru, btn, originalText);
            }
        };

        function sendSimpanATPRequest(mode, dataBaru, btn, originalText) {
            if (typeof google !== 'undefined' && google.script) {
                if (mode === 'add') {
                    google.script.run.withSuccessHandler(res => {
                        btn.textContent = originalText;
                        btn.disabled = false;
                        if (res.success) {
                            closeModalATP();
                            loadDataATP();
                            Swal.fire({ title: 'Berhasil', text: 'ATP berhasil disimpan!', icon: 'success', timer: 1500, showConfirmButton: false });
                        } else {
                            Swal.fire({ title: 'Gagal', text: res.message, icon: 'error' });
                        }
                    }).tambahATP(dataBaru);
                } else {
                    const kodeLama = document.getElementById('atpKodeLama').value;
                    google.script.run.withSuccessHandler(res => {
                        btn.textContent = originalText;
                        btn.disabled = false;
                        if (res.success) {
                            closeModalATP();
                            loadDataATP();
                            Swal.fire({ title: 'Berhasil', text: 'ATP berhasil diperbarui!', icon: 'success', timer: 1500, showConfirmButton: false });
                        } else {
                            Swal.fire({ title: 'Gagal', text: res.message, icon: 'error' });
                        }
                    }).editATP(kodeLama, dataBaru);
                }
            } else {
                setTimeout(() => {
                    if (mode === 'add') {
                        if (dataBaru.fileData) dataBaru.linkFile = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";
                        window.appData.atp.push(dataBaru);
                    } else {
                        const kodeLama = document.getElementById('atpKodeLama').value;
                        const index = window.appData.atp.findIndex(a => a.kode == kodeLama);
                        if (index > -1) {
                            if (dataBaru.fileData) dataBaru.linkFile = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf";
                            else dataBaru.linkFile = window.appData.atp[index].linkFile;
                            window.appData.atp[index] = dataBaru;
                        }
                    }
                    btn.textContent = originalText;
                    btn.disabled = false;
                    closeModalATP();
                    renderGridATP();
                }, 500);
            }
        }

        window.konfirmasiHapusATP = function (kode) {
            Swal.fire({
                title: 'Apakah Anda yakin?',
                text: `Anda akan menghapus ATP dengan Kode ${kode}?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#3085d6',
                confirmButtonText: 'Ya, hapus!',
                cancelButtonText: 'Batal'
            }).then((result) => {
                if (result.isConfirmed) {
                    if (typeof google !== 'undefined' && google.script) {
                        google.script.run.withSuccessHandler(res => {
                            if (res.success) {
                                loadDataATP();
                                Swal.fire('Terhapus!', 'Data ATP berhasil dihapus.', 'success');
                            } else {
                                Swal.fire('Gagal', res.message, 'error');
                            }
                        }).hapusATP(kode);
                    } else {
                        window.appData.atp = window.appData.atp.filter(a => a.kode != kode);
                        renderGridATP();
                        Swal.fire('Terhapus!', 'Data ATP berhasil dihapus secara lokal.', 'success');
                    }
                }
            });
        };

        window.openEditATPGroup = function (groupIdx) {
            const groups = window.appData.atpGroups || [];
            const group = groups[groupIdx];
            if (!group || !group.items || group.items.length === 0) return;

            populateAtpMapelAndFaseSelects();
            window.appData.editingATPGroupIdx = groupIdx;
            const titleEl = document.getElementById('modalEditATPGroupTitle');
            const listEl = document.getElementById('editGroupAtpItems');
            const fileEl = document.getElementById('editGroupAtpFile');
            const mapelSel = document.getElementById('editGroupAtpMapel');
            const faseSel = document.getElementById('editGroupAtpFase');
            if (fileEl) fileEl.value = '';

            const distinctMapels = Array.from(new Set(group.items.map(it => String(it.mapel || '').trim()).filter(Boolean)));
            const distinctFases = Array.from(new Set(group.items.map(it => String(it.fase || '').trim()).filter(Boolean)));
            setSelectValueEnsuringOption(mapelSel, distinctMapels.length === 1 ? distinctMapels[0] : '');
            const singleFase = distinctFases.length === 1 ? (normalizeFaseOption(distinctFases[0], false) || distinctFases[0]) : '';
            setSelectValueEnsuringOption(faseSel, singleFase);

            if (titleEl) {
                titleEl.textContent = `Edit Kartu Modul ATP (${group.items[0].kode} – ${group.items[group.items.length - 1].kode} • ${group.items.length} TP)`;
            }
            if (listEl) {
                listEl.innerHTML = group.items.map((atp, idx) => `
                    <div class="atp-edit-group-row" data-old-kode="${escapeHtml(atp.kode)}" data-old-mapel="${escapeHtml(atp.mapel || '')}" data-old-fase="${escapeHtml(atp.fase || '')}">
                        <div class="atp-edit-group-grid">
                            <div class="form-group" style="margin:0;">
                                <label style="font-size:11.5px;">Kode</label>
                                <input type="text" class="edit-grp-kode" value="${escapeHtml(atp.kode)}" required style="padding:8px;">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label style="font-size:11.5px;">Materi Pokok</label>
                                <input type="text" class="edit-grp-materi" value="${escapeHtml(atp.materi || '')}" required style="padding:8px;">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label style="font-size:11.5px;">Alokasi Waktu</label>
                                <input type="text" class="edit-grp-waktu" value="${escapeHtml(atp.waktu || '')}" required style="padding:8px;">
                            </div>
                        </div>
                        <div class="form-group" style="margin:0;">
                            <label style="font-size:11.5px;">Tujuan Pembelajaran (TP ${idx + 1})</label>
                            <textarea class="edit-grp-tp" rows="2" required style="width:100%; padding:8px; border:1px solid var(--border-color); border-radius:8px; font-family:inherit; font-size:13px; resize:vertical;">${escapeHtml(atp.tp || '')}</textarea>
                        </div>
                    </div>
                `).join('');
            }
            document.getElementById('modalEditATPGroup')?.classList.add('active');
        };

        window.closeModalEditATPGroup = function () {
            document.getElementById('modalEditATPGroup')?.classList.remove('active');
        };

        function callGasAsync(fnName, ...args) {
            return new Promise((resolve, reject) => {
                if (typeof google === 'undefined' || !google.script) {
                    reject(new Error('GAS tidak tersedia.'));
                    return;
                }
                const runner = google.script.run
                    .withSuccessHandler(resolve)
                    .withFailureHandler(reject);
                runner[fnName](...args);
            });
        }

        window.simpanEditATPGroup = async function () {
            const rows = Array.from(document.querySelectorAll('#editGroupAtpItems .atp-edit-group-row'));
            if (rows.length === 0) return;

            const chosenMapel = (document.getElementById('editGroupAtpMapel')?.value || '').trim();
            const chosenFase = (document.getElementById('editGroupAtpFase')?.value || '').trim();

            const updates = [];
            for (const row of rows) {
                const oldKode = row.getAttribute('data-old-kode') || '';
                const oldMapel = row.getAttribute('data-old-mapel') || '';
                const oldFase = row.getAttribute('data-old-fase') || '';
                const kode = row.querySelector('.edit-grp-kode')?.value.trim() || '';
                const materi = row.querySelector('.edit-grp-materi')?.value.trim() || '';
                const waktu = row.querySelector('.edit-grp-waktu')?.value.trim() || '';
                const tp = row.querySelector('.edit-grp-tp')?.value.trim() || '';
                if (!kode || !materi || !waktu || !tp) {
                    Swal.fire('Perhatian', 'Semua kolom Kode, Materi Pokok, Alokasi Waktu, dan TP wajib diisi.', 'warning');
                    return;
                }
                updates.push({
                    oldKode,
                    kode,
                    tp,
                    materi,
                    waktu,
                    mapel: chosenMapel || oldMapel,
                    fase: chosenFase || oldFase
                });
            }

            const fileInput = document.getElementById('editGroupAtpFile');
            const file = fileInput && fileInput.files && fileInput.files[0];
            if (file && file.size > 5 * 1024 * 1024) {
                Swal.fire('Perhatian', 'Ukuran file tidak boleh lebih dari 5MB.', 'warning');
                return;
            }

            const btn = document.getElementById('btnSimpanEditATPGroup');
            const origText = btn ? btn.textContent : '';
            if (btn) { btn.textContent = 'Menyimpan Perubahan...'; btn.disabled = true; }

            try {
                const filePayload = file ? await prepareATPFilePayload(file) : null;
                if (typeof google !== 'undefined' && google.script) {
                    let batchDone = false;
                    try {
                        const res = await callGasAsync('editATPGroup', updates, filePayload);
                        if (res && res.success) batchDone = true;
                        else if (res && res.message && !String(res.message).includes('tidak dikenali')) {
                            throw new Error(res.message);
                        }
                    } catch (err) {
                        if (!String(err && err.message || err).includes('tidak dikenali')) throw err;
                    }

                    if (!batchDone) {
                        // Fallback ke editATP satu per satu jika Code.gs versi baru belum di-deploy
                        let sharedLink = undefined;
                        for (let i = 0; i < updates.length; i++) {
                            const u = updates[i];
                            const payload = {
                                kode: u.kode,
                                tp: u.tp,
                                materi: u.materi,
                                waktu: u.waktu,
                                mapel: u.mapel,
                                fase: u.fase
                            };
                            if (i === 0 && filePayload) {
                                payload.fileData = filePayload.fileData;
                                payload.fileName = filePayload.fileName;
                                payload.mimeType = filePayload.mimeType;
                            } else if (sharedLink !== undefined) {
                                payload.linkFile = sharedLink;
                            }
                            const r = await callGasAsync('editATP', u.oldKode, payload);
                            if (!r || !r.success) throw new Error((r && r.message) || `Gagal memperbarui ${u.oldKode}`);
                        }
                    }

                    window.closeModalEditATPGroup();
                    loadDataATP();
                    Swal.fire({ icon: 'success', title: 'Berhasil!', text: `${updates.length} TP pada kartu berhasil diperbarui.`, timer: 1600, showConfirmButton: false });
                } else {
                    window.closeModalEditATPGroup();
                    renderGridATP();
                }
            } catch (err) {
                Swal.fire('Gagal', err.message || 'Gagal memperbarui kartu ATP.', 'error');
            } finally {
                if (btn) { btn.textContent = origText; btn.disabled = false; }
            }
        };

        window.konfirmasiHapusATPGroup = function (groupIdx) {
            const groups = window.appData.atpGroups || [];
            const group = groups[groupIdx];
            if (!group || !group.items || group.items.length === 0) return;

            const kodes = group.items.map(a => String(a.kode || '').trim()).filter(Boolean);
            Swal.fire({
                title: `Hapus Seluruh Kartu (${kodes.length} TP)?`,
                html: `<p style="font-size:13.5px; margin-bottom:6px;">Semua TP dalam kartu ini akan dihapus dari daftar ATP:</p>` +
                    `<code style="font-size:12px;">${escapeHtml(kodes.join(', '))}</code>`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#3085d6',
                confirmButtonText: `Ya, Hapus Semua (${kodes.length} TP)`,
                cancelButtonText: 'Batal'
            }).then(async (result) => {
                if (!result.isConfirmed) return;
                if (typeof google === 'undefined' || !google.script) {
                    const setK = new Set(kodes);
                    window.appData.atp = window.appData.atp.filter(a => !setK.has(String(a.kode || '').trim()));
                    renderGridATP();
                    if (typeof updateDashboardStats === 'function') updateDashboardStats();
                    Swal.fire('Terhapus!', 'Kartu ATP berhasil dihapus secara lokal.', 'success');
                    return;
                }

                Swal.fire({ title: 'Menghapus Kartu...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                try {
                    let deletedOk = false;
                    try {
                        const res = await callGasAsync('hapusATPBulk', kodes, group.linkFile || '');
                        if (res && res.success) deletedOk = true;
                        else if (res && res.message && !String(res.message).includes('tidak dikenali')) {
                            throw new Error(res.message);
                        }
                    } catch (err) {
                        if (!String(err && err.message || err).includes('tidak dikenali')) throw err;
                    }

                    if (!deletedOk) {
                        // Fallback jika Code.gs belum di-deploy versi baru
                        for (let i = 0; i < kodes.length; i++) {
                            const r = await callGasAsync('hapusATP', kodes[i]);
                            if (!r || !r.success) throw new Error((r && r.message) || `Gagal menghapus ${kodes[i]}`);
                        }
                    }

                    loadDataATP();
                    Swal.fire('Terhapus!', `Seluruh ${kodes.length} TP dalam kartu berhasil dihapus.`, 'success');
                } catch (err) {
                    Swal.fire('Gagal', err.message || 'Gagal menghapus kartu ATP.', 'error');
                }
            });
        };

        function parseNilaiResponse(response) {
            // getDataNilai di server mengembalikan array langsung (format asli)
            if (Array.isArray(response)) {
                return response;
            }
            // Fallback: jika versi baru mengembalikan {success, data}
            if (response && Array.isArray(response.data)) {
                return response.data;
            }
            return [];
        }

        function compareStudentNames(a, b) {
            const na = String((a && (a.nama !== undefined ? a.nama : a['Nama Siswa'])) || '').trim();
            const nb = String((b && (b.nama !== undefined ? b.nama : b['Nama Siswa'])) || '').trim();
            const cmp = na.localeCompare(nb, 'id', { sensitivity: 'base' });
            if (cmp !== 0) return cmp;
            const ka = String((a && (a.kelas !== undefined ? a.kelas : a['Kelas'])) || '').trim();
            const kb = String((b && (b.kelas !== undefined ? b.kelas : b['Kelas'])) || '').trim();
            return ka.localeCompare(kb, 'id', { sensitivity: 'base' });
        }
        window.compareStudentNames = compareStudentNames;

        function normalizeKelasKey(val) {
            return String(val || '').replace(/\s+/g, ' ').trim().toLowerCase();
        }

        function extractKelasTingkat(val) {
            const s = String(val || '').trim().toUpperCase();
            if (!s) return '';
            if (/^XII(?:\b|[\s\-_/0-9])|^12(?:\b|[\s\-_/])/.test(s)) return 'XII';
            if (/^XI(?:\b|[\s\-_/0-9])|^11(?:\b|[\s\-_/])/.test(s)) return 'XI';
            if (/^X(?:\b|[\s\-_/0-9])|^10(?:\b|[\s\-_/])/.test(s)) return 'X';
            if (/^IX(?:\b|[\s\-_/0-9])|^9(?:\b|[\s\-_/])/.test(s)) return 'IX';
            if (/^VIII(?:\b|[\s\-_/0-9])|^8(?:\b|[\s\-_/])/.test(s)) return 'VIII';
            if (/^VII(?:\b|[\s\-_/0-9])|^7(?:\b|[\s\-_/])/.test(s)) return 'VII';
            return '';
        }

        function isAggregateKelasSelection(kelasVal) {
            const k = String(kelasVal || '').trim();
            return k === 'Semua Kelas' || /^Semua Kelas\s+(XII|XI|X|IX|VIII|VII)$/i.test(k);
        }

        function matchesKelasFilter(rowKelas, filterKelas) {
            const f = String(filterKelas || '').trim();
            if (!f || f === 'Semua Kelas') return true;
            const lvlMatch = f.match(/^Semua Kelas\s+(XII|XI|X|IX|VIII|VII)$/i);
            if (lvlMatch) {
                return extractKelasTingkat(rowKelas) === lvlMatch[1].toUpperCase();
            }
            return normalizeKelasKey(rowKelas) === normalizeKelasKey(f);
        }

        function getAvailableLevelFilterOptions(kelasList) {
            const order = ['VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
            const found = new Set();
            (kelasList || []).forEach(k => {
                const lvl = extractKelasTingkat(k);
                if (lvl) found.add(lvl);
            });
            return order.filter(lvl => found.has(lvl)).map(lvl => `Semua Kelas ${lvl}`);
        }

        window.isAggregateKelasSelection = isAggregateKelasSelection;
        window.matchesKelasFilter = matchesKelasFilter;

        function isSameAsesmenCategory(a, b) {
            const norm = (v) => {
                const c = String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                if (c.includes('bab') || c.includes('lingkupmateri')) return 'sumatif_bab';
                if (c.includes('semester') || c === 'psas' || c === 'sas' || c === 'pas' || c === 'pat') return 'sumatif_semester';
                if (c.includes('formatif')) return 'formatif';
                return c;
            };
            return norm(a) === norm(b);
        }

        function buildNilaiSignature(list) {
            if (!Array.isArray(list) || list.length === 0) return '0';
            return list.map(d => {
                const s = Array.isArray(d.scores) ? d.scores.map(v => (v === null || v === undefined ? '' : String(v))).join(',') : '';
                return `${(d.kelas || '').trim()}|${(d.nis || '').trim()}|${(d.mapel || '').trim()}|${(d.asesmen || '').trim()}|${(d.deskripsiTP || '').trim()}|${s}|${d.rata ?? ''}`;
            }).join('\n');
        }

        function refreshActiveNilaiViews(options) {
            const opts = options || {};
            if (typeof updateDashboardStats === 'function') {
                updateDashboardStats();
            }
            if (typeof renderRekapNilaiTable === 'function' &&
                document.getElementById('rekap-nilai-kelas')?.value &&
                document.getElementById('rekap-nilai-mapel')?.value) {
                renderRekapNilaiTable();
            }
            if (typeof window.renderRaporTable === 'function' &&
                document.getElementById('rapor-kelas')?.value &&
                document.getElementById('rapor-mapel')?.value) {
                window.renderRaporTable();
            }
            if (document.getElementById('analitik-progress')?.classList.contains('active') &&
                typeof renderAnalitikCharts === 'function') {
                renderAnalitikCharts();
            }

            if (!opts.skipBukuNilai && typeof window.syncBukuNilaiUI === 'function') {
                const k = document.getElementById('nilai-kelas')?.value;
                const m = document.getElementById('nilai-mapel')?.value;
                const isEditingInput = !!document.activeElement?.closest?.('#penilaian-buku-nilai input, #penilaian-buku-nilai textarea');
                if (k && m && (opts.forceBukuNilaiSync || (!window.appData.bukuNilaiDirty && !isEditingInput))) {
                    window.syncBukuNilaiUI({ preservePage: !opts.forceBukuNilaiSync });
                }
            }
        }

        function applySavedNilaiToLocalCache(metaData, arraySiswa) {
            if (!metaData || !Array.isArray(arraySiswa)) return;
            const k = String(metaData.kelas || '').trim();
            const m = String(metaData.mapel || '').trim();
            const a = String(metaData.asesmen || '').trim();

            const existing = Array.isArray(window.appData.nilaiData) ? window.appData.nilaiData : [];
            const incomingNisSet = new Set(arraySiswa.map(s => String(s.nis || '').trim()).filter(Boolean));
            const preserveOthers = Boolean(metaData.preserveOtherStudents);

            const kept = existing.filter(d => {
                const sameMapelAses = String(d.mapel || '').trim().toLowerCase() === m.toLowerCase() &&
                    isSameAsesmenCategory(d.asesmen, a);
                if (!sameMapelAses) return true;
                if (preserveOthers) {
                    const rNis = String(d.nis || '').trim();
                    return !(rNis && incomingNisSet.has(rNis));
                }
                return normalizeKelasKey(d.kelas) !== normalizeKelasKey(k);
            });

            const nowIso = new Date().toISOString();
            const added = arraySiswa.map(s => {
                const padded = [];
                for (let j = 0; j < 10; j++) {
                    const v = s.scores && s.scores[j] !== undefined && s.scores[j] !== '' ? Number(s.scores[j]) : null;
                    padded.push(Number.isNaN(v) ? null : v);
                }
                return {
                    timestamp: nowIso,
                    kelas: s.kelas || k,
                    nis: String(s.nis || '').trim(),
                    nama: s.nama || '',
                    mapel: m,
                    asesmen: a,
                    deskripsiTP: metaData.deskripsiTP || '',
                    scores: padded,
                    rata: s.rata
                };
            });

            window.appData.nilaiData = kept.concat(added);
            window.appData.lastNilaiSignature = buildNilaiSignature(window.appData.nilaiData);
            window.appData.lastNilaiSyncAt = Date.now();
            window.appData.bukuNilaiDirty = false;
            refreshActiveNilaiViews({ skipBukuNilai: true });
        }

        window.refreshNilaiSilently = function (options) {
            const opts = options || {};
            const force = !!opts.force;
            const includeNarasi = !!opts.includeNarasi;
            const forceBukuNilaiSync = !!opts.forceBukuNilaiSync;
            const onDone = typeof opts.onDone === 'function' ? opts.onDone : null;

            if (typeof google === 'undefined' || !google.script) {
                refreshActiveNilaiViews({ forceBukuNilaiSync });
                if (onDone) onDone(false, false);
                return;
            }

            const elapsed = Date.now() - (window.appData.lastNilaiSyncAt || 0);
            if (!force && (window.appData.nilaiSyncInFlight || elapsed < 8000)) {
                if (onDone) onDone(true, false);
                return;
            }

            window.appData.nilaiSyncInFlight = true;
            google.script.run
                .withSuccessHandler(function (response) {
                    window.appData.nilaiSyncInFlight = false;
                    window.appData.lastNilaiSyncAt = Date.now();

                    const nextList = parseNilaiResponse(response);
                    const prevSig = window.appData.lastNilaiSignature || '';
                    const nextSig = buildNilaiSignature(nextList);
                    const changed = prevSig !== nextSig;

                    window.appData.nilaiData = nextList;
                    window.appData.lastNilaiSignature = nextSig;

                    if (changed || force || forceBukuNilaiSync) {
                        refreshActiveNilaiViews({ forceBukuNilaiSync });
                    }

                    if (includeNarasi && typeof google !== 'undefined' && google.script) {
                        if (typeof window.loadKonversiDataFromServer === 'function') {
                            window.loadKonversiDataFromServer(false, true);
                        }
                        const pPayloadN = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
                        google.script.run
                            .withSuccessHandler(function (narasiRes) {
                                window.appData.narasiCache = {};
                                if (narasiRes && narasiRes.success && Array.isArray(narasiRes.data)) {
                                    narasiRes.data.forEach(item => {
                                        window.appData.narasiCache[item.nis] = item;
                                    });
                                }
                                refreshActiveNilaiViews({ skipBukuNilai: true });
                                if (onDone) onDone(true, changed);
                            })
                            .withFailureHandler(function () {
                                if (onDone) onDone(true, changed);
                            })
                            .getSemuaNarasi(pPayloadN);
                    } else if (onDone) {
                        onDone(true, changed);
                    }
                })
                .withFailureHandler(function (error) {
                    window.appData.nilaiSyncInFlight = false;
                    console.error("Gagal sinkronisasi Data Nilai:", error);
                    if (onDone) onDone(false, false, error);
                })
                .getDataNilai(typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
        };

        function loadBukuNilai() {
            window.refreshNilaiSilently({ force: true });
        }

        function maybeAutoRefreshActiveNilaiView() {
            if (document.visibilityState && document.visibilityState !== 'visible') return;
            if (!window.appData.currentUser) return;
            const activeSection = document.querySelector('.view-section.active');
            const activeId = activeSection ? activeSection.id : '';
            const watchedViews = ['penilaian-rekap-nilai', 'penilaian-rapor', 'penilaian-buku-nilai', 'analitik-progress', 'dashboard'];
            if (!watchedViews.includes(activeId)) return;

            if (activeId === 'penilaian-buku-nilai') {
                const isEditingInput = !!document.activeElement?.closest?.('#penilaian-buku-nilai input, #penilaian-buku-nilai textarea');
                if (window.appData.bukuNilaiDirty || isEditingInput) return;
            }

            window.refreshNilaiSilently({
                includeNarasi: activeId === 'penilaian-rekap-nilai' || activeId === 'penilaian-rapor'
            });
        }

        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                maybeAutoRefreshActiveNilaiView();
            }
        });
        window.addEventListener('focus', () => {
            maybeAutoRefreshActiveNilaiView();
        });
        setInterval(maybeAutoRefreshActiveNilaiView, 25000);

        document.getElementById('penilaian-buku-nilai')?.addEventListener('input', (e) => {
            const id = e.target?.id || '';
            if (id === 'nilai-search' || id === 'nilai-kelas' || id === 'nilai-mapel' || id === 'nilai-menu') return;
            if (e.target.closest('#tp-manager-container') || e.target.classList?.contains('grade-input-dynamic')) {
                window.appData.bukuNilaiDirty = true;
            }
        });
        document.getElementById('modalRincianAsesmenTP')?.addEventListener('input', () => {
            window.appData.bukuNilaiDirty = true;
        });

        function parseDataSiswa(rawData) {
            if (!rawData || rawData.length <= 1) {
                console.warn("Data siswa kosong atau hanya berisi header.");
                return;
            }

            // Hapus header (baris pertama)
            const headers = rawData[0];
            const rows = rawData.slice(1);

            const parsedSiswa = [];
            const uniqueKelas = new Set();

            // Deteksi opsional jika ada kolom header NISN / Foto secara eksplisit
            const colIdxNisn = Array.isArray(headers) ? headers.findIndex(h => String(h || '').trim().toLowerCase() === 'nisn') : -1;
            const colIdxFoto = Array.isArray(headers) ? headers.findIndex(h => /foto/i.test(String(h || '').trim())) : -1;
            const isUrlLink = (val) => /^(https?:\/\/|www\.)/i.test(val) || /googleusercontent\.com|drive\.google\.com|blogspot\.com/i.test(val);

            rows.forEach(row => {
                // Asumsi urutan kolom: Kelas(0), NIS(1), Nama(2), L/P(3), Menu(4), Prestasi(5 opsional), NISN/Foto(6 opsional)
                const kelas = row[0] ? row[0].toString().trim() : '';
                const nis = row[1] ? row[1].toString().trim() : '';
                const nama = row[2] ? row[2].toString().trim() : '';
                const jk = row[3] ? row[3].toString().trim() : '';
                const menu = row[4] ? row[4].toString().trim() : '';
                const prestasi = row[5] ? row[5].toString().trim() : '';
                const rawCol6 = row[6] ? row[6].toString().trim() : '';
                const rawExplicitNisn = (colIdxNisn >= 0 && row[colIdxNisn] !== undefined) ? String(row[colIdxNisn] || '').trim() : rawCol6;
                const nisn = isUrlLink(rawExplicitNisn) ? '' : rawExplicitNisn;
                const rawExplicitFoto = (colIdxFoto >= 0 && row[colIdxFoto] !== undefined) ? String(row[colIdxFoto] || '').trim() : '';
                const foto = rawExplicitFoto || (isUrlLink(rawCol6) ? rawCol6 : '');

                if (kelas && nama) {
                    parsedSiswa.push({ kelas, nis, nama, jk, menu, prestasi, nisn, foto });
                    uniqueKelas.add(kelas);
                }
            });

            parsedSiswa.sort(compareStudentNames);
            window.appData.siswa = parsedSiswa;
            // Urutkan kelas secara alfabetis
            window.appData.kelasList = Array.from(uniqueKelas).sort();

            console.log("Data Siswa Ter-load:", window.appData.siswa.length, "siswa");

            populateKelasDropdowns();
            populateMenuDropdown();
            updateDashboardStats();
            if (document.getElementById('pelaksanaan-kartu')?.classList.contains('active') && typeof window.renderKartuPelajar === 'function') {
                window.renderKartuPelajar();
            }
        }

        window.navigateDashboardTo = function (targetId, openAtpModal, filterKelas, filterMapel) {
            const nav = document.querySelector(`.nav-item[data-target="${targetId}"]`);
            if (nav) nav.click();
            if (openAtpModal && typeof window.showModalATP === 'function') {
                setTimeout(() => window.showModalATP(), 120);
            }
            if (targetId === 'penilaian-rekap-nilai' && filterKelas) {
                setTimeout(() => {
                    const kSel = document.getElementById('rekap-nilai-kelas');
                    const mSel = document.getElementById('rekap-nilai-mapel');
                    if (kSel) kSel.value = filterKelas;
                    if (mSel && filterMapel) {
                        mSel.value = filterMapel;
                    } else if (mSel && !mSel.value && mSel.options.length > 1) {
                        mSel.selectedIndex = 1;
                    }
                    if (typeof renderRekapNilaiTable === 'function') renderRekapNilaiTable();
                }, 120);
            }
        };

        function updateDashboardStats() {
            const p = window.appData.pengaturan || {};
            const kelasList = window.appData.kelasList || [];
            const siswaList = window.appData.siswa || [];
            const atpList = window.appData.atp || [];
            const nilaiList = window.appData.nilaiData || [];
            const bobot = typeof getBobotConfig === 'function' ? getBobotConfig() : { f: 30, m: 40, s: 30 };

            // Dropdown Mapel Dashboard & Hitung KKM efektif
            const mapelSelect = document.getElementById('dash-mapel-select');
            const uniqueMapels = Array.from(new Set(nilaiList.map(d => String(d.mapel || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'id'));
            if (mapelSelect) {
                const prevVal = mapelSelect.value;
                mapelSelect.innerHTML = '<option value="">Semua Mata Pelajaran</option>';
                uniqueMapels.forEach(m => {
                    const opt = document.createElement('option');
                    opt.value = m;
                    opt.textContent = m;
                    mapelSelect.appendChild(opt);
                });
                if (prevVal && uniqueMapels.includes(prevVal)) {
                    mapelSelect.value = prevVal;
                }
            }
            const selectedMapel = mapelSelect ? mapelSelect.value : '';
            const kkmVal = typeof window.getKKMForMapel === 'function'
                ? window.getKKMForMapel(selectedMapel)
                : (p['KKM'] !== undefined && p['KKM'] !== '' && !isNaN(parseFloat(p['KKM'])) ? parseFloat(p['KKM']) : 75);

            // 1. System Badges
            const badgesEl = document.getElementById('dash-system-badges');
            if (badgesEl) {
                const loginSiswaStatus = String(p['Login Siswa Aktif'] || 'Nonaktif').trim();
                const isStudentOn = ['aktif', 'true', 'ya', '1'].includes(loginSiswaStatus.toLowerCase());
                const effPeriodDash = typeof window.getEffectiveMetaPeriod === 'function'
                    ? window.getEffectiveMetaPeriod()
                    : { semester: p['Semester'] || '1 / Ganjil', tahunPelajaran: p['Tahun Pelajaran'] || '2026-2027' };
                const kkmLabelText = selectedMapel ? `🎯 KKM ${escapeHtml(selectedMapel)}: ${kkmVal}` : `🎯 KKM Default: ${kkmVal}`;
                badgesEl.innerHTML = `
                    <span class="dash-sys-pill">📅 ${escapeHtml(effPeriodDash.semester)}</span>
                    <span class="dash-sys-pill">🗓️ ${escapeHtml(effPeriodDash.tahunPelajaran)}</span>
                    <span class="dash-sys-pill">${kkmLabelText}</span>
                    <span class="dash-sys-pill">⚖️ Bobot: ${bobot.f}% / ${bobot.m}% / ${bobot.s}%</span>
                    <span class="dash-sys-pill">🎓 Login Siswa: <strong style="color:${isStudentOn ? '#10b981' : '#94a3b8'};">${isStudentOn ? 'Aktif' : 'Nonaktif'}</strong></span>
                `;
            }

            // 2. KPI Kelas & Siswa
            const totalKelasEl = document.getElementById('dash-total-kelas');
            const subKelasEl = document.getElementById('dash-sub-kelas');
            const totalSiswaEl = document.getElementById('dash-total-siswa');
            const subSiswaEl = document.getElementById('dash-sub-siswa');

            if (totalKelasEl) totalKelasEl.textContent = kelasList.length;
            if (subKelasEl) {
                subKelasEl.textContent = kelasList.length > 0
                    ? kelasList.slice(0, 4).join(', ') + (kelasList.length > 4 ? ` (+${kelasList.length - 4})` : '')
                    : 'Belum ada rombel';
            }

            let countL = 0, countP = 0, countPrestasi = 0;
            siswaList.forEach(s => {
                const jk = String(s.jk || '').trim().toUpperCase();
                if (jk.startsWith('L')) countL++;
                else if (jk.startsWith('P')) countP++;
                if (s.prestasi && String(s.prestasi).trim() !== '') countPrestasi++;
            });
            if (totalSiswaEl) totalSiswaEl.textContent = siswaList.length;
            if (subSiswaEl) {
                subSiswaEl.textContent = siswaList.length > 0
                    ? `${countL} L • ${countP} P` + (countPrestasi > 0 ? ` • ${countPrestasi} Prestasi` : '')
                    : 'Belum ada data siswa';
            }

            // 3. KPI Modul Ajar & ATP + Daftar Modul
            const totalAtpEl = document.getElementById('dash-total-atp');
            const subAtpEl = document.getElementById('dash-sub-atp');
            const modulListEl = document.getElementById('dash-modul-list');

            const modulGroups = [];
            const modulGroupMap = {};
            let totalJP = 0;
            atpList.forEach(a => {
                const mJP = String(a.waktu || '').match(/(\d+(?:[.,]\d+)?)\s*JP/i);
                if (mJP) totalJP += parseFloat(mJP[1].replace(',', '.')) || 0;

                const rawLink = String(a.linkFile || '').trim();
                const meta = typeof parseDriveFileMeta === 'function' ? parseDriveFileMeta(rawLink) : { fileId: '' };
                const key = rawLink ? (meta.odId ? 'od:' + meta.odId : (meta.fileId ? 'drive:' + meta.fileId : 'url:' + rawLink)) : ('tp:' + a.kode);
                if (modulGroupMap[key]) {
                    modulGroupMap[key].items.push(a);
                } else {
                    const entry = { linkFile: rawLink, meta, items: [a] };
                    modulGroupMap[key] = entry;
                    modulGroups.push(entry);
                }
            });
            const uploadedFileCount = modulGroups.filter(g => Boolean(g.linkFile)).length;

            if (totalAtpEl) totalAtpEl.textContent = `${atpList.length} TP`;
            if (subAtpEl) subAtpEl.textContent = `${uploadedFileCount} File Modul • ${totalJP} Total JP`;

            if (modulListEl) {
                if (modulGroups.length === 0) {
                    modulListEl.innerHTML = '<div style="color:var(--text-muted); font-size:12.5px;">Belum ada Modul Ajar / ATP. Klik <b>➕ Tambah ATP</b> untuk upload Word modul ajar.</div>';
                } else {
                    modulListEl.innerHTML = modulGroups.map(g => {
                        const first = g.items[0];
                        const last = g.items[g.items.length - 1];
                        const kodeLabel = g.items.length > 1 ? `${first.kode} – ${last.kode}` : first.kode;
                        const titleLabel = (g.meta && g.meta.fileName) ? g.meta.fileName : (first.materi || 'Modul ATP');
                        const actionHtml = g.linkFile
                            ? (g.meta && g.meta.isOneDrive
                                ? `<a href="${escapeHtml(g.meta.viewUrl || g.linkFile)}" target="_blank" rel="noopener" class="tp-atp-badge" style="text-decoration:none; white-space:nowrap;">🌐 Word Online</a>`
                                : `<a href="${escapeHtml((g.meta && g.meta.downloadUrl) || g.linkFile)}" target="_blank" rel="noopener" class="tp-atp-badge" style="text-decoration:none; white-space:nowrap;">📥 Word</a>`)
                            : `<span class="tp-atp-materi-tag">Tanpa file</span>`;
                        return `
                            <div class="dash-modul-row">
                                <div style="min-width:0; flex:1;">
                                    <div style="font-weight:700; color:var(--text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(titleLabel)}">
                                        <span class="tp-atp-badge" style="margin-right:4px;">${escapeHtml(kodeLabel)}</span>${escapeHtml(titleLabel)}
                                    </div>
                                    <div style="font-size:11.5px; color:var(--text-muted); margin-top:2px;">${g.items.length} TP • ${escapeHtml(first.materi || '-')}</div>
                                </div>
                                ${actionHtml}
                            </div>
                        `;
                    }).join('');
                }
            }

            // 4. Rekap Nilai per Kelas (mengikuti KKM masing-masing mapel)
            const targetMapels = selectedMapel ? [selectedMapel] : uniqueMapels;

            const classSummaryRows = [];
            let globalFinalSum = 0, globalFinalCount = 0, globalTuntas = 0;

            kelasList.forEach(kelas => {
                const classStudents = siswaList.filter(s => String(s.kelas || '').trim() === kelas);
                let cL = 0, cP = 0;
                classStudents.forEach(s => {
                    const jk = String(s.jk || '').trim().toUpperCase();
                    if (jk.startsWith('L')) cL++;
                    else if (jk.startsWith('P')) cP++;
                });

                let sumF = 0, cntF = 0;
                let sumM = 0, cntM = 0;
                let sumS = 0, cntS = 0;
                let sumFinal = 0, cntFinal = 0, tuntasCount = 0;

                if (typeof computeStudentRekap === 'function' && targetMapels.length > 0) {
                    classStudents.forEach(stu => {
                        let stuFinalSum = 0, stuFinalCnt = 0, stuKkmSum = 0;
                        targetMapels.forEach(mp => {
                            const r = computeStudentRekap(stu, mp);
                            if (r.avgF !== null) { sumF += r.avgF; cntF++; }
                            if (r.avgM !== null) { sumM += r.avgM; cntM++; }
                            if (r.avgS !== null) { sumS += r.avgS; cntS++; }
                            if (r.finalGradeNum !== null) {
                                stuFinalSum += r.finalGradeNum;
                                stuKkmSum += (typeof window.getKKMForMapel === 'function' ? window.getKKMForMapel(mp) : kkmVal);
                                stuFinalCnt++;
                            }
                        });
                        if (stuFinalCnt > 0) {
                            const stuFinal = stuFinalSum / stuFinalCnt;
                            const stuEffKkm = stuKkmSum / stuFinalCnt;
                            sumFinal += stuFinal;
                            cntFinal++;
                            if (stuFinal >= stuEffKkm) tuntasCount++;
                        }
                    });
                }

                globalFinalSum += sumFinal;
                globalFinalCount += cntFinal;
                globalTuntas += tuntasCount;

                classSummaryRows.push({
                    kelas,
                    total: classStudents.length,
                    L: cL,
                    P: cP,
                    avgF: cntF > 0 ? sumF / cntF : null,
                    avgM: cntM > 0 ? sumM / cntM : null,
                    avgS: cntS > 0 ? sumS / cntS : null,
                    avgFinal: cntFinal > 0 ? sumFinal / cntFinal : null,
                    assessed: cntFinal,
                    tuntas: tuntasCount
                });
            });

            // 5. KPI Nilai & KKM Progress
            const avgNilaiEl = document.getElementById('dash-avg-nilai');
            const subAvgEl = document.getElementById('dash-sub-avg');
            const nilaiCountEl = document.getElementById('dash-nilai-count');
            const subNilaiEl = document.getElementById('dash-sub-nilai');
            const kkmTextEl = document.getElementById('dash-kkm-text');
            const kkmBarEl = document.getElementById('dash-kkm-bar');

            const tuntasPct = globalFinalCount > 0 ? Math.round((globalTuntas / globalFinalCount) * 100) : 0;
            if (avgNilaiEl) avgNilaiEl.textContent = globalFinalCount > 0 ? (globalFinalSum / globalFinalCount).toFixed(1) : '-';
            if (subAvgEl) subAvgEl.textContent = globalFinalCount > 0 ? `Tuntas KKM (≥${kkmVal}): ${tuntasPct}% (${globalTuntas}/${globalFinalCount})` : 'Belum ada rekap nilai';

            if (nilaiCountEl) nilaiCountEl.textContent = nilaiList.length;
            if (subNilaiEl) {
                subNilaiEl.textContent = uniqueMapels.length > 0
                    ? `${uniqueMapels.length} Mapel (${uniqueMapels.slice(0, 2).join(', ')}${uniqueMapels.length > 2 ? '...' : ''})`
                    : 'Belum ada nilai tersimpan';
            }

            if (kkmTextEl) kkmTextEl.textContent = `${globalTuntas} / ${globalFinalCount} siswa (${tuntasPct}%)`;
            if (kkmBarEl) kkmBarEl.style.width = `${tuntasPct}%`;

            // 6. KPI Presensi & G7KAIH (dari analitikDataCache jika sudah termuat)
            const presEl = document.getElementById('dash-presensi-persen');
            const subPresEl = document.getElementById('dash-sub-presensi');
            const analitik = window.analitikDataCache;
            if (analitik) {
                let h = 0, totalAbs = 0;
                (analitik.absensi || []).forEach(ab => {
                    const st = String(ab.status || '').toLowerCase();
                    if (st.includes('hadir') || st === 'h') h++;
                    totalAbs++;
                });
                const g7Count = Array.isArray(analitik.g7kaih) ? analitik.g7kaih.length : 0;
                if (presEl) presEl.textContent = totalAbs > 0 ? `${Math.round((h / totalAbs) * 100)}%` : '-';
                if (subPresEl) subPresEl.textContent = `${totalAbs} Catatan Presensi • ${g7Count} G7KAIH`;
            }

            // 7. Tabel Ringkasan Rekap Nilai per Kelas
            const tbody = document.getElementById('dash-rekap-tbody');
            if (tbody) {
                if (classSummaryRows.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:20px; color:var(--text-muted);">Belum ada data kelas/siswa.</td></tr>';
                } else {
                    const fmt = (v) => v !== null && !isNaN(v) ? (Number.isInteger(v) ? String(v) : v.toFixed(1)) : '-';
                    const activeMapelForNav = selectedMapel || uniqueMapels[0] || '';
                    tbody.innerHTML = classSummaryRows.map(r => {
                        const pct = r.assessed > 0 ? Math.round((r.tuntas / r.assessed) * 100) : null;
                        const kkmBadge = pct !== null
                            ? `<span class="tp-atp-badge" style="${pct < 75 ? 'color:#f59e0b; border-color:rgba(245,158,11,0.45); background:rgba(245,158,11,0.12);' : ''}">${r.tuntas}/${r.assessed} (${pct}%)</span>`
                            : '<span style="color:var(--text-muted);">-</span>';
                        const finalColor = (r.avgFinal !== null && r.avgFinal < kkmVal) ? 'color:#ef4444;' : 'color:var(--primary-color);';
                        return `
                            <tr>
                                <td><strong>${escapeHtml(r.kelas)}</strong></td>
                                <td style="text-align:center;">${r.total} <span style="font-size:11px; color:var(--text-muted);">(${r.L}/${r.P})</span></td>
                                <td style="text-align:center;">${fmt(r.avgF)}</td>
                                <td style="text-align:center;">${fmt(r.avgM)}</td>
                                <td style="text-align:center;">${fmt(r.avgS)}</td>
                                <td style="text-align:center; font-weight:700; ${finalColor}">${fmt(r.avgFinal)}</td>
                                <td style="text-align:center;">${kkmBadge}</td>
                                <td style="text-align:center;">
                                    <button type="button" class="btn-secondary" style="padding:4px 10px; font-size:11.5px;" onclick="navigateDashboardTo('penilaian-rekap-nilai', false, '${escapeHtml(r.kelas)}', '${escapeHtml(activeMapelForNav)}')">
                                        Buka Rekap →
                                    </button>
                                </td>
                            </tr>
                        `;
                    }).join('');
                }
            }

            // 8. Grafik Rekap Nilai per Kelas (Chart.js)
            const canvas = document.getElementById('dashNilaiChart');
            if (canvas && typeof Chart !== 'undefined') {
                if (window.appData.dashChartInstance) {
                    window.appData.dashChartInstance.destroy();
                    window.appData.dashChartInstance = null;
                }
                const isLight = document.body.classList.contains('light-mode');
                const tickColor = isLight ? '#475569' : '#cbd5e1';
                const gridColor = isLight ? 'rgba(148,163,184,0.2)' : 'rgba(148,163,184,0.12)';
                const labels = classSummaryRows.map(r => r.kelas);
                const roundOrNull = (v) => v !== null && !isNaN(v) ? Number(v.toFixed(1)) : 0;

                window.appData.dashChartInstance = new Chart(canvas.getContext('2d'), {
                    type: 'bar',
                    data: {
                        labels: labels,
                        datasets: [
                            { label: 'Formatif', data: classSummaryRows.map(r => roundOrNull(r.avgF)), backgroundColor: 'rgba(56, 189, 248, 0.78)', borderRadius: 5 },
                            { label: 'Sumatif Bab', data: classSummaryRows.map(r => roundOrNull(r.avgM)), backgroundColor: 'rgba(129, 140, 248, 0.78)', borderRadius: 5 },
                            { label: p['Label Sumatif Semester'] || 'PSAS', data: classSummaryRows.map(r => roundOrNull(r.avgS)), backgroundColor: 'rgba(251, 191, 36, 0.78)', borderRadius: 5 },
                            { label: 'Nilai Akhir', data: classSummaryRows.map(r => roundOrNull(r.avgFinal)), backgroundColor: 'rgba(16, 185, 129, 0.85)', borderRadius: 5 }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { position: 'bottom', labels: { color: tickColor, boxWidth: 12, font: { size: 11 } } }
                        },
                        scales: {
                            x: { ticks: { color: tickColor }, grid: { display: false } },
                            y: { beginAtZero: true, max: 100, ticks: { color: tickColor }, grid: { color: gridColor } }
                        }
                    }
                });
            }
        }
        window.updateDashboardStats = updateDashboardStats;

        function populateMenuDropdown() {
            const dropdowns = document.querySelectorAll('.dynamic-menu-select');

            const uniqueMenus = new Set();
            window.appData.siswa.forEach(s => {
                if (s.menu && s.menu.trim() !== '') {
                    uniqueMenus.add(s.menu.trim());
                }
            });

            dropdowns.forEach(menuSelect => {
                const currentValue = menuSelect.value;
                menuSelect.innerHTML = '<option value="">Semua Menu</option>';

                Array.from(uniqueMenus).sort().forEach(menu => {
                    const opt = document.createElement('option');
                    opt.value = menu;
                    opt.textContent = menu;
                    menuSelect.appendChild(opt);
                });

                if (Array.from(uniqueMenus).includes(currentValue)) {
                    menuSelect.value = currentValue;
                }

                menuSelect.onchange = function (e) {
                    const selectedMenu = e.target.value;
                    const selectId = this.id;

                    if (selectId === 'datasiswa-menu') {
                        window.appData.siswaPage = 1; // Reset page on menu change
                        renderDataSiswa(document.getElementById('datasiswa-kelas').value);
                    } else if (selectId === 'presensi-menu') {
                        renderPresensiHarianStudents(document.getElementById('presensi-kelas')?.value || '');
                    } else if (selectId === 'g7-menu') {
                        window.appData.g7Page = 1;
                        renderG7Students(document.getElementById('g7-kelas').value);
                    } else if (selectId === 'rekap-nilai-menu') {
                        window.appData.rekapNilaiPage = 1;
                        renderRekapNilaiTable();
                    } else if (selectId === 'kartu-menu' && typeof window.renderKartuPelajar === 'function') {
                        window.renderKartuPelajar();
                    }
                };
            });
        }

        function populateKelasDropdowns() {
            const dropdowns = document.querySelectorAll('.dynamic-kelas-select');
            const levelFilterOptions = getAvailableLevelFilterOptions(window.appData.kelasList);
            const supportAllKelasIds = new Set(['presensi-kelas', 'rekap-kelas', 'rekap-nilai-kelas', 'rapor-kelas', 'datasiswa-kelas', 'cetak-jurnal-kelas', 'kartu-kelas']);
            const supportLevelFilterIds = new Set([
                'datasiswa-kelas', 'kartu-kelas', 'presensi-kelas', 'jurnal-kelas', 'cetak-jurnal-kelas', 'rekap-kelas',
                'g7-kelas', 'nilai-kelas', 'rekap-nilai-kelas', 'rapor-kelas', 'rapor-cetak-kelas'
            ]);

            dropdowns.forEach(select => {
                const currentValue = select.value;
                const defaultOption = select.options[0];
                select.innerHTML = '';
                if (defaultOption) select.appendChild(defaultOption);

                const addedAggregateOpts = [];
                if (supportAllKelasIds.has(select.id)) {
                    const optSemua = document.createElement('option');
                    optSemua.value = 'Semua Kelas';
                    optSemua.textContent = 'Semua Kelas';
                    select.appendChild(optSemua);
                    addedAggregateOpts.push('Semua Kelas');
                }

                if (supportLevelFilterIds.has(select.id)) {
                    levelFilterOptions.forEach(lvlLabel => {
                        const optLvl = document.createElement('option');
                        optLvl.value = lvlLabel;
                        optLvl.textContent = lvlLabel;
                        select.appendChild(optLvl);
                        addedAggregateOpts.push(lvlLabel);
                    });
                }

                window.appData.kelasList.forEach(kelas => {
                    const opt = document.createElement('option');
                    opt.value = kelas;
                    opt.textContent = kelas;
                    select.appendChild(opt);
                });

                if (window.appData.kelasList.includes(currentValue) || addedAggregateOpts.includes(currentValue)) {
                    select.value = currentValue;
                }

                // Gunakan onchange agar tidak terjadi duplikasi event listener
                select.onchange = function (e) {
                    const selectedKelas = e.target.value;
                    const selectId = this.id;

                    if (selectId === 'presensi-kelas') {
                        renderPresensiHarianStudents(selectedKelas);
                    } else if (selectId === 'g7-kelas') {
                        window.appData.g7Page = 1;
                        renderG7Students(selectedKelas);
                    } else if (selectId === 'nilai-kelas') {
                        renderNilaiStudents(selectedKelas);
                    } else if (selectId === 'rapor-kelas') {
                        window.appData.raporPage = 1;
                        if (typeof window.renderRaporTable === 'function') {
                            window.renderRaporTable();
                        }
                    } else if (selectId === 'datasiswa-kelas') {
                        window.appData.siswaPage = 1; // Reset page on class change
                        renderDataSiswa(selectedKelas);
                    } else if (selectId === 'rekap-nilai-kelas') {
                        window.appData.rekapNilaiPage = 1;
                        renderRekapNilaiTable();
                    } else if (selectId === 'kartu-kelas') {
                        if (typeof window.renderKartuPelajar === 'function') {
                            window.renderKartuPelajar();
                        }
                    } else {
                        const waliFilterSheetMap = {
                            'filter-wali-profil-kelas': 'Wali_Profil_Murid',
                            'filter-wali-nonkognitif-kelas': 'Wali_Asesmen_NonKognitif',
                            'filter-wali-karir-kelas': 'Wali_Rencana_Karir',
                            'filter-wali-jurnal-kelompok-kelas': 'Wali_Jurnal_Kelompok',
                            'filter-wali-jurnal-individu-kelas': 'Wali_Jurnal_Individu',
                            'filter-wali-perkembangan-kelas': 'Wali_Catatan_Perkembangan',
                            'filter-wali-kehadiran-kelas': 'Wali_Rekap_Kehadiran',
                            'filter-wali-evaluasi-kelas': 'Wali_Instrumen_Evaluasi'
                        };
                        const waliKelasPrefixMap = {
                            'profil-kelas': 'profil',
                            'nonkognitif-kelas': 'nonkognitif',
                            'karir-kelas': 'karir',
                            'jurnal-individu-kelas': 'jurnal-individu',
                            'perkembangan-kelas': 'perkembangan',
                            'kehadiran-kelas': 'kehadiran',
                            'evaluasi-kelas': 'evaluasi'
                        };
                        if (waliFilterSheetMap[selectId]) {
                            const targetSheet = waliFilterSheetMap[selectId];
                            if (window.appData.guruWali) {
                                window.appData.guruWali.pages = window.appData.guruWali.pages || {};
                                window.appData.guruWali.pages[targetSheet] = 1;
                            }
                            if (typeof window.renderWaliTable === 'function') {
                                window.renderWaliTable(targetSheet);
                            }
                        } else if (selectId === 'doc-filter-kelas') {
                            if (typeof window.onDocKelasChange === 'function') {
                                window.onDocKelasChange();
                            }
                        } else if (waliKelasPrefixMap[selectId]) {
                            const waliPrefix = waliKelasPrefixMap[selectId];
                            if (typeof window.syncWaliMuridDropdown === 'function') {
                                window.syncWaliMuridDropdown(waliPrefix);
                            }
                            if (typeof window.clearWaliStudentPhoto === 'function') {
                                window.clearWaliStudentPhoto(waliPrefix);
                            }
                        }
                    }
                };

                // Trigger render untuk data awal jika ada nilai terpilih
                if (select.value) {
                    select.dispatchEvent(new Event('change'));
                }
            });
        }
        window.populateMenuDropdown = populateMenuDropdown;
        window.populateKelasDropdowns = populateKelasDropdowns;

        // ==========================================
        // OBSERVASI G7KAIH LOGIC
        // ==========================================

        const btnSimpanG7Kaih = document.getElementById('btn-simpan-g7kaih');
        if (btnSimpanG7Kaih) {
            btnSimpanG7Kaih.addEventListener('click', simpanObservasiG7);
        }

        function simpanObservasiG7() {
            if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan G7KAIH')) return;
            const tanggal = document.getElementById('g7-tanggal').value;
            const kelas = document.getElementById('g7-kelas').value;

            if (!tanggal || !kelas) {
                Swal.fire('Peringatan', 'Harap lengkapi Tanggal Observasi dan Kelas terlebih dahulu.', 'warning');
                return;
            }

            const activeChip = document.querySelector('.g7-chips .g7-chip.active');
            const fokus = activeChip ? activeChip.textContent.trim() : '';

            const tbody = document.getElementById('g7-student-tbody');
            const rows = tbody.querySelectorAll('tr');
            const arraySiswa = [];

            let hasValidData = false;

            rows.forEach(tr => {
                const nisElem = tr.querySelector('.student-nis');
                if (!nisElem) return; // Empty state row

                const nis = nisElem.textContent.trim();
                const realKelas = tr.getAttribute('data-kelas') || kelas;
                const nama = tr.querySelector('.student-name').textContent.trim();
                const catatan = tr.querySelector('.catatan-input').value.trim();
                const predikat = tr.querySelector('.predikat-select').value;

                // Save if they filled at least one of the fields
                if (catatan !== '' || predikat !== '') {
                    hasValidData = true;
                }

                arraySiswa.push({ nis, nama, kelas: realKelas, catatan, predikat });
            });

            if (arraySiswa.length === 0) {
                Swal.fire('Peringatan', 'Tidak ada daftar siswa untuk disimpan.', 'warning');
                return;
            }

            if (!hasValidData) {
                Swal.fire('Peringatan', 'Anda belum mengisi satupun catatan atau predikat.', 'warning');
                return;
            }

            const metaData = {
                tanggal,
                kelas,
                fokus,
                period: typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null
            };

            Swal.fire({
                title: 'Menyimpan...',
                allowOutsideClick: false,
                didOpen: () => { Swal.showLoading(); }
            });

            if (typeof google !== 'undefined' && google.script) {
                google.script.run
                    .withSuccessHandler(res => {
                        if (res.success) {
                            Swal.fire('Berhasil!', res.message, 'success');
                            // Reset formulir input text dan select tapi tidak kelasnya
                            rows.forEach(tr => {
                                const catatanInput = tr.querySelector('.catatan-input');
                                const predikatSelect = tr.querySelector('.predikat-select');
                                if (catatanInput) catatanInput.value = '';
                                if (predikatSelect) predikatSelect.value = '';
                            });
                        } else {
                            Swal.fire('Gagal', res.message, 'error');
                        }
                    })
                    .withFailureHandler(err => {
                        Swal.fire('Error', err.message, 'error');
                    })
                    .simpanDataG7KAIH(metaData, arraySiswa);
            } else {
                setTimeout(() => {
                    Swal.fire('Mode Lokal', 'Data Observasi G7KAIH disimulasikan tersimpan.', 'success');
                }, 500);
            }
        }

        // ==========================================
        // MANAJEMEN TP & MULTI-ASESMEN (BUKU NILAI)
        // ==========================================

        const ASSESSMENT_CATALOG = {
            'Formatif': [
                {
                    paradigm: 'Assessment as Learning',
                    desc: 'Asesmen untuk refleksi diri murid dan refleksi proses pembelajaran',
                    items: ['Jurnal Reflektif', 'Self-Assessment', 'Peer Assessment', 'Checklist Kemajuan Belajar']
                },
                {
                    paradigm: 'Assessment for Learning',
                    desc: 'Asesmen untuk perbaikan proses pembelajaran',
                    items: ['Peta Konsep', 'Umpan Balik Formatif', 'Classroom Assessment Technique (CATs)', 'Observasi']
                }
            ],
            'Sumatif': [
                {
                    paradigm: 'Assessment of Learning',
                    desc: 'Asesmen mengukur capaian pembelajaran murid pada akhir pembelajaran',
                    items: ['Tes Tertulis', 'Tes Lisan', 'Laporan', 'Penilaian Proyek', 'Portofolio']
                }
            ]
        };

        function makeAsesmenKey(paradigm, name) {
            return paradigm ? `${paradigm}::${name}` : String(name || '');
        }

        function getAsesmenChipClass(paradigm) {
            const p = String(paradigm || '').toLowerCase();
            if (p.includes('as learning')) return 'asesmen-chip-as';
            if (p.includes('for learning')) return 'asesmen-chip-for';
            return 'asesmen-chip-of';
        }

        function ensureTPAssessmentsAligned() {
            const len = (window.appData.currentTPs || []).length;
            if (!Array.isArray(window.appData.currentTPAssessments)) {
                window.appData.currentTPAssessments = [];
            }
            while (window.appData.currentTPAssessments.length < len) {
                window.appData.currentTPAssessments.push([]);
            }
            if (window.appData.currentTPAssessments.length > len) {
                window.appData.currentTPAssessments.length = len;
            }
        }

        function recalculateTPFromDetails(tpIndex) {
            ensureTPAssessmentsAligned();
            const selectedTypes = window.appData.currentTPAssessments[tpIndex] || [];
            if (selectedTypes.length === 0) return;

            const details = window.appData.currentDetailScores || {};
            const scoresMap = window.appData.currentScores || {};

            const allNis = new Set([...Object.keys(details), ...Object.keys(scoresMap)]);
            allNis.forEach(nis => {
                const tpDetails = details[nis] && details[nis][tpIndex] ? details[nis][tpIndex] : null;
                let sum = 0;
                let count = 0;
                if (tpDetails) {
                    selectedTypes.forEach(t => {
                        const key = makeAsesmenKey(t.paradigm, t.name);
                        const val = tpDetails[key];
                        if (val !== '' && val !== null && val !== undefined && !isNaN(val)) {
                            sum += parseFloat(val);
                            count++;
                        }
                    });
                }

                if (!scoresMap[nis]) scoresMap[nis] = [];
                if (count > 0) {
                    const avg = sum / count;
                    scoresMap[nis][tpIndex] = Number.isInteger(avg) ? avg : Number(avg.toFixed(1));
                } else if (selectedTypes.length >= 2 && tpDetails && Object.keys(tpDetails).length > 0) {
                    scoresMap[nis][tpIndex] = '';
                }
            });
        }

        let activePickerTPIndex = 0;
        let tempPickerSelected = [];

        window.openModalPilihAsesmenTP = function (tpIndex) {
            ensureTPAssessmentsAligned();
            activePickerTPIndex = tpIndex;
            tempPickerSelected = (window.appData.currentTPAssessments[tpIndex] || []).map(x => ({ ...x }));

            const tpDesc = window.appData.currentTPs[tpIndex] || '-';
            const titleEl = document.getElementById('modalPilihAsesmenTitle');
            const descEl = document.getElementById('modalPilihAsesmenDesc');
            if (titleEl) titleEl.textContent = `Pilih Tipe Asesmen — TP ${tpIndex + 1}`;
            if (descEl) descEl.textContent = `TP ${tpIndex + 1}: ${tpDesc} (${window.appData.activeAsesmenTab})`;

            const paradigmSel = document.getElementById('customAsesmenParadigm');
            if (paradigmSel) {
                paradigmSel.value = window.appData.activeAsesmenTab === 'Formatif'
                    ? 'Assessment for Learning'
                    : 'Assessment of Learning';
            }
            const customInput = document.getElementById('customAsesmenName');
            if (customInput) customInput.value = '';

            renderPilihAsesmenGroups();
            document.getElementById('modalPilihAsesmenTP')?.classList.add('active');
        };

        function renderPilihAsesmenGroups() {
            const container = document.getElementById('modalPilihAsesmenGroups');
            if (!container) return;

            const isFormatif = window.appData.activeAsesmenTab === 'Formatif';
            const groups = isFormatif ? ASSESSMENT_CATALOG['Formatif'] : ASSESSMENT_CATALOG['Sumatif'];

            // Kumpulkan tipe kustom yang tidak ada di katalog standar
            const catalogKeys = new Set();
            groups.forEach(g => g.items.forEach(item => catalogKeys.add(makeAsesmenKey(g.paradigm, item))));

            const customItemsByParadigm = {};
            tempPickerSelected.forEach(sel => {
                const k = makeAsesmenKey(sel.paradigm, sel.name);
                if (!catalogKeys.has(k)) {
                    if (!customItemsByParadigm[sel.paradigm]) customItemsByParadigm[sel.paradigm] = [];
                    customItemsByParadigm[sel.paradigm].push(sel.name);
                }
            });

            let html = '';
            groups.forEach(g => {
                const items = [...g.items, ...(customItemsByParadigm[g.paradigm] || [])];
                const itemsHtml = items.map(name => {
                    const key = makeAsesmenKey(g.paradigm, name);
                    const checked = tempPickerSelected.some(x => makeAsesmenKey(x.paradigm, x.name) === key) ? 'checked' : '';
                    return `
                        <label class="asesmen-option-item">
                            <input type="checkbox" ${checked} onchange="toggleTempAsesmenOption('${escapeHtml(g.paradigm)}', '${escapeHtml(name)}', this.checked)">
                            <span>${escapeHtml(name)}</span>
                        </label>
                    `;
                }).join('');

                html += `
                    <div class="asesmen-group-card">
                        <div class="asesmen-group-title">${escapeHtml(g.paradigm)}</div>
                        <div class="asesmen-group-desc">${escapeHtml(g.desc)}</div>
                        <div class="asesmen-option-grid">${itemsHtml}</div>
                    </div>
                `;
            });

            // Jika ada custom item dari paradigma lain yang dipilih sebelumnya
            Object.keys(customItemsByParadigm).forEach(p => {
                if (!groups.some(g => g.paradigm === p)) {
                    const itemsHtml = customItemsByParadigm[p].map(name => `
                        <label class="asesmen-option-item">
                            <input type="checkbox" checked onchange="toggleTempAsesmenOption('${escapeHtml(p)}', '${escapeHtml(name)}', this.checked)">
                            <span>${escapeHtml(name)}</span>
                        </label>
                    `).join('');
                    html += `
                        <div class="asesmen-group-card">
                            <div class="asesmen-group-title">${escapeHtml(p)} (Tambahan)</div>
                            <div class="asesmen-option-grid">${itemsHtml}</div>
                        </div>
                    `;
                }
            });

            container.innerHTML = html;
        }

        window.toggleTempAsesmenOption = function (paradigm, name, isChecked) {
            const key = makeAsesmenKey(paradigm, name);
            if (isChecked) {
                if (!tempPickerSelected.some(x => makeAsesmenKey(x.paradigm, x.name) === key)) {
                    tempPickerSelected.push({ paradigm, name });
                }
            } else {
                tempPickerSelected = tempPickerSelected.filter(x => makeAsesmenKey(x.paradigm, x.name) !== key);
            }
        };

        window.addCustomAsesmenType = function () {
            const paradigm = document.getElementById('customAsesmenParadigm')?.value || 'Assessment for Learning';
            const nameInput = document.getElementById('customAsesmenName');
            const name = nameInput ? nameInput.value.trim() : '';
            if (!name) {
                Swal.fire('Perhatian', 'Masukkan nama tipe asesmen terlebih dahulu.', 'warning');
                return;
            }
            window.toggleTempAsesmenOption(paradigm, name, true);
            if (nameInput) nameInput.value = '';
            renderPilihAsesmenGroups();
        };

        window.closeModalPilihAsesmenTP = function () {
            document.getElementById('modalPilihAsesmenTP')?.classList.remove('active');
        };

        window.applyPilihAsesmenTP = function () {
            ensureTPAssessmentsAligned();
            const prevSelected = window.appData.currentTPAssessments[activePickerTPIndex] || [];
            window.appData.currentTPAssessments[activePickerTPIndex] = tempPickerSelected.map(x => ({ ...x }));

            // Jika baru memilih 1 tipe dan sebelumnya sudah ada nilai langsung di TP ini, salin ke rincian agar tidak hilang
            if (tempPickerSelected.length === 1 && prevSelected.length === 0) {
                const onlyKey = makeAsesmenKey(tempPickerSelected[0].paradigm, tempPickerSelected[0].name);
                const scoresMap = window.appData.currentScores || {};
                for (const nis in scoresMap) {
                    const legacyVal = scoresMap[nis] ? scoresMap[nis][activePickerTPIndex] : '';
                    if (legacyVal !== '' && legacyVal !== null && legacyVal !== undefined && !isNaN(legacyVal)) {
                        if (!window.appData.currentDetailScores[nis]) window.appData.currentDetailScores[nis] = {};
                        if (!window.appData.currentDetailScores[nis][activePickerTPIndex]) window.appData.currentDetailScores[nis][activePickerTPIndex] = {};
                        if (window.appData.currentDetailScores[nis][activePickerTPIndex][onlyKey] === undefined) {
                            window.appData.currentDetailScores[nis][activePickerTPIndex][onlyKey] = parseFloat(legacyVal);
                        }
                    }
                }
            }

            recalculateTPFromDetails(activePickerTPIndex);
            window.closeModalPilihAsesmenTP();
            renderTPManager();
        };

        window.removeTPAsesmenChip = function (tpIndex, paradigm, name) {
            ensureTPAssessmentsAligned();
            const key = makeAsesmenKey(paradigm, name);
            window.appData.currentTPAssessments[tpIndex] = (window.appData.currentTPAssessments[tpIndex] || [])
                .filter(x => makeAsesmenKey(x.paradigm, x.name) !== key);
            recalculateTPFromDetails(tpIndex);
            renderTPManager();
        };

        let activeRincianTPIndex = 0;

        window.openModalRincianAsesmenTP = function (tpIndex) {
            ensureTPAssessmentsAligned();
            const selectedTypes = window.appData.currentTPAssessments[tpIndex] || [];
            if (selectedTypes.length === 0) {
                window.openModalPilihAsesmenTP(tpIndex);
                return;
            }

            const kelas = document.getElementById('nilai-kelas')?.value;
            if (!kelas) {
                Swal.fire('Peringatan', 'Pilih Kelas terlebih dahulu.', 'warning');
                return;
            }

            activeRincianTPIndex = tpIndex;
            window.appData.rincianTPPage = 1;
            const searchEl = document.getElementById('rincian-tp-search');
            if (searchEl) searchEl.value = '';

            const titleEl = document.getElementById('modalRincianTitle');
            const subEl = document.getElementById('modalRincianSubtitle');
            const badgesEl = document.getElementById('modalRincianBadges');
            if (titleEl) titleEl.textContent = `Input Rincian Nilai — TP ${tpIndex + 1}`;
            if (subEl) subEl.textContent = `${window.appData.activeAsesmenTab} • ${window.appData.currentTPs[tpIndex] || 'Tanpa deskripsi'} (Otomatis dirata-rata ke nilai TP ${tpIndex + 1})`;
            if (badgesEl) {
                badgesEl.innerHTML = selectedTypes.map(t =>
                    `<span class="asesmen-chip ${getAsesmenChipClass(t.paradigm)}">${escapeHtml(t.name)} <small style="opacity:0.75;">(${escapeHtml(t.paradigm.replace('Assessment ', ''))})</small></span>`
                ).join('');
            }

            renderRincianTPTable(true);
            document.getElementById('modalRincianAsesmenTP')?.classList.add('active');
        };

        window.closeModalRincianAsesmenTP = function (applyToMain) {
            recalculateTPFromDetails(activeRincianTPIndex);
            document.getElementById('modalRincianAsesmenTP')?.classList.remove('active');
            const kelas = document.getElementById('nilai-kelas')?.value;
            if (kelas) renderNilaiStudents(kelas);
            if (applyToMain) {
                Swal.fire({
                    icon: 'success',
                    title: 'Diterapkan',
                    text: `Rata-rata TP ${activeRincianTPIndex + 1} diperbarui. Klik "Simpan Nilai" untuk menyimpan ke Google Sheets.`,
                    timer: 1800,
                    showConfirmButton: false
                });
            }
        };

        window.renderRincianTPTable = function (resetPage) {
            if (resetPage) window.appData.rincianTPPage = 1;
            const thead = document.getElementById('rincian-tp-thead');
            const tbody = document.getElementById('rincian-tp-tbody');
            if (!thead || !tbody) return;

            const kelas = document.getElementById('nilai-kelas')?.value;
            const selectedMenu = document.getElementById('nilai-menu')?.value || '';
            const searchQuery = (document.getElementById('rincian-tp-search')?.value || '').trim().toLowerCase();
            const selectedTypes = window.appData.currentTPAssessments[activeRincianTPIndex] || [];

            let siswa = getSiswaByKelas(kelas);
            if (selectedMenu) siswa = siswa.filter(s => s.menu === selectedMenu);
            if (searchQuery) {
                siswa = siswa.filter(s =>
                    String(s.nama || '').toLowerCase().includes(searchQuery) ||
                    String(s.nis || '').toLowerCase().includes(searchQuery)
                );
            }

            const typeColsHtml = selectedTypes.map(t => `
                <th style="min-width: 115px;">
                    <div>${escapeHtml(t.name)}</div>
                    <div style="font-size: 10px; font-weight: 500; color: var(--text-muted);">${escapeHtml(t.paradigm)}</div>
                </th>
            `).join('');

            thead.innerHTML = `
                <tr>
                    <th style="width: 45px;">No</th>
                    <th style="min-width: 190px; text-align: left;">Nama Siswa</th>
                    ${typeColsHtml}
                    <th style="background: var(--primary-light); min-width: 105px;">Rata-rata TP ${activeRincianTPIndex + 1}</th>
                </tr>
            `;

            const perPage = 10;
            const totalItems = siswa.length;
            const totalPages = Math.ceil(totalItems / perPage) || 1;
            if (window.appData.rincianTPPage > totalPages) window.appData.rincianTPPage = totalPages;
            if (window.appData.rincianTPPage < 1) window.appData.rincianTPPage = 1;

            const infoEl = document.getElementById('rincian-tp-info');
            const pagesEl = document.getElementById('rincian-tp-pages');
            const prevBtn = document.getElementById('rincian-tp-prev');
            const nextBtn = document.getElementById('rincian-tp-next');

            if (totalItems === 0) {
                tbody.innerHTML = `<tr><td colspan="${selectedTypes.length + 3}" style="text-align:center; padding: 24px;">Tidak ada data siswa.</td></tr>`;
                if (infoEl) infoEl.textContent = 'Menampilkan 0-0 dari 0 data';
                if (pagesEl) pagesEl.textContent = 'Halaman 1 dari 1';
                if (prevBtn) prevBtn.disabled = true;
                if (nextBtn) nextBtn.disabled = true;
                return;
            }

            const startIndex = (window.appData.rincianTPPage - 1) * perPage;
            const endIndex = startIndex + perPage;
            const pageSiswa = siswa.slice(startIndex, endIndex);

            tbody.innerHTML = pageSiswa.map((s, idx) => {
                const sNis = String(s.nis || '').trim();
                const tpDetails = (window.appData.currentDetailScores[sNis] && window.appData.currentDetailScores[sNis][activeRincianTPIndex]) || {};

                let sum = 0, cnt = 0;
                const cells = selectedTypes.map((t, typeIdx) => {
                    const typeKey = makeAsesmenKey(t.paradigm, t.name);
                    const val = tpDetails[typeKey] !== undefined && tpDetails[typeKey] !== null ? tpDetails[typeKey] : '';
                    if (val !== '' && !isNaN(val)) {
                        sum += parseFloat(val);
                        cnt++;
                    }
                    return `
                        <td style="text-align:center;">
                            <input type="number" class="grade-input rincian-score-input"
                                data-nis="${escapeHtml(sNis)}"
                                data-type-idx="${typeIdx}"
                                min="0" max="100" step="any" placeholder="0"
                                value="${val}">
                        </td>
                    `;
                }).join('');

                const avgTxt = cnt > 0 ? (Number.isInteger(sum / cnt) ? String(sum / cnt) : (sum / cnt).toFixed(1)) : '-';
                return `
                    <tr>
                        <td style="text-align:center;">${startIndex + idx + 1}</td>
                        <td>
                            <div style="font-weight:600; font-size:13px;">${escapeHtml(s.nama)}</div>
                            <div style="font-size:11px; color:var(--text-light);">NIS: ${escapeHtml(sNis)}</div>
                        </td>
                        ${cells}
                        <td style="text-align:center;">
                            <span class="rincian-avg-badge" style="font-weight:700; color:var(--primary-color);">${avgTxt}</span>
                        </td>
                    </tr>
                `;
            }).join('');

            tbody.querySelectorAll('.rincian-score-input').forEach(inp => {
                inp.addEventListener('input', function () {
                    const nis = this.getAttribute('data-nis');
                    const typeIdx = parseInt(this.getAttribute('data-type-idx'), 10);
                    const t = selectedTypes[typeIdx];
                    if (!nis || !t) return;

                    const key = makeAsesmenKey(t.paradigm, t.name);
                    if (!window.appData.currentDetailScores[nis]) window.appData.currentDetailScores[nis] = {};
                    if (!window.appData.currentDetailScores[nis][activeRincianTPIndex]) window.appData.currentDetailScores[nis][activeRincianTPIndex] = {};

                    const raw = this.value.trim();
                    window.appData.currentDetailScores[nis][activeRincianTPIndex][key] = raw === '' ? '' : parseFloat(raw);
                    recalculateTPFromDetails(activeRincianTPIndex);

                    const tr = this.closest('tr');
                    const badge = tr?.querySelector('.rincian-avg-badge');
                    const newVal = window.appData.currentScores[nis]?.[activeRincianTPIndex];
                    if (badge) {
                        badge.textContent = (newVal !== '' && newVal !== null && newVal !== undefined) ? String(newVal) : '-';
                    }
                });
            });

            if (infoEl) infoEl.textContent = `Menampilkan ${startIndex + 1}-${Math.min(endIndex, totalItems)} dari ${totalItems} data`;
            if (pagesEl) pagesEl.textContent = `Halaman ${window.appData.rincianTPPage} dari ${totalPages}`;
            if (prevBtn) {
                prevBtn.disabled = window.appData.rincianTPPage <= 1;
                prevBtn.onclick = () => {
                    if (window.appData.rincianTPPage > 1) {
                        window.appData.rincianTPPage--;
                        renderRincianTPTable(false);
                    }
                };
            }
            if (nextBtn) {
                nextBtn.disabled = window.appData.rincianTPPage >= totalPages;
                nextBtn.onclick = () => {
                    if (window.appData.rincianTPPage < totalPages) {
                        window.appData.rincianTPPage++;
                        renderRincianTPTable(false);
                    }
                };
            }
        };

        // ==========================================
        // INTEGRASI PILIH TP DARI DAFTAR ATP
        // ==========================================
        function normalizeTpMatchText(str) {
            return String(str || '')
                .replace(/^(?:TP\s*\d+(?:\.\d+)*\s*[:.\-–]?\s*|\d+\.\s+)/i, '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
        }

        function findMatchingATPForTpText(tpText) {
            const norm = normalizeTpMatchText(tpText);
            if (!norm || norm.length < 5) return null;
            const list = window.appData.atp || [];
            let partialMatch = null;
            for (let i = 0; i < list.length; i++) {
                const a = list[i];
                const aNorm = normalizeTpMatchText(a.tp);
                if (!aNorm) continue;
                if (aNorm === norm) return a;
                if (!partialMatch && (aNorm.includes(norm) || norm.includes(aNorm))) {
                    partialMatch = a;
                }
            }
            return partialMatch;
        }
        window.findMatchingATPForTpText = findMatchingATPForTpText;

        window.appData.atpPickerContext = 'buku-nilai';
        window.appData.atpPickerSelectedCodes = new Set();

        function populateATPPickerFaseOptions() {
            const list = window.appData.atp || [];
            const selFase = document.getElementById('atpPickerFase');
            if (!selFase) return;

            const pickerMapel = (document.getElementById('atpPickerMapel')?.value || '').trim().toLowerCase();
            const mapelScoped = pickerMapel
                ? list.filter(a => String(a.mapel || '').trim().toLowerCase() === pickerMapel)
                : list;

            const prevFase = selFase.value;
            const fases = getAvailableFaseFilterList();
            selFase.innerHTML = `<option value="">Semua Fase / Kelas (${mapelScoped.length} TP)</option>`;

            fases.forEach(f => {
                const cnt = mapelScoped.filter(a => matchesAtpFaseFilter(a.fase, f)).length;
                if (pickerMapel && cnt === 0) return;
                const opt = document.createElement('option');
                opt.value = f;
                opt.textContent = cnt > 0 ? `${f} (${cnt})` : f;
                selFase.appendChild(opt);
            });

            if (prevFase && Array.from(selFase.options).some(o => o.value === prevFase)) {
                selFase.value = prevFase;
            } else {
                selFase.value = '';
            }
        }

        function populateATPPickerMateriOptions() {
            const list = window.appData.atp || [];
            const sel = document.getElementById('atpPickerMateri');
            if (!sel) return;

            const pickerMapel = (document.getElementById('atpPickerMapel')?.value || '').trim().toLowerCase();
            const pickerFase = (document.getElementById('atpPickerFase')?.value || '').trim();
            const prevVal = sel.value;

            const scopedList = list.filter(a => {
                if (pickerMapel && String(a.mapel || '').trim().toLowerCase() !== pickerMapel) return false;
                if (pickerFase && !matchesAtpFaseFilter(a.fase, pickerFase)) return false;
                return true;
            });

            sel.innerHTML = `<option value="">Semua Materi / ATP (${scopedList.length} TP)</option>`;

            // Kelompok berdasarkan prefix Kode (misal 11.x, 10.x) hanya dari item yang sesuai filter Mapel & Fase
            const prefixGroups = {};
            const rootMateriGroups = {};
            const exactMateriCounts = {};

            scopedList.forEach(a => {
                const kodeStr = String(a.kode || '').trim();
                const pm = kodeStr.match(/^(\d+)\.\d+$/);
                if (pm) {
                    const p = pm[1];
                    prefixGroups[p] = (prefixGroups[p] || 0) + 1;
                }
                const mat = String(a.materi || '').trim();
                if (mat) {
                    exactMateriCounts[mat] = (exactMateriCounts[mat] || 0) + 1;
                    const root = mat.split(':')[0].trim();
                    if (root && root.length >= 2) {
                        rootMateriGroups[root] = (rootMateriGroups[root] || 0) + 1;
                    }
                }
            });

            Object.keys(prefixGroups).sort((a, b) => Number(a) - Number(b)).forEach(p => {
                const opt = document.createElement('option');
                opt.value = `prefix:${p}`;
                opt.textContent = `Kelompok Kode ${p}.x (${prefixGroups[p]} TP)`;
                sel.appendChild(opt);
            });

            Object.keys(rootMateriGroups).sort().forEach(root => {
                if (rootMateriGroups[root] > 1 && !exactMateriCounts[root]) {
                    const opt = document.createElement('option');
                    opt.value = `root:${root}`;
                    opt.textContent = `Topik: ${root} (${rootMateriGroups[root]} TP)`;
                    sel.appendChild(opt);
                }
            });

            Object.keys(exactMateriCounts).sort((a, b) => a.localeCompare(b, 'id')).forEach(mat => {
                const opt = document.createElement('option');
                opt.value = `materi:${mat}`;
                opt.textContent = `${mat} (${exactMateriCounts[mat]})`;
                sel.appendChild(opt);
            });

            if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) {
                sel.value = prevVal;
            } else {
                sel.value = '';
            }
        }

        function populateATPPickerFilterOptions() {
            const list = window.appData.atp || [];

            const selMapel = document.getElementById('atpPickerMapel');
            if (selMapel) {
                const mapelCounts = {};
                list.forEach(a => {
                    const m = String(a.mapel || '').trim();
                    if (m) mapelCounts[m] = (mapelCounts[m] || 0) + 1;
                });
                const allMapels = Array.from(new Set([...getAvailableMapelList(), ...Object.keys(mapelCounts)])).sort((a, b) => a.localeCompare(b, 'id'));
                selMapel.innerHTML = `<option value="">Semua Mapel (${list.length} TP)</option>`;
                allMapels.forEach(m => {
                    const cnt = mapelCounts[m] || 0;
                    const opt = document.createElement('option');
                    opt.value = m;
                    opt.textContent = cnt > 0 ? `${m} (${cnt})` : m;
                    selMapel.appendChild(opt);
                });
            }

            populateATPPickerFaseOptions();
            populateATPPickerMateriOptions();
        }

        window.handleATPPickerMapelChange = function () {
            populateATPPickerFaseOptions();
            populateATPPickerMateriOptions();
            window.renderATPPickerList();
        };

        window.handleATPPickerFaseChange = function () {
            populateATPPickerMateriOptions();
            window.renderATPPickerList();
        };

        function getFilteredATPPickerItems() {
            const list = window.appData.atp || [];
            const pickerMapel = (document.getElementById('atpPickerMapel')?.value || '').trim().toLowerCase();
            const pickerFase = (document.getElementById('atpPickerFase')?.value || '').trim();
            const filterVal = document.getElementById('atpPickerMateri')?.value || '';
            const searchVal = (document.getElementById('atpPickerSearch')?.value || '').trim().toLowerCase();

            return list.filter(a => {
                if (pickerMapel) {
                    if (String(a.mapel || '').trim().toLowerCase() !== pickerMapel) return false;
                }
                if (pickerFase) {
                    if (!matchesAtpFaseFilter(a.fase, pickerFase)) return false;
                }
                if (filterVal.startsWith('prefix:')) {
                    const p = filterVal.slice(7);
                    const pm = String(a.kode || '').trim().match(/^(\d+)\.\d+$/);
                    if (!pm || pm[1] !== p) return false;
                } else if (filterVal.startsWith('root:')) {
                    const r = filterVal.slice(5).toLowerCase();
                    const mat = String(a.materi || '').trim().toLowerCase();
                    if (!mat.startsWith(r)) return false;
                } else if (filterVal.startsWith('materi:')) {
                    const m = filterVal.slice(7);
                    if (String(a.materi || '').trim() !== m) return false;
                }

                if (searchVal) {
                    const hay = `${a.kode || ''} ${a.mapel || ''} ${a.fase || ''} ${a.materi || ''} ${a.tp || ''} ${a.waktu || ''}`.toLowerCase();
                    if (!hay.includes(searchVal)) return false;
                }
                return true;
            });
        }

        function updateATPPickerCounter() {
            const el = document.getElementById('atpPickerCount');
            if (!el) return;
            const cnt = window.appData.atpPickerSelectedCodes.size;
            if (window.appData.atpPickerContext === 'jurnal') {
                el.textContent = `Terpilih: ${cnt} item untuk Jurnal Mengajar`;
            } else {
                el.textContent = `Terpilih: ${cnt} / 10 TP`;
            }
        }

        window.renderATPPickerList = function () {
            const container = document.getElementById('atpPickerList');
            if (!container) return;

            const filtered = getFilteredATPPickerItems();
            if ((window.appData.atp || []).length === 0) {
                container.innerHTML = '<div style="text-align:center; padding:28px; color:var(--text-muted);">Belum ada data ATP. Silakan tambah/upload modul di menu <b>CP &amp; ATP</b> terlebih dahulu.</div>';
                updateATPPickerCounter();
                return;
            }
            if (filtered.length === 0) {
                container.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">Tidak ada TP yang cocok dengan filter atau pencarian.</div>';
                updateATPPickerCounter();
                return;
            }

            container.innerHTML = filtered.map(a => {
                const kodeStr = String(a.kode || '').trim();
                const isSel = window.appData.atpPickerSelectedCodes.has(kodeStr);
                return `
                    <label class="atp-picker-item ${isSel ? 'selected' : ''}" onclick="setTimeout(() => toggleATPPickerItem('${escapeHtml(kodeStr)}', this.querySelector('input').checked), 0)">
                        <input type="checkbox" ${isSel ? 'checked' : ''} onclick="event.stopPropagation(); toggleATPPickerItem('${escapeHtml(kodeStr)}', this.checked)">
                        <div style="flex: 1;">
                            <div class="atp-picker-meta">
                                <span class="tp-atp-badge">Kode: ${escapeHtml(kodeStr)}</span>
                                ${a.mapel ? `<span class="tp-atp-mapel-badge">${escapeHtml(a.mapel)}</span>` : ''}
                                ${a.fase ? `<span class="tp-atp-fase-badge">${escapeHtml(a.fase)}</span>` : ''}
                                <span class="tp-atp-materi-tag">${escapeHtml(a.materi || '-')}</span>
                                ${a.waktu ? `<span class="tp-atp-materi-tag">• ${escapeHtml(a.waktu)}</span>` : ''}
                            </div>
                            <div style="font-size: 13px; color: var(--text-color); line-height: 1.45;">${escapeHtml(a.tp || '')}</div>
                        </div>
                    </label>
                `;
            }).join('');
            updateATPPickerCounter();
        };

        window.toggleATPPickerItem = function (kodeStr, isChecked) {
            const isBukuNilai = window.appData.atpPickerContext !== 'jurnal';
            if (isChecked) {
                if (isBukuNilai && window.appData.atpPickerSelectedCodes.size >= 10) {
                    Swal.fire('Batas Maksimal', 'Buku Nilai mendukung maksimal 10 TP sekaligus.', 'warning');
                    window.renderATPPickerList();
                    return;
                }
                window.appData.atpPickerSelectedCodes.add(kodeStr);
            } else {
                window.appData.atpPickerSelectedCodes.delete(kodeStr);
            }
            window.renderATPPickerList();
        };

        window.toggleAllFilteredATPs = function (selectAll) {
            const filtered = getFilteredATPPickerItems();
            const isBukuNilai = window.appData.atpPickerContext !== 'jurnal';
            if (selectAll) {
                let added = 0;
                for (let i = 0; i < filtered.length; i++) {
                    if (isBukuNilai && window.appData.atpPickerSelectedCodes.size >= 10) {
                        Swal.fire('Info', 'Sebagian dipilih hingga batas maksimal 10 TP.', 'info');
                        break;
                    }
                    window.appData.atpPickerSelectedCodes.add(String(filtered[i].kode || '').trim());
                    added++;
                }
                if (added === 0 && filtered.length > 0 && isBukuNilai) {
                    Swal.fire('Batas Maksimal', 'Sudah mencapai 10 TP terpilih.', 'warning');
                }
            } else {
                filtered.forEach(a => window.appData.atpPickerSelectedCodes.delete(String(a.kode || '').trim()));
            }
            window.renderATPPickerList();
        };

        window.openModalPilihTPFromATP = function (context) {
            window.appData.atpPickerContext = context || 'buku-nilai';
            window.appData.atpPickerSelectedCodes = new Set();

            const titleEl = document.getElementById('modalPilihTPATPTitle');
            const modeRow = document.getElementById('atpPickerModeRow');
            const replaceCb = document.getElementById('atpPickerReplaceMode');
            const applyBtn = document.getElementById('btnApplyTPFromATP');
            const searchInp = document.getElementById('atpPickerSearch');

            if (searchInp) searchInp.value = '';
            populateATPPickerFilterOptions();

            if (window.appData.atpPickerContext !== 'jurnal') {
                const activeMapel = (document.getElementById('nilai-mapel')?.value || '').trim();
                const activeKelas = (document.getElementById('nilai-kelas')?.value || '').trim();
                const pickerMapelSel = document.getElementById('atpPickerMapel');
                const pickerFaseSel = document.getElementById('atpPickerFase');
                if (activeMapel && pickerMapelSel && (window.appData.atp || []).some(a => String(a.mapel || '').trim().toLowerCase() === activeMapel.toLowerCase())) {
                    setSelectValueEnsuringOption(pickerMapelSel, activeMapel);
                }
                populateATPPickerFaseOptions();
                if (activeKelas && pickerFaseSel && typeof normalizeFaseOption === 'function') {
                    const guessedFase = normalizeFaseOption(activeKelas, true);
                    if (guessedFase && Array.from(pickerFaseSel.options).some(o => o.value === guessedFase)) {
                        pickerFaseSel.value = guessedFase;
                    }
                }
                populateATPPickerMateriOptions();
            }

            if (window.appData.atpPickerContext === 'jurnal') {
                if (titleEl) titleEl.textContent = 'Ambil Materi & TP dari ATP untuk Jurnal Mengajar';
                if (modeRow) modeRow.style.display = 'none';
                if (applyBtn) applyBtn.textContent = 'Masukkan ke Materi Jurnal';
            } else {
                if (titleEl) titleEl.textContent = 'Pilih Tujuan Pembelajaran (TP) dari Daftar ATP';
                if (modeRow) modeRow.style.display = 'flex';
                if (applyBtn) applyBtn.textContent = 'Terapkan TP ke Buku Nilai';

                // Tandai TP yang sudah aktif saat ini
                const nonEmptyCurrent = (window.appData.currentTPs || []).filter(t => String(t || '').trim() !== '');
                nonEmptyCurrent.forEach(tp => {
                    const m = findMatchingATPForTpText(tp);
                    if (m && m.kode && window.appData.atpPickerSelectedCodes.size < 10) {
                        window.appData.atpPickerSelectedCodes.add(String(m.kode).trim());
                    }
                });
                if (replaceCb) {
                    replaceCb.checked = nonEmptyCurrent.length === 0 || window.appData.atpPickerSelectedCodes.size > 0;
                }
            }

            window.renderATPPickerList();
            document.getElementById('modalPilihTPFromATP')?.classList.add('active');
        };

        window.closeModalPilihTPFromATP = function () {
            document.getElementById('modalPilihTPFromATP')?.classList.remove('active');
        };

        window.applySelectedTPsFromATP = function () {
            const selectedSet = window.appData.atpPickerSelectedCodes;
            const selectedItems = (window.appData.atp || []).filter(a => selectedSet.has(String(a.kode || '').trim()));

            if (selectedItems.length === 0) {
                Swal.fire('Perhatian', 'Pilih minimal 1 TP terlebih dahulu.', 'warning');
                return;
            }

            if (window.appData.atpPickerContext === 'jurnal') {
                const jurnalMateri = document.getElementById('jurnal-materi');
                if (jurnalMateri) {
                    const lines = selectedItems.map(a => `[${a.kode}] ${a.materi ? a.materi + ' — ' : ''}${a.tp}`);
                    jurnalMateri.value = lines.join('\n');
                }
                window.closeModalPilihTPFromATP();
                return;
            }

            const replaceMode = document.getElementById('atpPickerReplaceMode')?.checked;
            const currentClean = (window.appData.currentTPs || []).filter(t => String(t || '').trim() !== '');

            let nextTPs = [];
            if (replaceMode || currentClean.length === 0) {
                nextTPs = selectedItems.slice(0, 10).map(a => String(a.tp || '').trim());
            } else {
                nextTPs = currentClean.slice();
                const existingNorms = new Set(nextTPs.map(t => normalizeTpMatchText(t)));
                for (let i = 0; i < selectedItems.length; i++) {
                    if (nextTPs.length >= 10) break;
                    const txt = String(selectedItems[i].tp || '').trim();
                    const n = normalizeTpMatchText(txt);
                    if (!existingNorms.has(n)) {
                        nextTPs.push(txt);
                        existingNorms.add(n);
                    }
                }
            }

            window.appData.currentTPs = nextTPs.length > 0 ? nextTPs : [''];
            window.appData.bukuNilaiDirty = true;
            ensureTPAssessmentsAligned();
            renderTPManager();
            window.closeModalPilihTPFromATP();
            Swal.fire({
                toast: true,
                position: 'top-end',
                icon: 'success',
                title: `${window.appData.currentTPs.length} TP diterapkan ke Buku Nilai`,
                timer: 1800,
                showConfirmButton: false
            });
        };

        function renderTPManager() {
            const container = document.getElementById('tp-manager-container');
            if (!container) return;
            ensureTPAssessmentsAligned();

            let html = '';
            window.appData.currentTPs.forEach((tp, index) => {
                const selectedTypes = window.appData.currentTPAssessments[index] || [];
                const atpMatch = findMatchingATPForTpText(tp);
                const atpBadgeHtml = atpMatch
                    ? `<div style="margin-bottom: 5px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
                           <span class="tp-atp-badge">ATP ${escapeHtml(atpMatch.kode)}</span>
                           ${atpMatch.materi ? `<span class="tp-atp-materi-tag">${escapeHtml(atpMatch.materi)}</span>` : ''}
                           ${atpMatch.waktu ? `<span class="tp-atp-materi-tag">• ${escapeHtml(atpMatch.waktu)}</span>` : ''}
                       </div>`
                    : '';

                const chipsHtml = selectedTypes.map(t => `
                    <span class="asesmen-chip ${getAsesmenChipClass(t.paradigm)}" title="${escapeHtml(t.paradigm)}">
                        ${escapeHtml(t.name)}
                        <button type="button" onclick="removeTPAsesmenChip(${index}, '${escapeHtml(t.paradigm)}', '${escapeHtml(t.name)}')" title="Hapus">&times;</button>
                    </span>
                `).join('');

                const btnRincianHtml = selectedTypes.length > 0
                    ? `<button type="button" class="btn-tp-detail-mini" onclick="openModalRincianAsesmenTP(${index})">📊 Input Rincian (${selectedTypes.length} tipe)</button>`
                    : '';

                html += `
                <div style="display: flex; gap: 12px; align-items: flex-start; margin-bottom: 10px;">
                    <div style="font-weight: 600; min-width: 45px; margin-top: 8px;">TP ${index + 1}</div>
                    <div style="flex: 1;">
                        ${atpBadgeHtml}
                        <textarea class="catatan-input" rows="2" data-index="${index}" placeholder="Contoh: Memahami teks negosiasi..." style="width: 100%; resize: vertical;" oninput="window.appData.currentTPs[${index}] = this.value;" id="tp-input-${index}">${escapeHtml(tp)}</textarea>
                        <div class="tp-asesmen-bar">
                            ${chipsHtml}
                            <button type="button" class="btn-secondary" style="padding: 3px 9px; font-size: 11px;" onclick="openModalPilihAsesmenTP(${index})">
                                + Pilih Tipe Asesmen
                            </button>
                            ${btnRincianHtml}
                        </div>
                    </div>
                    <div style="display: flex; gap: 4px; margin-top: 8px;">
                        <button type="button" class="btn-icon btn-edit" title="Edit TP" onclick="document.getElementById('tp-input-${index}').focus()">
                            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                        </button>
                        <button type="button" class="btn-icon btn-delete" title="Hapus TP" onclick="window.removeTP(event, ${index})" ${window.appData.currentTPs.length === 1 ? 'disabled' : ''}>
                            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                        </button>
                    </div>
                </div>
                `;
            });
            container.innerHTML = html;

            // Render table head dynamically
            renderNilaiTableHead();

            // Re-render students table if class is selected
            const kelas = document.getElementById('nilai-kelas')?.value;
            if (kelas) {
                renderNilaiStudents(kelas);
            }
        }

        window.addTP = function () {
            if (window.appData.currentTPs.length >= 10) {
                Swal.fire('Batas Maksimal', 'Anda hanya dapat menambahkan maksimal 10 TP.', 'warning');
                return;
            }
            window.appData.currentTPs.push('');
            ensureTPAssessmentsAligned();
            renderTPManager();
        };

        window.removeTP = function (event, index) {
            if (event) event.preventDefault();

            if (window.appData.currentTPs.length > 1) {
                window.appData.currentTPs.splice(index, 1);
                if (Array.isArray(window.appData.currentTPAssessments)) {
                    window.appData.currentTPAssessments.splice(index, 1);
                }
                // Geser indeks pada currentDetailScores & currentScores agar sinkron
                const details = window.appData.currentDetailScores || {};
                for (const nis in details) {
                    const updated = {};
                    Object.keys(details[nis]).forEach(kStr => {
                        const kNum = parseInt(kStr, 10);
                        if (kNum < index) updated[kNum] = details[nis][kNum];
                        else if (kNum > index) updated[kNum - 1] = details[nis][kNum];
                    });
                    details[nis] = updated;
                }
                const scores = window.appData.currentScores || {};
                for (const nis in scores) {
                    if (Array.isArray(scores[nis])) {
                        scores[nis].splice(index, 1);
                    }
                }
                renderTPManager();
            } else {
                Swal.fire('Peringatan', 'Minimal harus ada 1 TP.', 'warning');
            }
        };

        const btnAddTP = document.getElementById('btn-add-tp');
        if (btnAddTP) {
            btnAddTP.addEventListener('click', window.addTP);
        }

        function renderNilaiTableHead() {
            const tr = document.getElementById('nilai-table-head');
            if (!tr) return;
            ensureTPAssessmentsAligned();

            let html = `
                <th style="width: 50px;">No</th>
                <th style="width: 200px; text-align: left;">Nama Siswa</th>
            `;

            window.appData.currentTPs.forEach((tpText, i) => {
                const selectedTypes = window.appData.currentTPAssessments[i] || [];
                const atpMatch = findMatchingATPForTpText(tpText);
                const thTitle = tpText ? `${atpMatch ? '[' + atpMatch.kode + '] ' : ''}${tpText}` : `TP ${i + 1}`;
                const kodeSub = atpMatch ? `<div style="font-size:10px; font-weight:500; color:var(--text-muted);">${escapeHtml(atpMatch.kode)}</div>` : '';
                const subBadge = selectedTypes.length > 0
                    ? `<div><button type="button" class="btn-tp-detail-mini" onclick="openModalRincianAsesmenTP(${i})" title="Isi rincian: ${escapeHtml(selectedTypes.map(t => t.name).join(', '))}">📊 ${selectedTypes.length} Tipe</button></div>`
                    : '';
                html += `<th title="${escapeHtml(thTitle)}"><div>TP ${i + 1}</div>${kodeSub}${subBadge}</th>`;
            });

            html += `<th style="background:#eef2ff;">Rata-rata</th>`;
            tr.innerHTML = html;
        }

        // Initialize TP Manager on load
        if (document.getElementById('tp-manager-container')) {
            renderTPManager();
        }

        // ==========================================
        // BUKU NILAI (ASESMEN) LOGIC
        // ==========================================

        window.switchAsesmenTab = function (tabName, btnElement) {
            window.appData.activeAsesmenTab = tabName;
            window.appData.bukuNilaiDirty = false;
            const buttons = document.querySelectorAll('.bn-tab-btn');
            buttons.forEach(btn => btn.classList.remove('active'));
            if (btnElement) {
                btnElement.classList.add('active');
            } else {
                buttons.forEach(btn => {
                    if (btn.textContent.includes(tabName) || (tabName === 'Formatif' && btn.textContent.includes('Formatif'))) {
                        btn.classList.add('active');
                    }
                });
            }
            // Render instan dari data lokal & sinkronisasi latar belakang secara senyap
            const k = document.getElementById('nilai-kelas')?.value;
            const m = document.getElementById('nilai-mapel')?.value;
            if (k && m) {
                window.syncBukuNilaiUI();
                if (typeof window.refreshNilaiSilently === 'function') {
                    window.refreshNilaiSilently();
                }
            }
        };

        const btnSimpanNilai = document.getElementById('btn-simpan-nilai');
        const btnMuatNilai = document.getElementById('btn-muat-nilai');
        if (btnSimpanNilai) {
            btnSimpanNilai.addEventListener('click', simpanBukuNilai);
        }

        if (btnMuatNilai) {
            btnMuatNilai.addEventListener('click', function () {
                const k = document.getElementById('nilai-kelas')?.value;
                const m = document.getElementById('nilai-mapel')?.value;
                if (!k || !m) {
                    Swal.fire('Peringatan', 'Harap lengkapi Kelas dan Mata Pelajaran terlebih dahulu.', 'warning');
                    return;
                }
                const origHTML = btnMuatNilai.innerHTML;
                btnMuatNilai.disabled = true;
                btnMuatNilai.textContent = 'Menyinkronkan...';
                window.appData.bukuNilaiDirty = false;
                window.refreshNilaiSilently({
                    force: true,
                    forceBukuNilaiSync: true,
                    onDone: (ok) => {
                        btnMuatNilai.disabled = false;
                        btnMuatNilai.innerHTML = origHTML;
                        if (ok) {
                            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Data nilai terbaru dimuat.', timer: 1400, showConfirmButton: false });
                        }
                    }
                });
            });
        }

        function simpanBukuNilai() {
            if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Nilai')) return;
            const kelas = document.getElementById('nilai-kelas').value;
            const mapel = document.getElementById('nilai-mapel').value;
            const asesmen = window.appData.activeAsesmenTab;

            if (!kelas || !mapel) {
                Swal.fire('Peringatan', 'Harap lengkapi Kelas dan Mata Pelajaran.', 'warning');
                return;
            }

            ensureTPAssessmentsAligned();
            for (let t = 0; t < window.appData.currentTPs.length; t++) {
                recalculateTPFromDetails(t);
            }

            const selectedMenu = (document.getElementById('nilai-menu')?.value || '').trim();
            const isAggregateOrFilteredMenu = isAggregateKelasSelection(kelas) || Boolean(selectedMenu);

            // Jika memilih gabungan tingkat (Semua Kelas X/XI/XII) atau filter Menu, proses siswa yg difilter & pertahankan siswa Menu/Kelas lain
            let siswaList = getSiswaByKelas(kelas);
            if (isAggregateOrFilteredMenu && selectedMenu) {
                siswaList = siswaList.filter(s => s.menu && s.menu.trim() === selectedMenu);
            }

            // Build Deskripsi TP String
            const deskripsiTps = window.appData.currentTPs.map((tp, i) => `TP ${i + 1}: ${tp.trim() || '-'}`).join(' | ');
            const tpCount = window.appData.currentTPs.length;
            const arraySiswa = [];
            const studentNames = {};
            const studentClasses = {};
            let hasValidData = false;
            let skippedEmptyNis = 0;
            const hasAnyDetailConfig = (window.appData.currentTPAssessments || []).some(arr => Array.isArray(arr) && arr.length > 0);

            siswaList.forEach(s => {
                const nis = String(s.nis || '').trim();
                if (!nis) {
                    skippedEmptyNis++;
                    return;
                }
                const nama = s.nama || '';
                const realKelas = String(s.kelas || kelas).trim();
                studentNames[nis] = nama;
                studentClasses[nis] = realKelas;

                const storedRow = window.appData.currentScores && window.appData.currentScores[nis]
                    ? window.appData.currentScores[nis]
                    : [];

                const scores = [];
                let sum = 0;
                let filled = 0;
                for (let i = 0; i < tpCount; i++) {
                    const raw = storedRow[i];
                    const valStr = (raw !== undefined && raw !== null && raw !== '') ? String(raw).trim() : '';
                    scores.push(valStr);
                    if (valStr !== '' && !isNaN(valStr)) {
                        sum += parseFloat(valStr);
                        filled++;
                        hasValidData = true;
                    }
                }
                const rata = filled > 0 ? (sum / filled).toFixed(1) : '0.0';
                arraySiswa.push({ nis, nama, kelas: realKelas, scores, rata });
            });

            if (arraySiswa.length === 0) {
                const msg = skippedEmptyNis > 0
                    ? 'Siswa pada kelas ini belum memiliki NIS di Data Siswa. Harap lengkapi NIS terlebih dahulu agar nilai dapat disimpan.'
                    : 'Tidak ada daftar siswa untuk disimpan.';
                Swal.fire('Peringatan', msg, 'warning');
                return;
            }

            if (!hasValidData && !hasAnyDetailConfig) {
                Swal.fire('Peringatan', 'Anda belum mengisi satupun nilai siswa.', 'warning');
                return;
            }

            const metaData = {
                kelas,
                mapel,
                asesmen,
                deskripsiTP: deskripsiTps,
                preserveOtherStudents: isAggregateOrFilteredMenu,
                period: typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null
            };
            const detailPayload = {
                tpAssessments: window.appData.currentTPAssessments || [],
                scores: window.appData.currentDetailScores || {},
                studentNames: studentNames,
                studentClasses: studentClasses
            };

            Swal.fire({
                title: 'Menyimpan...',
                allowOutsideClick: false,
                didOpen: () => { Swal.showLoading(); }
            });

            if (typeof google !== 'undefined' && google.script) {
                google.script.run
                    .withSuccessHandler(res => {
                        if (res.success) {
                            applySavedNilaiToLocalCache(metaData, arraySiswa);
                            Swal.fire('Berhasil!', res.message, 'success');
                            if (typeof window.refreshNilaiSilently === 'function') {
                                window.refreshNilaiSilently({ force: true });
                            }
                        } else {
                            Swal.fire('Gagal', res.message, 'error');
                        }
                    })
                    .withFailureHandler(err => {
                        Swal.fire('Error', err.message, 'error');
                    })
                    .simpanBukuNilai(metaData, arraySiswa, detailPayload);
            } else {
                setTimeout(() => {
                    Swal.fire('Mode Lokal', 'Data Nilai & rincian tipe asesmen disimulasikan tersimpan.', 'success');
                }, 500);
            }
        }

        window.exportBukuNilai = function () {
            const kelas = document.getElementById('nilai-kelas').value;
            const mapel = document.getElementById('nilai-mapel').value;
            const asesmen = window.appData.activeAsesmenTab;

            if (!kelas || !mapel) {
                Swal.fire('Peringatan', 'Pilih Kelas dan Mata Pelajaran untuk di-export.', 'warning');
                return;
            }

            const selectedMenu = document.getElementById('nilai-menu') ? document.getElementById('nilai-menu').value : '';
            let siswaList = getSiswaByKelas(kelas);
            if (selectedMenu) siswaList = siswaList.filter(s => s.menu === selectedMenu);

            if (siswaList.length === 0) {
                Swal.fire('Peringatan', 'Tidak ada data siswa untuk diexport.', 'warning');
                return;
            }

            ensureTPAssessmentsAligned();
            const dataToExport = [];
            const detailRowsToExport = [];
            const hasDetailTypes = (window.appData.currentTPAssessments || []).some(a => a && a.length > 0);

            siswaList.forEach(s => {
                const nis = String(s.nis || '').trim();
                const storedRow = (window.appData.currentScores && window.appData.currentScores[nis]) || [];
                const rowObj = {
                    "NIS": nis,
                    "Nama Siswa": s.nama || ''
                };

                let sum = 0, cnt = 0;
                window.appData.currentTPs.forEach((tp, i) => {
                    const tpDesc = tp ? tp.trim() : '';
                    const colName = `TP ${i + 1}${tpDesc ? ': ' + tpDesc : ''}`;
                    const v = storedRow[i];
                    rowObj[colName] = (v !== undefined && v !== null && v !== '') ? v : '';
                    if (v !== undefined && v !== null && v !== '' && !isNaN(v)) {
                        sum += parseFloat(v);
                        cnt++;
                    }
                });
                rowObj["Rata-rata"] = cnt > 0 ? Number((sum / cnt).toFixed(1)) : '';
                dataToExport.push(rowObj);

                if (hasDetailTypes) {
                    const detailObj = {
                        "NIS": nis,
                        "Nama Siswa": s.nama || ''
                    };
                    window.appData.currentTPs.forEach((_, i) => {
                        const types = window.appData.currentTPAssessments[i] || [];
                        const tpDet = (window.appData.currentDetailScores[nis] && window.appData.currentDetailScores[nis][i]) || {};
                        types.forEach(t => {
                            const key = makeAsesmenKey(t.paradigm, t.name);
                            const v = tpDet[key];
                            detailObj[`TP ${i + 1} - ${t.name} (${t.paradigm})`] = (v !== undefined && v !== null && v !== '') ? v : '';
                        });
                    });
                    detailRowsToExport.push(detailObj);
                }
            });

            const worksheet = XLSX.utils.json_to_sheet(dataToExport);
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Nilai");
            if (hasDetailTypes && detailRowsToExport.length > 0) {
                const wsDetail = XLSX.utils.json_to_sheet(detailRowsToExport);
                XLSX.utils.book_append_sheet(workbook, wsDetail, "Rincian Tipe Asesmen");
            }
            XLSX.writeFile(workbook, `Template_Nilai_${kelas}_${asesmen}.xlsx`);
        }

        const importNilaiFileInput = document.getElementById('importNilaiFile');
        if (importNilaiFileInput) {
            importNilaiFileInput.addEventListener('change', function (e) {
                const file = e.target.files[0];
                if (!file) return;

                const kelas = document.getElementById('nilai-kelas')?.value;
                if (!kelas) {
                    Swal.fire('Peringatan', 'Pilih Kelas terlebih dahulu sebelum import nilai.', 'warning');
                    importNilaiFileInput.value = '';
                    return;
                }

                const reader = new FileReader();
                reader.onload = function (e) {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                    const jsonData = XLSX.utils.sheet_to_json(firstSheet);

                    const kelasStudents = getSiswaByKelas(kelas);
                    let importedCount = 0;

                    jsonData.forEach(row => {
                        const nisExcel = row['NIS'] ? row['NIS'].toString().replace(/^NIS:\s*/i, '').trim() : '';
                        if (!nisExcel) return;
                        const matchedStudent = kelasStudents.find(s => String(s.nis || '').trim() === nisExcel);
                        const targetNis = matchedStudent ? String(matchedStudent.nis).trim() : nisExcel;

                        if (!window.appData.currentScores[targetNis]) {
                            window.appData.currentScores[targetNis] = [];
                        }
                        let rowTouched = false;
                        Object.keys(row).forEach(key => {
                            const match = key.match(/^TP\s*(\d+)/i);
                            if (match) {
                                const index = parseInt(match[1], 10) - 1;
                                if (index >= 0 && index < window.appData.currentTPs.length && row[key] !== undefined && row[key] !== '') {
                                    window.appData.currentScores[targetNis][index] = row[key];
                                    rowTouched = true;
                                }
                            }
                        });
                        if (rowTouched) importedCount++;
                    });

                    renderNilaiStudents(kelas);
                    Swal.fire('Berhasil', `Data nilai (${importedCount} siswa) berhasil diimport dari Excel.`, 'success');
                    importNilaiFileInput.value = '';
                };
                reader.readAsArrayBuffer(file);
            });
        }

        // ==========================================
        // RENDER FUNCTIONS
        // ==========================================

        function getSiswaByKelas(kelas) {
            const base = !kelas
                ? (window.appData.siswa || []).slice()
                : (window.appData.siswa || []).filter(s => matchesKelasFilter(s.kelas, kelas));
            return base.sort(compareStudentNames);
        }
        window.getSiswaByKelas = getSiswaByKelas;

        // 0. Render untuk Data Siswa
        function renderDataSiswa(kelas) {
            const tbody = document.getElementById('datasiswa-tbody');
            if (!tbody) return;

            let siswa = getSiswaByKelas(kelas);

            // Filter by Menu
            const selectedMenu = document.getElementById('datasiswa-menu')?.value;
            if (selectedMenu) {
                siswa = siswa.filter(s => s.menu && s.menu.trim() === selectedMenu);
            }

            // Sort A-Z by nama
            siswa.sort((a, b) => a.nama.localeCompare(b.nama));

            if (siswa.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:20px;">Tidak ada data siswa.</td></tr>';
                const info = document.getElementById('datasiswa-info');
                const pages = document.getElementById('datasiswa-pages');
                const btnPrev = document.getElementById('datasiswa-prev');
                const btnNext = document.getElementById('datasiswa-next');
                if (info) info.textContent = 'Menampilkan 0-0 dari 0 data';
                if (pages) pages.textContent = 'Halaman 1 dari 1';
                if (btnPrev) btnPrev.disabled = true;
                if (btnNext) btnNext.disabled = true;
                return;
            }

            // Pagination Logic (maksimal 10 data per halaman)
            const perPage = window.appData.siswaPerPage || 10;
            const totalPages = Math.ceil(siswa.length / perPage) || 1;
            if (window.appData.siswaPage > totalPages) window.appData.siswaPage = totalPages;
            if (window.appData.siswaPage < 1) window.appData.siswaPage = 1;

            const startIndex = (window.appData.siswaPage - 1) * perPage;
            const endIndex = startIndex + perPage;
            const paginatedSiswa = siswa.slice(startIndex, endIndex);

            let html = '';
            paginatedSiswa.forEach((s, index) => {
                const globalIndex = startIndex + index + 1;
                const jkBadge = s.jk.toUpperCase() === 'L' || s.jk.toUpperCase() === 'LAKI-LAKI'
                    ? '<span style="background:#eef2ff; color:#4f46e5; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:600;">Laki-laki</span>'
                    : '<span style="background:#fee2e2; color:#dc2626; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:600;">Perempuan</span>';
                const kelasSub = isAggregateKelasSelection(kelas) ? `<div style="font-size:11px; color:var(--text-muted); margin-top:2px;">${escapeHtml(s.kelas || '')}</div>` : '';
                html += `
                <tr>
                    <td style="text-align: center;"><input type="checkbox" class="siswa-checkbox" value="${s.nis}" onclick="updateBulkDeleteBtn()"></td>
                    <td>${globalIndex}</td>
                    <td>${s.nis}</td>
                    <td class="font-medium" style="color: var(--text-main); font-weight:600;">${s.nama}${kelasSub}</td>
                    <td>${jkBadge}</td>
                    <td class="col-menu"><span style="font-weight:600; color:var(--text-main);">${s.menu || '-'}</span></td>
                    <td>
                        <div style="display:flex; gap:4px;">
                            <button class="btn-icon btn-edit" title="Edit Siswa" onclick="openModalEdit('${s.nis}')"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg></button>
                            <button class="btn-icon btn-delete" title="Hapus Siswa" onclick="hapusSiswaAction('${s.nis}', '${s.nama}')"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                        </div>
                    </td>
                </tr>
            `;
            });
            tbody.innerHTML = html;

            const selectAllCheckbox = document.getElementById('selectAllSiswa');
            if (selectAllCheckbox) selectAllCheckbox.checked = false;
            if (typeof updateBulkDeleteBtn === 'function') updateBulkDeleteBtn();

            // Update Pagination UI
            const info = document.getElementById('datasiswa-info');
            const pages = document.getElementById('datasiswa-pages');
            const btnPrev = document.getElementById('datasiswa-prev');
            const btnNext = document.getElementById('datasiswa-next');
            if (info) info.textContent = `Menampilkan ${startIndex + 1}-${Math.min(endIndex, siswa.length)} dari ${siswa.length} data`;
            if (pages) pages.textContent = `Halaman ${window.appData.siswaPage} dari ${totalPages}`;
            if (btnPrev) btnPrev.disabled = window.appData.siswaPage === 1;
            if (btnNext) btnNext.disabled = window.appData.siswaPage === totalPages;
        }

        // 1. Render untuk Presensi Harian & Scan QR (Satu Pintu di Presensi & Rekap)
        function renderPresensiHarianStudents(kelas) {
            const container = document.getElementById('student-list-container');
            if (!container) return;

            if (!kelas) {
                container.innerHTML = '<div class="empty-state">Silakan pilih kelas terlebih dahulu untuk menampilkan daftar presensi harian.</div>';
                if (typeof updateQrAbsensiCounterUI === 'function') updateQrAbsensiCounterUI();
                return;
            }

            let siswa = getSiswaByKelas(kelas);

            // Filter by Menu (Presensi Harian)
            const selectedMenu = document.getElementById('presensi-menu')?.value;
            if (selectedMenu) {
                siswa = siswa.filter(s => s.menu && s.menu.trim() === selectedMenu);
            }

            // Sort A-Z by nama
            siswa.sort((a, b) => a.nama.localeCompare(b.nama));

            if (siswa.length === 0) {
                container.innerHTML = '<div class="empty-state">Tidak ada data siswa untuk kelas / filter ini.</div>';
                if (typeof updateQrAbsensiCounterUI === 'function') updateQrAbsensiCounterUI();
                return;
            }

            let html = '';
            const showKelasSub = isAggregateKelasSelection(kelas);
            siswa.forEach(s => {
                const initial = s.nama.substring(0, 1).toUpperCase();
                const kelasTag = showKelasSub ? `<div style="font-size:11px; color:var(--text-muted);">${escapeHtml(s.kelas || '')}${s.menu ? ' • Menu ' + escapeHtml(s.menu) : ''}</div>` : '';
                // Default status Alfa (A) sebelum ada Scan QR / input S/I/A tersimpan
                html += `
                <div class="student-item" data-nis="${escapeHtml(s.nis || '')}" data-nama="${escapeHtml(s.nama || '')}" data-kelas="${escapeHtml(s.kelas || '')}">
                    <div class="student-info">
                        <div class="student-avatar">${initial}</div>
                        <div>
                            <div class="student-name">${s.nama}</div>
                            <div class="student-nis">${s.nis}</div>
                            ${kelasTag}
                        </div>
                    </div>
                    <div class="attendance-chips">
                        <button type="button" class="chip h">H</button>
                        <button type="button" class="chip s">S</button>
                        <button type="button" class="chip i">I</button>
                        <button type="button" class="chip active a">A</button>
                    </div>
                </div>
            `;
            });
            container.innerHTML = html;

            // Pasang listener untuk chip kehadiran
            container.querySelectorAll('.chip').forEach(chip => {
                chip.addEventListener('click', function () {
                    const parent = this.closest('.attendance-chips');
                    parent.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
                    this.classList.add('active');
                    if (typeof updateQrAbsensiCounterUI === 'function') updateQrAbsensiCounterUI();
                });
            });
            if (typeof updateQrAbsensiCounterUI === 'function') updateQrAbsensiCounterUI();

            // Tarik otomatis data Scan QR & Presensi tersimpan hari ini (yang belum absen tetap Alfa)
            if (typeof window.loadAbsensiHarianToJurnal === 'function') {
                window.loadAbsensiHarianToJurnal(false);
            }
        }
        window.renderPresensiHarianStudents = renderPresensiHarianStudents;
        window.renderJurnalStudents = renderPresensiHarianStudents;

        window.switchPresensiTab = function (tabName) {
            const targetTab = (tabName === 'rekap') ? 'rekap' : 'harian';
            window.appData.activePresensiTab = targetTab;

            const btnHarian = document.getElementById('tab-presensi-harian');
            const btnRekap = document.getElementById('tab-presensi-rekap');
            const paneHarian = document.getElementById('presensi-pane-harian');
            const paneRekap = document.getElementById('presensi-pane-rekap');
            const btnExport = document.getElementById('btn-export-rekap');

            if (btnHarian) btnHarian.classList.toggle('active', targetTab === 'harian');
            if (btnRekap) btnRekap.classList.toggle('active', targetTab === 'rekap');
            if (paneHarian) paneHarian.style.display = targetTab === 'harian' ? 'block' : 'none';
            if (paneRekap) paneRekap.style.display = targetTab === 'rekap' ? 'block' : 'none';
            if (btnExport) btnExport.style.display = targetTab === 'rekap' ? 'inline-flex' : 'none';

            if (targetTab === 'harian') {
                const tglEl = document.getElementById('presensi-tanggal');
                const kSel = document.getElementById('presensi-kelas');
                if (tglEl && !tglEl.value) tglEl.value = getLocalYmdDate();
                if (kSel && !kSel.value) {
                    if (Array.from(kSel.options || []).some(o => o.value === 'Semua Kelas')) {
                        kSel.value = 'Semua Kelas';
                    } else if (kSel.options && kSel.options.length > 1) {
                        kSel.selectedIndex = 1;
                    }
                }
                renderPresensiHarianStudents(kSel ? kSel.value : '');
            } else {
                const rekapKelasSel = document.getElementById('rekap-kelas');
                const rekapStart = document.getElementById('rekap-start-date');
                const rekapEnd = document.getElementById('rekap-end-date');
                if (rekapStart && !rekapStart.value) rekapStart.value = getLocalYmdDate();
                if (rekapEnd && !rekapEnd.value) rekapEnd.value = getLocalYmdDate();
                if (rekapKelasSel && !rekapKelasSel.value) {
                    if (Array.from(rekapKelasSel.options || []).some(o => o.value === 'Semua Kelas')) {
                        rekapKelasSel.value = 'Semua Kelas';
                    }
                }
                if (typeof window.loadRekapPresensi === 'function' && rekapKelasSel?.value) {
                    window.loadRekapPresensi(true);
                }
            }
        };

        document.getElementById('presensi-tanggal')?.addEventListener('change', () => {
            if (document.getElementById('presensi-kelas')?.value && typeof window.loadAbsensiHarianToJurnal === 'function') {
                window.loadAbsensiHarianToJurnal(false);
            }
        });

        window.loadAbsensiHarianToJurnal = function (showFeedback) {
            const kelas = document.getElementById('presensi-kelas')?.value;
            const tanggal = document.getElementById('presensi-tanggal')?.value || getLocalYmdDate();
            const container = document.getElementById('student-list-container');
            if (!kelas || !container) {
                if (showFeedback) Swal.fire('Info', 'Pilih kelas terlebih dahulu untuk menyinkronkan data Scan QR.', 'info');
                return;
            }
            if (typeof google === 'undefined' || !google.script || !google.script.run) return;

            const periodOpt = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
            google.script.run
                .withSuccessHandler(res => {
                    if (!res || !res.success) return;
                    const recs = Array.isArray(res.data) ? res.data : [];
                    if (recs.length === 0) {
                        const items = Array.from(container.querySelectorAll('.student-item'));
                        items.forEach(item => {
                            item.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
                            const chipA = item.querySelector('.chip.a');
                            if (chipA) chipA.classList.add('active');
                            const oldBadge = item.querySelector('.qr-scan-badge');
                            if (oldBadge) oldBadge.remove();
                        });
                        if (typeof window.updateQrAbsensiCounterUI === 'function') window.updateQrAbsensiCounterUI();
                        if (showFeedback) {
                            Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: `Belum ada data scan pada ${tanggal} (otomatis Alfa)`, showConfirmButton: false, timer: 2200 });
                        }
                        return;
                    }

                    const normCode = v => String(v || '').replace(/[\s']+/g, '').replace(/^0+/, '').toLowerCase();
                    const normNm = v => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
                    const items = Array.from(container.querySelectorAll('.student-item'));

                    let hadirCount = 0;
                    let alfaCount = 0;
                    items.forEach(item => {
                        const iNis = item.getAttribute('data-nis') || '';
                        const iNama = item.getAttribute('data-nama') || '';
                        const match = recs.find(r => {
                            if (iNis && r.nis && normCode(iNis) === normCode(r.nis)) return true;
                            return normNm(iNama) && normNm(iNama) === normNm(r.nama);
                        });
                        // Siswa yang tidak absen/scan QR otomatis Alfa (A)
                        const status = match ? String(match.status || 'A').toUpperCase() : 'A';
                        item.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
                        const targetChip = item.querySelector(`.chip.${status.toLowerCase()}`) || item.querySelector('.chip.a');
                        if (targetChip) targetChip.classList.add('active');

                        const existingBadge = item.querySelector('.qr-scan-badge');
                        if (existingBadge) existingBadge.remove();
                        const existingGpsBadge = item.querySelector('.gps-loc-badge');
                        if (existingGpsBadge) existingGpsBadge.remove();
                        if (match && status === 'H') {
                            const nisEl = item.querySelector('.student-nis');
                            if (nisEl && match.timeRecorded) {
                                nisEl.insertAdjacentHTML('beforeend', ` <span class="qr-scan-badge">✓ QR ${escapeHtml(match.timeRecorded)}</span>`);
                            }
                            if (nisEl && (match.ketLokasi || match.gpsLokasi)) {
                                const ketTxt = String(match.ketLokasi || 'GPS').trim();
                                const isOnline = /online/i.test(ketTxt);
                                const isInRange = /dalam radius/i.test(ketTxt);
                                const badgeCls = isOnline ? 'gps-loc-badge is-online' : (isInRange ? 'gps-loc-badge is-inrange' : 'gps-loc-badge');
                                const badgeIcon = isOnline ? '🌐' : '📍';
                                const shortLabel = ketTxt.replace(/^Dalam Radius\s*/i, '').replace(/^Luar Radius\s*/i, '').trim() || ketTxt;
                                if (match.gpsLokasi) {
                                    const mapUrl = `https://maps.google.com/?q=${encodeURIComponent(match.gpsLokasi)}`;
                                    nisEl.insertAdjacentHTML('beforeend', `<a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="${badgeCls}" title="Buka koordinat ${escapeHtml(match.gpsLokasi)} di Google Maps">${badgeIcon} ${escapeHtml(shortLabel)}</a>`);
                                } else {
                                    nisEl.insertAdjacentHTML('beforeend', `<span class="${badgeCls}">${badgeIcon} ${escapeHtml(shortLabel)}</span>`);
                                }
                            }
                        }
                        if (status === 'H') hadirCount++;
                        else if (status === 'A') alfaCount++;
                    });

                    if (typeof window.updateQrAbsensiCounterUI === 'function') {
                        window.updateQrAbsensiCounterUI();
                    }
                    if (showFeedback) {
                        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Sinkron selesai: ${hadirCount} Hadir, ${alfaCount} otomatis Alfa`, showConfirmButton: false, timer: 2500 });
                    }
                })
                .withFailureHandler(() => {})
                .getAbsensiHarian(kelas, tanggal, periodOpt);
        };

        window.saveManualPresensiOnly = function () {
            if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Presensi Manual')) return;
            const kelas = document.getElementById('presensi-kelas')?.value;
            const tanggal = document.getElementById('presensi-tanggal')?.value || getLocalYmdDate();
            if (!kelas) {
                Swal.fire('Pilih Kelas', 'Silakan pilih kelas terlebih dahulu.', 'warning');
                return;
            }
            const items = document.querySelectorAll('#student-list-container .student-item');
            if (!items || items.length === 0) {
                Swal.fire('Info', 'Daftar siswa masih kosong.', 'info');
                return;
            }
            const absensiData = [];
            items.forEach(item => {
                const nis = item.getAttribute('data-nis') || '';
                const realKelas = item.getAttribute('data-kelas') || kelas;
                const nama = item.querySelector('.student-name')?.textContent || '';
                const activeChip = item.querySelector('.attendance-chips .chip.active');
                const status = activeChip ? activeChip.textContent.trim().toUpperCase() : 'A';
                absensiData.push({ nis, nama, kelas: realKelas, status });
            });

            if (typeof google === 'undefined' || !google.script || !google.script.run) {
                Swal.fire('Mode Lokal', 'Simulasi presensi manual (H/S/I/A) tercatat.', 'info');
                return;
            }
            Swal.fire({ title: 'Menyimpan Presensi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            const periodOpt = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
            google.script.run
                .withSuccessHandler(res => {
                    if (res && res.success) {
                        Swal.fire({ icon: 'success', title: 'Tersimpan', text: res.message || 'Status Hadir/Sakit/Izin/Alfa diperbarui.', timer: 1800, showConfirmButton: false });
                        if (typeof window.fetchDataAnalitik === 'function') window.fetchDataAnalitik(true);
                        if (window.appData.activePresensiTab === 'rekap' && document.getElementById('pelaksanaan-rekap')?.classList.contains('active') && typeof window.loadRekapPresensi === 'function') {
                            window.loadRekapPresensi(true);
                        }
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Tidak dapat menyimpan presensi.', 'error');
                    }
                })
                .withFailureHandler(err => {
                    Swal.fire('Error', (err && err.message) || 'Gagal menghubungi server.', 'error');
                })
                .simpanPresensiManual(tanggal, kelas, absensiData, periodOpt);
        };

        // 2. Render untuk Observasi G7KAIH
        function renderG7Students(kelas) {
            const tbody = document.getElementById('g7-student-tbody');
            if (!tbody) return;

            const selectedMenu = document.getElementById('g7-menu') ? document.getElementById('g7-menu').value : '';

            let siswa = getSiswaByKelas(kelas);
            if (selectedMenu) {
                siswa = siswa.filter(s => s.menu === selectedMenu);
            }

            if (siswa.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px;">Tidak ada data siswa.</td></tr>';
                const info = document.getElementById('g7-info');
                const pages = document.getElementById('g7-pages');
                const btnPrev = document.getElementById('g7-prev');
                const btnNext = document.getElementById('g7-next');
                if (info) info.textContent = 'Menampilkan 0-0 dari 0 data';
                if (pages) pages.textContent = 'Halaman 1 dari 1';
                if (btnPrev) btnPrev.disabled = true;
                if (btnNext) btnNext.disabled = true;
                return;
            }

            // Pagination Logic (maksimal 10 data per halaman)
            const g7PerPage = window.appData.g7PerPage || 10;
            const totalPages = Math.ceil(siswa.length / g7PerPage) || 1;
            if (window.appData.g7Page > totalPages) window.appData.g7Page = totalPages;
            if (window.appData.g7Page < 1) window.appData.g7Page = 1;

            const startIndex = (window.appData.g7Page - 1) * g7PerPage;
            const endIndex = startIndex + g7PerPage;
            const paginatedSiswa = siswa.slice(startIndex, endIndex);

            let html = '';
            const showKelasG7 = isAggregateKelasSelection(kelas);
            paginatedSiswa.forEach((s, index) => {
                const globalIndex = startIndex + index + 1;
                const initial = s.nama.substring(0, 1).toUpperCase();
                // Variasi warna avatar agar tidak bosan
                const bgColors = ['#eef2ff', '#fef3c7', '#dcfce7', '#fee2e2', '#f3e8ff'];
                const textColors = ['#4f46e5', '#d97706', '#16a34a', '#dc2626', '#9333ea'];
                const colorIdx = (globalIndex - 1) % bgColors.length;
                const kelasTag = showKelasG7 ? `<div style="font-size:11px; color:var(--text-muted);">${escapeHtml(s.kelas || '')}${s.menu ? ' • Menu ' + escapeHtml(s.menu) : ''}</div>` : '';

                html += `
                <tr data-kelas="${escapeHtml(s.kelas || '')}">
                    <td>
                        <div class="student-info">
                            <div class="student-avatar" style="background:${bgColors[colorIdx]}; color:${textColors[colorIdx]}">${initial}</div>
                            <div>
                                <div class="student-name">${s.nama}</div>
                                <div class="student-nis">${s.nis}</div>
                                ${kelasTag}
                            </div>
                        </div>
                    </td>
                    <td>
                        <textarea class="catatan-input" rows="2" placeholder="Tuliskan kejadian spesifik yang diamati terkait kebiasaan ini..."></textarea>
                    </td>
                    <td>
                        <select class="predikat-select">
                            <option value="" disabled selected>Pilih...</option>
                            <option value="MB">Mulai Berkembang</option>
                            <option value="BS">Berkembang Sesuai</option>
                            <option value="SAB">Sangat Berkembang</option>
                        </select>
                    </td>
                </tr>
            `;
            });
            tbody.innerHTML = html;

            // Update Pagination UI
            const info = document.getElementById('g7-info');
            const pages = document.getElementById('g7-pages');
            const btnPrev = document.getElementById('g7-prev');
            const btnNext = document.getElementById('g7-next');
            if (info) info.textContent = `Menampilkan ${startIndex + 1}-${Math.min(endIndex, siswa.length)} dari ${siswa.length} data`;
            if (pages) pages.textContent = `Halaman ${window.appData.g7Page} dari ${totalPages}`;
            if (btnPrev) btnPrev.disabled = window.appData.g7Page === 1;
            if (btnNext) btnNext.disabled = window.appData.g7Page === totalPages;
        }

        // 3. Render untuk Buku Nilai
        function renderNilaiStudents(kelas) {
            const tbody = document.getElementById('nilai-student-tbody');
            if (!tbody) return;

            const selectedMenu = document.getElementById('nilai-menu') ? document.getElementById('nilai-menu').value : '';
            const searchQuery = document.getElementById('nilai-search') ? document.getElementById('nilai-search').value.toLowerCase().trim() : '';

            let siswa = getSiswaByKelas(kelas);

            if (selectedMenu) {
                siswa = siswa.filter(s => s.menu === selectedMenu);
            }

            if (searchQuery) {
                siswa = siswa.filter(s => s.nama.toLowerCase().includes(searchQuery));
            }

            if (siswa.length === 0) {
                const totalCols = window.appData.currentTPs.length + 3;
                tbody.innerHTML = `<tr><td colspan="${totalCols}" style="text-align:center; padding:20px;">Tidak ada data siswa.</td></tr>`;

                // Reset UI Paginasi
                const info = document.getElementById('nilai-info');
                const pages = document.getElementById('nilai-pages');
                const btnPrev = document.getElementById('nilai-prev');
                const btnNext = document.getElementById('nilai-next');
                if (info) info.textContent = 'Menampilkan 0-0 dari 0 data';
                if (pages) pages.textContent = 'Halaman 1 dari 1';
                if (btnPrev) btnPrev.disabled = true;
                if (btnNext) btnNext.disabled = true;

                return;
            }

            // Paginasi Logika
            const totalItems = siswa.length;
            const totalPages = Math.ceil(totalItems / window.appData.nilaiPerPage);
            if (window.appData.nilaiPage > totalPages) window.appData.nilaiPage = totalPages;
            if (window.appData.nilaiPage < 1) window.appData.nilaiPage = 1;

            const startIndex = (window.appData.nilaiPage - 1) * window.appData.nilaiPerPage;
            const endIndex = startIndex + window.appData.nilaiPerPage;
            const siswaToDisplay = siswa.slice(startIndex, endIndex);

            ensureTPAssessmentsAligned();
            tbody.innerHTML = siswaToDisplay.map((s, index) => {
                const sNis = s.nis ? s.nis.toString().trim() : '';
                const rowScores = window.appData.currentScores && window.appData.currentScores[sNis] ? window.appData.currentScores[sNis] : [];
                let scoreInputs = '';
                window.appData.currentTPs.forEach((_, i) => {
                    const val = rowScores[i] !== undefined && rowScores[i] !== null ? rowScores[i] : '';
                    const selectedTypes = window.appData.currentTPAssessments[i] || [];
                    if (selectedTypes.length >= 2) {
                        scoreInputs += `<td><input type="number" class="grade-input grade-input-dynamic grade-input-auto" data-index="${i}" placeholder="-" min="0" max="100" step="any" value="${val}" readonly onclick="openModalRincianAsesmenTP(${i})" title="Rata-rata dari ${selectedTypes.length} tipe asesmen. Klik untuk mengisi rincian."></td>`;
                    } else {
                        scoreInputs += `<td><input type="number" class="grade-input grade-input-dynamic" data-index="${i}" placeholder="0" min="0" max="100" step="any" value="${val}"></td>`;
                    }
                });

                // Hitung rata-rata awal jika ada
                let sum = 0;
                let count = 0;
                rowScores.forEach((v, i) => {
                    if (i < window.appData.currentTPs.length && v !== '' && v !== null && !isNaN(v)) {
                        sum += parseFloat(v);
                        count++;
                    }
                });
                const initialRataNum = count > 0 ? (sum / count) : null;
                const initialRata = initialRataNum !== null ? initialRataNum.toFixed(1) : '0.0';
                const activeMapelBuku = document.getElementById('nilai-mapel')?.value || '';
                const kkmBuku = typeof window.getKKMForMapel === 'function'
                    ? window.getKKMForMapel(activeMapelBuku)
                    : 75;
                const isRataBelowKkm = initialRataNum !== null && initialRataNum < kkmBuku;

                const kelasSub = isAggregateKelasSelection(kelas)
                    ? ` • ${escapeHtml(s.kelas || '')}${s.menu ? ' (' + escapeHtml(s.menu) + ')' : ''}`
                    : '';

                return `
                <tr class="nilai-row" data-nis="${escapeHtml(s.nis)}">
                    <td style="text-align: center;">${startIndex + index + 1}</td>
                    <td>
                        <div class="student-name" style="font-weight: 600; color: var(--text-main); font-size: 13px;">${escapeHtml(s.nama)}</div>
                        <div class="student-nis" style="font-size: 11px; color: var(--text-light); margin-top: 2px;">NIS: ${escapeHtml(s.nis)}${kelasSub}</div>
                    </td>
                    ${scoreInputs}
                    <td style="text-align: center; vertical-align: middle;">
                        <span class="rata-rata-badge" style="font-weight: 700; color: ${isRataBelowKkm ? '#ef4444' : 'var(--primary-color)'};">${initialRata}</span>
                    </td>
                </tr>
                `;
            }).join('');

            // Logika auto-hitung rata-rata dinamis & sinkron ke state lintas halaman
            const inputs = tbody.querySelectorAll('.grade-input-dynamic');
            inputs.forEach(input => {
                input.addEventListener('input', function () {
                    const tr = this.closest('tr');
                    const nis = String(tr?.getAttribute('data-nis') || '').trim();
                    const tpIdx = parseInt(this.getAttribute('data-index'), 10);
                    const rawVal = this.value.trim();

                    if (nis && !isNaN(tpIdx)) {
                        if (!window.appData.currentScores[nis]) window.appData.currentScores[nis] = [];
                        window.appData.currentScores[nis][tpIdx] = rawVal === '' ? '' : rawVal;

                        const selectedTypes = window.appData.currentTPAssessments[tpIdx] || [];
                        if (selectedTypes.length === 1) {
                            const onlyKey = makeAsesmenKey(selectedTypes[0].paradigm, selectedTypes[0].name);
                            if (!window.appData.currentDetailScores[nis]) window.appData.currentDetailScores[nis] = {};
                            if (!window.appData.currentDetailScores[nis][tpIdx]) window.appData.currentDetailScores[nis][tpIdx] = {};
                            window.appData.currentDetailScores[nis][tpIdx][onlyKey] = rawVal === '' ? '' : parseFloat(rawVal);
                        }
                    }

                    const rowInputs = tr.querySelectorAll('.grade-input-dynamic');
                    let totalFilled = 0;
                    let sum = 0;

                    rowInputs.forEach(inp => {
                        if (inp.value !== '') {
                            sum += parseFloat(inp.value) || 0;
                            totalFilled++;
                        }
                    });

                    const rataNum = totalFilled > 0 ? (sum / totalFilled) : null;
                    const rata = rataNum !== null ? rataNum.toFixed(1) : '0.0';
                    const badge = tr.querySelector('.rata-rata-badge');
                    if (badge) {
                        badge.textContent = rata;
                        const activeMapelLive = document.getElementById('nilai-mapel')?.value || '';
                        const kkmLive = typeof window.getKKMForMapel === 'function'
                            ? window.getKKMForMapel(activeMapelLive)
                            : 75;
                        badge.style.color = (rataNum !== null && rataNum < kkmLive) ? '#ef4444' : 'var(--primary-color)';
                    }
                });
            });

            // Update Pagination UI
            const info = document.getElementById('nilai-info');
            const pages = document.getElementById('nilai-pages');
            const btnPrev = document.getElementById('nilai-prev');
            const btnNext = document.getElementById('nilai-next');
            if (info) info.textContent = `Menampilkan ${startIndex + 1}-${Math.min(endIndex, totalItems)} dari ${totalItems} data`;
            if (pages) pages.textContent = `Halaman ${window.appData.nilaiPage} dari ${totalPages}`;
            if (btnPrev) btnPrev.disabled = window.appData.nilaiPage === 1;
            if (btnNext) btnNext.disabled = window.appData.nilaiPage === totalPages;
        }

        // Event Listeners Paginasi Nilai
        document.getElementById('nilai-prev')?.addEventListener('click', () => {
            if (window.appData.nilaiPage > 1) {
                window.appData.nilaiPage--;
                const kelas = document.getElementById('nilai-kelas')?.value;
                if (kelas) renderNilaiStudents(kelas);
            }
        });

        document.getElementById('nilai-next')?.addEventListener('click', () => {
            window.appData.nilaiPage++;
            const kelas = document.getElementById('nilai-kelas')?.value;
            if (kelas) renderNilaiStudents(kelas);
        });

        window.syncBukuNilaiUI = function (options) {
            const opts = options || {};
            const kelas = document.getElementById('nilai-kelas')?.value;
            const mapel = document.getElementById('nilai-mapel')?.value;
            const asesmen = window.appData.activeAsesmenTab;

            if (!kelas || !mapel || !asesmen) return;

            if (!opts.preservePage) {
                window.appData.nilaiPage = 1;
            }
            window.appData.bukuNilaiDirty = false;
            window.appData.currentScores = {}; // reset scores
            window.appData.currentTPAssessments = [];
            window.appData.currentDetailScores = {};

            if (window.appData.nilaiData && window.appData.nilaiData.length > 0) {
                const mapelKey = String(mapel || '').trim().toLowerCase();
                const selectedMenu = (document.getElementById('nilai-menu')?.value || '').trim();

                // Find all rows matching the criteria (mendukung Semua Kelas X/XI/XII)
                const matches = window.appData.nilaiData.filter(d =>
                    matchesKelasFilter(d.kelas, kelas) &&
                    String(d.mapel || '').trim().toLowerCase() === mapelKey &&
                    isSameAsesmenCategory(d.asesmen, asesmen)
                );

                const parseDescStr = (str) => str.split(' | ').map(p => {
                    const splitPoint = p.indexOf(': ');
                    return splitPoint > -1 ? p.substring(splitPoint + 2) : p;
                });

                if (matches.length > 0) {
                    // Jika filter Menu aktif pada kelas gabungan, prioritaskan deskripsi TP milik siswa Menu tersebut
                    let preferredMatch = matches[matches.length - 1];
                    if (selectedMenu) {
                        const visibleNisSet = new Set(
                            getSiswaByKelas(kelas)
                                .filter(s => s.menu && s.menu.trim() === selectedMenu)
                                .map(s => String(s.nis || '').trim())
                        );
                        const menuMatches = matches.filter(m => visibleNisSet.has(String(m.nis || '').trim()));
                        if (menuMatches.length > 0) {
                            preferredMatch = menuMatches[menuMatches.length - 1];
                        }
                    }

                    const deskripsiStr = preferredMatch.deskripsiTP || '';
                    if (deskripsiStr) {
                        const newTps = parseDescStr(deskripsiStr);
                        window.appData.currentTPs = newTps.length > 0 ? newTps : [''];
                    }

                    // Ekstrak nilai siswa (data yang lebih baru di bawah akan menimpa yang lama)
                    matches.forEach(m => {
                        if (m.nis) window.appData.currentScores[m.nis.toString().trim()] = Array.isArray(m.scores) ? m.scores.slice() : [];
                    });

                    console.log("Synced UI with data from backend!");
                } else {
                    // Kelas baru belum punya nilai untuk mapel/asesmen ini: warisi daftar TP dari kelas/asesmen lain untuk mapel yang sama
                    const sameMapelAses = window.appData.nilaiData.filter(d =>
                        String(d.mapel || '').trim().toLowerCase() === mapelKey &&
                        isSameAsesmenCategory(d.asesmen, asesmen) &&
                        String(d.deskripsiTP || '').trim() !== ''
                    );
                    const sameMapelAny = sameMapelAses.length > 0 ? sameMapelAses : window.appData.nilaiData.filter(d =>
                        String(d.mapel || '').trim().toLowerCase() === mapelKey &&
                        String(d.deskripsiTP || '').trim() !== ''
                    );
                    if (sameMapelAny.length > 0) {
                        const inherited = parseDescStr(sameMapelAny[sameMapelAny.length - 1].deskripsiTP || '');
                        window.appData.currentTPs = inherited.length > 0 ? inherited : [''];
                    } else {
                        window.appData.currentTPs = [''];
                    }
                }
            } else {
                window.appData.currentTPs = [''];
            }

            ensureTPAssessmentsAligned();
            renderTPManager();
            if (kelas) renderNilaiStudents(kelas);

            // Muat rincian tipe asesmen secara senyap dari backend jika tersedia
            if (typeof google !== 'undefined' && google.script) {
                const reqKey = `${kelas}||${mapel}||${asesmen}`;
                google.script.run
                    .withSuccessHandler(function (res) {
                        const curKey = `${document.getElementById('nilai-kelas')?.value}||${document.getElementById('nilai-mapel')?.value}||${window.appData.activeAsesmenTab}`;
                        if (curKey !== reqKey || !res || !res.success) return;
                        window.appData.currentTPAssessments = Array.isArray(res.tpAssessments) ? res.tpAssessments : [];
                        window.appData.currentDetailScores = res.detailScores && typeof res.detailScores === 'object' ? res.detailScores : {};
                        ensureTPAssessmentsAligned();
                        for (let t = 0; t < window.appData.currentTPs.length; t++) {
                            recalculateTPFromDetails(t);
                        }
                        renderTPManager();
                        if (kelas) renderNilaiStudents(kelas);
                    })
                    .withFailureHandler(() => {})
                    .getDetailAsesmenTP(kelas, mapel, asesmen, typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
            }
        };

        const eventHandlerNilai = function () {
            window.appData.bukuNilaiDirty = false;
            window.syncBukuNilaiUI();
            if (typeof window.refreshNilaiSilently === 'function') {
                window.refreshNilaiSilently();
            }
        };

        document.getElementById('nilai-kelas')?.addEventListener('change', eventHandlerNilai);
        document.getElementById('nilai-mapel')?.addEventListener('change', eventHandlerNilai);

        document.getElementById('nilai-menu')?.addEventListener('change', function () {
            window.appData.nilaiPage = 1;
            const kelas = document.getElementById('nilai-kelas')?.value;
            if (kelas) renderNilaiStudents(kelas);
        });

        document.getElementById('nilai-search')?.addEventListener('input', function () {
            window.appData.nilaiPage = 1;
            const kelas = document.getElementById('nilai-kelas')?.value;
            if (kelas) renderNilaiStudents(kelas);
        });

        // Set default tanggal hari ini (waktu lokal perangkat agar sinkron dengan scan & rekap)
        const todayLocalStr = getLocalYmdDate();
        const tanggalInput = document.getElementById('jurnal-tanggal');
        if (tanggalInput) {
            tanggalInput.value = todayLocalStr;
        }
        const presensiTanggalInput = document.getElementById('presensi-tanggal');
        if (presensiTanggalInput) {
            presensiTanggalInput.value = todayLocalStr;
        }
        const g7TanggalInput = document.getElementById('g7-tanggal');
        if (g7TanggalInput) {
            g7TanggalInput.value = todayLocalStr;
        }
        const rekapStartInit = document.getElementById('rekap-start-date');
        const rekapEndInit = document.getElementById('rekap-end-date');
        if (rekapStartInit && !rekapStartInit.value) rekapStartInit.value = todayLocalStr;
        if (rekapEndInit && !rekapEndInit.value) rekapEndInit.value = todayLocalStr;

        // Event listener simpan pengaturan
        const btnSimpanPengaturan = document.getElementById('btn-simpan-pengaturan');
        if (btnSimpanPengaturan) {
            btnSimpanPengaturan.addEventListener('click', function () {
                const keys = [
                    'Link Logo', 'Link Background Image', 'Judul Aplikasi', 'Sub Judul Aplikasi',
                    'Nama Sekolah', 'Alamat Sekolah', 'Kop Instansi', 'Telp Sekolah',
                    'Nama Guru', 'Nama Kepala Sekolah', 'Link TTD Guru', 'Link TTD Kepala Sekolah',
                    'ID Folder Drive', 'Storage Provider', 'Semester', 'Tahun Pelajaran', 'KKM',
                    'Label Nama Siswa', 'Label Sumatif Semester',
                    'Bobot Formatif', 'Bobot Sumatif Materi', 'Bobot Sumatif Semester',
                    'Login Siswa Aktif', 'Password Login Siswa',
                    'Siswa Tampil Rincian TP', 'Siswa Tampil Deskripsi', 'Siswa Boleh Lihat Arsip',
                    'Absensi QR Kiosk Aktif', 'PIN Pos Absensi QR',
                    'Mode Validasi GPS', 'Siswa Absen GPS Aktif', 'Izinkan Hadir Online',
                    'Koordinat GPS Sekolah', 'Radius GPS Sekolah'
                ];

                let dataPengaturan = {};
                keys.forEach(key => {
                    const input = document.getElementById('setting-' + key);
                    if (input) {
                        dataPengaturan[key] = input.value;
                    }
                });

                const kkmRaw = dataPengaturan['KKM'];
                if (kkmRaw !== undefined && String(kkmRaw).trim() !== '') {
                    const kkmNum = parseFloat(kkmRaw);
                    if (isNaN(kkmNum) || kkmNum < 0 || kkmNum > 100) {
                        Swal.fire('Peringatan', 'Nilai KKM / KKTP Default harus berada di antara 0 sampai 100.', 'warning');
                        return;
                    }
                }

                // Kumpulkan KKM per Mata Pelajaran (jika diisi)
                const kkmMapObj = {};
                const kkmInputs = document.querySelectorAll('#setting-kkm-mapel-grid .setting-kkm-mapel-input');
                for (let idx = 0; idx < kkmInputs.length; idx++) {
                    const inp = kkmInputs[idx];
                    const mapelName = inp.getAttribute('data-mapel') || '';
                    const valStr = String(inp.value || '').trim();
                    if (valStr !== '' && mapelName) {
                        const num = parseFloat(valStr);
                        if (isNaN(num) || num < 0 || num > 100) {
                            Swal.fire('Peringatan', `Nilai KKM untuk "${mapelName}" harus berada di antara 0 sampai 100.`, 'warning');
                            inp.focus();
                            return;
                        }
                        kkmMapObj[mapelName] = num;
                    }
                }
                dataPengaturan['KKM Mapel'] = JSON.stringify(kkmMapObj);

                // Validasi bobot jika diisi di Pengaturan
                const bfRaw = dataPengaturan['Bobot Formatif'];
                const bmRaw = dataPengaturan['Bobot Sumatif Materi'];
                const bsRaw = dataPengaturan['Bobot Sumatif Semester'];
                if (bfRaw !== '' || bmRaw !== '' || bsRaw !== '') {
                    const bf = parseFloat(bfRaw || 0);
                    const bm = parseFloat(bmRaw || 0);
                    const bs = parseFloat(bsRaw || 0);
                    if (isNaN(bf) || isNaN(bm) || isNaN(bs) || bf < 0 || bm < 0 || bs < 0 || Math.abs((bf + bm + bs) - 100) >= 0.01) {
                        Swal.fire('Peringatan', 'Total Bobot Formatif, Sumatif, dan PSAS harus tepat 100% dan tidak boleh negatif.', 'warning');
                        return;
                    }
                }

                const oldText = this.innerHTML;
                this.innerHTML = 'Menyimpan...';
                this.disabled = true;

                if (typeof google !== 'undefined' && google.script) {
                    google.script.run.withSuccessHandler(res => {
                        btnSimpanPengaturan.innerHTML = oldText;
                        btnSimpanPengaturan.disabled = false;
                        if (res.success) {
                            window.appData.pengaturan = window.appData.pengaturan || {};
                            Object.assign(window.appData.pengaturan, dataPengaturan);
                            if (typeof updateDashboardStats === 'function') updateDashboardStats();
                            if (typeof renderRekapNilaiTable === 'function') renderRekapNilaiTable();
                            if (typeof window.renderRaporTable === 'function') window.renderRaporTable();
                            const activeNKelas = document.getElementById('nilai-kelas')?.value;
                            if (activeNKelas && typeof renderNilaiStudents === 'function') renderNilaiStudents(activeNKelas);
                            Swal.fire({ title: 'Berhasil', text: 'Pengaturan berhasil disimpan!', icon: 'success', timer: 1500, showConfirmButton: false });
                            loadPengaturan(); // update UI
                            if (typeof window.loadAcademicPeriods === 'function') window.loadAcademicPeriods(true);
                        } else {
                            Swal.fire({ title: 'Gagal', text: res.message, icon: 'error' });
                        }
                    }).withFailureHandler(err => {
                        btnSimpanPengaturan.innerHTML = oldText;
                        btnSimpanPengaturan.disabled = false;
                        Swal.fire({ title: 'Error', text: err.message, icon: 'error' });
                    }).simpanPengaturan(dataPengaturan);
                } else {
                    setTimeout(() => {
                        btnSimpanPengaturan.innerHTML = oldText;
                        btnSimpanPengaturan.disabled = false;
                        Swal.fire({ title: 'Mode Dev', text: 'Pengaturan disimpan (mock).', icon: 'info', timer: 1500, showConfirmButton: false });
                    }, 1000);
                }
            });
        }

        // Saat halaman pertama kali dibuka, cukup muat Pengaturan publik (logo, sekolah, saklar login siswa).
        // Jika staf/admin sudah terautentikasi dari sesi tersimpan, initApp() memuat pengaturan lewat getBootstrapData.
        if (!window.appData.currentUser || String(window.appData.currentUser.role || '').toLowerCase() === 'siswa') {
            loadPengaturan();
        }

        window.renderStudentPortalView = function () {
            const user = window.appData.currentUser || {};
            const portal = window.appData.studentPortal || {};
            const settings = portal.settings || window.appData.pengaturan || {};

            const namaEl = document.getElementById('student-portal-nama');
            const identEl = document.getElementById('student-portal-identitas');
            const rightEl = document.getElementById('student-portal-meta-right');
            const subEl = document.getElementById('student-portal-school-subtitle');

            if (subEl) subEl.textContent = `${settings['Nama Sekolah'] || 'Sekolah'} • Rekapitulasi Nilai Akademik`;
            if (namaEl) namaEl.textContent = user.nama || '-';
            if (identEl) {
                identEl.innerHTML = `
                    <span><strong>NIS:</strong> ${escapeHtml(user.nis || '-')}</span>
                    ${user.nisn ? `<span>&bull;</span><span><strong>NISN:</strong> ${escapeHtml(user.nisn)}</span>` : ''}
                    <span>&bull;</span><span><strong>Kelas:</strong> ${escapeHtml(user.kelas || '-')}</span>
                    ${user.menu ? `<span>&bull;</span><span><strong>Menu:</strong> ${escapeHtml(user.menu)}</span>` : ''}
                    ${user.prestasi ? `<span>&bull;</span><span><strong>Prestasi:</strong> ${escapeHtml(user.prestasi)}</span>` : ''}
                `;
            }
            const kkmVal = typeof window.getKKMForMapel === 'function'
                ? window.getKKMForMapel('', settings)
                : (settings['KKM'] !== undefined && settings['KKM'] !== '' ? parseFloat(settings['KKM']) : 75);
            if (rightEl) {
                const sp = portal.selectedPeriod || {};
                const spNote = (sp.tahunPelajaran && portal.activePeriod &&
                    (sp.tahunPelajaran !== portal.activePeriod.tahunPelajaran || sp.semester !== portal.activePeriod.semester))
                    ? ' <span style="color:#f59e0b; font-weight:700;">(Arsip)</span>'
                    : '';
                rightEl.innerHTML = `
                    <div><strong>Semester:</strong> ${escapeHtml(settings['Semester'] || '1 / Ganjil')}${spNote}</div>
                    <div><strong>Tahun Pelajaran:</strong> ${escapeHtml(settings['Tahun Pelajaran'] || '2026-2027')}</div>
                    <div><strong>KKM Default:</strong> ${isNaN(kkmVal) ? '-' : kkmVal}</div>
                `;
            }

            // Pemilih Periode di Portal Siswa (jika diizinkan Admin & ada >1 periode)
            const spPeriodGroup = document.getElementById('student-portal-period-group');
            const spPeriodSel = document.getElementById('student-portal-period-select');
            if (spPeriodGroup && spPeriodSel) {
                const spPeriods = Array.isArray(portal.periods) ? portal.periods : [];
                if (portal.allowArchive !== false && spPeriods.length > 0) {
                    spPeriodGroup.style.display = 'block';
                    const selP = portal.selectedPeriod || portal.activePeriod || {};
                    const selKey = `${String(selP.tahunPelajaran || '').trim()}||${String(selP.semester || '').trim()}`;
                    spPeriodSel.innerHTML = spPeriods.map(pr => {
                        const val = `${pr.tahunPelajaran}||${pr.semester}`;
                        const lbl = `${pr.tahunPelajaran} • ${pr.semester}${pr.isActive ? ' (Aktif)' : ' (Arsip)'}`;
                        return `<option value="${escapeHtml(val)}">${escapeHtml(lbl)}</option>`;
                    }).join('');
                    if (Array.from(spPeriodSel.options).some(o => o.value === selKey)) {
                        spPeriodSel.value = selKey;
                    }
                } else {
                    spPeriodGroup.style.display = 'none';
                }
            }

            const rawGrades = Array.isArray(portal.nilaiData) ? portal.nilaiData : [];
            const mapelSet = new Set();
            rawGrades.forEach(g => { if (g.mapel) mapelSet.add(g.mapel); });
            const mapelList = Array.from(mapelSet).sort();

            const filterSel = document.getElementById('student-portal-mapel-filter');
            const selectedMapel = filterSel ? filterSel.value : '';
            if (filterSel) {
                const prev = filterSel.value;
                filterSel.innerHTML = '<option value="">Semua Mata Pelajaran</option>';
                mapelList.forEach(m => {
                    const opt = document.createElement('option');
                    opt.value = m;
                    opt.textContent = m;
                    filterSel.appendChild(opt);
                });
                if (mapelList.includes(prev)) filterSel.value = prev;
            }

            const parseW = (v, d) => (v !== undefined && v !== null && v !== '' && !isNaN(v)) ? parseFloat(v) : d;
            const bF = parseW(settings['Bobot Formatif'], 30) / 100;
            const bM = parseW(settings['Bobot Sumatif Materi'], 40) / 100;
            const bS = parseW(settings['Bobot Sumatif Semester'], 30) / 100;
            const labelPsas = settings['Label Sumatif Semester'] || 'PSAS';
            const showRincianTP = portal.showRincianTP !== false;
            const showDeskripsi = portal.showDeskripsi !== false;

            const filteredMapels = selectedMapel ? mapelList.filter(m => m === selectedMapel) : mapelList;
            const mapelRows = filteredMapels.map((mapelName, idx) => {
                let sumF = 0, cntF = 0, sumM = 0, cntM = 0, sumS = 0, cntS = 0;
                const tpScores = new Array(10).fill(null);
                let maxTp = 0;

                rawGrades.filter(g => g.mapel === mapelName).forEach(g => {
                    let sSum = 0, sCnt = 0;
                    const arr = Array.isArray(g.scores) ? g.scores : [];
                    arr.forEach(v => {
                        if (v !== '' && v !== null && !isNaN(v)) {
                            sSum += parseFloat(v);
                            sCnt++;
                        }
                    });
                    const ases = String(g.asesmen || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                    if (ases.includes('bab') || ases.includes('lingkupmateri')) {
                        for (let j = 0; j < Math.min(10, arr.length); j++) {
                            if (arr[j] !== '' && arr[j] !== null && !isNaN(arr[j])) {
                                tpScores[j] = parseFloat(arr[j]);
                                if (j + 1 > maxTp) maxTp = j + 1;
                            }
                        }
                    }
                    if (sCnt > 0) {
                        const avg = sSum / sCnt;
                        if (ases.includes('formatif')) { sumF += avg; cntF++; }
                        else if (ases.includes('bab') || ases.includes('lingkupmateri')) { sumM += avg; cntM++; }
                        else if (ases.includes('semester')) { sumS += avg; cntS++; }
                    }
                });

                const avgF = cntF > 0 ? sumF / cntF : null;
                const avgM = cntM > 0 ? sumM / cntM : null;
                const avgS = cntS > 0 ? sumS / cntS : null;

                let finalNum = null;
                if (avgF !== null || avgM !== null || avgS !== null) {
                    let vw = 0;
                    if (avgF !== null) vw += bF;
                    if (avgM !== null) vw += bM;
                    if (avgS !== null) vw += bS;
                    finalNum = vw > 0 ? (((avgF || 0) * bF + (avgM || 0) * bM + (avgS || 0) * bS) / vw) : 0;
                }

                const mapelKkm = typeof window.getKKMForMapel === 'function'
                    ? window.getKKMForMapel(mapelName, settings)
                    : kkmVal;

                const rawFinalNum = finalNum;
                let effectiveFinalNum = rawFinalNum;
                let isConverted = false;
                if (typeof window.resolveStudentPortalConvertedGrade === 'function') {
                    const convRes = window.resolveStudentPortalConvertedGrade(user, mapelName, rawFinalNum, portal);
                    if (convRes && convRes.converted) {
                        effectiveFinalNum = convRes.nilaiAkhir;
                        isConverted = true;
                    }
                }

                return { no: idx + 1, mapel: mapelName, kkm: mapelKkm, avgF, tpScores, maxTp, avgM, avgS, rawFinalNum, finalNum: effectiveFinalNum, isConverted };
            });

            let maxTpGlobal = 5;
            mapelRows.forEach(r => { if (r.maxTp > maxTpGlobal) maxTpGlobal = r.maxTp; });
            maxTpGlobal = Math.min(10, Math.max(5, maxTpGlobal));

            const thead = document.getElementById('student-portal-thead');
            const tbody = document.getElementById('student-portal-tbody');
            if (thead) {
                const tpTh = showRincianTP
                    ? Array.from({ length: maxTpGlobal }, (_, i) => `<th class="rekap-col-tp">TP ${i + 1}</th>`).join('')
                    : '';
                thead.innerHTML = `
                    <tr>
                        <th rowspan="${showRincianTP ? 2 : 1}" style="width:45px;">No</th>
                        <th rowspan="${showRincianTP ? 2 : 1}" style="text-align:left; min-width:170px;">Mata Pelajaran</th>
                        <th rowspan="${showRincianTP ? 2 : 1}">Formatif (${Math.round(bF * 100)}%)</th>
                        ${showRincianTP ? `<th colspan="${maxTpGlobal}">Rincian Nilai Sumatif</th>` : ''}
                        <th rowspan="${showRincianTP ? 2 : 1}">Rata-rata Sumatif (${Math.round(bM * 100)}%)</th>
                        <th rowspan="${showRincianTP ? 2 : 1}">${escapeHtml(labelPsas)} (${Math.round(bS * 100)}%)</th>
                        <th rowspan="${showRincianTP ? 2 : 1}" style="color:var(--primary-color);">Nilai Akhir</th>
                        <th rowspan="${showRincianTP ? 2 : 1}">Status KKM</th>
                    </tr>
                    ${showRincianTP ? `<tr>${tpTh}</tr>` : ''}
                `;
            }

            const fmt = (v) => (v === null || v === undefined || isNaN(v)) ? '-' : (Number.isInteger(v) ? String(v) : Number(v).toFixed(1));

            if (tbody) {
                if (mapelRows.length === 0) {
                    tbody.innerHTML = `<tr><td colspan="${showRincianTP ? 7 + maxTpGlobal : 7}" style="text-align:center; padding:28px; color:var(--text-muted);">Belum ada nilai yang dimasukkan oleh guru Anda.</td></tr>`;
                } else {
                    const detailMap = portal.detailAsesmen || {};
                    tbody.innerHTML = mapelRows.map(r => {
                        const rowKkm = (r.kkm !== undefined && r.kkm !== null && !isNaN(r.kkm)) ? r.kkm : kkmVal;
                        const tpCells = showRincianTP
                            ? Array.from({ length: maxTpGlobal }, (_, j) => {
                                const val = r.tpScores[j];
                                const detList = detailMap[`${r.mapel}||Sumatif Akhir Bab||${j}`] || [];
                                const detTip = detList.length > 0
                                    ? detList.map(d => `${d.tipe}: ${d.nilai ?? '-'}`).join(' | ')
                                    : '';
                                const cls = (!isNaN(rowKkm) && val !== null && val < rowKkm) ? 'rekap-col-tp rekap-below-kkm' : 'rekap-col-tp';
                                return `<td class="${cls}" title="${escapeHtml(detTip)}">${fmt(val)}${detList.length > 1 ? `<div style="font-size:10px; color:var(--text-muted);">${detList.length} tipe</div>` : ''}</td>`;
                            }).join('')
                            : '';

                        const isBelow = (!isNaN(rowKkm) && r.finalNum !== null && r.finalNum < rowKkm);
                        const statusHtml = r.finalNum === null
                            ? '<span style="color:var(--text-muted);">-</span>'
                            : (isBelow
                                ? '<span style="color:#ef4444; font-weight:700;">Perlu Bimbingan</span>'
                                : '<span style="color:#10b981; font-weight:700;">Tuntas</span>');

                        return `
                            <tr>
                                <td style="text-align:center;">${r.no}</td>
                                <td style="font-weight:600;">${escapeHtml(r.mapel)}<div style="font-size:11px; font-weight:400; color:var(--text-muted);">KKM: ${isNaN(rowKkm) ? '-' : rowKkm}</div></td>
                                <td class="rekap-col-score">${fmt(r.avgF)}</td>
                                ${tpCells}
                                <td class="rekap-col-score">${fmt(r.avgM)}</td>
                                <td class="rekap-col-score">${fmt(r.avgS)}</td>
                                <td class="rekap-col-score ${isBelow ? 'rekap-below-kkm' : ''}" style="${isBelow ? '' : 'color:var(--primary-color);'}">${fmt(r.finalNum)}${r.isConverted ? `<div style="font-size:10px; font-weight:500; color:var(--text-muted);">Konversi (Asli: ${fmt(r.rawFinalNum)})</div>` : ''}</td>
                                <td style="text-align:center;">${statusHtml}</td>
                            </tr>
                        `;
                    }).join('');
                }
            }

            // KPIs
            const validRows = mapelRows.filter(r => r.finalNum !== null && !isNaN(r.finalNum));
            const overallAvg = validRows.length > 0 ? validRows.reduce((a, b) => a + b.finalNum, 0) / validRows.length : null;
            const passedCount = validRows.filter(r => {
                const rowKkm = (r.kkm !== undefined && r.kkm !== null && !isNaN(r.kkm)) ? r.kkm : kkmVal;
                return isNaN(rowKkm) || r.finalNum >= rowKkm;
            }).length;
            if (document.getElementById('student-kpi-mapel')) document.getElementById('student-kpi-mapel').textContent = mapelList.length;
            if (document.getElementById('student-kpi-rata')) document.getElementById('student-kpi-rata').textContent = overallAvg !== null ? overallAvg.toFixed(1) : '-';
            if (document.getElementById('student-kpi-kkm')) {
                document.getElementById('student-kpi-kkm').textContent = validRows.length > 0 ? `${passedCount} / ${validRows.length} Tuntas` : '-';
            }

            // Narasi Card
            const narasiCard = document.getElementById('student-portal-narasi-card');
            if (narasiCard) {
                const n = portal.narasi || {};
                if (showDeskripsi && (n.tertinggi || n.terendah)) {
                    narasiCard.style.display = 'block';
                    document.getElementById('student-portal-narasi-tinggi').textContent = n.tertinggi || '-';
                    document.getElementById('student-portal-narasi-rendah').textContent = n.terendah || '-';
                } else {
                    narasiCard.style.display = 'none';
                }
            }

            if (typeof window.renderStudentPortalAttendanceCard === 'function') {
                window.renderStudentPortalAttendanceCard();
            }
        };

        window.handleStudentPortalPeriodChange = function (valStr) {
            const creds = window.appData.studentCreds;
            if (!creds || (!creds.qrPayload && (!creds.nama || !creds.nisn)) || !valStr) return;
            const parts = String(valStr).split('||');
            const periodOpt = { tahunPelajaran: parts[0] || '', semester: parts[1] || '' };
            Swal.fire({ title: 'Memuat Periode...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            runStudentAuthRpc(
                creds,
                periodOpt,
                res => {
                    Swal.close();
                    if (res && res.success) {
                        window.appData.currentUser = res.user;
                        window.appData.studentPortal = res.portalData;
                        window.renderStudentPortalView();
                    } else {
                        Swal.fire('Info', (res && res.message) || 'Gagal memuat nilai periode ini.', 'warning');
                    }
                },
                () => {
                    Swal.close();
                    Swal.fire('Error', 'Gagal terhubung ke server.', 'error');
                }
            );
        };

        window.refreshStudentPortalGrades = function () {
            const creds = window.appData.studentCreds;
            if (!creds || (!creds.qrPayload && (!creds.nama || !creds.nisn))) return;
            const portal = window.appData.studentPortal || {};
            const selP = portal.selectedPeriod || null;
            Swal.fire({ title: 'Memuat Nilai...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            runStudentAuthRpc(
                creds,
                selP,
                res => {
                    Swal.close();
                    if (res && res.success) {
                        window.appData.currentUser = res.user;
                        window.appData.studentPortal = res.portalData;
                        saveAuthSession({
                            mode: 'student',
                            user: res.user,
                            portalData: res.portalData,
                            studentCreds: creds
                        });
                        window.renderStudentPortalView();
                        Swal.fire({ icon: 'success', title: 'Diperbarui', timer: 1200, showConfirmButton: false });
                    } else {
                        Swal.fire('Info', (res && res.message) || 'Gagal memuat ulang nilai.', 'warning');
                    }
                },
                () => {
                    Swal.close();
                    Swal.fire('Error', 'Gagal terhubung ke server.', 'error');
                }
            );
        };

        // ==========================================
        // LOGIKA CRUD DATA SISWA
        // ==========================================

        window.exportExcelSiswa = function () {
            if (window.appData.siswa.length === 0) {
                Swal.fire('Info', 'Tidak ada data siswa untuk diekspor.', 'info');
                return;
            }
            // Buat worksheet dari JSON
            const wsData = window.appData.siswa.map(s => ({
                'Kelas': s.kelas,
                'NIS': s.nis,
                'NISN': s.nisn || '',
                'Nama Siswa': s.nama,
                'Jenis Kelamin': s.jk,
                'Menu': s.menu || '',
                'Prestasi': s.prestasi || ''
            }));
            const ws = XLSX.utils.json_to_sheet(wsData);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Data Siswa");

            // Simpan file
            XLSX.writeFile(wb, "Data_Siswa_Export.xlsx");
        };

        window.openModalTambah = function () {
            document.getElementById('modalTitle').textContent = 'Tambah Siswa';
            document.getElementById('siswaMode').value = 'add';
            document.getElementById('siswaNisLama').value = '';
            document.getElementById('formSiswa').reset();
            document.getElementById('modalSiswa').classList.add('active');
        };

        window.openModalEdit = function (nis) {
            // Cari data siswa
            const siswa = window.appData.siswa.find(s => s.nis.toString() === nis.toString());
            if (!siswa) {
                Swal.fire({ title: 'Oops!', text: 'Data tidak ditemukan!', icon: 'warning' });
                return;
            }

            document.getElementById('modalTitle').textContent = 'Edit Siswa';
            document.getElementById('siswaMode').value = 'edit';
            document.getElementById('siswaNisLama').value = siswa.nis;

            document.getElementById('siswaKelas').value = siswa.kelas;
            document.getElementById('siswaNis').value = siswa.nis;
            const nisnEl = document.getElementById('siswaNisn');
            if (nisnEl) nisnEl.value = siswa.nisn || '';
            document.getElementById('siswaNama').value = siswa.nama;
            // set jk
            const jkOpt = siswa.jk.toUpperCase() === 'L' || siswa.jk.toUpperCase() === 'LAKI-LAKI' ? 'L' : 'P';
            document.getElementById('siswaJk').value = jkOpt;
            document.getElementById('siswaMenu').value = siswa.menu || '';
            const prestasiEl = document.getElementById('siswaPrestasi');
            if (prestasiEl) prestasiEl.value = siswa.prestasi || '';

            document.getElementById('modalSiswa').classList.add('active');
        };

        window.closeModalSiswa = function () {
            document.getElementById('modalSiswa').classList.remove('active');
        };

        window.simpanSiswa = function () {
            const kelas = document.getElementById('siswaKelas').value.trim();
            const nis = document.getElementById('siswaNis').value.trim();
            const nama = document.getElementById('siswaNama').value.trim();
            const jk = document.getElementById('siswaJk').value;
            const menu = document.getElementById('siswaMenu').value.trim();
            const prestasi = document.getElementById('siswaPrestasi')?.value.trim() || '';
            const nisn = document.getElementById('siswaNisn')?.value.trim() || '';

            if (!kelas || !nis || !nama || !jk || !menu) {
                Swal.fire({ title: 'Perhatian', text: 'Mohon lengkapi semua data!', icon: 'warning' });
                return;
            }

            const mode = document.getElementById('siswaMode').value;
            const nisLama = document.getElementById('siswaNisLama').value;

            const btnSimpan = document.getElementById('btnSimpanSiswa');
            const oldText = btnSimpan.textContent;
            btnSimpan.textContent = 'Menyimpan...';
            btnSimpan.disabled = true;

            const data = { kelas, nis, nama, jk, menu, prestasi, nisn };

            if (mode === 'add') {
                if (typeof google !== 'undefined' && google.script) {
                    google.script.run
                        .withSuccessHandler(res => {
                            if (res.success) {
                                Swal.fire({ title: 'Berhasil', text: res.message, icon: 'success', timer: 1500, showConfirmButton: false });
                                closeModalSiswa();
                                initApp(); // Refresh data
                            } else {
                                Swal.fire({ title: 'Gagal', text: res.message, icon: 'error' });
                                btnSimpan.textContent = oldText;
                                btnSimpan.disabled = false;
                            }
                        })
                        .withFailureHandler(err => {
                            Swal.fire({ title: 'Gagal', text: err.message, icon: 'error' });
                            btnSimpan.textContent = oldText;
                            btnSimpan.disabled = false;
                        })
                        .tambahSiswa(data);
                } else {
                    Swal.fire({ title: 'Mode dev', text: 'Tambah sukses (mock).', icon: 'info', timer: 1500, showConfirmButton: false });
                    closeModalSiswa();
                }
            } else if (mode === 'edit') {
                if (typeof google !== 'undefined' && google.script) {
                    google.script.run
                        .withSuccessHandler(res => {
                            if (res.success) {
                                Swal.fire({ title: 'Berhasil', text: res.message, icon: 'success', timer: 1500, showConfirmButton: false });
                                closeModalSiswa();
                                initApp(); // Refresh data
                            } else {
                                Swal.fire({ title: 'Gagal', text: res.message, icon: 'error' });
                                btnSimpan.textContent = oldText;
                                btnSimpan.disabled = false;
                            }
                        })
                        .withFailureHandler(err => {
                            Swal.fire({ title: 'Gagal', text: err.message, icon: 'error' });
                            btnSimpan.textContent = oldText;
                            btnSimpan.disabled = false;
                        })
                        .editSiswa(nisLama, data);
                } else {
                    Swal.fire({ title: 'Mode dev', text: 'Edit sukses (mock).', icon: 'info', timer: 1500, showConfirmButton: false });
                    closeModalSiswa();
                }
            }
        };

        window.hapusSiswaAction = function (nis, nama) {
            Swal.fire({
                title: 'Apakah Anda yakin?',
                text: `Yakin ingin menghapus data siswa ${nama}?`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#3085d6',
                confirmButtonText: 'Ya, hapus!',
                cancelButtonText: 'Batal'
            }).then((result) => {
                if (result.isConfirmed) {
                    if (typeof google !== 'undefined' && google.script) {
                        google.script.run
                            .withSuccessHandler(res => {
                                if (res.success) {
                                    Swal.fire('Terhapus!', res.message, 'success');
                                    initApp(); // Refresh data
                                } else {
                                    Swal.fire('Gagal', res.message, 'error');
                                }
                            })
                            .withFailureHandler(err => {
                                Swal.fire('Gagal', 'Gagal menghapus: ' + err.message, 'error');
                            })
                            .hapusSiswa(nis);
                    } else {
                        Swal.fire('Mode dev', 'Hapus sukses (mock).', 'info');
                    }
                }
            });
        };

        // ==========================================
        // REKAP PRESENSI LOGIC
        // ==========================================

        window.setRekapQuickFilter = function (mode) {
            const startDateInput = document.getElementById('rekap-start-date');
            const endDateInput = document.getElementById('rekap-end-date');
            const today = getWibNowDate();
            let start, end;

            if (mode === 'hari-ini') {
                start = end = new Date(today.getTime());
            } else if (mode === 'minggu-ini') {
                const day = today.getDay(); // 0 = Sunday, 1 = Monday
                const diff = today.getDate() - day + (day === 0 ? -6 : 1);
                start = new Date(today.getFullYear(), today.getMonth(), diff);
                end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
            } else if (mode === 'bulan-ini') {
                start = new Date(today.getFullYear(), today.getMonth(), 1);
                end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
            } else if (mode === 'tahun-ini') {
                start = new Date(today.getFullYear(), 0, 1);
                end = new Date(today.getFullYear(), 11, 31);
            }

            const formatYMD = (d) => {
                const z = n => ('0' + n).slice(-2);
                return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
            };

            if (start && end) {
                startDateInput.value = formatYMD(start);
                endDateInput.value = formatYMD(end);
            }
            if (typeof window.loadRekapPresensi === 'function' && document.getElementById('rekap-kelas')?.value) {
                window.loadRekapPresensi();
            }
        };

        window.loadRekapPresensi = function (silentWarn) {
            const kelas = document.getElementById('rekap-kelas')?.value;
            const startDate = document.getElementById('rekap-start-date')?.value;
            const endDate = document.getElementById('rekap-end-date')?.value;

            if (!kelas || !startDate || !endDate) {
                if (!silentWarn) Swal.fire('Peringatan', 'Harap lengkapi pilihan kelas dan rentang tanggal.', 'warning');
                return;
            }

            if (new Date(startDate) > new Date(endDate)) {
                if (!silentWarn) Swal.fire('Peringatan', 'Tanggal awal tidak boleh melebihi tanggal akhir.', 'warning');
                return;
            }

            const tbody = document.getElementById('rekap-table-body');
            if (tbody) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 24px;">Memuat data presensi...</td></tr>';

            if (typeof google !== 'undefined' && google.script) {
                google.script.run
                    .withSuccessHandler(res => {
                        if (res && res.success) {
                            renderTableRekap(res.data);
                        } else {
                            if (!silentWarn) Swal.fire('Gagal', (res && res.message) || 'Gagal memuat rekap.', 'error');
                            if (tbody) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 24px; color:var(--text-muted);">Gagal memuat data.</td></tr>';
                        }
                    })
                    .withFailureHandler(err => {
                        if (!silentWarn) Swal.fire('Error', (err && err.message) || err, 'error');
                        if (tbody) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 24px; color:var(--text-muted);">Gagal memuat data.</td></tr>';
                    })
                    .getRekapAbsensi(kelas, startDate, endDate, typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
            } else {
                setTimeout(() => {
                    const mockData = [
                        { nis: '12345', nama: 'Siswa A', kelas: kelas === 'Semua Kelas' ? 'X 1' : kelas, H: 5, S: 1, I: 0, A: 0 },
                        { nis: '12346', nama: 'Siswa B', kelas: kelas === 'Semua Kelas' ? 'X 1' : kelas, H: 6, S: 0, I: 0, A: 0 }
                    ];
                    renderTableRekap(mockData);
                }, 300);
            }
        };

        document.getElementById('rekap-kelas')?.addEventListener('change', () => {
            if (document.getElementById('rekap-kelas')?.value && document.getElementById('rekap-start-date')?.value && document.getElementById('rekap-end-date')?.value) {
                window.loadRekapPresensi(true);
            }
        });

        const btnTampilkanRekap = document.getElementById('btn-tampilkan-rekap');
        if (btnTampilkanRekap) {
            btnTampilkanRekap.addEventListener('click', () => {
                window.loadRekapPresensi(false);
            });
        }

        function renderTableRekap(data = null) {
            const tbody = document.getElementById('rekap-table-body');

            // Jika data diberikan (dari fetch baru), update appData dan reset halaman
            if (data) {
                window.appData.currentRekap = data.slice().sort(compareStudentNames);
                window.appData.rekapPage = 1;
            }

            const currentData = window.appData.currentRekap || [];

            if (currentData.length === 0) {
                tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding: 24px; color:var(--text-muted);">Tidak ada data pada rentang waktu ini.</td></tr>';
                document.getElementById('rekap-info').textContent = 'Menampilkan 0-0 dari 0 data';
                document.getElementById('rekap-pages').textContent = 'Halaman 1 dari 1';
                document.getElementById('rekap-prev').disabled = true;
                document.getElementById('rekap-next').disabled = true;
                if (typeof window.renderRekapStatsAndWA === 'function') {
                    window.renderRekapStatsAndWA([]);
                }
                return;
            }

            if (data && typeof window.renderRekapStatsAndWA === 'function') {
                window.renderRekapStatsAndWA(currentData);
            }

            const limit = 10;
            const totalData = currentData.length;
            const totalPages = Math.ceil(totalData / limit);

            // validasi halaman saat ini
            if (window.appData.rekapPage < 1) window.appData.rekapPage = 1;
            if (window.appData.rekapPage > totalPages) window.appData.rekapPage = totalPages;

            const startIndex = (window.appData.rekapPage - 1) * limit;
            const endIndex = Math.min(startIndex + limit, totalData);
            const pagedData = currentData.slice(startIndex, endIndex);

            let html = '';
            pagedData.forEach((s, index) => {
                const globalIndex = startIndex + index + 1;
                const total = s.H + s.S + s.I + s.A;
                const persenHadir = total > 0 ? Math.round((s.H / total) * 100) : 0;

                let badgeColor = '#10b981'; // green
                if (persenHadir < 75) badgeColor = '#ef4444'; // red
                else if (persenHadir < 90) badgeColor = '#f59e0b'; // yellow

                html += `
                <tr>
                    <td>${globalIndex}</td>
                    <td><span class="badge" style="background-color: var(--background-color); color: var(--text-color);">${s.kelas || '-'}</span></td>
                    <td>${s.nis}</td>
                    <td class="font-medium" style="color: var(--text-main); font-weight:600;">${s.nama}</td>
                    <td style="text-align: center; color: #10b981; font-weight:600;">${s.H}</td>
                    <td style="text-align: center; color: #f59e0b; font-weight:600;">${s.S}</td>
                    <td style="text-align: center; color: #3b82f6; font-weight:600;">${s.I}</td>
                    <td style="text-align: center; color: #ef4444; font-weight:600;">${s.A}</td>
                    <td style="text-align: center;">
                        <span style="background-color: ${badgeColor}20; color: ${badgeColor}; padding: 4px 8px; border-radius: 6px; font-weight: 700; font-size: 12px;">${persenHadir}%</span>
                    </td>
                </tr>
                `;
            });
            tbody.innerHTML = html;

            document.getElementById('rekap-info').textContent = `Menampilkan ${startIndex + 1}-${endIndex} dari ${totalData} data`;
            document.getElementById('rekap-pages').textContent = `Halaman ${window.appData.rekapPage} dari ${totalPages}`;
            document.getElementById('rekap-prev').disabled = window.appData.rekapPage <= 1;
            document.getElementById('rekap-next').disabled = window.appData.rekapPage >= totalPages;
        }

        function sortKelasRekapLabel(a, b) {
            const romanMap = { X: 10, XI: 11, XII: 12 };
            const parseK = (v) => {
                const parts = String(v || '').trim().split(/\s+/);
                const lvl = romanMap[String(parts[0] || '').toUpperCase()] || 99;
                const num = parseInt(parts.slice(1).join(' '), 10);
                return { lvl, num: isNaN(num) ? 999 : num, raw: String(v || '') };
            };
            const pa = parseK(a), pb = parseK(b);
            if (pa.lvl !== pb.lvl) return pa.lvl - pb.lvl;
            if (pa.num !== pb.num) return pa.num - pb.num;
            return pa.raw.localeCompare(pb.raw, 'id', { numeric: true });
        }

        function groupRekapDataByClass(rows) {
            const groups = {};
            (rows || []).forEach(r => {
                const kls = String(r.kelas || '-').trim() || '-';
                if (!groups[kls]) {
                    groups[kls] = {
                        kelas: kls,
                        students: [],
                        H: 0, S: 0, I: 0, A: 0,
                        listH: [], listS: [], listI: [], listA: []
                    };
                }
                const g = groups[kls];
                const h = Number(r.H || 0), s = Number(r.S || 0), i = Number(r.I || 0), a = Number(r.A || 0);
                g.students.push(r);
                g.H += h; g.S += s; g.I += i; g.A += a;
                if (h > 0) g.listH.push({ nama: r.nama, count: h });
                if (s > 0) g.listS.push({ nama: r.nama, count: s });
                if (i > 0) g.listI.push({ nama: r.nama, count: i });
                if (a > 0) g.listA.push({ nama: r.nama, count: a });
            });
            return Object.keys(groups).sort(sortKelasRekapLabel).map(k => {
                const g = groups[k];
                const sortNm = (x, y) => String(x.nama || '').localeCompare(String(y.nama || ''), 'id');
                g.listH.sort(sortNm); g.listS.sort(sortNm); g.listI.sort(sortNm); g.listA.sort(sortNm);
                return g;
            });
        }

        function renderRekapStatsAndWA(rows) {
            const statsCard = document.getElementById('rekap-stats-card');
            const waCard = document.getElementById('rekap-wa-card');
            const kpisEl = document.getElementById('rekap-stats-kpis');
            const waListEl = document.getElementById('rekap-wa-class-list');
            const periodLabelEl = document.getElementById('rekap-stats-period-label');
            const distTitleEl = document.getElementById('rekap-distribusi-chart-title');

            const list = Array.isArray(rows) ? rows : [];
            if (list.length === 0) {
                if (statsCard) statsCard.style.display = 'none';
                if (waCard) waCard.style.display = 'none';
                if (window.appData.rekapKategoriChart) { window.appData.rekapKategoriChart.destroy(); window.appData.rekapKategoriChart = null; }
                if (window.appData.rekapDistribusiChart) { window.appData.rekapDistribusiChart.destroy(); window.appData.rekapDistribusiChart = null; }
                return;
            }

            if (statsCard) statsCard.style.display = 'block';
            if (waCard) waCard.style.display = 'block';

            let totH = 0, totS = 0, totI = 0, totA = 0;
            list.forEach(r => {
                totH += Number(r.H || 0);
                totS += Number(r.S || 0);
                totI += Number(r.I || 0);
                totA += Number(r.A || 0);
            });
            const totAll = totH + totS + totI + totA;
            const pct = (v) => totAll > 0 ? Math.round((v / totAll) * 100) : 0;

            const kelasFilter = document.getElementById('rekap-kelas')?.value || 'Semua Kelas';
            const startDate = document.getElementById('rekap-start-date')?.value || '';
            const endDate = document.getElementById('rekap-end-date')?.value || '';
            const fmtD = (ymd) => {
                const p = String(ymd || '').split('-');
                return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : (ymd || '-');
            };
            const dateDesc = startDate && endDate
                ? (startDate === endDate ? fmtD(startDate) : `${fmtD(startDate)} s.d. ${fmtD(endDate)}`)
                : '-';
            const classGroups = groupRekapDataByClass(list);

            if (periodLabelEl) {
                periodLabelEl.textContent = `Filter: ${kelasFilter} • ${dateDesc} • ${list.length} siswa (${classGroups.length} kelas)`;
            }

            if (kpisEl) {
                kpisEl.innerHTML = `
                    <div class="rekap-stat-pill">
                        <span class="rsp-label">Total Catatan Masuk</span>
                        <span class="rsp-value">${totAll}</span>
                        <span class="rsp-sub">${list.length} siswa • ${classGroups.length} kelas</span>
                    </div>
                    <div class="rekap-stat-pill" style="border-color: rgba(16,185,129,0.35);">
                        <span class="rsp-label" style="color:#10b981;">Hadir (H)</span>
                        <span class="rsp-value" style="color:#10b981;">${totH}</span>
                        <span class="rsp-sub">${pct(totH)}% dari total</span>
                    </div>
                    <div class="rekap-stat-pill" style="border-color: rgba(245,158,11,0.35);">
                        <span class="rsp-label" style="color:#f59e0b;">Sakit (S)</span>
                        <span class="rsp-value" style="color:#f59e0b;">${totS}</span>
                        <span class="rsp-sub">${pct(totS)}% dari total</span>
                    </div>
                    <div class="rekap-stat-pill" style="border-color: rgba(59,130,246,0.35);">
                        <span class="rsp-label" style="color:#3b82f6;">Izin (I)</span>
                        <span class="rsp-value" style="color:#3b82f6;">${totI}</span>
                        <span class="rsp-sub">${pct(totI)}% dari total</span>
                    </div>
                    <div class="rekap-stat-pill" style="border-color: rgba(239,68,68,0.35);">
                        <span class="rsp-label" style="color:#ef4444;">Alfa (A)</span>
                        <span class="rsp-value" style="color:#ef4444;">${totA}</span>
                        <span class="rsp-sub">${pct(totA)}% dari total</span>
                    </div>
                `;
            }

            // Render Grafik Chart.js
            if (typeof Chart !== 'undefined') {
                const isLight = document.body.classList.contains('light-mode');
                const tickColor = isLight ? '#475569' : '#cbd5e1';
                const gridColor = isLight ? 'rgba(148,163,184,0.2)' : 'rgba(148,163,184,0.14)';

                const katCanvas = document.getElementById('rekap-kategori-chart');
                if (katCanvas) {
                    if (window.appData.rekapKategoriChart) {
                        window.appData.rekapKategoriChart.destroy();
                        window.appData.rekapKategoriChart = null;
                    }
                    window.appData.rekapKategoriChart = new Chart(katCanvas.getContext('2d'), {
                        type: 'bar',
                        data: {
                            labels: ['Hadir (H)', 'Sakit (S)', 'Izin (I)', 'Alfa (A)'],
                            datasets: [{
                                label: 'Jumlah Presensi',
                                data: [totH, totS, totI, totA],
                                backgroundColor: [
                                    'rgba(16, 185, 129, 0.85)',
                                    'rgba(245, 158, 11, 0.85)',
                                    'rgba(59, 130, 246, 0.85)',
                                    'rgba(239, 68, 68, 0.85)'
                                ],
                                borderRadius: 6,
                                maxBarThickness: 54
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: false } },
                            scales: {
                                x: { ticks: { color: tickColor }, grid: { display: false } },
                                y: { beginAtZero: true, ticks: { color: tickColor, precision: 0 }, grid: { color: gridColor } }
                            }
                        }
                    });
                }

                const distCanvas = document.getElementById('rekap-distribusi-chart');
                if (distCanvas) {
                    if (window.appData.rekapDistribusiChart) {
                        window.appData.rekapDistribusiChart.destroy();
                        window.appData.rekapDistribusiChart = null;
                    }
                    if (classGroups.length > 1) {
                        if (distTitleEl) distTitleEl.textContent = 'Sebaran Kategori Kehadiran per Kelas';
                        window.appData.rekapDistribusiChart = new Chart(distCanvas.getContext('2d'), {
                            type: 'bar',
                            data: {
                                labels: classGroups.map(g => g.kelas),
                                datasets: [
                                    { label: 'Hadir', data: classGroups.map(g => g.H), backgroundColor: 'rgba(16, 185, 129, 0.85)', borderRadius: 4 },
                                    { label: 'Sakit', data: classGroups.map(g => g.S), backgroundColor: 'rgba(245, 158, 11, 0.85)', borderRadius: 4 },
                                    { label: 'Izin', data: classGroups.map(g => g.I), backgroundColor: 'rgba(59, 130, 246, 0.85)', borderRadius: 4 },
                                    { label: 'Alfa', data: classGroups.map(g => g.A), backgroundColor: 'rgba(239, 68, 68, 0.85)', borderRadius: 4 }
                                ]
                            },
                            options: {
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: {
                                    legend: { position: 'bottom', labels: { color: tickColor, boxWidth: 11, font: { size: 11 } } }
                                },
                                scales: {
                                    x: { stacked: true, ticks: { color: tickColor }, grid: { display: false } },
                                    y: { stacked: true, beginAtZero: true, ticks: { color: tickColor, precision: 0 }, grid: { color: gridColor } }
                                }
                            }
                        });
                    } else {
                        if (distTitleEl) distTitleEl.textContent = `Proporsi Kehadiran (${classGroups[0]?.kelas || '-'})`;
                        window.appData.rekapDistribusiChart = new Chart(distCanvas.getContext('2d'), {
                            type: 'doughnut',
                            data: {
                                labels: ['Hadir', 'Sakit', 'Izin', 'Alfa'],
                                datasets: [{
                                    data: [totH, totS, totI, totA],
                                    backgroundColor: ['#10b981', '#f59e0b', '#3b82f6', '#ef4444'],
                                    borderWidth: 0
                                }]
                            },
                            options: {
                                responsive: true,
                                maintainAspectRatio: false,
                                cutout: '58%',
                                plugins: {
                                    legend: { position: 'right', labels: { color: tickColor, boxWidth: 12, font: { size: 11.5 } } }
                                }
                            }
                        });
                    }
                }
            }

            // Render kartu Salin Laporan WA per Kelas
            if (waListEl) {
                waListEl.innerHTML = classGroups.map(g => {
                    const totG = g.H + g.S + g.I + g.A;
                    const pH = totG > 0 ? Math.round((g.H / totG) * 100) : 0;
                    const kAttr = escapeHtml(g.kelas);
                    return `
                        <div class="rekap-wa-class-card" data-wa-kelas="${kAttr}">
                            <div class="rekap-wa-class-head">
                                <span class="rekap-wa-class-title">🏫 Kelas ${kAttr}</span>
                                <span class="rekap-wa-class-summary">${g.students.length} siswa • Hadir ${pH}%</span>
                            </div>
                            <div class="rekap-wa-actions">
                                <button type="button" class="btn-wa-copy btn-wa-all" onclick="copyClassRekapWa('${kAttr}', 'ALL')" title="Salin laporan lengkap H/S/I/A kelas ${kAttr}">
                                    📋 Lengkap
                                </button>
                                <button type="button" class="btn-wa-copy btn-wa-h ${g.listH.length === 0 ? 'is-zero' : ''}" onclick="copyClassRekapWa('${kAttr}', 'H')">
                                    ✅ Hadir (${g.listH.length})
                                </button>
                                <button type="button" class="btn-wa-copy btn-wa-s ${g.listS.length === 0 ? 'is-zero' : ''}" onclick="copyClassRekapWa('${kAttr}', 'S')">
                                    🤒 Sakit (${g.listS.length})
                                </button>
                                <button type="button" class="btn-wa-copy btn-wa-i ${g.listI.length === 0 ? 'is-zero' : ''}" onclick="copyClassRekapWa('${kAttr}', 'I')">
                                    📝 Izin (${g.listI.length})
                                </button>
                                <button type="button" class="btn-wa-copy btn-wa-a ${g.listA.length === 0 ? 'is-zero' : ''}" onclick="copyClassRekapWa('${kAttr}', 'A')">
                                    ❌ Alfa (${g.listA.length})
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }
        window.renderRekapStatsAndWA = renderRekapStatsAndWA;

        function copyTextToClipboard(text, toastTitle) {
            const onSuccess = () => {
                Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: toastTitle || 'Laporan WA disalin!', showConfirmButton: false, timer: 2200 });
            };
            const fallbackCopy = () => {
                try {
                    const ta = document.createElement('textarea');
                    ta.value = text;
                    ta.setAttribute('readonly', '');
                    ta.style.position = 'fixed';
                    ta.style.left = '-9999px';
                    document.body.appendChild(ta);
                    ta.select();
                    const ok = document.execCommand('copy');
                    document.body.removeChild(ta);
                    if (ok) { onSuccess(); return true; }
                } catch (_e) {}
                Swal.fire('Gagal Menyalin', 'Browser memblokir akses clipboard.', 'warning');
                return false;
            };
            if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(text).then(onSuccess).catch(() => fallbackCopy());
            } else {
                fallbackCopy();
            }
        }

        function buildClassRekapWaText(group, category) {
            const p = window.appData.pengaturan || {};
            const sekolah = p['Nama Sekolah'] || 'Sekolah';
            const startDate = document.getElementById('rekap-start-date')?.value || '';
            const endDate = document.getElementById('rekap-end-date')?.value || '';
            const fmtD = (ymd) => {
                const parts = String(ymd || '').split('-');
                return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : (ymd || '-');
            };
            const isSingleDay = Boolean(startDate && endDate && startDate === endDate);
            const dateLine = startDate && endDate
                ? (isSingleDay ? `Tanggal : ${fmtD(startDate)}` : `Periode : ${fmtD(startDate)} s.d. ${fmtD(endDate)}`)
                : 'Periode : -';
            const formatList = (items) => {
                if (!items || items.length === 0) return '_(Tidak ada siswa)_';
                return items.map((it, idx) => {
                    const suffix = (!isSingleDay && it.count > 1) ? ` (${it.count}x)` : '';
                    return `${idx + 1}. ${it.nama}${suffix}`;
                }).join('\n');
            };

            const catMeta = {
                H: { title: 'HADIR', emoji: '✅', items: group.listH },
                S: { title: 'SAKIT', emoji: '🤒', items: group.listS },
                I: { title: 'IZIN', emoji: '📝', items: group.listI },
                A: { title: 'ALFA', emoji: '❌', items: group.listA }
            };

            if (catMeta[category]) {
                const meta = catMeta[category];
                return [
                    `*LAPORAN PRESENSI (${meta.title}) - KELAS ${group.kelas}*`,
                    sekolah,
                    dateLine,
                    `Jumlah ${meta.title} : ${meta.items.length} siswa`,
                    '',
                    `${meta.emoji} *Daftar Siswa ${meta.title}:*`,
                    formatList(meta.items)
                ].join('\n');
            }

            const totG = group.H + group.S + group.I + group.A;
            const pH = totG > 0 ? Math.round((group.H / totG) * 100) : 0;
            return [
                `*LAPORAN PRESENSI LENGKAP - KELAS ${group.kelas}*`,
                sekolah,
                dateLine,
                `Ringkasan : ${group.students.length} siswa | H: ${group.H} | S: ${group.S} | I: ${group.I} | A: ${group.A} (${pH}% Hadir)`,
                '',
                `✅ *HADIR (${group.listH.length})*`,
                formatList(group.listH),
                '',
                `🤒 *SAKIT (${group.listS.length})*`,
                formatList(group.listS),
                '',
                `📝 *IZIN (${group.listI.length})*`,
                formatList(group.listI),
                '',
                `❌ *ALFA (${group.listA.length})*`,
                formatList(group.listA)
            ].join('\n');
        }
        window.buildClassRekapWaText = buildClassRekapWaText;

        window.copyClassRekapWa = function (kelas, category) {
            const currentData = window.appData.currentRekap || [];
            const groups = groupRekapDataByClass(currentData);
            const target = groups.find(g => g.kelas === kelas);
            if (!target) {
                Swal.fire('Info', `Data rekap untuk kelas ${kelas} tidak ditemukan.`, 'info');
                return;
            }
            const catCode = String(category || 'ALL').toUpperCase();
            const text = buildClassRekapWaText(target, catCode);
            const labelMap = { ALL: 'Lengkap', H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Alfa' };
            copyTextToClipboard(text, `WA ${labelMap[catCode] || catCode} Kelas ${kelas} disalin!`);
        };

        window.copyAllRekapWaReport = function () {
            const currentData = window.appData.currentRekap || [];
            if (currentData.length === 0) {
                Swal.fire('Info', 'Belum ada data rekap presensi untuk disalin.', 'info');
                return;
            }
            const groups = groupRekapDataByClass(currentData);
            const fullText = groups.map(g => buildClassRekapWaText(g, 'ALL')).join('\n\n────────────────────────\n\n');
            copyTextToClipboard(fullText, `Laporan WA seluruh (${groups.length} kelas) disalin!`);
        };

        const btnRekapPrev = document.getElementById('rekap-prev');
        const btnRekapNext = document.getElementById('rekap-next');

        if (btnRekapPrev) {
            btnRekapPrev.addEventListener('click', () => {
                if (window.appData.rekapPage > 1) {
                    window.appData.rekapPage--;
                    renderTableRekap();
                }
            });
        }

        if (btnRekapNext) {
            btnRekapNext.addEventListener('click', () => {
                const currentData = window.appData.currentRekap || [];
                const totalPages = Math.ceil(currentData.length / 10);
                if (window.appData.rekapPage < totalPages) {
                    window.appData.rekapPage++;
                    renderTableRekap();
                }
            });
        }

        window.exportExcelRekap = function () {
            if (!window.appData.currentRekap || window.appData.currentRekap.length === 0) {
                Swal.fire('Info', 'Tidak ada data rekap untuk diekspor. Silakan tampilkan rekap terlebih dahulu.', 'info');
                return;
            }

            const kelas = document.getElementById('rekap-kelas').value || 'Unknown';
            const startDate = document.getElementById('rekap-start-date').value || 'Unknown';
            const endDate = document.getElementById('rekap-end-date').value || 'Unknown';

            const dataToExport = window.appData.currentRekap.map((s, index) => {
                const total = s.H + s.S + s.I + s.A;
                const persenHadir = total > 0 ? ((s.H / total) * 100).toFixed(2) + '%' : '0%';
                return {
                    'No': index + 1,
                    'Kelas': s.kelas || '-',
                    'NIS': s.nis,
                    'Nama Siswa': s.nama,
                    'Hadir (H)': s.H,
                    'Sakit (S)': s.S,
                    'Izin (I)': s.I,
                    'Alpha (A)': s.A,
                    'Persentase Hadir': persenHadir
                };
            });

            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(dataToExport);

            // Adjust column widths
            const wscols = [
                { wch: 5 },  // No
                { wch: 10 }, // Kelas
                { wch: 15 }, // NIS
                { wch: 35 }, // Nama
                { wch: 10 }, // H
                { wch: 10 }, // S
                { wch: 10 }, // I
                { wch: 10 }, // A
                { wch: 20 }  // Persentase
            ];
            ws['!cols'] = wscols;

            XLSX.utils.book_append_sheet(wb, ws, "Rekap Absensi");
            XLSX.writeFile(wb, `Rekap_Presensi_${kelas}_${startDate}_to_${endDate}.xlsx`);
        };

        // ==========================================
        // FITUR PENGATURAN BOBOT NILAI & REKAP NILAI
        // ==========================================

        function getBobotConfig() {
            const p = window.appData.pengaturan || {};
            const parseWeight = (val, fallback) => {
                if (val === undefined || val === null || val === '') return fallback;
                const num = parseFloat(val);
                return isNaN(num) ? fallback : num;
            };
            return {
                f: parseWeight(p['Bobot Formatif'], 30),
                m: parseWeight(p['Bobot Sumatif Materi'], 40),
                s: parseWeight(p['Bobot Sumatif Semester'], 30)
            };
        }
        window.getBobotConfig = getBobotConfig;

        function parseKKMMapObj(raw) {
            if (!raw) return {};
            if (typeof raw === 'object' && !Array.isArray(raw)) return { ...raw };
            try {
                const parsed = JSON.parse(String(raw));
                return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
            } catch (_e) {
                return {};
            }
        }

        function getKKMMap(settingsObj) {
            const p = settingsObj || window.appData.pengaturan || {};
            return parseKKMMapObj(p['KKM Mapel']);
        }
        window.getKKMMap = getKKMMap;

        function findCustomKKMEntry(mapel, settingsObj) {
            const target = String(mapel || '').trim().toLowerCase();
            if (!target) return null;
            const kkmMap = getKKMMap(settingsObj);
            for (const key in kkmMap) {
                if (String(key || '').trim().toLowerCase() === target) {
                    const num = parseFloat(kkmMap[key]);
                    if (!isNaN(num) && num >= 0 && num <= 100) {
                        return { key, value: num };
                    }
                }
            }
            return null;
        }

        function getKKMForMapel(mapel, settingsObj) {
            const p = settingsObj || window.appData.pengaturan || {};
            const defRaw = p['KKM'];
            const defParsed = (defRaw !== undefined && defRaw !== '' && !isNaN(parseFloat(defRaw))) ? parseFloat(defRaw) : 75;
            const entry = findCustomKKMEntry(mapel, p);
            return entry ? entry.value : defParsed;
        }
        window.getKKMForMapel = getKKMForMapel;

        window.renderSettingsKKMMapelGrid = function () {
            const grid = document.getElementById('setting-kkm-mapel-grid');
            if (!grid) return;
            const kkmMap = getKKMMap();
            const mapelSet = new Map();
            const addMapel = (m) => {
                const clean = String(m || '').trim();
                if (clean && !mapelSet.has(clean.toLowerCase())) mapelSet.set(clean.toLowerCase(), clean);
            };
            Object.keys(window.appData.parsedCP || {}).forEach(addMapel);
            (window.appData.nilaiData || []).forEach(d => addMapel(d.mapel));
            Object.keys(kkmMap).forEach(addMapel);

            const mapels = Array.from(mapelSet.values()).sort((a, b) => a.localeCompare(b, 'id'));
            if (mapels.length === 0) {
                grid.innerHTML = '<div style="font-size:12px; color:var(--text-muted);">Daftar mata pelajaran belum dimuat.</div>';
                return;
            }
            const defKkm = getKKMForMapel('');
            grid.innerHTML = mapels.map(m => {
                const custom = findCustomKKMEntry(m);
                const valAttr = custom ? `value="${escapeHtml(String(custom.value))}"` : '';
                return `
                    <div style="display:flex; flex-direction:column; gap:4px; padding:8px 10px; border:1px solid var(--border-color); border-radius:8px; background:var(--muted-bg);">
                        <span style="font-size:12px; font-weight:600; color:var(--text-main);" title="${escapeHtml(m)}">${escapeHtml(m)}</span>
                        <input type="number" class="setting-kkm-mapel-input" data-mapel="${escapeHtml(m)}" min="0" max="100" step="any" placeholder="Default (${defKkm})" ${valAttr} style="padding:6px 8px; font-size:12.5px;">
                    </div>
                `;
            }).join('');
        };

        function isSameNisValue(nisA, nisB) {
            const a = String(nisA === null || nisA === undefined ? '' : nisA).trim();
            const b = String(nisB === null || nisB === undefined ? '' : nisB).trim();
            if (!a || !b) return false;
            if (a === b) return true;
            const digitsA = a.replace(/[^0-9]/g, '');
            const digitsB = b.replace(/[^0-9]/g, '');
            return Boolean(digitsA && digitsB && digitsA === digitsB);
        }

        function findNarasiByNis(nis) {
            const cache = window.appData.narasiCache || {};
            const key = String(nis || '').trim();
            if (key && cache[key]) return cache[key];
            for (const k in cache) {
                if (isSameNisValue(k, key)) return cache[k];
            }
            return { tertinggi: '', terendah: '' };
        }

        // ====================================================================
        // FITUR KONVERSI PARALEL NILAI (ENGINE, PRATINJAU, DATABASE & AUDIT)
        // ====================================================================

        function buildKonversiScopeKey(kelas, menu, mapel) {
            const normPart = (v) => String(v || '').replace(/\s+/g, ' ').trim();
            return `${normPart(kelas)}__${normPart(menu) || 'ALL'}__${normPart(mapel)}`;
        }
        window.buildKonversiScopeKey = buildKonversiScopeKey;

        function roundKonversiNumber(val, decimals) {
            if (val === null || val === undefined || isNaN(val)) return null;
            const d = Math.max(0, Math.min(2, parseInt(decimals, 10) || 0));
            const factor = Math.pow(10, d);
            return Math.round((Number(val) + Number.EPSILON) * factor) / factor;
        }

        function findMatchingKonversiConfigFromList(configList, kelas, menu, mapel, includeOff) {
            const list = Array.isArray(configList) ? configList : [];
            if (!mapel) return null;
            const targetMapel = String(mapel || '').trim().toLowerCase();
            const normK = (v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
            const kLow = normK(kelas);
            const mLow = normK(menu);
            const kLevel = typeof extractKelasTingkat === 'function' ? extractKelasTingkat(kelas) : '';

            const candidates = list.filter(c => {
                if (!c || normK(c.mapel) !== targetMapel) return false;
                if (!includeOff && !c.aktif) return false;
                return true;
            });
            if (candidates.length === 0) return null;

            // Prioritas pencocokan dari paling spesifik ke paling umum
            const matchers = [
                (c) => normK(c.kelas) === kLow && normK(c.menu) === mLow,
                (c) => normK(c.kelas) === kLow && !normK(c.menu),
                (c) => kLevel && normK(c.kelas) === normK(`Semua Kelas ${kLevel}`) && mLow && normK(c.menu) === mLow,
                (c) => kLevel && normK(c.kelas) === normK(`Semua Kelas ${kLevel}`) && !normK(c.menu),
                (c) => normK(c.kelas) === 'semua kelas' && mLow && normK(c.menu) === mLow,
                (c) => normK(c.kelas) === 'semua kelas' && !normK(c.menu)
            ];

            for (let i = 0; i < matchers.length; i++) {
                const found = candidates.find(matchers[i]);
                if (found) return found;
            }
            return null;
        }

        function findMatchingKonversiConfig(kelas, menu, mapel, includeOff) {
            return findMatchingKonversiConfigFromList(window.appData.konversiConfigs || [], kelas, menu, mapel, Boolean(includeOff));
        }
        window.findMatchingKonversiConfig = findMatchingKonversiConfig;

        function findSavedKonversiNilaiRow(scopeKey, nis, mapel) {
            const list = Array.isArray(window.appData.konversiNilai) ? window.appData.konversiNilai : [];
            const targetKey = String(scopeKey || '').trim().toLowerCase();
            const targetMapel = String(mapel || '').trim().toLowerCase();
            return list.find(item => {
                if (!item) return false;
                if (targetKey && String(item.scopeKey || '').trim().toLowerCase() !== targetKey) return false;
                if (targetMapel && String(item.mapel || '').trim().toLowerCase() !== targetMapel) return false;
                return isSameNisValue(item.nis, nis);
            }) || null;
        }

        function applyLinearConversionSingle(rawVal, cfg) {
            if (rawVal === null || rawVal === undefined || rawVal === '' || isNaN(rawVal) || !cfg) return null;
            const n = Number(rawVal);
            if (n < 0 || n > 100) return null;
            const p = Number(cfg.faktorP);
            const q = Number(cfg.konstantaQ);
            const tMin = Number(cfg.targetMin);
            const tMax = Number(cfg.targetMax);
            if (isNaN(p) || isNaN(q) || isNaN(tMin) || isNaN(tMax)) return null;
            const clamped = Math.min(tMax, Math.max(tMin, (p * n) + q));
            return {
                rawConv: clamped,
                finalConv: roundKonversiNumber(clamped, cfg.pembulatan)
            };
        }

        /**
         * Engine inti Konversi Paralel Nilai beserta semua pengaman & statistik dampak.
         * @param {Array} sourceRows - [{ nis, nama, kelas, menu, nilaiAsli }]
         * @param {Object} params - { targetMin, targetMax, modeAsli, manualAsliMin, manualAsliMax, pembulatan, kkm }
         */
        function computeKonversiParalel(sourceRows, params) {
            const rows = Array.isArray(sourceRows) ? sourceRows : [];
            const p = params || {};
            const modeAsli = String(p.modeAsli || 'AUTO').toUpperCase() === 'MANUAL' ? 'MANUAL' : 'AUTO';
            const pembulatan = Math.max(0, Math.min(2, parseInt(p.pembulatan, 10) || 0));
            const kkm = (p.kkm !== null && p.kkm !== undefined && p.kkm !== '' && !isNaN(p.kkm)) ? Number(p.kkm) : null;
            const targetMin = (p.targetMin !== null && p.targetMin !== undefined && p.targetMin !== '') ? Number(p.targetMin) : NaN;
            const targetMax = (p.targetMax !== null && p.targetMax !== undefined && p.targetMax !== '') ? Number(p.targetMax) : NaN;

            const validValues = [];
            const invalidStudents = [];
            let blankCount = 0;

            rows.forEach(r => {
                const raw = r ? r.nilaiAsli : null;
                if (raw === null || raw === undefined || raw === '') {
                    blankCount++;
                } else {
                    const num = Number(raw);
                    if (isNaN(num) || num < 0 || num > 100) {
                        invalidStudents.push({ nama: r.nama || '-', nis: r.nis || '-', nilai: raw });
                    } else {
                        validValues.push(num);
                    }
                }
            });

            const dataAsliMin = validValues.length > 0 ? Math.min(...validValues) : null;
            const dataAsliMax = validValues.length > 0 ? Math.max(...validValues) : null;

            const asliMinTerpakai = modeAsli === 'MANUAL'
                ? ((p.manualAsliMin !== null && p.manualAsliMin !== undefined && p.manualAsliMin !== '') ? Number(p.manualAsliMin) : NaN)
                : (dataAsliMin !== null ? dataAsliMin : NaN);
            const asliMaxTerpakai = modeAsli === 'MANUAL'
                ? ((p.manualAsliMax !== null && p.manualAsliMax !== undefined && p.manualAsliMax !== '') ? Number(p.manualAsliMax) : NaN)
                : (dataAsliMax !== null ? dataAsliMax : NaN);

            const errors = [];
            const warnings = [];

            if (invalidStudents.length > 0) {
                warnings.push(`Ditemukan ${invalidStudents.length} siswa dengan nilai asli di luar rentang 0-100 (ditandai tidak valid dan tidak dikonversi): ${invalidStudents.slice(0, 4).map(s => `${s.nama} (${s.nilai})`).join(', ')}`);
            }

            if (isNaN(targetMin) || isNaN(targetMax)) {
                errors.push('Batas bawah target dan batas atas target wajib berupa angka.');
            } else {
                if (targetMin < 0 || targetMax > 100) {
                    errors.push('Batas bawah dan batas atas target harus berada pada rentang 0 - 100.');
                }
                if (targetMin >= targetMax) {
                    errors.push('Batas bawah target harus lebih kecil daripada batas atas target.');
                }
                if (kkm !== null && targetMin < kkm) {
                    errors.push(`Batas bawah target (${targetMin}) tidak boleh lebih rendah daripada KKM berlaku (${kkm}).`);
                }
            }

            if (validValues.length === 0 && modeAsli === 'AUTO') {
                errors.push('Belum ada nilai asli siswa pada kelas dan mata pelajaran ini.');
            }

            if (isNaN(asliMinTerpakai) || isNaN(asliMaxTerpakai)) {
                if (modeAsli === 'MANUAL') errors.push('Batas nilai asli manual terendah dan tertinggi wajib diisi.');
            } else {
                if (asliMinTerpakai < 0 || asliMaxTerpakai > 100) {
                    errors.push('Batas nilai asli harus berada pada rentang 0 - 100.');
                }
                if (asliMaxTerpakai === asliMinTerpakai) {
                    errors.push('Nilai asli tertinggi sama dengan nilai asli terendah — konversi dihentikan untuk mencegah pembagian dengan nol.');
                } else if (asliMaxTerpakai < asliMinTerpakai) {
                    errors.push('Batas nilai asli terendah harus lebih kecil daripada batas nilai asli tertinggi.');
                }
            }

            const canCompute = errors.length === 0;
            const faktorP = canCompute ? (targetMax - targetMin) / (asliMaxTerpakai - asliMinTerpakai) : null;
            const konstantaQ = canCompute ? (targetMax - (faktorP * asliMaxTerpakai)) : null;

            let belowBeforeCount = 0;
            let belowAfterCount = 0;
            let highestConv = null;
            let lowestConv = null;

            const previewRows = rows.map((r, idx) => {
                const raw = r ? r.nilaiAsli : null;
                const isBlank = raw === null || raw === undefined || raw === '';
                const num = isBlank ? null : Number(raw);
                const isInvalid = !isBlank && (isNaN(num) || num < 0 || num > 100);
                const validNum = (!isBlank && !isInvalid) ? num : null;

                let rawConv = null;
                let finalConv = null;
                let delta = null;

                if (canCompute && validNum !== null) {
                    const linear = (faktorP * validNum) + konstantaQ;
                    rawConv = Math.min(targetMax, Math.max(targetMin, linear));
                    finalConv = roundKonversiNumber(rawConv, pembulatan);
                    delta = finalConv - validNum;
                    if (highestConv === null || finalConv > highestConv) highestConv = finalConv;
                    if (lowestConv === null || finalConv < lowestConv) lowestConv = finalConv;
                }

                let ketSebelum = '-';
                let ketSesudah = '-';
                if (isInvalid) {
                    ketSebelum = 'Tidak Valid';
                    ketSesudah = 'Tidak Valid';
                } else if (validNum !== null) {
                    if (kkm !== null) {
                        const bBelow = validNum < kkm;
                        if (bBelow) belowBeforeCount++;
                        ketSebelum = bBelow ? 'Di Bawah KKM' : 'Tuntas';
                        if (finalConv !== null) {
                            const aBelow = finalConv < kkm;
                            if (aBelow) belowAfterCount++;
                            ketSesudah = aBelow ? 'Di Bawah KKM' : 'Tuntas';
                        } else {
                            ketSesudah = ketSebelum;
                        }
                    } else {
                        ketSebelum = 'Tuntas';
                        ketSesudah = 'Tuntas';
                    }
                }

                return {
                    no: idx + 1,
                    nis: r.nis || '',
                    nama: r.nama || '',
                    kelas: r.kelas || '',
                    menu: r.menu || '',
                    nilaiAsli: validNum,
                    rawInput: raw,
                    isBlank,
                    isInvalid,
                    nilaiKonversiMentah: rawConv,
                    nilaiAkhirKonversi: finalConv,
                    delta,
                    ketSebelum,
                    ketSesudah
                };
            });

            if (canCompute && dataAsliMin !== null && modeAsli === 'AUTO' && dataAsliMin < 40) {
                warnings.push(`Perhatian kebijakan: terdapat nilai asli sangat rendah (${roundKonversiNumber(dataAsliMin, 1)}) yang terangkat tepat ke batas bawah target (${targetMin}).`);
            }

            return {
                valid: canCompute,
                errors,
                warnings,
                modeAsli,
                pembulatan,
                kkm,
                targetMin: isNaN(targetMin) ? null : targetMin,
                targetMax: isNaN(targetMax) ? null : targetMax,
                dataAsliMin,
                dataAsliMax,
                asliMinTerpakai: isNaN(asliMinTerpakai) ? null : asliMinTerpakai,
                asliMaxTerpakai: isNaN(asliMaxTerpakai) ? null : asliMaxTerpakai,
                faktorP,
                konstantaQ,
                validCount: validValues.length,
                invalidCount: invalidStudents.length,
                blankCount,
                belowBeforeCount,
                belowAfterCount: canCompute ? belowAfterCount : belowBeforeCount,
                highestAsli: dataAsliMax,
                lowestAsli: dataAsliMin,
                highestConv,
                lowestConv,
                rows: previewRows
            };
        }
        window.computeKonversiParalel = computeKonversiParalel;

        window.resolveStudentPortalConvertedGrade = function (user, mapelName, rawFinalNum, portalData) {
            const p = portalData || window.appData.studentPortal || {};
            const cfgList = Array.isArray(p.konversiConfigs) ? p.konversiConfigs : [];
            const savedList = Array.isArray(p.konversiNilai) ? p.konversiNilai : [];
            const cfg = findMatchingKonversiConfigFromList(cfgList, user?.kelas || '', user?.menu || '', mapelName, false);
            if (!cfg) return null;

            const saved = savedList.find(item =>
                item &&
                item.aktif &&
                String(item.mapel || '').trim().toLowerCase() === String(mapelName || '').trim().toLowerCase()
            );
            if (saved && saved.nilaiAkhirKonversi !== null && saved.nilaiAkhirKonversi !== undefined) {
                if (rawFinalNum === null || saved.nilaiAsli === null || Math.abs(Number(saved.nilaiAsli) - Number(rawFinalNum)) < 0.05) {
                    return { converted: true, nilaiAkhir: Number(saved.nilaiAkhirKonversi), config: cfg };
                }
            }
            const res = applyLinearConversionSingle(rawFinalNum, cfg);
            if (!res) return null;
            return { converted: true, nilaiAkhir: res.finalConv, config: cfg };
        };

        window.loadKonversiDataFromServer = function (showFeedback, silent) {
            if (typeof google === 'undefined' || !google.script || !google.script.run) {
                if (showFeedback) Swal.fire('Info', 'Mode lokal aktif (Spreadsheet tidak terhubung).', 'info');
                return;
            }
            if (showFeedback) {
                Swal.fire({ title: 'Memuat Database Konversi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            }
            google.script.run
                .withSuccessHandler(res => {
                    if (showFeedback) Swal.close();
                    if (res && res.success) {
                        window.appData.konversiConfigs = Array.isArray(res.configs) ? res.configs : [];
                        window.appData.konversiNilai = Array.isArray(res.nilai) ? res.nilai : [];
                        window.appData.konversiAudit = Array.isArray(res.audit) ? res.audit : [];
                        window.appData.lastKonversiSyncAt = Date.now();

                        if (typeof renderRekapNilaiTable === 'function' &&
                            document.getElementById('rekap-nilai-kelas')?.value &&
                            document.getElementById('rekap-nilai-mapel')?.value) {
                            renderRekapNilaiTable();
                        }
                        if (typeof window.renderRaporTable === 'function' &&
                            document.getElementById('rapor-kelas')?.value &&
                            document.getElementById('rapor-mapel')?.value) {
                            window.renderRaporTable();
                        }
                        if (document.getElementById('modalKonversiParalel')?.classList.contains('active')) {
                            renderKonversiDatabaseTable();
                            renderKonversiAuditTable();
                        }
                        if (showFeedback) {
                            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Database konversi disinkronkan', showConfirmButton: false, timer: 1800 });
                        }
                    } else if (!silent && showFeedback) {
                        Swal.fire('Gagal', (res && res.message) || 'Tidak dapat memuat data konversi.', 'error');
                    }
                })
                .withFailureHandler(err => {
                    if (showFeedback) Swal.close();
                    if (!silent && showFeedback) {
                        Swal.fire('Error', (err && err.message) || 'Koneksi ke server gagal.', 'error');
                    }
                })
                .getKonversiData(typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
        };

        function getActiveRekapSelection() {
            return {
                kelas: document.getElementById('rekap-nilai-kelas')?.value || '',
                menu: document.getElementById('rekap-nilai-menu')?.value || '',
                mapel: document.getElementById('rekap-nilai-mapel')?.value || '',
                search: document.getElementById('rekap-nilai-search')?.value?.toLowerCase().trim() || ''
            };
        }

        function updateRekapKonversiBar(kelas, menu, mapel, kkmVal, dataset) {
            const toggle = document.getElementById('rekap-konversi-toggle');
            const badge = document.getElementById('rekap-konversi-status-badge');
            const summaryEl = document.getElementById('rekap-konversi-summary-text');
            if (!toggle || !badge || !summaryEl) return;

            if (!kelas || !mapel) {
                toggle.checked = false;
                toggle.disabled = true;
                badge.className = 'konversi-badge konversi-badge-off';
                badge.textContent = 'OFF • Nilai Asli';
                summaryEl.textContent = 'Pilih Kelas & Mata Pelajaran untuk mengatur atau mengaktifkan konversi nilai paralel.';
                return;
            }

            toggle.disabled = false;
            const exactKey = buildKonversiScopeKey(kelas, menu, mapel);
            const activeCfg = dataset && dataset.conversionConfig ? dataset.conversionConfig : findMatchingKonversiConfig(kelas, menu, mapel, false);
            const anyExactCfg = (window.appData.konversiConfigs || []).find(c => String(c.configKey || '') === exactKey) || findMatchingKonversiConfig(kelas, menu, mapel, true);

            if (activeCfg && activeCfg.aktif) {
                toggle.checked = true;
                badge.className = 'konversi-badge konversi-badge-on';
                badge.textContent = 'ON • Konversi Paralel Aktif';
                const pTxt = !isNaN(activeCfg.faktorP) ? Number(activeCfg.faktorP).toFixed(4) : '-';
                const qTxt = !isNaN(activeCfg.konstantaQ) ? Number(activeCfg.konstantaQ).toFixed(4) : '-';
                const scopeLabel = activeCfg.kelas !== kelas ? ` (Mengikuti aturan ${activeCfg.kelas})` : '';
                summaryEl.innerHTML = `Rumus: <strong>HASIL = ${pTxt} × N + (${qTxt})</strong> • Target: <strong>${activeCfg.targetMin}–${activeCfg.targetMax}</strong> • Bulat: <strong>${activeCfg.pembulatan} desimal</strong>${escapeHtml(scopeLabel)}`;
            } else if (anyExactCfg) {
                toggle.checked = false;
                badge.className = 'konversi-badge konversi-badge-off';
                badge.textContent = 'OFF • Nilai Asli';
                summaryEl.textContent = `Tersimpan di database (Target ${anyExactCfg.targetMin}–${anyExactCfg.targetMax}). Nyalakan toggle untuk menerapkan tanpa menimpa nilai asli.`;
            } else {
                toggle.checked = false;
                badge.className = 'konversi-badge konversi-badge-off';
                badge.textContent = 'OFF • Nilai Asli';
                summaryEl.textContent = `Belum dikonfigurasi untuk ${mapel} (${kelas}${menu ? ' Menu ' + menu : ''}). Klik "Atur & Pratinjau Konversi" untuk memulai.`;
            }
        }

        window.handleQuickKonversiToggle = function (checkboxEl) {
            if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Toggle Konversi')) {
                if (checkboxEl) checkboxEl.checked = !checkboxEl.checked;
                return;
            }
            const { kelas, menu, mapel } = getActiveRekapSelection();
            if (!kelas || !mapel) {
                if (checkboxEl) checkboxEl.checked = false;
                Swal.fire('Info', 'Pilih Kelas dan Mata Pelajaran terlebih dahulu.', 'info');
                return;
            }
            const wantOn = Boolean(checkboxEl && checkboxEl.checked);
            const exactKey = buildKonversiScopeKey(kelas, menu, mapel);
            const exactCfg = (window.appData.konversiConfigs || []).find(c => String(c.configKey || '') === exactKey);
            const inheritedCfg = !exactCfg ? findMatchingKonversiConfig(kelas, menu, mapel, false) : null;

            if (wantOn && !exactCfg) {
                if (checkboxEl) checkboxEl.checked = false;
                window.openKonversiModal('setup');
                return;
            }

            if (!wantOn && !exactCfg && inheritedCfg) {
                // Jika mengikuti aturan tingkat/Semua Kelas, arahkan ke modal atau matikan scope tersebut
                if (checkboxEl) checkboxEl.checked = true;
                Swal.fire({
                    icon: 'info',
                    title: 'Aturan Tingkat Aktif',
                    text: `Kelas ini sedang mengikuti aturan konversi "${inheritedCfg.kelas}". Buka pengaturan untuk menonaktifkan atau buat aturan khusus kelas ini.`,
                    showCancelButton: true,
                    confirmButtonText: 'Buka Pengaturan',
                    cancelButtonText: 'Batal'
                }).then(r => {
                    if (r.isConfirmed) window.openKonversiModal('setup');
                });
                return;
            }

            const targetCfg = exactCfg;
            const user = window.appData.currentUser || {};
            if (typeof google === 'undefined' || !google.script || !google.script.run) {
                if (targetCfg) targetCfg.aktif = wantOn;
                renderRekapNilaiTable();
                if (typeof window.renderRaporTable === 'function') window.renderRaporTable();
                return;
            }

            if (wantOn) {
                // Saat mengaktifkan kembali, buka pratinjau dulu bila mode AUTO agar guru memverifikasi dengan data terbaru
                if (checkboxEl) checkboxEl.checked = false;
                window.openKonversiModal('setup');
                return;
            }

            // Mematikan (OFF) dapat langsung dilakukan dengan konfirmasi
            Swal.fire({
                title: 'Matikan Konversi Paralel?',
                text: 'Seluruh nilai di Rekap Nilai, Rapor, dan Portal Siswa untuk kelas & mapel ini akan langsung kembali ke Nilai Asli.',
                icon: 'question',
                showCancelButton: true,
                confirmButtonText: 'Ya, Kembalikan ke Nilai Asli',
                cancelButtonText: 'Batal'
            }).then(result => {
                if (!result.isConfirmed) {
                    if (checkboxEl) checkboxEl.checked = true;
                    return;
                }
                Swal.fire({ title: 'Memperbarui Status...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                google.script.run
                    .withSuccessHandler(res => {
                        Swal.close();
                        if (res && res.success) {
                            if (res.data && res.data.success) {
                                window.appData.konversiConfigs = res.data.configs || [];
                                window.appData.konversiNilai = res.data.nilai || [];
                                window.appData.konversiAudit = res.data.audit || [];
                            }
                            renderRekapNilaiTable();
                            if (typeof window.renderRaporTable === 'function') window.renderRaporTable();
                            Swal.fire('Berhasil', res.message || 'Konversi dimatikan.', 'success');
                        } else {
                            if (checkboxEl) checkboxEl.checked = true;
                            Swal.fire('Gagal', (res && res.message) || 'Gagal mengubah status.', 'error');
                        }
                    })
                    .withFailureHandler(err => {
                        Swal.close();
                        if (checkboxEl) checkboxEl.checked = true;
                        Swal.fire('Error', (err && err.message) || 'Gagal terhubung ke server.', 'error');
                    })
                    .toggleKonversiStatus({
                        scopeKey: exactKey,
                        aktif: false,
                        period: typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null,
                        actor: { nama: user.nama || user.username || 'Admin', role: user.role || 'Guru' },
                        summaryText: `Dinonaktifkan via toggle cepat untuk ${mapel} (${kelas}${menu ? ' Menu ' + menu : ''})`
                    });
            });
        };

        window.switchKonversiTab = function (tabName) {
            const tabs = ['setup', 'database', 'audit'];
            tabs.forEach(t => {
                const btn = document.getElementById(`konv-btn-tab-${t}`);
                const panel = document.getElementById(`konv-tab-${t}`);
                if (btn) btn.classList.toggle('active', t === tabName);
                if (panel) panel.style.display = (t === tabName) ? 'block' : 'none';
            });
            if (tabName === 'database') renderKonversiDatabaseTable();
            if (tabName === 'audit') renderKonversiAuditTable();
        };

        window.openKonversiModal = function (tabName) {
            const { kelas, menu, mapel } = getActiveRekapSelection();
            const targetTab = tabName || 'setup';

            if (targetTab === 'setup' && (!kelas || !mapel)) {
                Swal.fire('Info', 'Pilih Kelas dan Mata Pelajaran pada halaman Rekap Nilai terlebih dahulu.', 'info');
                return;
            }

            const modal = document.getElementById('modalKonversiParalel');
            if (!modal) return;
            modal.classList.add('active');

            if (kelas && mapel) {
                const meta = getRekapMetaConfig(mapel);
                const kkm = !isNaN(meta.kkm) ? Number(meta.kkm) : 75;
                const ds = buildRekapDataset(kelas, menu, mapel, '', { skipConversion: true });
                window.appData.activeKonversiSourceRows = (ds.rows || []).map(r => ({
                    nis: r.nis,
                    nama: r.nama,
                    kelas: r.kelas,
                    menu: r.menu,
                    nilaiAsli: r.finalGradeNum
                }));
                window.appData.activeKonversiContext = { kelas, menu, mapel, kkm };

                const exactKey = buildKonversiScopeKey(kelas, menu, mapel);
                const existing = (window.appData.konversiConfigs || []).find(c => String(c.configKey || '') === exactKey) || null;

                const validScores = window.appData.activeKonversiSourceRows
                    .map(r => r.nilaiAsli)
                    .filter(v => v !== null && v !== undefined && !isNaN(v) && v >= 0 && v <= 100);
                const autoMin = validScores.length > 0 ? Math.min(...validScores) : '';
                const autoMax = validScores.length > 0 ? Math.max(...validScores) : '';

                document.getElementById('konv-context-banner').innerHTML = `
                    <span><strong>Kelas:</strong> ${escapeHtml(kelas)}${menu ? ` (Menu ${escapeHtml(menu)})` : ''}</span>
                    <span><strong>Mata Pelajaran:</strong> ${escapeHtml(mapel)}</span>
                    <span><strong>KKM Berlaku:</strong> ${kkm}</span>
                    <span><strong>Jumlah Santri:</strong> ${window.appData.activeKonversiSourceRows.length}</span>
                `;
                document.getElementById('konv-kkm-hint').textContent = `KKM Berlaku: ${kkm} (Batas bawah target minimal ${kkm})`;

                const aktifEl = document.getElementById('konv-input-aktif');
                const targetMinEl = document.getElementById('konv-target-min');
                const targetMaxEl = document.getElementById('konv-target-max');
                const modeEl = document.getElementById('konv-mode-asli');
                const asliMinEl = document.getElementById('konv-asli-min');
                const asliMaxEl = document.getElementById('konv-asli-max');
                const roundEl = document.getElementById('konv-pembulatan');

                aktifEl.checked = existing ? Boolean(existing.aktif) : true;
                targetMinEl.value = existing && existing.targetMin !== null ? existing.targetMin : kkm;
                targetMaxEl.value = existing && existing.targetMax !== null ? existing.targetMax : 95;
                modeEl.value = existing && existing.modeAsli === 'MANUAL' ? 'MANUAL' : 'AUTO';
                roundEl.value = existing && existing.pembulatan !== undefined && existing.pembulatan !== null ? String(existing.pembulatan) : '0';

                if (modeEl.value === 'MANUAL' && existing) {
                    asliMinEl.value = existing.manualAsliMin !== null && existing.manualAsliMin !== undefined ? existing.manualAsliMin : autoMin;
                    asliMaxEl.value = existing.manualAsliMax !== null && existing.manualAsliMax !== undefined ? existing.manualAsliMax : autoMax;
                } else {
                    asliMinEl.value = autoMin !== '' ? roundKonversiNumber(autoMin, 2) : '';
                    asliMaxEl.value = autoMax !== '' ? roundKonversiNumber(autoMax, 2) : '';
                }

                handleKonversiModeAsliChange(true);
                updateKonversiPreviewLive();
            }

            window.switchKonversiTab(targetTab);
        };

        window.closeKonversiModal = function () {
            document.getElementById('modalKonversiParalel')?.classList.remove('active');
        };

        window.handleKonversiModeAsliChange = function (skipPreview) {
            const mode = document.getElementById('konv-mode-asli')?.value || 'AUTO';
            const minEl = document.getElementById('konv-asli-min');
            const maxEl = document.getElementById('konv-asli-max');
            const isManual = mode === 'MANUAL';
            if (minEl) minEl.readOnly = !isManual;
            if (maxEl) maxEl.readOnly = !isManual;

            if (!isManual) {
                const src = window.appData.activeKonversiSourceRows || [];
                const validScores = src.map(r => r.nilaiAsli).filter(v => v !== null && v !== undefined && !isNaN(v) && v >= 0 && v <= 100);
                if (minEl) minEl.value = validScores.length > 0 ? roundKonversiNumber(Math.min(...validScores), 2) : '';
                if (maxEl) maxEl.value = validScores.length > 0 ? roundKonversiNumber(Math.max(...validScores), 2) : '';
            }
            if (!skipPreview) updateKonversiPreviewLive();
        };

        window.updateKonversiPreviewLive = function () {
            const ctxInfo = window.appData.activeKonversiContext || {};
            const sourceRows = window.appData.activeKonversiSourceRows || [];
            const isAktif = Boolean(document.getElementById('konv-input-aktif')?.checked);
            const aktifLabel = document.getElementById('konv-input-aktif-label');
            if (aktifLabel) {
                aktifLabel.textContent = isAktif ? 'ON (Konversi Diterapkan)' : 'OFF (Kembali ke Nilai Asli)';
                aktifLabel.style.color = isAktif ? '#10b981' : 'var(--text-muted)';
            }

            const btnTurnOff = document.getElementById('btn-konv-turn-off');
            const btnSave = document.getElementById('btn-konv-save-apply');
            const exactKey = buildKonversiScopeKey(ctxInfo.kelas, ctxInfo.menu, ctxInfo.mapel);
            const existing = (window.appData.konversiConfigs || []).find(c => String(c.configKey || '') === exactKey);
            if (btnTurnOff) btnTurnOff.style.display = (existing && existing.aktif) ? 'inline-flex' : 'none';
            if (btnSave) {
                btnSave.textContent = isAktif ? '💾 Terapkan & Simpan ke Database' : '💾 Simpan Status OFF (Nilai Asli)';
            }

            const result = computeKonversiParalel(sourceRows, {
                targetMin: document.getElementById('konv-target-min')?.value,
                targetMax: document.getElementById('konv-target-max')?.value,
                modeAsli: document.getElementById('konv-mode-asli')?.value,
                manualAsliMin: document.getElementById('konv-asli-min')?.value,
                manualAsliMax: document.getElementById('konv-asli-max')?.value,
                pembulatan: document.getElementById('konv-pembulatan')?.value,
                kkm: ctxInfo.kkm
            });
            window.appData.lastKonversiPreview = result;

            const formulaBox = document.getElementById('konv-formula-box');
            const alertBox = document.getElementById('konv-guard-alert');
            const impactBox = document.getElementById('konv-impact-cards');
            const tbody = document.getElementById('konv-preview-tbody');

            if (formulaBox) {
                if (result.valid) {
                    const pStr = result.faktorP.toFixed(4);
                    const qStr = result.konstantaQ.toFixed(4);
                    formulaBox.innerHTML = `
                        <div><strong>Rumus Linear Aktif:</strong> <code>HASIL = (${pStr} × N) + (${qStr})</code> &bull; Dikunci ke rentang <strong>[${result.targetMin}, ${result.targetMax}]</strong></div>
                        <div style="font-size:11.5px; color:var(--text-muted); margin-top:3px;">
                            P = (${result.targetMax} - ${result.targetMin}) / (${roundKonversiNumber(result.asliMaxTerpakai, 2)} - ${roundKonversiNumber(result.asliMinTerpakai, 2)}) = <strong>${pStr}</strong> &bull;
                            Q = <strong>${qStr}</strong> &bull; Pembulatan: <strong>${result.pembulatan} desimal</strong>
                        </div>
                    `;
                } else {
                    formulaBox.innerHTML = `<span style="color:#ef4444; font-weight:600;">Rumus belum dapat dihitung karena parameter/data belum memenuhi syarat pengaman.</span>`;
                }
            }

            if (alertBox) {
                const allMsgs = [];
                if (result.errors.length > 0) allMsgs.push(...result.errors.map(e => `⛔ ${escapeHtml(e)}`));
                if (result.warnings.length > 0) allMsgs.push(...result.warnings.map(w => `⚠️ ${escapeHtml(w)}`));
                if (allMsgs.length > 0) {
                    alertBox.style.display = 'block';
                    alertBox.innerHTML = allMsgs.join('<br>');
                } else {
                    alertBox.style.display = 'none';
                    alertBox.innerHTML = '';
                }
            }

            if (impactBox) {
                const fmtOpt = (v) => v !== null && v !== undefined && !isNaN(v) ? formatScoreDisplay(v) : '-';
                impactBox.innerHTML = `
                    <div class="konversi-impact-card">
                        <div class="konversi-impact-label">Di Bawah KKM (&lt; ${ctxInfo.kkm ?? '-'})</div>
                        <div class="konversi-impact-val">
                            <span style="color:#ef4444;">${result.belowBeforeCount}</span>
                            <span style="font-size:12px; color:var(--text-muted);">→</span>
                            <span style="color:#10b981;">${result.valid ? result.belowAfterCount : '-'}</span>
                            <span style="font-size:11.5px; font-weight:500;">santri</span>
                        </div>
                    </div>
                    <div class="konversi-impact-card">
                        <div class="konversi-impact-label">Rentang Nilai Asli</div>
                        <div class="konversi-impact-val">${fmtOpt(result.lowestAsli)} – ${fmtOpt(result.highestAsli)}</div>
                    </div>
                    <div class="konversi-impact-card">
                        <div class="konversi-impact-label">Rentang Setelah Konversi</div>
                        <div class="konversi-impact-val" style="color:var(--primary-color);">${result.valid ? `${fmtOpt(result.lowestConv)} – ${fmtOpt(result.highestConv)}` : '-'}</div>
                    </div>
                    <div class="konversi-impact-card">
                        <div class="konversi-impact-label">Data Valid / Kosong / Invalid</div>
                        <div class="konversi-impact-val" style="font-size:13.5px;">${result.validCount} valid &bull; ${result.blankCount} kosong &bull; ${result.invalidCount} invalid</div>
                    </div>
                `;
            }

            if (tbody) {
                if (result.rows.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:24px; color:var(--text-muted);">Tidak ada data siswa.</td></tr>';
                } else {
                    tbody.innerHTML = result.rows.map(r => {
                        const asliTxt = r.isInvalid ? `<span style="color:#ef4444; font-weight:700;">${escapeHtml(r.rawInput)} (Invalid)</span>` : (r.nilaiAsli !== null ? formatScoreDisplay(r.nilaiAsli, 2) : '-');
                        const mentahTxt = r.nilaiKonversiMentah !== null ? Number(r.nilaiKonversiMentah).toFixed(2) : '-';
                        const akhirTxt = r.nilaiAkhirKonversi !== null ? formatScoreDisplay(r.nilaiAkhirKonversi, result.pembulatan) : '-';
                        const deltaTxt = r.delta !== null ? `${r.delta >= 0 ? '+' : ''}${r.delta.toFixed(result.pembulatan > 0 ? result.pembulatan : 1)}` : '-';
                        const kkmHtml = `${escapeHtml(r.ketSebelum)} → <strong style="color:${r.ketSesudah === 'Tuntas' ? '#10b981' : '#ef4444'};">${escapeHtml(r.ketSesudah)}</strong>`;
                        return `
                            <tr>
                                <td style="text-align:center;">${r.no}</td>
                                <td style="font-weight:600;">${escapeHtml(r.nama)}</td>
                                <td style="text-align:center;">${escapeHtml(r.kelas)}</td>
                                <td style="text-align:center;">${escapeHtml(r.nis || '-')}</td>
                                <td style="text-align:center;">${asliTxt}</td>
                                <td style="text-align:center; color:var(--text-muted);">${mentahTxt}</td>
                                <td style="text-align:center; font-weight:700; color:var(--primary-color);">${akhirTxt}</td>
                                <td style="text-align:center; font-size:11.5px; color:${r.delta > 0 ? '#10b981' : (r.delta < 0 ? '#f59e0b' : 'var(--text-muted)')};">${deltaTxt}</td>
                                <td style="text-align:center; font-size:11.5px;">${kkmHtml}</td>
                            </tr>
                        `;
                    }).join('');
                }
            }
        };

        window.saveKonversiFromModal = function (forceFlag) {
            if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Konversi')) return;
            const ctxInfo = window.appData.activeKonversiContext || {};
            if (!ctxInfo.kelas || !ctxInfo.mapel) return;

            const turnOn = (forceFlag === false) ? false : Boolean(document.getElementById('konv-input-aktif')?.checked);
            const preview = window.appData.lastKonversiPreview || {};
            if (turnOn && !preview.valid) {
                Swal.fire('Validasi Pengaman', (preview.errors || ['Parameter konversi belum valid.']).join('\n'), 'warning');
                return;
            }

            const user = window.appData.currentUser || {};
            const scopeKey = buildKonversiScopeKey(ctxInfo.kelas, ctxInfo.menu, ctxInfo.mapel);
            const payload = {
                config: {
                    configKey: scopeKey,
                    kelas: ctxInfo.kelas,
                    menu: ctxInfo.menu,
                    mapel: ctxInfo.mapel,
                    aktif: turnOn,
                    targetMin: preview.targetMin,
                    targetMax: preview.targetMax,
                    modeAsli: preview.modeAsli,
                    manualAsliMin: preview.modeAsli === 'MANUAL' ? preview.asliMinTerpakai : '',
                    manualAsliMax: preview.modeAsli === 'MANUAL' ? preview.asliMaxTerpakai : '',
                    asliMinTerpakai: preview.asliMinTerpakai,
                    asliMaxTerpakai: preview.asliMaxTerpakai,
                    faktorP: preview.faktorP,
                    konstantaQ: preview.konstantaQ,
                    pembulatan: preview.pembulatan,
                    kkmBerlaku: ctxInfo.kkm
                },
                rows: preview.valid ? (preview.rows || []).filter(r => !r.isInvalid) : [],
                actor: {
                    nama: user.nama || user.username || 'Admin',
                    username: user.username || '',
                    role: user.role || 'Guru'
                },
                period: typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null,
                actionLabel: turnOn ? 'AKTIFKAN & SIMPAN KONVERSI' : 'NONAKTIFKAN (KEMBALI ASLI)',
                summaryText: turnOn
                    ? `Di bawah KKM: ${preview.belowBeforeCount} -> ${preview.belowAfterCount} dari ${preview.validCount} santri (Target ${preview.targetMin}-${preview.targetMax}, P=${Number(preview.faktorP).toFixed(4)})`
                    : `Konversi dimatikan, kembali ke nilai asli (${ctxInfo.kelas}${ctxInfo.menu ? ' Menu ' + ctxInfo.menu : ''} • ${ctxInfo.mapel})`
            };

            if (typeof google === 'undefined' || !google.script || !google.script.run) {
                const list = window.appData.konversiConfigs || [];
                const idx = list.findIndex(c => c.configKey === scopeKey);
                if (idx >= 0) list[idx] = payload.config;
                else list.push(payload.config);
                window.appData.konversiConfigs = list;
                closeKonversiModal();
                renderRekapNilaiTable();
                if (typeof window.renderRaporTable === 'function') window.renderRaporTable();
                Swal.fire('Simulasi Lokal', payload.summaryText, 'success');
                return;
            }

            Swal.fire({ title: 'Menyimpan ke Spreadsheet...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            google.script.run
                .withSuccessHandler(res => {
                    Swal.close();
                    if (res && res.success) {
                        if (res.data && res.data.success) {
                            window.appData.konversiConfigs = res.data.configs || [];
                            window.appData.konversiNilai = res.data.nilai || [];
                            window.appData.konversiAudit = res.data.audit || [];
                        }
                        closeKonversiModal();
                        renderRekapNilaiTable();
                        if (typeof window.renderRaporTable === 'function') window.renderRaporTable();
                        Swal.fire('Berhasil!', res.message || 'Data konversi berhasil disimpan ke Spreadsheet.', 'success');
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan konversi.', 'error');
                    }
                })
                .withFailureHandler(err => {
                    Swal.close();
                    Swal.fire('Error', (err && err.message) || 'Terjadi kesalahan saat menyimpan ke Spreadsheet.', 'error');
                })
                .simpanKonversiParalel(payload);
        };

        window.renderKonversiDatabaseTable = function () {
            const filterSel = document.getElementById('konv-db-filter-scope');
            const searchVal = (document.getElementById('konv-db-search')?.value || '').toLowerCase().trim();
            const summaryEl = document.getElementById('konv-db-summary');
            const tbody = document.getElementById('konv-db-tbody');
            if (!tbody) return;

            const configs = window.appData.konversiConfigs || [];
            const allRows = window.appData.konversiNilai || [];

            if (filterSel) {
                const prev = filterSel.value;
                filterSel.innerHTML = '<option value="">Semua Kelas &amp; Mapel Tersimpan</option>';
                configs.forEach(c => {
                    const opt = document.createElement('option');
                    opt.value = c.configKey;
                    opt.textContent = `${c.kelas}${c.menu ? ' (' + c.menu + ')' : ''} • ${c.mapel} [${c.aktif ? 'ON' : 'OFF'}]`;
                    filterSel.appendChild(opt);
                });
                if (prev && configs.some(c => c.configKey === prev)) filterSel.value = prev;
            }

            const selectedScope = filterSel ? filterSel.value : '';
            const filtered = allRows.filter(r => {
                if (selectedScope && String(r.scopeKey || '') !== selectedScope) return false;
                if (searchVal) {
                    const hit = String(r.nama || '').toLowerCase().includes(searchVal) ||
                        String(r.nis || '').toLowerCase().includes(searchVal) ||
                        String(r.mapel || '').toLowerCase().includes(searchVal);
                    if (!hit) return false;
                }
                return true;
            });

            if (summaryEl) {
                summaryEl.textContent = `Menampilkan ${filtered.length} dari ${allRows.length} rekaman hasil konversi di sheet Konversi_Nilai.`;
            }

            if (filtered.length === 0) {
                tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding:26px; color:var(--text-muted);">Belum ada data konversi tersimpan di Spreadsheet.</td></tr>';
                return;
            }

            tbody.innerHTML = filtered.slice(0, 300).map(r => {
                const pTxt = r.faktorP !== null && !isNaN(r.faktorP) ? Number(r.faktorP).toFixed(3) : '-';
                const qTxt = r.konstantaQ !== null && !isNaN(r.konstantaQ) ? Number(r.konstantaQ).toFixed(2) : '-';
                const timeTxt = r.timestamp ? new Date(r.timestamp).toLocaleString('id-ID') : '-';
                return `
                    <tr>
                        <td>${escapeHtml(r.kelas)}${r.menu ? ` <span style="color:var(--text-muted);">(${escapeHtml(r.menu)})</span>` : ''}</td>
                        <td style="font-weight:600;">${escapeHtml(r.mapel)}</td>
                        <td>${escapeHtml(r.nis)}</td>
                        <td style="font-weight:600;">${escapeHtml(r.nama)}</td>
                        <td style="text-align:center;">${r.nilaiAsli !== null ? formatScoreDisplay(r.nilaiAsli, 2) : '-'}</td>
                        <td style="text-align:center;">${r.targetMin ?? '-'}–${r.targetMax ?? '-'}</td>
                        <td style="text-align:center; font-size:11px;">${pTxt} / ${qTxt}</td>
                        <td style="text-align:center;">${r.nilaiKonversiMentah !== null ? Number(r.nilaiKonversiMentah).toFixed(2) : '-'}</td>
                        <td style="text-align:center; font-weight:700; color:var(--primary-color);">${r.nilaiAkhirKonversi !== null ? formatScoreDisplay(r.nilaiAkhirKonversi, 2) : '-'}</td>
                        <td style="text-align:center;"><span class="konversi-badge ${r.aktif ? 'konversi-badge-on' : 'konversi-badge-off'}">${r.aktif ? 'ON' : 'OFF'}</span></td>
                        <td style="text-align:center; font-size:11px;">${escapeHtml(r.ketSebelum)} → <strong>${escapeHtml(r.ketSesudah)}</strong></td>
                        <td style="font-size:11px; color:var(--text-muted);">${escapeHtml(r.diperbaruiOleh || '-')}<br>${escapeHtml(timeTxt)}</td>
                    </tr>
                `;
            }).join('');
        };

        window.renderKonversiAuditTable = function () {
            const tbody = document.getElementById('konv-audit-tbody');
            if (!tbody) return;
            const auditList = window.appData.konversiAudit || [];
            if (auditList.length === 0) {
                tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:26px; color:var(--text-muted);">Belum ada catatan audit konversi di sheet Konversi_Audit.</td></tr>';
                return;
            }
            tbody.innerHTML = auditList.map(a => {
                const timeTxt = a.timestamp ? new Date(a.timestamp).toLocaleString('id-ID') : '-';
                const pTxt = a.faktorP !== null && !isNaN(a.faktorP) ? Number(a.faktorP).toFixed(4) : '-';
                const qTxt = a.konstantaQ !== null && !isNaN(a.konstantaQ) ? Number(a.konstantaQ).toFixed(3) : '-';
                return `
                    <tr>
                        <td style="font-size:11px; white-space:nowrap;">${escapeHtml(timeTxt)}</td>
                        <td><strong>${escapeHtml(a.aktor)}</strong><div style="font-size:10.5px; color:var(--text-muted);">${escapeHtml(a.role)}</div></td>
                        <td style="font-weight:600;">${escapeHtml(a.aksi)}</td>
                        <td>${escapeHtml(a.kelas)}${a.menu ? ` (${escapeHtml(a.menu)})` : ''}<div style="font-size:11px; color:var(--primary-color);">${escapeHtml(a.mapel)}</div></td>
                        <td style="text-align:center;"><span class="konversi-badge ${a.aktif ? 'konversi-badge-on' : 'konversi-badge-off'}">${a.aktif ? 'ON' : 'OFF'}</span></td>
                        <td style="font-size:11px;">
                            Target: <strong>${a.targetMin ?? '-'}–${a.targetMax ?? '-'}</strong> (KKM ${a.kkmBerlaku ?? '-'})<br>
                            Asli (${escapeHtml(a.modeAsli || 'AUTO')}): ${a.asliMin ?? '-'}–${a.asliMax ?? '-'} &bull; Bulat: ${a.pembulatan ?? 0}<br>
                            P: ${pTxt} &bull; Q: ${qTxt}
                        </td>
                        <td style="font-size:11.5px;">${escapeHtml(a.ringkasan || '-')}</td>
                    </tr>
                `;
            }).join('');
        };

        window.appData.rekapSelectedTPMap = window.appData.rekapSelectedTPMap || {};
        window.appData.rekapSelectedFormatifTPMap = window.appData.rekapSelectedFormatifTPMap || {};

        function parseRekapTPDescList(descStr) {
            if (!descStr) return [];
            return String(descStr).split(' | ').map(p => {
                const splitPoint = p.indexOf(': ');
                return (splitPoint > -1 ? p.substring(splitPoint + 2) : p).trim();
            }).slice(0, 10);
        }

        function buildRekapTPDefList(tpList, totalCount) {
            const defs = [];
            for (let j = 0; j < totalCount; j++) {
                const desc = (tpList[j] && tpList[j] !== '-') ? tpList[j] : '';
                const atpMatch = desc && typeof findMatchingATPForTpText === 'function' ? findMatchingATPForTpText(desc) : null;
                defs.push({
                    index: j,
                    label: `TP ${j + 1}`,
                    desc: desc,
                    atp: atpMatch
                });
            }
            return defs;
        }

        function getRekapTPContext(kelas, mapel) {
            const cleanMapel = mapel ? String(mapel).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
            const cleanKelas = kelas ? String(kelas).trim() : '';

            let sumatifDesc = '';
            let formatifDesc = '';
            let maxSumatifScoreTp = 0;
            let maxFormatifScoreTp = 0;

            (window.appData.nilaiData || []).forEach(d => {
                const dMapel = String(d.mapel || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                if (dMapel !== cleanMapel) return;
                if (cleanKelas && !matchesKelasFilter(d.kelas, cleanKelas)) return;

                const ases = String(d.asesmen || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                if (ases.includes('bab') || ases.includes('lingkupmateri')) {
                    if (d.deskripsiTP) sumatifDesc = d.deskripsiTP;
                    if (Array.isArray(d.scores)) {
                        for (let j = 0; j < Math.min(10, d.scores.length); j++) {
                            if (d.scores[j] !== '' && d.scores[j] !== null && !isNaN(d.scores[j])) {
                                if (j + 1 > maxSumatifScoreTp) maxSumatifScoreTp = j + 1;
                            }
                        }
                    }
                } else if (ases.includes('formatif')) {
                    if (d.deskripsiTP) formatifDesc = d.deskripsiTP;
                    if (Array.isArray(d.scores)) {
                        for (let j = 0; j < Math.min(10, d.scores.length); j++) {
                            if (d.scores[j] !== '' && d.scores[j] !== null && !isNaN(d.scores[j])) {
                                if (j + 1 > maxFormatifScoreTp) maxFormatifScoreTp = j + 1;
                            }
                        }
                    }
                }
            });

            // 1. Sumatif TP Definitions
            const sumatifTpList = parseRekapTPDescList(sumatifDesc || formatifDesc);
            const hasExplicitSumatifTPs = sumatifTpList.some(t => t && t !== '-');
            const totalSumatifAvailable = hasExplicitSumatifTPs
                ? Math.min(10, Math.max(sumatifTpList.length, maxSumatifScoreTp, 1))
                : Math.min(10, Math.max(5, maxSumatifScoreTp));
            const tpDefs = buildRekapTPDefList(sumatifTpList, totalSumatifAvailable);

            // 2. Formatif TP Definitions
            const formatifTpList = parseRekapTPDescList(formatifDesc);
            const hasExplicitFormatifTPs = formatifTpList.some(t => t && t !== '-');
            const totalFormatifAvailable = (hasExplicitFormatifTPs || maxFormatifScoreTp > 0)
                ? Math.min(10, Math.max(formatifTpList.length, maxFormatifScoreTp, 1))
                : 1;
            const formatifTPDefs = buildRekapTPDefList(formatifTpList, totalFormatifAvailable);

            const ctxKey = `${cleanKelas}||${mapel || ''}`;
            const savedSel = window.appData.rekapSelectedTPMap[ctxKey];
            let selectedIndices = Array.isArray(savedSel)
                ? savedSel.filter(idx => idx >= 0 && idx < totalSumatifAvailable)
                : tpDefs.map(t => t.index);
            if (selectedIndices.length === 0) selectedIndices = tpDefs.map(t => t.index);

            const savedFormatifSel = window.appData.rekapSelectedFormatifTPMap[ctxKey];
            let selectedFormatifIndices = Array.isArray(savedFormatifSel)
                ? savedFormatifSel.filter(idx => idx >= 0 && idx < totalFormatifAvailable)
                : formatifTPDefs.map(t => t.index);
            if (selectedFormatifIndices.length === 0) selectedFormatifIndices = formatifTPDefs.map(t => t.index);

            return {
                ctxKey,
                tpDefs,
                selectedIndices,
                selectedTPDefs: tpDefs.filter(t => selectedIndices.includes(t.index)),
                formatifTPDefs,
                selectedFormatifIndices,
                selectedFormatifTPDefs: formatifTPDefs.filter(t => selectedFormatifIndices.includes(t.index))
            };
        }

        function renderRekapTPControls(tpContext) {
            const filterCard = document.getElementById('rekap-tp-filter-card');
            const boxWrap = document.getElementById('rekap-tp-checkboxes');
            const legendCard = document.getElementById('rekap-tp-legend-card');
            const legendList = document.getElementById('rekap-tp-legend-list');

            const buildChipsHtml = (defs, selectedIdxArr, handlerName) => defs.map(t => {
                const isChecked = selectedIdxArr.includes(t.index);
                const atpTag = t.atp ? ` [${escapeHtml(t.atp.kode)}]` : '';
                const tip = t.desc ? `${t.atp ? t.atp.kode + ' — ' + t.atp.materi + ': ' : ''}${t.desc}` : `Kolom ${t.label}`;
                return `
                    <label class="rekap-tp-check-chip ${isChecked ? 'checked' : ''}" title="${escapeHtml(tip)}">
                        <input type="checkbox" ${isChecked ? 'checked' : ''} onchange="${handlerName}('${escapeHtml(tpContext.ctxKey)}', ${t.index}, this.checked)">
                        <span>${escapeHtml(t.label)}${atpTag}</span>
                    </label>
                `;
            }).join('');

            if (filterCard && boxWrap) {
                if (!tpContext || (tpContext.tpDefs.length === 0 && tpContext.formatifTPDefs.length === 0)) {
                    filterCard.style.display = 'none';
                } else {
                    filterCard.style.display = 'block';
                    const fChips = buildChipsHtml(tpContext.formatifTPDefs || [], tpContext.selectedFormatifIndices || [], 'toggleRekapFormatifTPIndex');
                    const sChips = buildChipsHtml(tpContext.tpDefs || [], tpContext.selectedIndices || [], 'toggleRekapTPIndex');
                    boxWrap.innerHTML = `
                        <div style="display:flex; flex-direction:column; gap:8px; width:100%;">
                            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
                                <span style="font-size:11.5px; font-weight:700; color:var(--text-muted); min-width:68px;">Formatif:</span>
                                ${fChips}
                            </div>
                            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
                                <span style="font-size:11.5px; font-weight:700; color:var(--text-muted); min-width:68px;">Sumatif:</span>
                                ${sChips}
                            </div>
                        </div>
                    `;
                }
            }

            if (legendCard && legendList) {
                const formatifItems = tpContext ? (tpContext.selectedFormatifTPDefs || []).filter(t => t.desc || t.atp).map(t => ({ ...t, group: 'Formatif' })) : [];
                const sumatifItems = tpContext ? (tpContext.selectedTPDefs || []).filter(t => t.desc || t.atp).map(t => ({ ...t, group: 'Sumatif' })) : [];
                const combined = [...formatifItems, ...sumatifItems];
                if (combined.length === 0) {
                    legendCard.style.display = 'none';
                } else {
                    legendCard.style.display = 'block';
                    legendList.innerHTML = combined.map(t => `
                        <div class="rekap-tp-legend-item">
                            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:3px;">
                                <span style="font-size:10.5px; font-weight:700; padding:1px 6px; border-radius:4px; background:rgba(99,102,241,0.12); color:var(--primary-color);">${escapeHtml(t.group)}</span>
                                <strong>${escapeHtml(t.label)}</strong>
                                ${t.atp ? `<span class="tp-atp-badge">${escapeHtml(t.atp.kode)}</span>` : ''}
                                ${t.atp && t.atp.materi ? `<span class="tp-atp-materi-tag">${escapeHtml(t.atp.materi)}</span>` : ''}
                            </div>
                            <div style="color:var(--text-color);">${escapeHtml(t.desc || '-')}</div>
                        </div>
                    `).join('');
                }
            }
        }

        window.toggleRekapFormatifTPIndex = function (ctxKey, idx, checked) {
            const kelas = document.getElementById('rekap-nilai-kelas')?.value || '';
            const mapel = document.getElementById('rekap-nilai-mapel')?.value || '';
            const ctx = getRekapTPContext(kelas, mapel);
            const cur = new Set(ctx.selectedFormatifIndices);
            if (checked) {
                cur.add(idx);
            } else {
                if (cur.size <= 1) {
                    Swal.fire({ toast: true, position: 'top-end', icon: 'warning', title: 'Minimal 1 TP Formatif harus dipilih.', timer: 1400, showConfirmButton: false });
                    renderRekapNilaiTable();
                    return;
                }
                cur.delete(idx);
            }
            window.appData.rekapSelectedFormatifTPMap[ctxKey] = ctx.formatifTPDefs.map(t => t.index).filter(i => cur.has(i));
            renderRekapNilaiTable();
        };

        window.toggleRekapTPIndex = function (ctxKey, idx, checked) {
            const kelas = document.getElementById('rekap-nilai-kelas')?.value || '';
            const mapel = document.getElementById('rekap-nilai-mapel')?.value || '';
            const ctx = getRekapTPContext(kelas, mapel);
            const cur = new Set(ctx.selectedIndices);
            if (checked) {
                cur.add(idx);
            } else {
                if (cur.size <= 1) {
                    Swal.fire({ toast: true, position: 'top-end', icon: 'warning', title: 'Minimal 1 TP harus dipilih.', timer: 1400, showConfirmButton: false });
                    renderRekapNilaiTable();
                    return;
                }
                cur.delete(idx);
            }
            window.appData.rekapSelectedTPMap[ctxKey] = ctx.tpDefs.map(t => t.index).filter(i => cur.has(i));
            renderRekapNilaiTable();
        };

        window.selectAllRekapTPs = function () {
            const kelas = document.getElementById('rekap-nilai-kelas')?.value || '';
            const mapel = document.getElementById('rekap-nilai-mapel')?.value || '';
            if (!kelas || !mapel) return;
            const ctx = getRekapTPContext(kelas, mapel);
            window.appData.rekapSelectedTPMap[ctx.ctxKey] = ctx.tpDefs.map(t => t.index);
            window.appData.rekapSelectedFormatifTPMap[ctx.ctxKey] = ctx.formatifTPDefs.map(t => t.index);
            renderRekapNilaiTable();
        };

        window.resetRekapTPSelection = function () {
            const kelas = document.getElementById('rekap-nilai-kelas')?.value || '';
            const mapel = document.getElementById('rekap-nilai-mapel')?.value || '';
            if (!kelas || !mapel) return;
            delete window.appData.rekapSelectedTPMap[`${kelas}||${mapel}`];
            delete window.appData.rekapSelectedFormatifTPMap[`${kelas}||${mapel}`];
            renderRekapNilaiTable();
        };

        function splitNumberedTpSubItems(fullText) {
            const txt = String(fullText || '').trim();
            if (!txt) return [];
            // Deteksi pola bernomor "1. ... 2. ... 3. ..."
            const matches = Array.from(txt.matchAll(/(?:^|\s)(\d{1,2})\.\s+/g));
            if (matches.length < 2) return [];
            const items = [];
            for (let i = 0; i < matches.length; i++) {
                const startPos = matches[i].index + matches[i][0].length;
                const endPos = (i + 1 < matches.length) ? matches[i + 1].index : txt.length;
                const piece = txt.slice(startPos, endPos).trim();
                if (piece) items.push(piece);
            }
            return items;
        }

        function sanitizeTpPhraseOnly(rawTxt) {
            let txt = String(rawTxt || '').trim();
            if (!txt || txt === '-') return '';
            // Hapus prefix teknis seperti "(Knowing):", "[12.54]", "12.54 - ", nomor awal "1. "
            txt = txt.replace(/^\((?:Knowing|Doing|Reflecting|Understanding|Applying|Transferring)\)\s*:?\s*/i, '');
            txt = txt.replace(/^\[?[\d.]+\]?\s*[:\-–]\s*/, '');
            txt = txt.replace(/^\d{1,2}\.\s*/, '');
            // Hapus tag taksonomi Bloom seperti (Memahami - C2), (Mengaplikasi - C3), (Merefleksi - C5), (C4)
            txt = txt.replace(/\s*\([^)]*(?:Memahami|Mengaplikasi|Merefleksi|Menganalisis|Mengevaluasi|Mencipta|Knowing|Doing|Reflecting|\bC[1-6]\b)[^)]*\)/gi, '');
            txt = txt.replace(/\s+/g, ' ').replace(/\.+$/, '').trim();
            if (!txt) return '';

            // Lowercase kata pertama bila bukan akronim kapital (DNA, RNA, ATP, dll.)
            const firstWord = txt.split(/\s+/)[0] || '';
            if (firstWord.length > 1 && firstWord === firstWord.toUpperCase() && /^[A-Z0-9-]+$/.test(firstWord)) {
                return txt;
            }
            return txt.charAt(0).toLowerCase() + txt.slice(1);
        }

        function cleanTpDescriptionPhrase(rawText, mapel, tpIdxOpt, scoredCountInRow) {
            let txt = String(rawText || '').trim();
            if (!txt || txt === '-') return '';

            // Lengkapi dari Data_ATP bila berupa kode atau potongan teks
            const atpList = window.appData.atp || [];
            const cleanMapel = mapel ? String(mapel).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
            let matchedAtp = null;
            const codeMatch = txt.match(/^(?:\[)?(\d+(?:\.\d+)+|[A-Za-z0-9.-]{2,12})(?:\])?$/);
            if (codeMatch) {
                const targetCode = codeMatch[1].toLowerCase();
                matchedAtp = atpList.find(a =>
                    String(a.kode || '').trim().toLowerCase() === targetCode &&
                    (!cleanMapel || !a.mapel || String(a.mapel).toLowerCase().replace(/[^a-z0-9]/g, '') === cleanMapel)
                ) || atpList.find(a => String(a.kode || '').trim().toLowerCase() === targetCode);
                if (matchedAtp && matchedAtp.tp) {
                    txt = String(matchedAtp.tp).trim();
                }
            } else if (typeof findMatchingATPForTpText === 'function') {
                matchedAtp = findMatchingATPForTpText(txt);
                if (matchedAtp && matchedAtp.tp && matchedAtp.tp.length > txt.length) {
                    txt = String(matchedAtp.tp).trim();
                }
            }

            // Jika teks TP berisi daftar bernomor "1. ... 2. ... 3. ..."
            const subItems = splitNumberedTpSubItems(txt);
            if (subItems.length >= 2) {
                if (typeof tpIdxOpt === 'number' && (scoredCountInRow || 1) >= 2 && subItems[tpIdxOpt]) {
                    txt = subItems[tpIdxOpt];
                } else if (matchedAtp && matchedAtp.materi && String(matchedAtp.materi).trim()) {
                    // Jika 1 kolom menilai gabungan keseluruhan ATP bernomor, gunakan materi pokoknya yang ringkas
                    const materiClean = String(matchedAtp.materi).replace(/\s+/g, ' ').replace(/\.+$/, '').trim();
                    return /^materi\b/i.test(materiClean) ? `materi ${materiClean.slice(6).trim()}` : `materi ${materiClean}`;
                } else {
                    txt = subItems[0];
                }
            }

            return sanitizeTpPhraseOnly(txt);
        }

        function formatCapaianPhraseList(list) {
            if (!Array.isArray(list) || list.length === 0) return '';
            if (list.length === 1) return list[0];
            if (list.length === 2) return `${list[0]} dan ${list[1]}`;
            return `${list.slice(0, -1).join(', ')}, dan ${list[list.length - 1]}`;
        }

        function buildAutoCapaianDeskripsi(siswaObj, mapel, kkmVal, activeTPIndices, activeFormatifIndices) {
            if (!siswaObj || !mapel) return { tertinggi: '', terendah: '' };
            const cleanMapel = String(mapel).toLowerCase().replace(/[^a-z0-9]/g, '');
            const activeSumatifSet = Array.isArray(activeTPIndices) && activeTPIndices.length > 0 ? new Set(activeTPIndices) : null;
            const activeFormatifSet = Array.isArray(activeFormatifIndices) && activeFormatifIndices.length > 0 ? new Set(activeFormatifIndices) : null;
            const kkm = (kkmVal !== null && kkmVal !== undefined && !isNaN(kkmVal)) ? Number(kkmVal) : 75;

            const tpMap = {};

            (window.appData.nilaiData || []).forEach(d => {
                if (!isSameNisValue(d.nis, siswaObj.nis)) return;
                const cleanDMapel = String(d.mapel || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                if (cleanDMapel !== cleanMapel || !Array.isArray(d.scores)) return;

                const ases = String(d.asesmen || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                if (ases.includes('semester') || ases === 'psas' || ases === 'sas' || ases === 'pas' || ases === 'pat') return;

                const isFormatif = ases.includes('formatif');
                const isSumatifBab = ases.includes('bab') || ases.includes('lingkupmateri');
                if (!isFormatif && !isSumatifBab) return;

                const rawTpList = parseRekapTPDescList(d.deskripsiTP || '');
                const scoredCountInRow = d.scores.filter(sc => sc !== '' && sc !== null && !isNaN(sc)).length;
                const cleanedPerIdx = d.scores.map((sc, idx) => {
                    if (sc === '' || sc === null || isNaN(sc)) return '';
                    return cleanTpDescriptionPhrase(rawTpList[idx] || '', mapel, idx, scoredCountInRow);
                });

                const phraseFreq = {};
                d.scores.forEach((sc, idx) => {
                    if (sc === '' || sc === null || isNaN(sc)) return;
                    const ph = (cleanedPerIdx[idx] || `tujuan pembelajaran ${idx + 1}`).toLowerCase();
                    phraseFreq[ph] = (phraseFreq[ph] || 0) + 1;
                });

                d.scores.forEach((score, idx) => {
                    if (score === '' || score === null || isNaN(score)) return;
                    if (isFormatif && activeFormatifSet && !activeFormatifSet.has(idx)) return;
                    if (isSumatifBab && activeSumatifSet && !activeSumatifSet.has(idx)) return;

                    let phrase = cleanedPerIdx[idx] || `tujuan pembelajaran ${idx + 1}`;
                    const baseKey = phrase.toLowerCase();
                    // Jika dalam 1 asesmen beberapa indeks masih memiliki teks identik, bedakan per TP
                    const key = (phraseFreq[baseKey] > 1)
                        ? `${baseKey}__idx_${idx}`
                        : baseKey;
                    const displayPhrase = (phraseFreq[baseKey] > 1 && !phrase.toLowerCase().includes(`tp ${idx + 1}`))
                        ? `${phrase} (TP ${idx + 1})`
                        : phrase;

                    if (!tpMap[key]) {
                        tpMap[key] = { tp: displayPhrase, sum: 0, count: 0 };
                    }
                    tpMap[key].sum += parseFloat(score);
                    tpMap[key].count++;
                });
            });

            const aggregated = Object.keys(tpMap).map(k => ({
                tp: tpMap[k].tp,
                val: tpMap[k].sum / tpMap[k].count
            }));

            if (aggregated.length === 0) {
                return { tertinggi: '', terendah: '' };
            }

            // Hanya tampilkan 1 TP dengan nilai tertinggi & 1 TP dengan nilai terendah agar ringkas dan jelas
            aggregated.sort((a, b) => b.val - a.val);
            const topItem = aggregated[0];
            const lowItem = aggregated[aggregated.length - 1];
            const allSameScore = Math.abs(topItem.val - lowItem.val) < 0.001;

            let tertinggi = '';
            if (topItem.val >= kkm) {
                tertinggi = `Menunjukkan penguasaan yang sangat baik dalam ${topItem.tp}.`;
            } else {
                tertinggi = `Menunjukkan capaian terbaik dalam ${topItem.tp}, namun masih perlu peningkatan mencapai KKM (${kkm}).`;
            }

            let terendah = '';
            if (aggregated.length === 1 || allSameScore) {
                if (lowItem.val < kkm) {
                    terendah = `Perlu bimbingan lebih lanjut dalam ${lowItem.tp}.`;
                } else {
                    terendah = `Telah mencapai ketuntasan pada seluruh materi yang dinilai, terus pertahankan.`;
                }
            } else if (lowItem.val < kkm) {
                terendah = `Perlu bimbingan lebih lanjut dalam ${lowItem.tp}.`;
            } else if (lowItem.val >= 90) {
                terendah = `Telah menguasai materi dengan sangat baik; tetap pertahankan dan tingkatkan dalam ${lowItem.tp}.`;
            } else {
                terendah = `Telah mencapai ketuntasan, namun masih perlu penguatan dalam ${lowItem.tp}.`;
            }

            return { tertinggi, terendah };
        }
        window.buildAutoCapaianDeskripsi = buildAutoCapaianDeskripsi;

        function computeStudentRekap(siswaObj, mapel, activeTPIndices, activeFormatifIndices) {
            const cleanMapel = mapel ? String(mapel).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
            const activeSet = Array.isArray(activeTPIndices) && activeTPIndices.length > 0
                ? new Set(activeTPIndices)
                : null;
            const activeFormatifSet = Array.isArray(activeFormatifIndices) && activeFormatifIndices.length > 0
                ? new Set(activeFormatifIndices)
                : null;
            let sumF = 0, countF = 0;
            let sumM = 0, countM = 0;
            let sumS = 0, countS = 0;
            const tpScores = new Array(10).fill(null);
            const formatifTpScores = new Array(10).fill(null);

            (window.appData.nilaiData || []).forEach(d => {
                const isNisMatch = isSameNisValue(d.nis, siswaObj.nis);
                const cleanDMapel = String(d.mapel || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                const isMapelMatch = (cleanDMapel === cleanMapel);

                if (isNisMatch && isMapelMatch && Array.isArray(d.scores)) {
                    const ases = String(d.asesmen || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                    let tempSum = 0;
                    let tempCount = 0;
                    const isFormatif = ases.includes('formatif');
                    const isSumatifBab = ases.includes('bab') || ases.includes('lingkupmateri');

                    d.scores.forEach((score, idx) => {
                        if (score !== '' && score !== null && !isNaN(score)) {
                            const numVal = parseFloat(score);
                            if (isFormatif && idx < 10) {
                                formatifTpScores[idx] = numVal;
                            }
                            if (isSumatifBab && idx < 10) {
                                tpScores[idx] = numVal;
                            }
                            if (isFormatif && activeFormatifSet && !activeFormatifSet.has(idx)) {
                                return;
                            }
                            if (isSumatifBab && activeSet && !activeSet.has(idx)) {
                                return;
                            }
                            tempSum += numVal;
                            tempCount++;
                        }
                    });

                    if (tempCount > 0) {
                        const avg = tempSum / tempCount;
                        if (isFormatif) {
                            sumF += avg; countF++;
                        } else if (isSumatifBab) {
                            sumM += avg; countM++;
                        } else if (ases.includes('semester') || ases === 'psas' || ases === 'sas' || ases === 'pas' || ases === 'pat') {
                            sumS += avg; countS++;
                        }
                    }
                }
            });

            const avgF = countF > 0 ? (sumF / countF) : null;
            const avgM = countM > 0 ? (sumM / countM) : null;
            const avgS = countS > 0 ? (sumS / countS) : null;

            const bobot = getBobotConfig();
            const bF = bobot.f / 100;
            const bM = bobot.m / 100;
            const bS = bobot.s / 100;

            let finalGradeNum = null;
            if (avgF !== null || avgM !== null || avgS !== null) {
                let validWeight = 0;
                if (avgF !== null) validWeight += bF;
                if (avgM !== null) validWeight += bM;
                if (avgS !== null) validWeight += bS;
                if (validWeight > 0) {
                    finalGradeNum = (((avgF || 0) * bF) + ((avgM || 0) * bM) + ((avgS || 0) * bS)) / validWeight;
                } else {
                    finalGradeNum = 0;
                }
            }

            const narasi = findNarasiByNis(siswaObj.nis);
            const kkmForDesc = typeof getKKMForMapel === 'function'
                ? getKKMForMapel(mapel, window.appData.pengaturan || {})
                : 75;
            const autoNarasi = (!narasi.tertinggi || !narasi.terendah)
                ? buildAutoCapaianDeskripsi(siswaObj, mapel, kkmForDesc, activeTPIndices, activeFormatifIndices)
                : { tertinggi: '', terendah: '' };
            let maxTpIdx = 0;
            for (let j = 0; j < 10; j++) {
                if (tpScores[j] !== null) maxTpIdx = j + 1;
            }

            return {
                nis: siswaObj.nis || '',
                nama: siswaObj.nama || '',
                kelas: siswaObj.kelas || '',
                menu: siswaObj.menu || '',
                prestasi: siswaObj.prestasi || '',
                formatifTpScores,
                avgF,
                tpScores,
                maxTpIdx,
                avgM,
                avgS,
                finalGradeNum,
                descTinggi: narasi.tertinggi || autoNarasi.tertinggi || '',
                descRendah: narasi.terendah || autoNarasi.terendah || ''
            };
        }
        window.computeStudentRekap = computeStudentRekap;

        function getRekapMetaConfig(mapel) {
            const p = window.appData.pengaturan || {};
            const bobot = getBobotConfig();
            const customEntry = findCustomKKMEntry(mapel, p);
            const effPeriod = typeof window.getEffectiveMetaPeriod === 'function'
                ? window.getEffectiveMetaPeriod()
                : { semester: p['Semester'] || '1 / Ganjil', tahunPelajaran: p['Tahun Pelajaran'] || '2026-2027' };
            return {
                kopInstansi: p['Kop Instansi'] || '',
                namaSekolah: p['Nama Sekolah'] || 'Nama Sekolah',
                alamatSekolah: p['Alamat Sekolah'] || '',
                telpSekolah: p['Telp Sekolah'] || '',
                semester: effPeriod.semester,
                tahunPelajaran: effPeriod.tahunPelajaran,
                kkm: getKKMForMapel(mapel, p),
                hasCustomKkm: Boolean(customEntry),
                labelNama: p['Label Nama Siswa'] || 'Nama Santri',
                labelPSAS: p['Label Sumatif Semester'] || 'PSAS',
                bobot
            };
        }

        function updateLabelBobot() {
            const bobot = getBobotConfig();
            if (document.getElementById('label-bobot-f')) document.getElementById('label-bobot-f').textContent = `(${bobot.f}%)`;
            if (document.getElementById('label-bobot-sm')) document.getElementById('label-bobot-sm').textContent = `(${bobot.m}%)`;
            if (document.getElementById('label-bobot-sas')) document.getElementById('label-bobot-sas').textContent = `(${bobot.s}%)`;
        }

        function formatScoreDisplay(val, digits = 1) {
            if (val === null || val === undefined || isNaN(val)) return '-';
            return Number.isInteger(val) ? String(val) : Number(val).toFixed(digits);
        }

        function getFilteredRekapStudents(kelas, menu, search) {
            let list = getSiswaByKelas(kelas).slice();

            if (menu) {
                list = list.filter(s => s.menu && s.menu.trim() === menu);
            }
            if (search) {
                list = list.filter(s =>
                    String(s.nama || '').toLowerCase().includes(search) ||
                    String(s.nis || '').toLowerCase().includes(search)
                );
            }
            list.sort(compareStudentNames);
            return list;
        }

        function buildRekapDataset(kelas, menu, mapel, search, opts) {
            const options = opts || {};
            const tpContext = getRekapTPContext(kelas, mapel);
            const selectedTPDefs = tpContext.selectedTPDefs;
            const selectedIndices = tpContext.selectedIndices;
            const selectedFormatifTPDefs = tpContext.selectedFormatifTPDefs || [];
            const selectedFormatifIndices = tpContext.selectedFormatifIndices || [];

            const students = getFilteredRekapStudents(kelas, menu, search);
            const rows = students.map((s, idx) => {
                const base = computeStudentRekap(s, mapel, selectedIndices, selectedFormatifIndices);
                return {
                    no: idx + 1,
                    ...base,
                    rawFinalGradeNum: base.finalGradeNum,
                    convertedRawNum: null,
                    convertedGradeNum: null,
                    conversionDelta: null,
                    isConverted: false
                };
            });

            const activeCfg = (!options.skipConversion && typeof findMatchingKonversiConfig === 'function')
                ? findMatchingKonversiConfig(kelas, menu, mapel, false)
                : null;
            const metaForKkm = typeof getRekapMetaConfig === 'function' ? getRekapMetaConfig(mapel) : { kkm: NaN };
            const kkmLimit = !isNaN(metaForKkm.kkm) ? Number(metaForKkm.kkm) : null;
            let belowBeforeCount = 0;
            let belowAfterCount = 0;
            let conversionActive = false;

            if (kkmLimit !== null) {
                rows.forEach(r => {
                    if (r.rawFinalGradeNum !== null && !isNaN(r.rawFinalGradeNum) && r.rawFinalGradeNum < kkmLimit) {
                        belowBeforeCount++;
                    }
                });
            }

            if (activeCfg && activeCfg.aktif) {
                conversionActive = true;
                rows.forEach(r => {
                    const orig = r.rawFinalGradeNum;
                    if (orig === null || orig === undefined || isNaN(orig) || orig < 0 || orig > 100) return;

                    let convRaw = null;
                    let convFinal = null;
                    const saved = typeof findSavedKonversiNilaiRow === 'function'
                        ? findSavedKonversiNilaiRow(activeCfg.configKey, r.nis, mapel)
                        : null;
                    if (saved && saved.aktif && saved.nilaiAkhirKonversi !== null && saved.nilaiAsli !== null && Math.abs(saved.nilaiAsli - orig) < 0.05) {
                        convFinal = Number(saved.nilaiAkhirKonversi);
                        convRaw = saved.nilaiKonversiMentah !== null ? Number(saved.nilaiKonversiMentah) : convFinal;
                    } else {
                        const applied = applyLinearConversionSingle(orig, activeCfg);
                        if (applied) {
                            convRaw = applied.rawConv;
                            convFinal = applied.finalConv;
                        }
                    }

                    if (convFinal !== null && !isNaN(convFinal)) {
                        r.convertedRawNum = convRaw;
                        r.convertedGradeNum = convFinal;
                        r.finalGradeNum = convFinal;
                        r.conversionDelta = convFinal - orig;
                        r.isConverted = true;
                    }
                });
            }

            if (kkmLimit !== null) {
                rows.forEach(r => {
                    if (r.finalGradeNum !== null && !isNaN(r.finalGradeNum) && r.finalGradeNum < kkmLimit) {
                        belowAfterCount++;
                    }
                });
            }

            const formatifTpCount = selectedFormatifTPDefs.length || 1;
            const tpCount = selectedTPDefs.length || 1;
            const showKelasCol = (isAggregateKelasSelection(kelas) || Boolean(menu));
            const showPrestasiCol = rows.some(r => Boolean(r.prestasi && r.prestasi.trim() !== ''));

            // Hitung rata-rata kelas per kolom
            const calcColAvg = (getter) => {
                let sum = 0, cnt = 0;
                rows.forEach(r => {
                    const v = getter(r);
                    if (v !== null && v !== undefined && !isNaN(v)) {
                        sum += v;
                        cnt++;
                    }
                });
                return cnt > 0 ? (sum / cnt) : null;
            };

            const classAverages = {
                formatifTps: selectedFormatifTPDefs.map(def => calcColAvg(r => r.formatifTpScores[def.index])),
                avgF: calcColAvg(r => r.avgF),
                tps: selectedTPDefs.map(def => calcColAvg(r => r.tpScores[def.index])),
                avgM: calcColAvg(r => r.avgM),
                avgS: calcColAvg(r => r.avgS),
                rawFinalGradeNum: calcColAvg(r => r.rawFinalGradeNum),
                finalGradeNum: calcColAvg(r => r.finalGradeNum)
            };

            return {
                rows,
                formatifTpCount,
                selectedFormatifTPDefs,
                tpCount,
                selectedTPDefs,
                tpContext,
                showKelasCol,
                showPrestasiCol,
                classAverages,
                conversionActive,
                conversionConfig: activeCfg,
                belowBeforeCount,
                belowAfterCount
            };
        }

        window.openAdminKKMModal = function () {
            const role = String(window.appData.currentUser?.role || '').toLowerCase();
            if (role !== 'admin') {
                Swal.fire('Akses Terbatas', 'Pengaturan KKM hanya dapat diubah oleh Administrator.', 'warning');
                return;
            }
            const activeMapel = (document.getElementById('rekap-nilai-mapel')?.value || '').trim();
            const curDefaultKkm = getKKMForMapel('');
            const curCustom = activeMapel ? findCustomKKMEntry(activeMapel) : null;

            const htmlBody = activeMapel
                ? `
                    <div style="text-align:left; display:flex; flex-direction:column; gap:10px;">
                        <p style="font-size:12.5px; color:#64748b; margin:0;">Anda dapat memberi nilai KKM khusus untuk <b>${escapeHtml(activeMapel)}</b> yang berbeda dari mapel lain.</p>
                        <div>
                            <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px;">KKM Khusus: ${escapeHtml(activeMapel)}</label>
                            <input type="number" id="swal-kkm-mapel" class="swal2-input" style="margin:0; width:100%;" min="0" max="100" step="any" placeholder="Kosongkan agar ikut Default (${curDefaultKkm})" value="${curCustom ? curCustom.value : ''}">
                        </div>
                        <div>
                            <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px;">KKM Default (Untuk Mapel Lain)</label>
                            <input type="number" id="swal-kkm-default" class="swal2-input" style="margin:0; width:100%;" min="0" max="100" step="any" value="${curDefaultKkm}">
                        </div>
                    </div>`
                : `
                    <div style="text-align:left; display:flex; flex-direction:column; gap:10px;">
                        <p style="font-size:12.5px; color:#64748b; margin:0;">Pilih Mata Pelajaran di filter Rekap Nilai terlebih dahulu jika ingin mengatur KKM khusus per mapel, atau atur KKM Default di bawah.</p>
                        <div>
                            <label style="display:block; font-size:12px; font-weight:600; margin-bottom:4px;">KKM Default (Umum)</label>
                            <input type="number" id="swal-kkm-default" class="swal2-input" style="margin:0; width:100%;" min="0" max="100" step="any" value="${curDefaultKkm}">
                        </div>
                    </div>`;

            Swal.fire({
                title: 'Atur Nilai KKM / KKTP',
                html: htmlBody,
                showCancelButton: true,
                confirmButtonText: 'Simpan KKM',
                cancelButtonText: 'Batal',
                preConfirm: () => {
                    const defRaw = document.getElementById('swal-kkm-default')?.value ?? '';
                    const defNum = parseFloat(defRaw);
                    if (defRaw === '' || isNaN(defNum) || defNum < 0 || defNum > 100) {
                        Swal.showValidationMessage('KKM Default harus angka valid antara 0 sampai 100.');
                        return false;
                    }
                    let mapelVal = null;
                    if (activeMapel) {
                        const mRaw = String(document.getElementById('swal-kkm-mapel')?.value ?? '').trim();
                        if (mRaw !== '') {
                            const mNum = parseFloat(mRaw);
                            if (isNaN(mNum) || mNum < 0 || mNum > 100) {
                                Swal.showValidationMessage(`KKM untuk "${activeMapel}" harus angka antara 0 sampai 100.`);
                                return false;
                            }
                            mapelVal = mNum;
                        }
                    }
                    return { defNum, mapelVal };
                }
            }).then((result) => {
                if (!result.isConfirmed || !result.value) return;
                const { defNum, mapelVal } = result.value;
                const nextKkmMap = getKKMMap();
                if (activeMapel) {
                    // Hapus key lama case-insensitive sebelum menulis key kanonik
                    Object.keys(nextKkmMap).forEach(k => {
                        if (String(k || '').trim().toLowerCase() === activeMapel.toLowerCase()) delete nextKkmMap[k];
                    });
                    if (mapelVal !== null) {
                        nextKkmMap[activeMapel] = mapelVal;
                    }
                }
                const payload = {
                    'KKM': String(defNum),
                    'KKM Mapel': JSON.stringify(nextKkmMap)
                };

                const applyKkmLocally = () => {
                    window.appData.pengaturan = window.appData.pengaturan || {};
                    window.appData.pengaturan['KKM'] = payload['KKM'];
                    window.appData.pengaturan['KKM Mapel'] = payload['KKM Mapel'];
                    const settingInput = document.getElementById('setting-KKM');
                    if (settingInput) settingInput.value = payload['KKM'];
                    if (typeof window.renderSettingsKKMMapelGrid === 'function') window.renderSettingsKKMMapelGrid();
                    if (typeof updateDashboardStats === 'function') updateDashboardStats();
                    renderRekapNilaiTable();
                    if (typeof window.renderRaporTable === 'function') window.renderRaporTable();
                    const activeNKelas = document.getElementById('nilai-kelas')?.value;
                    if (activeNKelas && typeof renderNilaiStudents === 'function') renderNilaiStudents(activeNKelas);
                };

                if (typeof google !== 'undefined' && google.script) {
                    Swal.fire({ title: 'Menyimpan KKM...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                    google.script.run
                        .withSuccessHandler(res => {
                            Swal.close();
                            if (res && res.success) {
                                applyKkmLocally();
                                const infoMsg = (activeMapel && mapelVal !== null)
                                    ? `KKM ${activeMapel} diatur menjadi ${mapelVal} (Default: ${defNum}).`
                                    : `KKM Default diatur menjadi ${defNum}.`;
                                Swal.fire({ icon: 'success', title: 'Berhasil!', text: infoMsg, timer: 1600, showConfirmButton: false });
                            } else {
                                Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan KKM.', 'error');
                            }
                        })
                        .withFailureHandler(() => {
                            Swal.close();
                            Swal.fire('Error', 'Gagal menghubungi server.', 'error');
                        })
                        .simpanPengaturan(payload);
                } else {
                    applyKkmLocally();
                }
            });
        };

        window.toggleRekapBelowKkmFilter = function () {
            window.appData.rekapFilterBelowKkmOnly = !window.appData.rekapFilterBelowKkmOnly;
            window.appData.rekapNilaiPage = 1;
            renderRekapNilaiTable();
        };

        function computeRekapStats(rows, kkmVal) {
            const assessed = (rows || []).filter(r => r.finalGradeNum !== null && r.finalGradeNum !== undefined && !isNaN(r.finalGradeNum));
            const totalStudents = (rows || []).length;
            const assessedCount = assessed.length;
            const ungradedCount = totalStudents - assessedCount;

            if (assessedCount === 0) {
                return {
                    totalStudents,
                    assessedCount: 0,
                    ungradedCount,
                    highestVal: null,
                    highestNames: [],
                    lowestVal: null,
                    lowestNames: [],
                    belowKkmCount: 0,
                    aboveKkmCount: 0,
                    belowPct: 0,
                    abovePct: 0
                };
            }

            let highestVal = -Infinity;
            let lowestVal = Infinity;
            assessed.forEach(r => {
                if (r.finalGradeNum > highestVal) highestVal = r.finalGradeNum;
                if (r.finalGradeNum < lowestVal) lowestVal = r.finalGradeNum;
            });

            const eps = 0.001;
            const highestNames = assessed.filter(r => Math.abs(r.finalGradeNum - highestVal) < eps).map(r => r.nama);
            const lowestNames = assessed.filter(r => Math.abs(r.finalGradeNum - lowestVal) < eps).map(r => r.nama);

            let belowKkmCount = 0;
            let aboveKkmCount = 0;
            if (kkmVal !== null && !isNaN(kkmVal)) {
                assessed.forEach(r => {
                    if (r.finalGradeNum < kkmVal) belowKkmCount++;
                    else aboveKkmCount++;
                });
            } else {
                aboveKkmCount = assessedCount;
            }

            return {
                totalStudents,
                assessedCount,
                ungradedCount,
                highestVal,
                highestNames,
                lowestVal,
                lowestNames,
                belowKkmCount,
                aboveKkmCount,
                belowPct: Math.round((belowKkmCount / assessedCount) * 100),
                abovePct: Math.round((aboveKkmCount / assessedCount) * 100)
            };
        }

        function formatStatNamesSummary(names) {
            if (!Array.isArray(names) || names.length === 0) return '-';
            if (names.length === 1) return names[0];
            if (names.length === 2) return `${names[0]}, ${names[1]}`;
            return `${names[0]} (+${names.length - 1} lainnya)`;
        }

        function renderRekapStatsSummary(stats, kkmVal, metaInfo) {
            const container = document.getElementById('rekap-stats-summary');
            if (!container) return;

            if (!stats || stats.totalStudents === 0) {
                container.style.display = 'none';
                container.innerHTML = '';
                return;
            }

            const isAdmin = String(window.appData.currentUser?.role || '').toLowerCase() === 'admin';
            const kkmText = (kkmVal !== null && !isNaN(kkmVal)) ? formatScoreDisplay(kkmVal) : '-';
            const kkmScopeBadge = metaInfo && metaInfo.hasCustomKkm
                ? `<span style="font-size:10.5px; color:var(--primary-color); font-weight:600;">(Khusus ${escapeHtml(metaInfo.mapel || 'Mapel')})</span>`
                : `<span style="font-size:10.5px; color:var(--text-muted);">(Default)</span>`;
            const highText = stats.highestVal !== null ? formatScoreDisplay(stats.highestVal) : '-';
            const lowText = stats.lowestVal !== null ? formatScoreDisplay(stats.lowestVal) : '-';
            const highNames = escapeHtml(formatStatNamesSummary(stats.highestNames));
            const lowNames = escapeHtml(formatStatNamesSummary(stats.lowestNames));
            const highTitle = escapeHtml((stats.highestNames || []).join(', '));
            const lowTitle = escapeHtml((stats.lowestNames || []).join(', '));
            const filterActive = Boolean(window.appData.rekapFilterBelowKkmOnly);

            container.style.display = 'grid';
            container.innerHTML = `
                <div class="rekap-stat-card">
                    <div class="rekap-stat-label">
                        <span>🎯 KKM Berlaku</span>
                        ${isAdmin ? `<button type="button" class="rekap-kkm-action-btn" onclick="openAdminKKMModal()">Ubah</button>` : ''}
                    </div>
                    <div class="rekap-stat-value">${kkmText} ${kkmScopeBadge}</div>
                    <div class="rekap-stat-sub">Dinilai: ${stats.assessedCount} / ${stats.totalStudents} santri</div>
                </div>
                <div class="rekap-stat-card stat-top" title="${highTitle}">
                    <div class="rekap-stat-label"><span>🏆 Nilai Tertinggi</span></div>
                    <div class="rekap-stat-value" style="color: #0284c7;">${highText}</div>
                    <div class="rekap-stat-sub">${highNames}</div>
                </div>
                <div class="rekap-stat-card" title="${lowTitle}">
                    <div class="rekap-stat-label"><span>📉 Nilai Terendah</span></div>
                    <div class="rekap-stat-value">${lowText}</div>
                    <div class="rekap-stat-sub">${lowNames}</div>
                </div>
                <div class="rekap-stat-card stat-danger">
                    <div class="rekap-stat-label">
                        <span>⚠️ Di Bawah KKM (&lt; ${kkmText})</span>
                        ${stats.belowKkmCount > 0 ? `<button type="button" class="rekap-kkm-action-btn ${filterActive ? 'active' : ''}" onclick="toggleRekapBelowKkmFilter()">${filterActive ? 'Tampilkan Semua' : 'Lihat'}</button>` : ''}
                    </div>
                    <div class="rekap-stat-value" style="color: #ef4444;">${stats.belowKkmCount} Orang</div>
                    <div class="rekap-stat-sub">${stats.assessedCount > 0 ? `${stats.belowPct}% dari santri dinilai` : 'Belum ada nilai akhir'}${metaInfo && metaInfo.conversionActive ? ` • Sblm Konversi: ${metaInfo.belowBeforeCount}` : ''}</div>
                </div>
                <div class="rekap-stat-card stat-success">
                    <div class="rekap-stat-label"><span>✅ Di Atas / Tuntas (≥ ${kkmText})</span></div>
                    <div class="rekap-stat-value" style="color: #10b981;">${stats.aboveKkmCount} Orang</div>
                    <div class="rekap-stat-sub">${stats.assessedCount > 0 ? `${stats.abovePct}% tuntas` : 'Belum ada nilai akhir'}${stats.ungradedCount > 0 ? ` • ${stats.ungradedCount} belum dinilai` : ''}</div>
                </div>
            `;
        }

        function renderRekapNilaiTable() {
            const thead = document.getElementById('rekap-nilai-thead');
            const tbody = document.getElementById('rekap-nilai-tbody');
            const tfoot = document.getElementById('rekap-nilai-tfoot');
            const kopPreview = document.getElementById('rekap-nilai-kop-preview');
            if (!tbody) return;

            const kelas = document.getElementById('rekap-nilai-kelas')?.value;
            const menu = document.getElementById('rekap-nilai-menu')?.value || '';
            const mapel = document.getElementById('rekap-nilai-mapel')?.value;
            const search = document.getElementById('rekap-nilai-search')?.value.toLowerCase().trim();

            updateLabelBobot();
            const meta = getRekapMetaConfig(mapel);

            if (!kelas || !mapel) {
                if (typeof updateRekapKonversiBar === 'function') updateRekapKonversiBar(kelas, menu, mapel, meta.kkm, null);
                if (kopPreview) kopPreview.style.display = 'none';
                renderRekapTPControls(null);
                renderRekapStatsSummary(null, meta.kkm);
                if (tfoot) tfoot.innerHTML = '';
                tbody.innerHTML = '<tr><td colspan="12" style="text-align:center; padding:32px; color:var(--text-muted);">Silakan pilih Kelas dan Mata Pelajaran terlebih dahulu.</td></tr>';
                window.appData.currentRekapNilai = [];
                window.appData.currentRekapExport = null;
                if (document.getElementById('rekap-nilai-info')) {
                    document.getElementById('rekap-nilai-info').innerText = 'Menampilkan 0-0 dari 0 data';
                    document.getElementById('rekap-nilai-pages').innerText = 'Halaman 1 dari 1';
                    document.getElementById('rekap-nilai-prev').disabled = true;
                    document.getElementById('rekap-nilai-next').disabled = true;
                }
                return;
            }

            if (kopPreview) {
                kopPreview.style.display = 'block';
                const alamatFull = [meta.alamatSekolah, meta.telpSekolah ? `Telp: ${meta.telpSekolah}` : ''].filter(Boolean).join(' • ');
                const kelasLabel = menu ? `${kelas} (Menu ${menu})` : kelas;
                document.getElementById('rekap-kop-instansi').textContent = meta.kopInstansi;
                document.getElementById('rekap-kop-instansi').style.display = meta.kopInstansi ? 'block' : 'none';
                document.getElementById('rekap-kop-sekolah').textContent = meta.namaSekolah;
                document.getElementById('rekap-kop-alamat').textContent = alamatFull;
                document.getElementById('rekap-meta-mapel').textContent = `: ${mapel}`;
                document.getElementById('rekap-meta-kelas').textContent = `: ${kelasLabel}`;
                document.getElementById('rekap-meta-kkm').textContent = `: ${isNaN(meta.kkm) ? '-' : meta.kkm}`;
                document.getElementById('rekap-meta-semester').textContent = `: ${meta.semester}`;
                document.getElementById('rekap-meta-tahun').textContent = `: ${meta.tahunPelajaran}`;
                document.getElementById('rekap-meta-bobot').textContent = `: Formatif ${meta.bobot.f}% • Sumatif ${meta.bobot.m}% • ${meta.labelPSAS} ${meta.bobot.s}%`;
            }

            const dataset = buildRekapDataset(kelas, menu, mapel, search);
            const { rows, formatifTpCount, selectedFormatifTPDefs, tpCount, selectedTPDefs, tpContext, showKelasCol, showPrestasiCol, classAverages, conversionActive, conversionConfig, belowBeforeCount } = dataset;
            renderRekapTPControls(tpContext);

            const kkmVal = isNaN(meta.kkm) ? null : meta.kkm;
            if (typeof updateRekapKonversiBar === 'function') updateRekapKonversiBar(kelas, menu, mapel, kkmVal, dataset);
            const rekapStats = computeRekapStats(rows, kkmVal);
            dataset.stats = rekapStats;
            renderRekapStatsSummary(rekapStats, kkmVal, { mapel, hasCustomKkm: meta.hasCustomKkm, conversionActive, belowBeforeCount });

            const displayRows = (window.appData.rekapFilterBelowKkmOnly && kkmVal !== null)
                ? rows.filter(r => r.finalGradeNum !== null && r.finalGradeNum < kkmVal)
                : rows;

            const renderTpHeaderCell = (def) => {
                const tip = def.desc
                    ? `${def.atp ? '[' + def.atp.kode + '] ' : ''}${def.desc}`
                    : def.label;
                const subKode = def.atp ? `<div style="font-size:10px; font-weight:500; color:var(--text-muted);">${escapeHtml(def.atp.kode)}</div>` : '';
                return `<th class="rekap-col-tp" title="${escapeHtml(tip)}">${escapeHtml(def.label)}${subKode}</th>`;
            };

            if (thead) {
                const formatifTpHeaders = selectedFormatifTPDefs.map(renderTpHeaderCell).join('');
                const tpHeaders = selectedTPDefs.map(renderTpHeaderCell).join('');
                thead.innerHTML = `
                    <tr>
                        <th rowspan="2" style="width: 48px;">No.</th>
                        <th rowspan="2">${escapeHtml(meta.labelNama)}</th>
                        ${showKelasCol ? '<th rowspan="2">Kelas</th>' : ''}
                        <th rowspan="2">NIS</th>
                        ${showPrestasiCol ? '<th rowspan="2">Prestasi</th>' : ''}
                        <th colspan="${formatifTpCount}">Nilai Formatif</th>
                        <th rowspan="2">Rata-rata<br>Formatif <span style="font-size: 11px; font-weight: 400; color: var(--text-muted);">(${meta.bobot.f}%)</span></th>
                        <th colspan="${tpCount}">Nilai Sumatif</th>
                        <th rowspan="2">Rata-rata<br>Sumatif <span style="font-size: 11px; font-weight: 400; color: var(--text-muted);">(${meta.bobot.m}%)</span></th>
                        <th rowspan="2">${escapeHtml(meta.labelPSAS)}<br><span style="font-size: 11px; font-weight: 400; color: var(--text-muted);">(${meta.bobot.s}%)</span></th>
                        ${conversionActive ? '<th rowspan="2">Nilai<br>Asli</th><th rowspan="2" style="color: #10b981;">Nilai Akhir<br><span style="font-size:10.5px; font-weight:500;">(Konversi ON)</span></th>' : '<th rowspan="2" style="color: var(--primary-color);">Nilai<br>Akhir</th>'}
                        <th rowspan="2">Deskripsi Capaian<br>Tertinggi</th>
                        <th rowspan="2">Deskripsi Capaian<br>Terendah</th>
                    </tr>
                    <tr>${formatifTpHeaders}${tpHeaders}</tr>
                `;
            }

            const totalCols = (conversionActive ? 10 : 9) + formatifTpCount + tpCount + (showKelasCol ? 1 : 0) + (showPrestasiCol ? 1 : 0);

            if (displayRows.length === 0) {
                if (tfoot) tfoot.innerHTML = '';
                const emptyMsg = (rows.length > 0 && window.appData.rekapFilterBelowKkmOnly)
                    ? `Tidak ada santri dengan nilai di bawah KKM (${kkmVal}). <button type="button" class="btn-secondary" style="margin-left:8px; padding:4px 10px; font-size:12px;" onclick="toggleRekapBelowKkmFilter()">Tampilkan Semua Santri</button>`
                    : 'Tidak ada data siswa ditemukan.';
                tbody.innerHTML = `<tr><td colspan="${totalCols}" style="text-align:center; padding:32px; color:var(--text-muted);">${emptyMsg}</td></tr>`;
                if (rows.length === 0) {
                    window.appData.currentRekapNilai = [];
                    window.appData.currentRekapExport = null;
                }
                if (document.getElementById('rekap-nilai-info')) {
                    document.getElementById('rekap-nilai-info').innerText = 'Menampilkan 0-0 dari 0 data';
                    document.getElementById('rekap-nilai-pages').innerText = 'Halaman 1 dari 1';
                    document.getElementById('rekap-nilai-prev').disabled = true;
                    document.getElementById('rekap-nilai-next').disabled = true;
                }
                return;
            }

            const totalSiswa = displayRows.length;
            const totalPages = Math.ceil(totalSiswa / window.appData.rekapNilaiPerPage) || 1;
            if (window.appData.rekapNilaiPage > totalPages) window.appData.rekapNilaiPage = totalPages;
            if (window.appData.rekapNilaiPage < 1) window.appData.rekapNilaiPage = 1;

            const startIndex = (window.appData.rekapNilaiPage - 1) * window.appData.rekapNilaiPerPage;
            const endIndex = startIndex + window.appData.rekapNilaiPerPage;

            window.appData.currentRekapNilai = rows.map(r => {
                const flat = {
                    'No': r.no,
                    [meta.labelNama]: r.nama
                };
                if (showKelasCol) flat['Kelas'] = r.kelas;
                flat['NIS'] = r.nis;
                if (showPrestasiCol) flat['Prestasi'] = r.prestasi || '-';
                selectedFormatifTPDefs.forEach(def => {
                    flat[`Formatif ${def.label}`] = formatScoreDisplay(r.formatifTpScores[def.index]);
                });
                flat[`Rata-rata Formatif (${meta.bobot.f}%)`] = formatScoreDisplay(r.avgF);
                selectedTPDefs.forEach(def => {
                    flat[`Sumatif ${def.label}`] = formatScoreDisplay(r.tpScores[def.index]);
                });
                flat['Rata-rata Sumatif'] = formatScoreDisplay(r.avgM);
                flat[meta.labelPSAS] = formatScoreDisplay(r.avgS);
                if (conversionActive) {
                    flat['Nilai Asli'] = formatScoreDisplay(r.rawFinalGradeNum);
                    flat['Nilai Akhir (Konversi)'] = formatScoreDisplay(r.finalGradeNum, conversionConfig ? conversionConfig.pembulatan : 0);
                } else {
                    flat['Nilai Akhir'] = formatScoreDisplay(r.finalGradeNum);
                }
                flat['Status KKM'] = (kkmVal !== null && r.finalGradeNum !== null)
                    ? (r.finalGradeNum < kkmVal ? 'Di Bawah KKM' : 'Tuntas')
                    : '-';
                flat['Deskripsi Capaian Tertinggi'] = r.descTinggi;
                flat['Deskripsi Capaian Terendah'] = r.descRendah;
                return flat;
            });

            window.appData.currentRekapExport = {
                kelas,
                menu,
                mapel,
                search,
                meta,
                dataset
            };

            let html = '';

            displayRows.slice(startIndex, endIndex).forEach(r => {
                const formatifTpCells = selectedFormatifTPDefs.map(def => {
                    const v = r.formatifTpScores[def.index];
                    const cls = (kkmVal !== null && v !== null && v < kkmVal) ? 'rekap-col-tp rekap-below-kkm' : 'rekap-col-tp';
                    return `<td class="${cls}">${formatScoreDisplay(v)}</td>`;
                }).join('');

                const tpCells = selectedTPDefs.map(def => {
                    const v = r.tpScores[def.index];
                    const cls = (kkmVal !== null && v !== null && v < kkmVal) ? 'rekap-col-tp rekap-below-kkm' : 'rekap-col-tp';
                    return `<td class="${cls}">${formatScoreDisplay(v)}</td>`;
                }).join('');

                const belowKkmF = (kkmVal !== null && r.avgF !== null && r.avgF < kkmVal);
                const belowKkmM = (kkmVal !== null && r.avgM !== null && r.avgM < kkmVal);
                const belowKkmS = (kkmVal !== null && r.avgS !== null && r.avgS < kkmVal);
                const belowKkmFinal = (kkmVal !== null && r.finalGradeNum !== null && r.finalGradeNum < kkmVal);
                const finalClass = belowKkmFinal ? 'rekap-col-score rekap-below-kkm' : 'rekap-col-score';
                const finalStyle = belowKkmFinal ? '' : 'color: var(--primary-color);';
                const rowClass = belowKkmFinal ? 'rekap-row-below-kkm' : '';
                const belowBadge = belowKkmFinal ? `<div><span class="badge-below-kkm">⚠ Di Bawah KKM</span></div>` : '';
                const roundDig = conversionConfig ? conversionConfig.pembulatan : 0;
                const belowRawKkm = (kkmVal !== null && r.rawFinalGradeNum !== null && r.rawFinalGradeNum < kkmVal);
                const deltaStr = (conversionActive && r.conversionDelta !== null && !isNaN(r.conversionDelta))
                    ? `<div style="font-size:10px; font-weight:600; color:${r.conversionDelta > 0 ? '#10b981' : (r.conversionDelta < 0 ? '#f59e0b' : 'var(--text-muted)')};">${r.conversionDelta >= 0 ? '+' : ''}${r.conversionDelta.toFixed(roundDig > 0 ? roundDig : 1)}</div>`
                    : '';
                const finalCellsHtml = conversionActive
                    ? `<td class="rekap-col-score ${belowRawKkm ? 'rekap-below-kkm' : ''}">${r.rawFinalGradeNum !== null ? formatScoreDisplay(r.rawFinalGradeNum) : '-'}</td>
                       <td class="${finalClass} rekap-col-konv" style="${belowKkmFinal ? '' : 'color: #10b981;'}">${r.finalGradeNum !== null ? formatScoreDisplay(r.finalGradeNum, roundDig) : '0'}${deltaStr}</td>`
                    : `<td class="${finalClass}" style="${finalStyle}">${r.finalGradeNum !== null ? formatScoreDisplay(r.finalGradeNum) : '0'}</td>`;

                html += `
                <tr class="${rowClass}">
                    <td style="text-align:center;">${r.no}</td>
                    <td class="rekap-col-nama">${escapeHtml(r.nama)}${belowBadge}</td>
                    ${showKelasCol ? `<td style="text-align:center; white-space:nowrap;">${escapeHtml(r.kelas)}</td>` : ''}
                    <td style="text-align:center;">${escapeHtml(r.nis || '-')}</td>
                    ${showPrestasiCol ? `<td class="rekap-col-prestasi">${escapeHtml(r.prestasi || '-')}</td>` : ''}
                    ${formatifTpCells}
                    <td class="rekap-col-score ${belowKkmF ? 'rekap-below-kkm' : ''}">${formatScoreDisplay(r.avgF)}</td>
                    ${tpCells}
                    <td class="rekap-col-score ${belowKkmM ? 'rekap-below-kkm' : ''}">${formatScoreDisplay(r.avgM)}</td>
                    <td class="rekap-col-score ${belowKkmS ? 'rekap-below-kkm' : ''}">${formatScoreDisplay(r.avgS)}</td>
                    ${finalCellsHtml}
                    <td class="rekap-col-desc">${escapeHtml(r.descTinggi || '-')}</td>
                    <td class="rekap-col-desc">${escapeHtml(r.descRendah || '-')}</td>
                </tr>`;
            });

            tbody.innerHTML = html;

            if (tfoot) {
                const labelColSpan = 3 + (showKelasCol ? 1 : 0) + (showPrestasiCol ? 1 : 0);
                const formatifTpAvgCells = (classAverages.formatifTps || []).map(v => `<td class="rekap-col-tp">${formatScoreDisplay(v)}</td>`).join('');
                const tpAvgCells = classAverages.tps.map(v => `<td class="rekap-col-tp">${formatScoreDisplay(v)}</td>`).join('');
                tfoot.innerHTML = `
                    <tr>
                        <td colspan="${labelColSpan}" style="text-align: center; letter-spacing: 0.3px;">NILAI RATA-RATA KELAS</td>
                        ${formatifTpAvgCells}
                        <td class="rekap-col-score">${formatScoreDisplay(classAverages.avgF)}</td>
                        ${tpAvgCells}
                        <td class="rekap-col-score">${formatScoreDisplay(classAverages.avgM)}</td>
                        <td class="rekap-col-score">${formatScoreDisplay(classAverages.avgS)}</td>
                        ${conversionActive ? `<td class="rekap-col-score">${formatScoreDisplay(classAverages.rawFinalGradeNum)}</td><td class="rekap-col-score" style="color: #10b981;">${formatScoreDisplay(classAverages.finalGradeNum, conversionConfig ? conversionConfig.pembulatan : 0)}</td>` : `<td class="rekap-col-score" style="color: var(--primary-color);">${formatScoreDisplay(classAverages.finalGradeNum)}</td>`}
                        <td colspan="2"></td>
                    </tr>
                `;
            }

            if (document.getElementById('rekap-nilai-info')) {
                document.getElementById('rekap-nilai-info').innerText = `Menampilkan ${startIndex + 1}-${Math.min(endIndex, totalSiswa)} dari ${totalSiswa} data`;
                document.getElementById('rekap-nilai-pages').innerText = `Halaman ${window.appData.rekapNilaiPage} dari ${totalPages}`;
                document.getElementById('rekap-nilai-prev').disabled = window.appData.rekapNilaiPage === 1;
                document.getElementById('rekap-nilai-next').disabled = window.appData.rekapNilaiPage === totalPages;
            }
        }

        document.getElementById('rekap-nilai-kelas')?.addEventListener('change', () => {
            window.appData.rekapNilaiPage = 1;
            renderRekapNilaiTable();
            if (typeof window.refreshNilaiSilently === 'function') window.refreshNilaiSilently({ includeNarasi: true });
        });
        document.getElementById('rekap-nilai-menu')?.addEventListener('change', () => { window.appData.rekapNilaiPage = 1; renderRekapNilaiTable(); });
        document.getElementById('rekap-nilai-mapel')?.addEventListener('change', () => {
            window.appData.rekapNilaiPage = 1;
            renderRekapNilaiTable();
            if (typeof window.refreshNilaiSilently === 'function') window.refreshNilaiSilently({ includeNarasi: true });
        });
        document.getElementById('rekap-nilai-search')?.addEventListener('input', () => { window.appData.rekapNilaiPage = 1; renderRekapNilaiTable(); });

        document.getElementById('rekap-nilai-prev')?.addEventListener('click', () => {
            if (window.appData.rekapNilaiPage > 1) {
                window.appData.rekapNilaiPage--;
                renderRekapNilaiTable();
            }
        });
        document.getElementById('rekap-nilai-next')?.addEventListener('click', () => {
            window.appData.rekapNilaiPage++;
            renderRekapNilaiTable();
        });

        const btnTampilkanRapor = document.getElementById('btn-tampilkan-rapor');
        if (btnTampilkanRapor) {
            btnTampilkanRapor.addEventListener('click', () => {
                const kelas = document.getElementById('rapor-kelas')?.value;
                const mapel = document.getElementById('rapor-mapel')?.value;

                if (!kelas || !mapel) {
                    Swal.fire('Peringatan', 'Pilih Kelas dan Mata Pelajaran terlebih dahulu.', 'warning');
                    return;
                }

                window.renderRaporTable();

                if (!window.appData.nilaiData || window.appData.nilaiData.length === 0) {
                    Swal.fire('Info', 'Data nilai lokal kosong. Jika nilai akhir 0, pastikan Anda sudah menarik data di menu "Buku Nilai" atau "Rekap Nilai" terlebih dahulu.', 'info');
                } else {
                    Swal.fire({
                        title: 'Berhasil',
                        text: 'Data Rapor berhasil ditampilkan dari rekap nilai.',
                        icon: 'success',
                        timer: 1500,
                        showConfirmButton: false
                    });
                }
            });
        }

        const btnTampilkanRekapNilai = document.getElementById('btn-tampilkan-rekap-nilai');
        if (btnTampilkanRekapNilai) {
            btnTampilkanRekapNilai.addEventListener('click', () => {
                const kelas = document.getElementById('rekap-nilai-kelas')?.value;
                const mapel = document.getElementById('rekap-nilai-mapel')?.value;

                if (!kelas || !mapel) {
                    Swal.fire('Peringatan', 'Pilih Kelas dan Mata Pelajaran terlebih dahulu sebelum menampilkan nilai.', 'warning');
                    return;
                }

                // Tampilkan langsung data cache lokal yang sudah ada sambil sinkronisasi ulang dari spreadsheet
                renderRekapNilaiTable();

                if (typeof google !== 'undefined' && google.script) {
                    const origHTML = btnTampilkanRekapNilai.innerHTML;
                    btnTampilkanRekapNilai.disabled = true;
                    btnTampilkanRekapNilai.textContent = 'Menyinkronkan...';

                    window.refreshNilaiSilently({
                        force: true,
                        includeNarasi: true,
                        onDone: (ok) => {
                            btnTampilkanRekapNilai.disabled = false;
                            btnTampilkanRekapNilai.innerHTML = origHTML;
                            renderRekapNilaiTable();
                            if (!ok) {
                                Swal.fire('Gagal', 'Gagal menarik data terbaru dari server.', 'error');
                            } else if ((window.appData.nilaiData || []).length > 0) {
                                Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Rekap nilai disinkronkan!', timer: 1400, showConfirmButton: false });
                            } else {
                                Swal.fire('Data Kosong', 'Data nilai di spreadsheet masih kosong. Silakan isi nilai lewat halaman Buku Nilai terlebih dahulu.', 'warning');
                            }
                        }
                    });
                } else {
                    renderRekapNilaiTable();
                    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Simulasi data lokal diperbarui.', timer: 1400, showConfirmButton: false });
                }
            });
        }

        function excelColLetter(colIdx1Based) {
            let temp = '';
            let n = colIdx1Based;
            while (n > 0) {
                const rem = (n - 1) % 26;
                temp = String.fromCharCode(65 + rem) + temp;
                n = Math.floor((n - 1) / 26);
            }
            return temp;
        }

        function sanitizeSheetName(name) {
            return String(name || 'Rekap').replace(/[\\/*?:[\]]/g, '-').slice(0, 31) || 'Rekap';
        }

        function writeRekapSheetExcelJS(workbook, sheetTitle, sheetKelasLabel, mapel, meta, dataset) {
            const { rows, tpCount, showKelasCol, showPrestasiCol } = dataset;
            const convOn = Boolean(dataset.conversionActive && dataset.conversionConfig);
            const convCfg = dataset.conversionConfig || null;
            const selectedFormatifTPDefs = Array.isArray(dataset.selectedFormatifTPDefs) && dataset.selectedFormatifTPDefs.length > 0
                ? dataset.selectedFormatifTPDefs
                : [{ index: 0, label: 'TP 1', desc: '', atp: null }];
            const formatifTpCount = selectedFormatifTPDefs.length;
            const ws = workbook.addWorksheet(sanitizeSheetName(sheetTitle));

            const thinBorder = {
                top: { style: 'thin', color: { argb: 'FF475569' } },
                left: { style: 'thin', color: { argb: 'FF475569' } },
                bottom: { style: 'thin', color: { argb: 'FF475569' } },
                right: { style: 'thin', color: { argb: 'FF475569' } }
            };
            const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
            const footerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDF2F7' } };

            // Indeks kolom (1-based)
            let c = 1;
            const colNo = c++;
            const colNama = c++;
            const colKelas = showKelasCol ? c++ : null;
            const colNis = c++;
            const colPrestasi = showPrestasiCol ? c++ : null;
            const colFormatifTpStart = c;
            const colFormatifTpEnd = c + formatifTpCount - 1;
            c += formatifTpCount;
            const colAvgFormatif = c++;
            const colTpStart = c;
            const colTpEnd = c + tpCount - 1;
            c += tpCount;
            const colAvgSumatif = c++;
            const colPSAS = c++;
            const colNilaiAsli = convOn ? c++ : null;
            const colNilaiAkhir = c++;
            const colDescTinggi = c++;
            const colDescRendah = c++;
            const totalCols = c - 1;

            // Lebar kolom rapi
            const widths = [];
            widths[colNo - 1] = 6;
            widths[colNama - 1] = 30;
            if (colKelas) widths[colKelas - 1] = 10;
            widths[colNis - 1] = 14;
            if (colPrestasi) widths[colPrestasi - 1] = 24;
            for (let j = colFormatifTpStart; j <= colFormatifTpEnd; j++) widths[j - 1] = 8;
            widths[colAvgFormatif - 1] = 14;
            for (let j = colTpStart; j <= colTpEnd; j++) widths[j - 1] = 8;
            widths[colAvgSumatif - 1] = 14;
            widths[colPSAS - 1] = 12;
            if (colNilaiAsli) widths[colNilaiAsli - 1] = 13;
            widths[colNilaiAkhir - 1] = convOn ? 16 : 13;
            widths[colDescTinggi - 1] = 42;
            widths[colDescRendah - 1] = 42;
            widths.forEach((w, idx) => { ws.getColumn(idx + 1).width = w; });

            // Baris 1: Kop Sekolah
            const kopLines = [];
            if (meta.kopInstansi) kopLines.push(meta.kopInstansi);
            if (meta.namaSekolah) kopLines.push(meta.namaSekolah);
            const alamatTelp = [meta.alamatSekolah, meta.telpSekolah ? `Telp: ${meta.telpSekolah}` : ''].filter(Boolean).join(' ');
            if (alamatTelp) kopLines.push(alamatTelp);

            ws.mergeCells(1, 1, 1, totalCols);
            const kopCell = ws.getCell(1, 1);
            kopCell.value = kopLines.join('\n') || 'REKAPITULASI NILAI';
            kopCell.font = { name: 'Calibri', size: 11, bold: true };
            kopCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
            ws.getRow(1).height = Math.max(42, kopLines.length * 16);

            // Baris 3: Judul Laporan
            ws.mergeCells(3, 1, 3, totalCols);
            const titleCell = ws.getCell(3, 1);
            titleCell.value = 'REKAPITULASI NILAI SUMATIF AKHIR SEMESTER';
            titleCell.font = { name: 'Calibri', size: 13, bold: true };
            titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
            ws.getRow(3).height = 22;

            // Baris 4-6: Metadata Kiri & Kanan
            const rightLabelCol = Math.max(colAvgSumatif, totalCols - 2);
            const rightValCol = rightLabelCol + 1;

            ws.getCell(4, 1).value = 'Mata Pelajaran';
            ws.getCell(4, 2).value = `: ${mapel}`;
            ws.getCell(5, 1).value = 'Kelas';
            ws.getCell(5, 2).value = `: ${sheetKelasLabel}`;
            ws.getCell(6, 1).value = 'KKM';
            ws.getCell(6, 2).value = `: ${isNaN(meta.kkm) ? '-' : meta.kkm}`;

            ws.getCell(4, rightLabelCol).value = 'Semester';
            ws.getCell(4, rightValCol).value = `: ${meta.semester}`;
            ws.getCell(5, rightLabelCol).value = 'Tahun Pelajaran';
            ws.getCell(5, rightValCol).value = `: ${meta.tahunPelajaran}`;
            ws.getCell(6, rightLabelCol).value = 'Bobot Nilai';
            ws.getCell(6, rightValCol).value = `: Formatif ${meta.bobot.f}% | Sumatif ${meta.bobot.m}% | ${meta.labelPSAS} ${meta.bobot.s}%`;

            [4, 5, 6].forEach(r => {
                ws.getCell(r, 1).font = { name: 'Calibri', size: 10, bold: true };
                ws.getCell(r, 2).font = { name: 'Calibri', size: 10, bold: true };
                ws.getCell(r, rightLabelCol).font = { name: 'Calibri', size: 10, bold: true };
                ws.getCell(r, rightValCol).font = { name: 'Calibri', size: 10 };
            });

            // Baris 8-9: Header 2 Baris
            const mergeAndStyleHeader = (r1, c1, r2, c2, text) => {
                if (r1 !== r2 || c1 !== c2) {
                    ws.mergeCells(r1, c1, r2, c2);
                }
                const cell = ws.getCell(r1, c1);
                cell.value = text;
                for (let rr = r1; rr <= r2; rr++) {
                    for (let cc = c1; cc <= c2; cc++) {
                        const target = ws.getCell(rr, cc);
                        target.font = { name: 'Calibri', size: 10, bold: true };
                        target.fill = headerFill;
                        target.border = thinBorder;
                        target.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
                    }
                }
            };

            mergeAndStyleHeader(8, colNo, 9, colNo, 'No.');
            mergeAndStyleHeader(8, colNama, 9, colNama, meta.labelNama);
            if (colKelas) mergeAndStyleHeader(8, colKelas, 9, colKelas, 'Kelas');
            mergeAndStyleHeader(8, colNis, 9, colNis, 'NIS');
            if (colPrestasi) mergeAndStyleHeader(8, colPrestasi, 9, colPrestasi, 'Prestasi Santri');
            mergeAndStyleHeader(8, colFormatifTpStart, 8, colFormatifTpEnd, 'Nilai Formatif');
            for (let j = 0; j < selectedFormatifTPDefs.length; j++) {
                const def = selectedFormatifTPDefs[j];
                const hdr = def.atp && def.atp.kode ? `${def.label}\n(${def.atp.kode})` : def.label;
                mergeAndStyleHeader(9, colFormatifTpStart + j, 9, colFormatifTpStart + j, hdr);
            }
            mergeAndStyleHeader(8, colAvgFormatif, 9, colAvgFormatif, `Rata-rata\nFormatif (${meta.bobot.f}%)`);
            mergeAndStyleHeader(8, colTpStart, 8, colTpEnd, 'Nilai Sumatif');
            const selectedTPDefs = Array.isArray(dataset.selectedTPDefs)
                ? dataset.selectedTPDefs
                : Array.from({ length: tpCount }, (_, j) => ({ index: j, label: `TP ${j + 1}`, desc: '', atp: null }));
            for (let j = 0; j < selectedTPDefs.length; j++) {
                const def = selectedTPDefs[j];
                const hdr = def.atp && def.atp.kode ? `${def.label}\n(${def.atp.kode})` : def.label;
                mergeAndStyleHeader(9, colTpStart + j, 9, colTpStart + j, hdr);
            }
            mergeAndStyleHeader(8, colAvgSumatif, 9, colAvgSumatif, `Rata-rata\nSumatif (${meta.bobot.m}%)`);
            mergeAndStyleHeader(8, colPSAS, 9, colPSAS, `${meta.labelPSAS}\n(${meta.bobot.s}%)`);
            if (colNilaiAsli) mergeAndStyleHeader(8, colNilaiAsli, 9, colNilaiAsli, 'Nilai Asli');
            mergeAndStyleHeader(8, colNilaiAkhir, 9, colNilaiAkhir, convOn ? 'Nilai Akhir\n(Konversi)' : 'Nilai Akhir');
            mergeAndStyleHeader(8, colDescTinggi, 9, colDescTinggi, 'Deskripsi Capaian Tertinggi');
            mergeAndStyleHeader(8, colDescRendah, 9, colDescRendah, 'Deskripsi Capaian Terendah');
            ws.getRow(8).height = 24;
            ws.getRow(9).height = 20;

            const fTpStartL = excelColLetter(colFormatifTpStart);
            const fTpEndL = excelColLetter(colFormatifTpEnd);
            const tpStartL = excelColLetter(colTpStart);
            const tpEndL = excelColLetter(colTpEnd);
            const fL = excelColLetter(colAvgFormatif);
            const avgML = excelColLetter(colAvgSumatif);
            const psasL = excelColLetter(colPSAS);

            const bF = meta.bobot.f / 100;
            const bM = meta.bobot.m / 100;
            const bS = meta.bobot.s / 100;
            const kkmVal = isNaN(meta.kkm) ? null : meta.kkm;

            const startDataRow = 10;
            rows.forEach((r, idx) => {
                const rowNum = startDataRow + idx;
                const row = ws.getRow(rowNum);

                row.getCell(colNo).value = r.no;
                row.getCell(colNama).value = r.nama;
                if (colKelas) row.getCell(colKelas).value = r.kelas;
                row.getCell(colNis).value = r.nis ? String(r.nis) : '';
                if (colPrestasi) row.getCell(colPrestasi).value = r.prestasi || '';

                for (let j = 0; j < selectedFormatifTPDefs.length; j++) {
                    const fTpVal = r.formatifTpScores ? r.formatifTpScores[selectedFormatifTPDefs[j].index] : null;
                    row.getCell(colFormatifTpStart + j).value = fTpVal !== null && fTpVal !== undefined ? Number(fTpVal) : null;
                }

                // Rumus Rata-rata Formatif
                const avgFFormula = `IF(COUNT(${fTpStartL}${rowNum}:${fTpEndL}${rowNum})>0,AVERAGE(${fTpStartL}${rowNum}:${fTpEndL}${rowNum}),"")`;
                row.getCell(colAvgFormatif).value = {
                    formula: avgFFormula,
                    result: r.avgF !== null ? Number(r.avgF.toFixed(2)) : ''
                };

                for (let j = 0; j < selectedTPDefs.length; j++) {
                    const tpVal = r.tpScores[selectedTPDefs[j].index];
                    row.getCell(colTpStart + j).value = tpVal !== null ? Number(tpVal) : null;
                }

                // Rumus Rata-rata Sumatif
                const avgFormula = `IF(COUNT(${tpStartL}${rowNum}:${tpEndL}${rowNum})>0,AVERAGE(${tpStartL}${rowNum}:${tpEndL}${rowNum}),"")`;
                row.getCell(colAvgSumatif).value = {
                    formula: avgFormula,
                    result: r.avgM !== null ? Number(r.avgM.toFixed(2)) : ''
                };

                row.getCell(colPSAS).value = r.avgS !== null ? Number(r.avgS.toFixed(2)) : null;

                // Rumus Nilai Akhir 3 Komponen Berbobot
                const weightedSum = `(IF(ISNUMBER(${fL}${rowNum}),${fL}${rowNum}*${bF},0)+IF(ISNUMBER(${avgML}${rowNum}),${avgML}${rowNum}*${bM},0)+IF(ISNUMBER(${psasL}${rowNum}),${psasL}${rowNum}*${bS},0))`;
                const validWeightExpr = `(IF(ISNUMBER(${fL}${rowNum}),${bF},0)+IF(ISNUMBER(${avgML}${rowNum}),${bM},0)+IF(ISNUMBER(${psasL}${rowNum}),${bS},0))`;
                const finalFormula = `IF(${validWeightExpr}>0,${weightedSum}/${validWeightExpr},"")`;
                if (convOn && colNilaiAsli && convCfg) {
                    row.getCell(colNilaiAsli).value = {
                        formula: finalFormula,
                        result: r.rawFinalGradeNum !== null && r.rawFinalGradeNum !== undefined ? Number(r.rawFinalGradeNum.toFixed(2)) : ''
                    };
                    const asliL = excelColLetter(colNilaiAsli);
                    const pNum = Number(convCfg.faktorP);
                    const qNum = Number(convCfg.konstantaQ);
                    const tMinNum = Number(convCfg.targetMin);
                    const tMaxNum = Number(convCfg.targetMax);
                    const rDigits = Math.max(0, Math.min(2, parseInt(convCfg.pembulatan, 10) || 0));
                    const convFormula = `IF(${asliL}${rowNum}="","",ROUND(MIN(${tMaxNum},MAX(${tMinNum},(${pNum}*${asliL}${rowNum})+(${qNum}))),${rDigits}))`;
                    row.getCell(colNilaiAkhir).value = {
                        formula: convFormula,
                        result: r.finalGradeNum !== null && r.finalGradeNum !== undefined ? Number(r.finalGradeNum.toFixed(rDigits)) : ''
                    };
                } else {
                    row.getCell(colNilaiAkhir).value = {
                        formula: finalFormula,
                        result: r.finalGradeNum !== null ? Number(r.finalGradeNum.toFixed(2)) : ''
                    };
                }

                row.getCell(colDescTinggi).value = r.descTinggi || '';
                row.getCell(colDescRendah).value = r.descRendah || '';
                const maxDescLen = Math.max(String(r.descTinggi || '').length, String(r.descRendah || '').length);
                if (maxDescLen > 45) {
                    row.height = Math.min(90, Math.max(24, Math.ceil(maxDescLen / 38) * 14));
                }

                const isRowBelowKkm = (kkmVal !== null && r.finalGradeNum !== null && r.finalGradeNum < kkmVal);
                const redFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };

                for (let cc = 1; cc <= totalCols; cc++) {
                    const cell = row.getCell(cc);
                    cell.border = thinBorder;
                    cell.font = { name: 'Calibri', size: 10 };
                    if (cc === colNama || cc === colPrestasi || cc === colDescTinggi || cc === colDescRendah) {
                        cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
                    } else {
                        cell.alignment = { horizontal: 'center', vertical: 'middle' };
                    }
                    if (cc === colAvgFormatif || cc === colAvgSumatif || cc === colPSAS || cc === colNilaiAsli || cc === colNilaiAkhir) {
                        cell.numFmt = (convOn && cc === colNilaiAkhir && convCfg && Number(convCfg.pembulatan) === 0) ? '0' : '0.0';
                    }
                }
                if (kkmVal !== null) {
                    const checkRedCell = (cc, numVal) => {
                        if (numVal !== null && numVal !== undefined && !isNaN(numVal) && Number(numVal) < kkmVal) {
                            row.getCell(cc).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFDC2626' } };
                        }
                    };
                    for (let j = 0; j < selectedFormatifTPDefs.length; j++) {
                        checkRedCell(colFormatifTpStart + j, r.formatifTpScores ? r.formatifTpScores[selectedFormatifTPDefs[j].index] : null);
                    }
                    checkRedCell(colAvgFormatif, r.avgF);
                    for (let j = 0; j < selectedTPDefs.length; j++) {
                        checkRedCell(colTpStart + j, r.tpScores[selectedTPDefs[j].index]);
                    }
                    checkRedCell(colAvgSumatif, r.avgM);
                    checkRedCell(colPSAS, r.avgS);
                }
                row.getCell(colNilaiAkhir).font = {
                    name: 'Calibri',
                    size: 10,
                    bold: true,
                    color: isRowBelowKkm ? { argb: 'FFDC2626' } : { argb: 'FF0F172A' }
                };
                if (isRowBelowKkm) {
                    row.getCell(colNilaiAkhir).fill = redFill;
                }
            });

            // Baris Footer: NILAI RATA-RATA KELAS
            if (rows.length > 0) {
                const endDataRow = startDataRow + rows.length - 1;
                const footerRowNum = endDataRow + 1;
                const labelEndCol = colPrestasi || colNis;

                ws.mergeCells(footerRowNum, 1, footerRowNum, labelEndCol);
                ws.getCell(footerRowNum, 1).value = 'NILAI RATA-RATA KELAS';

                const numericCols = [];
                for (let j = colFormatifTpStart; j <= colFormatifTpEnd; j++) numericCols.push(j);
                numericCols.push(colAvgFormatif);
                for (let j = colTpStart; j <= colTpEnd; j++) numericCols.push(j);
                numericCols.push(colAvgSumatif, colPSAS);
                if (colNilaiAsli) numericCols.push(colNilaiAsli);
                numericCols.push(colNilaiAkhir);

                const avgMap = {};
                const fAvgs = dataset.classAverages.formatifTps || [];
                for (let j = 0; j < formatifTpCount; j++) avgMap[colFormatifTpStart + j] = fAvgs[j] !== undefined ? fAvgs[j] : null;
                avgMap[colAvgFormatif] = dataset.classAverages.avgF;
                for (let j = 0; j < tpCount; j++) avgMap[colTpStart + j] = dataset.classAverages.tps[j];
                avgMap[colAvgSumatif] = dataset.classAverages.avgM;
                avgMap[colPSAS] = dataset.classAverages.avgS;
                if (colNilaiAsli) avgMap[colNilaiAsli] = dataset.classAverages.rawFinalGradeNum;
                avgMap[colNilaiAkhir] = dataset.classAverages.finalGradeNum;

                numericCols.forEach(cc => {
                    const colL = excelColLetter(cc);
                    ws.getCell(footerRowNum, cc).value = {
                        formula: `IF(COUNT(${colL}${startDataRow}:${colL}${endDataRow})>0,AVERAGE(${colL}${startDataRow}:${colL}${endDataRow}),"")`,
                        result: avgMap[cc] !== null && avgMap[cc] !== undefined ? Number(avgMap[cc].toFixed(2)) : ''
                    };
                    ws.getCell(footerRowNum, cc).numFmt = '0.0';
                });

                for (let cc = 1; cc <= totalCols; cc++) {
                    const cell = ws.getCell(footerRowNum, cc);
                    cell.border = thinBorder;
                    cell.fill = footerFill;
                    cell.font = { name: 'Calibri', size: 10, bold: true };
                    cell.alignment = { horizontal: 'center', vertical: 'middle' };
                }
                ws.getRow(footerRowNum).height = 22;

                // Blok Kesimpulan Statistik KKM
                const statsObj = dataset.stats || (typeof computeRekapStats === 'function' ? computeRekapStats(rows, kkmVal) : null);
                let nextBlockRow = footerRowNum + 2;
                if (statsObj) {
                    const kkmShow = kkmVal !== null ? formatScoreDisplay(kkmVal) : '-';
                    const statRowsData = [
                        ['KKM Berlaku', kkmShow],
                        ['Nilai Tertinggi', statsObj.highestVal !== null ? `${formatScoreDisplay(statsObj.highestVal)} (${(statsObj.highestNames || []).join(', ')})` : '-'],
                        ['Nilai Terendah', statsObj.lowestVal !== null ? `${formatScoreDisplay(statsObj.lowestVal)} (${(statsObj.lowestNames || []).join(', ')})` : '-'],
                        [`Santri Di Bawah KKM (< ${kkmShow})`, `${statsObj.belowKkmCount} Orang${convOn ? ` (Sebelum Konversi: ${dataset.belowBeforeCount || 0} Orang)` : ''}`],
                        [`Santri Di Atas / Memenuhi KKM (≥ ${kkmShow})`, `${statsObj.aboveKkmCount} Orang${statsObj.ungradedCount > 0 ? ` (${statsObj.ungradedCount} belum dinilai)` : ''}`]
                    ];
                    if (convOn && convCfg) {
                        statRowsData.push([
                            'Konversi Paralel Nilai',
                            `ON • Target ${convCfg.targetMin}–${convCfg.targetMax} • P=${Number(convCfg.faktorP).toFixed(4)} • Q=${Number(convCfg.konstantaQ).toFixed(4)} • Pembulatan ${convCfg.pembulatan} desimal`
                        ]);
                    }
                    ws.getCell(nextBlockRow, 1).value = 'KESIMPULAN STATISTIK & KETUNTASAN KKM';
                    ws.getCell(nextBlockRow, 1).font = { name: 'Calibri', size: 10, bold: true };
                    statRowsData.forEach(pair => {
                        nextBlockRow++;
                        ws.mergeCells(nextBlockRow, 1, nextBlockRow, 2);
                        ws.getCell(nextBlockRow, 1).value = pair[0];
                        ws.getCell(nextBlockRow, 1).font = { name: 'Calibri', size: 9.5, bold: true };
                        ws.mergeCells(nextBlockRow, 3, nextBlockRow, Math.min(totalCols, 6));
                        ws.getCell(nextBlockRow, 3).value = pair[1];
                        ws.getCell(nextBlockRow, 3).font = { name: 'Calibri', size: 9.5 };
                    });
                    nextBlockRow += 2;
                }

                const tpWithDesc = selectedTPDefs.filter(d => d.desc || d.atp);
                if (tpWithDesc.length > 0) {
                    let legRow = nextBlockRow;
                    ws.getCell(legRow, 1).value = 'KETERANGAN TUJUAN PEMBELAJARAN (TP)';
                    ws.getCell(legRow, 1).font = { name: 'Calibri', size: 10, bold: true };
                    tpWithDesc.forEach(d => {
                        legRow++;
                        const atpInfo = d.atp ? `[${d.atp.kode}${d.atp.materi ? ' - ' + d.atp.materi : ''}] ` : '';
                        ws.getCell(legRow, 1).value = d.label;
                        ws.getCell(legRow, 1).font = { name: 'Calibri', size: 9.5, bold: true };
                        ws.mergeCells(legRow, 2, legRow, Math.min(totalCols, 8));
                        ws.getCell(legRow, 2).value = `${atpInfo}${d.desc || ''}`;
                        ws.getCell(legRow, 2).font = { name: 'Calibri', size: 9.5 };
                        ws.getCell(legRow, 2).alignment = { wrapText: true, vertical: 'top' };
                    });
                }
            }

            ws.pageSetup = {
                orientation: 'landscape',
                paperSize: 9,
                fitToPage: true,
                fitToWidth: 1,
                fitToHeight: 0
            };
        }

        function buildRekapExcelWorkbook(exp) {
            const { kelas, menu, mapel, search, meta, dataset } = exp;
            const wb = new ExcelJS.Workbook();
            wb.creator = 'SMART Teacher (AdmGuru)';
            wb.created = new Date();

            if (isAggregateKelasSelection(kelas) && !menu && !search) {
                const baseStudents = getSiswaByKelas(kelas);
                const kelasList = Array.from(new Set(baseStudents.map(s => s.kelas).filter(Boolean))).sort();
                kelasList.forEach(k => {
                    const dsKelas = buildRekapDataset(k, '', mapel, '');
                    if (dsKelas.rows.length > 0) {
                        writeRekapSheetExcelJS(wb, k, k, mapel, meta, dsKelas);
                    }
                });
                if (wb.worksheets.length === 0) {
                    writeRekapSheetExcelJS(wb, 'Rekap Nilai', kelas, mapel, meta, dataset);
                }
            } else {
                const levelShort = isAggregateKelasSelection(kelas) ? String(kelas).replace(/^Semua Kelas\s*/i, '').trim() : kelas;
                const sheetName = menu ? (levelShort ? `${levelShort} Menu ${menu}` : `Menu ${menu}`) : kelas;
                const kelasLabel = menu ? `${kelas} (Menu ${menu})` : kelas;
                writeRekapSheetExcelJS(wb, sheetName, kelasLabel, mapel, meta, dataset);
            }
            return wb;
        }

        function arrayBufferToBase64(buffer) {
            const bytes = new Uint8Array(buffer);
            let binary = '';
            const chunk = 0x8000;
            for (let i = 0; i < bytes.length; i += chunk) {
                binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            return btoa(binary);
        }

        window.exportExcelRekapNilai = async function () {
            const exp = window.appData.currentRekapExport;
            if (!exp || !exp.dataset || !exp.dataset.rows || exp.dataset.rows.length === 0) {
                Swal.fire('Info', 'Tidak ada data rekap nilai untuk diekspor.', 'info');
                return;
            }

            const { kelas, menu, mapel } = exp;
            const fileLabel = menu ? `Menu_${menu}` : kelas;
            const filename = `REKAP_NILAI_${mapel}_${fileLabel}.xlsx`.replace(/\s+/g, '_');

            if (typeof ExcelJS === 'undefined') {
                const wb = XLSX.utils.book_new();
                const ws = XLSX.utils.json_to_sheet(window.appData.currentRekapNilai || []);
                XLSX.utils.book_append_sheet(wb, ws, 'Rekap Nilai');
                XLSX.writeFile(wb, filename);
                return;
            }

            try {
                const wb = buildRekapExcelWorkbook(exp);
                const buffer = await wb.xlsx.writeBuffer();
                const blob = new Blob([buffer], {
                    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            } catch (err) {
                console.error('Gagal export ExcelJS:', err);
                Swal.fire('Error', 'Gagal membuat file Excel: ' + err.message, 'error');
            }
        };

        window.exportRekapToExcelOnline = async function () {
            const exp = window.appData.currentRekapExport;
            if (!exp || !exp.dataset || !exp.dataset.rows || exp.dataset.rows.length === 0) {
                Swal.fire('Info', 'Tampilkan data rekap nilai terlebih dahulu sebelum membuka di Excel Online.', 'info');
                return;
            }
            if (typeof ExcelJS === 'undefined') {
                Swal.fire('Error', 'Library ExcelJS belum siap.', 'error');
                return;
            }
            if (typeof google === 'undefined' || !google.script) {
                Swal.fire('Info', 'Fitur OneDrive hanya aktif saat terhubung ke backend Apps Script.', 'info');
                return;
            }

            const { kelas, menu, mapel } = exp;
            const fileLabel = menu ? `Menu_${menu}` : kelas;
            const filename = `REKAP_NILAI_${mapel}_${fileLabel}.xlsx`.replace(/\s+/g, '_');

            Swal.fire({
                title: 'Mengupload ke OneDrive...',
                text: 'Menyiapkan lembar kerja Excel Online (.xlsx)',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });

            try {
                const wb = buildRekapExcelWorkbook(exp);
                const buffer = await wb.xlsx.writeBuffer();
                const base64Data = arrayBufferToBase64(buffer);
                const xlsxMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

                google.script.run
                    .withSuccessHandler(res => {
                        if (res && res.success && res.webUrl) {
                            Swal.fire({
                                icon: 'success',
                                title: 'Siap Dibuka di Excel Online!',
                                html: `<p style="font-size:13px; margin-bottom:12px;">File <b>${escapeHtml(filename)}</b> tersimpan di OneDrive folder <b>Rekap_Nilai</b>.</p>` +
                                    `<a href="${escapeHtml(res.webUrl)}" target="_blank" rel="noopener" class="btn-excel-online" style="text-decoration:none; display:inline-flex;">☁️ Buka Excel Online Sekarang</a>`,
                                showConfirmButton: true,
                                confirmButtonText: 'Tutup'
                            });
                            window.open(res.webUrl, '_blank', 'noopener');
                        } else {
                            Swal.fire('Gagal Upload ke OneDrive', (res && res.message) || 'Pastikan akun OneDrive sudah dihubungkan di Pengaturan Admin.', 'warning');
                        }
                    })
                    .withFailureHandler(err => {
                        Swal.fire('Error', (err && err.message) || 'Gagal mengupload ke OneDrive.', 'error');
                    })
                    .uploadExportToOneDrive(base64Data, filename, xlsxMime, 'Rekap_Nilai');
            } catch (err) {
                Swal.fire('Error', 'Gagal membuat file Excel: ' + err.message, 'error');
            }
        };

        function syncBobotInputsUI() {
            const bobot = getBobotConfig();
            const labelPsas = (window.appData.pengaturan && window.appData.pengaturan['Label Sumatif Semester']) || 'PSAS';

            const inlineF = document.getElementById('inline-bobot-formatif');
            const inlineM = document.getElementById('inline-bobot-sumatif');
            const inlineS = document.getElementById('inline-bobot-psas');
            if (inlineF) inlineF.value = bobot.f;
            if (inlineM) inlineM.value = bobot.m;
            if (inlineS) inlineS.value = bobot.s;

            const inlineLabelPsas = document.getElementById('inline-label-psas');
            const modalLabelPsas = document.getElementById('modal-label-psas');
            if (inlineLabelPsas) inlineLabelPsas.textContent = labelPsas;
            if (modalLabelPsas) modalLabelPsas.textContent = labelPsas;

            const setF = document.getElementById('setting-Bobot Formatif');
            const setM = document.getElementById('setting-Bobot Sumatif Materi');
            const setS = document.getElementById('setting-Bobot Sumatif Semester');
            if (setF) setF.value = bobot.f;
            if (setM) setM.value = bobot.m;
            if (setS) setS.value = bobot.s;

            validateBobotGroup('inline-bobot-formatif', 'inline-bobot-sumatif', 'inline-bobot-psas', 'inline-bobot-total');
        }
        window.syncBobotInputsUI = syncBobotInputsUI;

        function validateBobotGroup(idF, idM, idS, idInfo) {
            const fEl = document.getElementById(idF);
            const mEl = document.getElementById(idM);
            const sEl = document.getElementById(idS);
            const info = document.getElementById(idInfo);
            if (!fEl || !mEl || !sEl) return false;

            const f = parseFloat(fEl.value || 0);
            const m = parseFloat(mEl.value || 0);
            const s = parseFloat(sEl.value || 0);
            const validNumbers = !isNaN(f) && !isNaN(m) && !isNaN(s) && f >= 0 && m >= 0 && s >= 0;
            const total = validNumbers ? (f + m + s) : NaN;
            const totalDisplay = isNaN(total) ? '0' : (Number.isInteger(total) ? String(total) : total.toFixed(1));
            const isExact100 = validNumbers && Math.abs(total - 100) < 0.01;

            if (info) {
                info.textContent = validNumbers ? `Total: ${totalDisplay}%` : 'Input tidak valid';
                info.style.color = isExact100 ? 'var(--success)' : '#ef4444';
                info.style.fontWeight = 'bold';
            }
            return isExact100;
        }

        function saveBobotValues(fVal, mVal, sVal, btn, defaultText, shouldCloseModal) {
            const f = parseFloat(fVal);
            const m = parseFloat(mVal);
            const s = parseFloat(sVal);
            if (isNaN(f) || isNaN(m) || isNaN(s) || f < 0 || m < 0 || s < 0 || Math.abs((f + m + s) - 100) >= 0.01) {
                Swal.fire('Peringatan', 'Total persentase bobot harus tepat 100% dan tidak boleh negatif.', 'warning');
                return;
            }

            if (btn) {
                btn.textContent = 'Menyimpan...';
                btn.disabled = true;
            }

            const payload = {
                'Bobot Formatif': String(f),
                'Bobot Sumatif Materi': String(m),
                'Bobot Sumatif Semester': String(s)
            };

            const applyLocallyAndRefresh = () => {
                window.appData.pengaturan['Bobot Formatif'] = payload['Bobot Formatif'];
                window.appData.pengaturan['Bobot Sumatif Materi'] = payload['Bobot Sumatif Materi'];
                window.appData.pengaturan['Bobot Sumatif Semester'] = payload['Bobot Sumatif Semester'];

                syncBobotInputsUI();
                updateLabelBobot();
                if (typeof renderRekapNilaiTable === 'function') renderRekapNilaiTable();

                const nis = window.appData.selectedRaporSiswa;
                if (nis && typeof window.selectRaporStudent === 'function') {
                    window.selectRaporStudent(nis);
                }
                if (typeof window.renderRaporTable === 'function') {
                    window.renderRaporTable();
                }
            };

            if (typeof google !== 'undefined' && google.script) {
                google.script.run
                    .withSuccessHandler(function (res) {
                        if (btn) {
                            btn.innerHTML = defaultText;
                            btn.disabled = false;
                        }
                        if (res && res.success) {
                            applyLocallyAndRefresh();
                            Swal.fire({
                                title: 'Berhasil!',
                                text: 'Persentase bobot nilai berhasil disimpan.',
                                icon: 'success',
                                timer: 1500,
                                showConfirmButton: false
                            });
                            if (shouldCloseModal) closeModalBobot();
                        } else {
                            Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan bobot.', 'error');
                        }
                    })
                    .withFailureHandler(function () {
                        if (btn) {
                            btn.innerHTML = defaultText;
                            btn.disabled = false;
                        }
                        Swal.fire('Error', 'Gagal menghubungi server.', 'error');
                    })
                    .simpanPengaturan(payload);
            } else {
                applyLocallyAndRefresh();
                if (shouldCloseModal) closeModalBobot();
                if (btn) {
                    btn.innerHTML = defaultText;
                    btn.disabled = false;
                }
            }
        }

        window.openModalBobot = function () {
            document.getElementById('modalBobot').classList.add('active');

            const bobot = getBobotConfig();
            const labelPsas = (window.appData.pengaturan && window.appData.pengaturan['Label Sumatif Semester']) || 'PSAS';
            const modalLabelPsas = document.getElementById('modal-label-psas');
            if (modalLabelPsas) modalLabelPsas.textContent = labelPsas;

            document.getElementById('bobotFormatif').value = bobot.f;
            document.getElementById('bobotSumatifMateri').value = bobot.m;
            document.getElementById('bobotSumatifSemester').value = bobot.s;

            validateBobotTotal();
        }

        window.setPresetBobot = function (f, m, s, isInline) {
            if (isInline) {
                document.getElementById('inline-bobot-formatif').value = f;
                document.getElementById('inline-bobot-sumatif').value = m;
                document.getElementById('inline-bobot-psas').value = s;
                validateBobotGroup('inline-bobot-formatif', 'inline-bobot-sumatif', 'inline-bobot-psas', 'inline-bobot-total');
                window.simpanBobotInline();
                return;
            }
            document.getElementById('bobotFormatif').value = f;
            document.getElementById('bobotSumatifMateri').value = m;
            document.getElementById('bobotSumatifSemester').value = s;
            validateBobotTotal();
        }

        window.closeModalBobot = function () {
            document.getElementById('modalBobot').classList.remove('active');
        }

        function validateBobotTotal() {
            return validateBobotGroup('bobotFormatif', 'bobotSumatifMateri', 'bobotSumatifSemester', 'bobotTotalInfo');
        }

        document.getElementById('bobotFormatif')?.addEventListener('input', validateBobotTotal);
        document.getElementById('bobotSumatifMateri')?.addEventListener('input', validateBobotTotal);
        document.getElementById('bobotSumatifSemester')?.addEventListener('input', validateBobotTotal);

        const validateInlineBobot = () => validateBobotGroup('inline-bobot-formatif', 'inline-bobot-sumatif', 'inline-bobot-psas', 'inline-bobot-total');
        document.getElementById('inline-bobot-formatif')?.addEventListener('input', validateInlineBobot);
        document.getElementById('inline-bobot-sumatif')?.addEventListener('input', validateInlineBobot);
        document.getElementById('inline-bobot-psas')?.addEventListener('input', validateInlineBobot);

        window.simpanBobot = function () {
            const btn = document.getElementById('btnSimpanBobot');
            saveBobotValues(
                document.getElementById('bobotFormatif').value,
                document.getElementById('bobotSumatifMateri').value,
                document.getElementById('bobotSumatifSemester').value,
                btn,
                'Simpan Pengaturan',
                true
            );
        }

        window.simpanBobotInline = function () {
            const btn = document.getElementById('btn-simpan-bobot-inline');
            saveBobotValues(
                document.getElementById('inline-bobot-formatif').value,
                document.getElementById('inline-bobot-sumatif').value,
                document.getElementById('inline-bobot-psas').value,
                btn,
                '💾 Terapkan &amp; Simpan',
                false
            );
        }

        window.previewCetakJurnal = function () {
            try {
                const btnPreview = document.getElementById('btn-tampilkan-jurnal') || document.querySelector('#pelaksanaan-cetak-jurnal .btn-primary[onclick="previewCetakJurnal()"]');
                if (!btnPreview) {
                    Swal.fire('Error', 'Tombol Tampilkan Laporan tidak ditemukan di DOM. Harap pastikan index.html sudah diupdate.', 'error');
                    return;
                }
                const originalText = btnPreview.textContent;
                btnPreview.textContent = 'Memuat...';
                btnPreview.disabled = true;

                const kelasEl = document.getElementById('cetak-jurnal-kelas');
                const startEl = document.getElementById('cetak-jurnal-start');
                const endEl = document.getElementById('cetak-jurnal-end');

                if (!kelasEl || !startEl || !endEl) {
                    Swal.fire('Error', 'Elemen input filter tidak ditemukan.', 'error');
                    btnPreview.textContent = originalText;
                    btnPreview.disabled = false;
                    return;
                }

                const kelas = kelasEl.value;
                const start = startEl.value;
                const end = endEl.value;

                if (!kelas || !start || !end) {
                    Swal.fire('Peringatan', 'Silakan lengkapi pilihan Kelas dan Rentang Tanggal terlebih dahulu.', 'warning');
                    btnPreview.textContent = originalText;
                    btnPreview.disabled = false;
                    return;
                }

                if (typeof google !== 'undefined' && google.script) {
                    google.script.run
                        .withSuccessHandler(res => {
                            btnPreview.textContent = originalText;
                            btnPreview.disabled = false;
                            if (res && res.success) {
                                renderPreviewJurnal(res.data, kelas, start, end);
                            } else {
                                Swal.fire('Gagal Memuat Data', res ? res.message : 'Respons tidak dikenali', 'error');
                            }
                        })
                        .withFailureHandler(err => {
                            btnPreview.textContent = originalText;
                            btnPreview.disabled = false;
                            Swal.fire('Error Sistem', err.message || 'Terjadi kesalahan sistem Apps Script.', 'error');
                        })
                        .getRekapJurnal(kelas, start, end, typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
                } else {
                    // Mock untuk lokal
                    setTimeout(() => {
                        btnPreview.textContent = originalText;
                        btnPreview.disabled = false;
                        renderPreviewJurnal([
                            { tanggal: '15-08-2026', kelas: 'X-1', jam: '1-2', materi: 'Struktur Teks Observasi' },
                            { tanggal: '16-08-2026', kelas: 'X-1', jam: '3-4', materi: 'Kaidah Kebahasaan' }
                        ], kelas, start, end);
                    }, 500);
                }
            } catch (error) {
                Swal.fire('Error Javascript', error.message, 'error');
            }
        };

        window.renderPreviewJurnal = function (data, kelas, start, end) {
            const container = document.getElementById('jurnal-preview-container');
            if (!container) return;

            const namaSekolah = window.appData.pengaturan['Nama Sekolah'] || 'Nama Sekolah';
            const guru = window.appData.pengaturan['Nama Guru'] || 'Nama Guru';
            const kepsek = window.appData.pengaturan['Nama Kepala Sekolah'] || 'Nama Kepala Sekolah';

            // Format tgl awal akhir text
            const textPeriode = (start && end) ? `${start} s.d ${end}` : '-';

            // Pisahkan data
            const dataJurnal = [];
            const dataG7 = [];

            if (data && data.length > 0) {
                data.forEach(row => {
                    if (row.materi.startsWith('[G7KAIH]')) {
                        // Bersihkan label [G7KAIH] untuk tampilan
                        const materiBersih = row.materi.replace('[G7KAIH] ', '').replace('[G7KAIH]', '').trim();
                        dataG7.push({ ...row, materi: materiBersih });
                    } else {
                        dataJurnal.push(row);
                    }
                });
            }

            // Render baris Jurnal
            let rowsJurnal = '';
            if (dataJurnal.length === 0) {
                rowsJurnal = '<tr><td colspan="5" style="text-align: center; padding: 10px;">Tidak ada data Jurnal Mengajar pada periode tersebut.</td></tr>';
            } else {
                dataJurnal.forEach((row, idx) => {
                    rowsJurnal += `
                    <tr>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${idx + 1}</td>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${row.tanggal}</td>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${row.kelas}</td>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${row.jam}</td>
                        <td style="border: 1px solid black; padding: 6px;">${row.materi}</td>
                    </tr>`;
                });
            }

            // Render baris G7KAIH
            let rowsG7 = '';
            if (dataG7.length === 0) {
                rowsG7 = '<tr><td colspan="8" style="text-align: center; padding: 10px;">Tidak ada data Observasi G7KAIH pada periode tersebut.</td></tr>';
            } else {
                dataG7.forEach((row, idx) => {
                    rowsG7 += `
                    <tr>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${idx + 1}</td>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${row.tanggal}</td>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${row.kelas}</td>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${row.nis}</td>
                        <td style="border: 1px solid black; padding: 6px;">${row.nama}</td>
                        <td style="border: 1px solid black; padding: 6px;">${row.materi}</td>
                        <td style="border: 1px solid black; padding: 6px;">${row.catatan}</td>
                        <td style="border: 1px solid black; padding: 6px; text-align: center;">${row.predikat}</td>
                    </tr>`;
                });
            }

            const htmlContent = `
                <div style="font-family: 'Times New Roman', Times, serif; color: black; line-height: 1.5;">
                    <div style="text-align: center; margin-bottom: 20px; border-bottom: 2px solid black; padding-bottom: 10px;">
                        <h2 style="margin: 0; font-size: 18pt;">${namaSekolah}</h2>
                        <h3 style="margin: 0; font-size: 14pt;">LAPORAN KEGIATAN GURU</h3>
                    </div>
                    
                    <table style="width: 100%; margin-bottom: 15px; border: none;">
                        <tr>
                            <td style="width: 120px; vertical-align: top;"><strong>Nama Guru</strong></td>
                            <td style="width: 10px; vertical-align: top;">:</td>
                            <td>${guru}</td>
                        </tr>
                        <tr>
                            <td style="vertical-align: top;"><strong>Kelas</strong></td>
                            <td style="vertical-align: top;">:</td>
                            <td>${kelas}</td>
                        </tr>
                        <tr>
                            <td style="vertical-align: top;"><strong>Periode</strong></td>
                            <td style="vertical-align: top;">:</td>
                            <td>${textPeriode}</td>
                        </tr>
                    </table>
                    
                    <h4 style="margin: 0 0 10px 0; font-size: 12pt;">A. JURNAL MENGAJAR</h4>
                    <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 11pt;">
                        <thead>
                            <tr style="background-color: #f2f2f2;">
                                <th style="border: 1px solid black; padding: 8px; width: 5%;">No</th>
                                <th style="border: 1px solid black; padding: 8px; width: 12%;">Tanggal</th>
                                <th style="border: 1px solid black; padding: 8px; width: 8%;">Kelas</th>
                                <th style="border: 1px solid black; padding: 8px; width: 8%;">Jam Ke-</th>
                                <th style="border: 1px solid black; padding: 8px; width: 67%;">Materi Pembelajaran / Topik Utama</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsJurnal}
                        </tbody>
                    </table>

                    <h4 style="margin: 0 0 10px 0; font-size: 12pt;">B. OBSERVASI G7KAIH</h4>
                    <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 11pt;">
                        <thead>
                            <tr style="background-color: #f2f2f2;">
                                <th style="border: 1px solid black; padding: 8px; width: 4%;">No</th>
                                <th style="border: 1px solid black; padding: 8px; width: 10%;">Tanggal</th>
                                <th style="border: 1px solid black; padding: 8px; width: 6%;">Kelas</th>
                                <th style="border: 1px solid black; padding: 8px; width: 10%;">NIS</th>
                                <th style="border: 1px solid black; padding: 8px; width: 15%;">Nama Siswa</th>
                                <th style="border: 1px solid black; padding: 8px; width: 20%;">Fokus G7KAIH</th>
                                <th style="border: 1px solid black; padding: 8px; width: 25%;">Catatan Anekdotal</th>
                                <th style="border: 1px solid black; padding: 8px; width: 10%;">Predikat</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsG7}
                        </tbody>
                    </table>
                    
                    <table style="width: 100%; border: none; margin-top: 40px; text-align: center;">
                        <tr>
                            <td style="width: 50%;">
                                Mengetahui,<br>
                                Kepala Sekolah<br><br><br><br>
                                <strong><u>${kepsek}</u></strong>
                            </td>
                            <td style="width: 50%;">
                                <br>
                                Guru Mata Pelajaran<br><br><br><br>
                                <strong><u>${guru}</u></strong>
                            </td>
                        </tr>
                    </table>
                </div>
            `;

            container.innerHTML = htmlContent;
            document.getElementById('btn-export-jurnal').disabled = false;
        };

        window.exportJurnalWord = function () {
            try {
                const previewEl = document.getElementById('jurnal-preview-container');
                if (!previewEl) {
                    Swal.fire('Error', 'Container kertas laporan tidak ditemukan.', 'error');
                    return;
                }
                const content = previewEl.innerHTML;
                const header = "<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Laporan Jurnal Mengajar</title></head><body>";
                const footer = "</body></html>";

                const sourceHTML = header + content + footer;

                const blob = new Blob(['\ufeff', sourceHTML], { type: 'application/msword' });
                const url = URL.createObjectURL(blob);

                const fileDownload = document.createElement("a");
                document.body.appendChild(fileDownload);
                fileDownload.href = url;
                fileDownload.download = 'Laporan_Jurnal_Mengajar.doc';
                fileDownload.click();

                document.body.removeChild(fileDownload);
                URL.revokeObjectURL(url);
            } catch (err) {
                Swal.fire('Error Ekspor', 'Gagal membuat file Word: ' + err.message, 'error');
            }
        };

    });
    // ==========================================
    // FITUR ANALITIK & PROGRESS
    // ==========================================
    window.chartAkademik = null;
    window.chartAbsensi = null;
    window.chartG7KAIH = null;
    window.analitikDataCache = null;

    function initAnalitikFilters() {
        const selectKelas = document.getElementById('analitik-kelas');
        if (!selectKelas) return;

        const uniqueKelas = new Set();
        if (window.appData && window.appData.siswa) {
            window.appData.siswa.forEach(s => {
                if (s.kelas) uniqueKelas.add(s.kelas);
            });
        }

        const currentKelas = selectKelas.value;
        selectKelas.innerHTML = '<option value="">Pilih Kelas...</option>';
        Array.from(uniqueKelas).sort().forEach(k => {
            const opt = document.createElement('option');
            opt.value = k;
            opt.textContent = k;
            selectKelas.appendChild(opt);
        });
        if (currentKelas && Array.from(uniqueKelas).includes(currentKelas)) {
            selectKelas.value = currentKelas;
        }
        updateAnalitikSiswaDropdown();
    }

    window.updateAnalitikSiswaDropdown = function () {
        const kelas = document.getElementById('analitik-kelas').value;
        const selectSiswa = document.getElementById('analitik-siswa');
        selectSiswa.innerHTML = '<option value="">Semua Siswa (Rata-rata)</option>';

        if (kelas && window.appData && window.appData.siswa) {
            const siswaKelas = window.appData.siswa.filter(s => s.kelas === kelas);
            siswaKelas.sort((a, b) => a.nama.localeCompare(b.nama)).forEach(s => {
                const opt = document.createElement('option');
                opt.value = s.nis;
                opt.textContent = s.nama + ' (' + s.nis + ')';
                selectSiswa.appendChild(opt);
            });
        }
    };

    window.triggerAnalitikUpdate = function () {
        if (document.activeElement && document.activeElement.id === 'analitik-kelas') {
            window.updateAnalitikSiswaDropdown();
        }
        if (window.analitikDataCache) {
            renderAnalitikCharts();
        }
    };

    window.fetchDataAnalitik = function (silent = false) {
        const kelasToFetch = "";

        if (!silent) {
            Swal.fire({
                title: 'Memuat Data...',
                text: 'Mengambil riwayat data akademis dan presensi.',
                allowOutsideClick: false,
                didOpen: () => Swal.showLoading()
            });
        }

        if (typeof google !== 'undefined' && google.script) {
            google.script.run
                .withSuccessHandler(function (response) {
                    if (response && response.success) {
                        window.analitikDataCache = response.data;
                        if (typeof updateDashboardStats === 'function') updateDashboardStats();
                        if (!silent) {
                            renderAnalitikCharts();
                            Swal.close();
                        }
                    } else {
                        if (!silent) Swal.fire('Error', response ? response.message : 'Gagal mengambil data', 'error');
                    }
                })
                .withFailureHandler(function (error) {
                    if (!silent) Swal.fire('Error', 'Terjadi kesalahan: ' + error.message, 'error');
                })
                .getRiwayatAnalitik(kelasToFetch, typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
        } else {
            setTimeout(() => {
                window.analitikDataCache = getMockAnalitikData();
                if (!silent) {
                    renderAnalitikCharts();
                    Swal.close();
                }
            }, 1000);
        }
    };

    function renderAnalitikCharts() {
        if (!window.analitikDataCache) return;
        if (typeof Chart === 'undefined') {
            console.error("Chart.js not loaded!");
            return;
        }

        const nis = document.getElementById('analitik-siswa') ? document.getElementById('analitik-siswa').value : '';
        const kelas = document.getElementById('analitik-kelas') ? document.getElementById('analitik-kelas').value : '';
        const rentang = document.getElementById('analitik-waktu') ? document.getElementById('analitik-waktu').value : 'bulanan';

        // Update Filter Pill
        const pill = document.getElementById('analitik-filter-pill');
        if (pill) {
            let filterText = 'Semua Siswa';
            if (nis && window.appData && window.appData.siswa) {
                const sObj = window.appData.siswa.find(s => s.nis === nis);
                filterText = sObj ? `${sObj.nama} (${nis})` : `NIS: ${nis}`;
            } else if (kelas) {
                filterText = `Kelas: ${kelas}`;
            }
            pill.textContent = `Filter: ${filterText}`;
        }

        const getGroupKey = (timestampStr) => {
            const d = new Date(timestampStr);
            if (isNaN(d.getTime())) return 'Unknown';

            if (rentang === 'mingguan') {
                const temp = new Date(d);
                temp.setDate(temp.getDate() - temp.getDay());
                return temp.getFullYear() + '-W' + Math.ceil((temp.getDate() + 1) / 7);
            } else if (rentang === 'bulanan') {
                return d.toLocaleString('id-ID', { month: 'short', year: 'numeric' });
            } else {
                return d.getFullYear().toString();
            }
        };

        // Helper for filtering
        const matchFilter = (d) => {
            if (kelas && d.kelas && d.kelas !== kelas) return false;
            if (nis && d.nis && d.nis !== nis) return false;
            return true;
        };

        // ----------------------------------------------------
        // 1. DATA AKADEMIK
        // ----------------------------------------------------
        const rawNilai = window.analitikDataCache.nilai || [];
        const nilaiData = rawNilai.filter(matchFilter);
        const akademikGroups = {};
        let totalNilaiSum = 0;
        let totalNilaiCount = 0;

        nilaiData.forEach(d => {
            const key = getGroupKey(d.timestamp);
            if (!akademikGroups[key]) akademikGroups[key] = { sum: 0, count: 0 };
            const val = parseFloat(d.rata) || 0;
            akademikGroups[key].sum += val;
            akademikGroups[key].count += 1;
            totalNilaiSum += val;
            totalNilaiCount += 1;
        });

        const akLabels = Object.keys(akademikGroups).sort();
        const akValues = akLabels.map(l => (akademikGroups[l].sum / akademikGroups[l].count).toFixed(1));
        const kktpValues = akLabels.map(() => 75); // Garis Benchmark KKTP

        // Update KPI Rerata Nilai
        const kpiNilai = document.getElementById('kpi-nilai');
        const kpiNilaiStatus = document.getElementById('kpi-nilai-status');
        if (kpiNilai && kpiNilaiStatus) {
            if (totalNilaiCount > 0) {
                const avg = (totalNilaiSum / totalNilaiCount).toFixed(1);
                kpiNilai.textContent = avg;
                if (parseFloat(avg) >= 75) {
                    kpiNilaiStatus.className = 'kpi-badge kpi-badge-success';
                    kpiNilaiStatus.textContent = '✓ Tuntas (≥ KKTP 75)';
                } else {
                    kpiNilaiStatus.className = 'kpi-badge kpi-badge-danger';
                    kpiNilaiStatus.textContent = '⚠ Perlu Pengayaan (< KKTP 75)';
                }
            } else {
                kpiNilai.textContent = '-';
                kpiNilaiStatus.className = 'kpi-badge kpi-badge-info';
                kpiNilaiStatus.textContent = 'Belum ada data';
            }
        }

        if (window.chartAkademik) window.chartAkademik.destroy();
        const canvasAk = document.getElementById('chart-akademik');
        if (canvasAk) {
            const ctxAk = canvasAk.getContext('2d');
            window.chartAkademik = new Chart(ctxAk, {
                type: 'line',
                data: {
                    labels: akLabels.length > 0 ? akLabels : ['Belum Ada Periode'],
                    datasets: [
                        {
                            label: 'Rata-rata Nilai Siswa',
                            data: akLabels.length > 0 ? akValues : [0],
                            borderColor: '#4f46e5',
                            backgroundColor: 'rgba(79, 70, 229, 0.12)',
                            borderWidth: 2.5,
                            pointBackgroundColor: '#4f46e5',
                            pointRadius: 4,
                            pointHoverRadius: 6,
                            tension: 0.35,
                            fill: true
                        },
                        {
                            label: 'Batas KKTP (75)',
                            data: akLabels.length > 0 ? kktpValues : [75],
                            borderColor: '#ef4444',
                            borderWidth: 2,
                            borderDash: [6, 4],
                            pointRadius: 0,
                            fill: false
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: {
                        legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8, font: { size: 12 } } },
                        tooltip: {
                            callbacks: {
                                label: function (context) {
                                    const val = context.parsed.y;
                                    if (context.dataset.label.includes('KKTP')) {
                                        return `Batas Minimal (KKTP): ${val}`;
                                    }
                                    const status = val >= 75 ? ' (Tuntas)' : ' (Perlu Bimbingan)';
                                    return `Rata-rata: ${val}${status}`;
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 100,
                            title: { display: true, text: 'Skor Nilai (0 - 100)', font: { size: 11, weight: 'bold' } },
                            grid: { color: 'rgba(0,0,0,0.05)' }
                        },
                        x: {
                            title: { display: true, text: 'Periode Waktu Evaluasi', font: { size: 11, weight: 'bold' } },
                            grid: { display: false }
                        }
                    }
                }
            });
        }

        // ----------------------------------------------------
        // 2. DATA ABSENSI
        // ----------------------------------------------------
        const rawAbsensi = window.analitikDataCache.absensi || [];
        const absenData = rawAbsensi.filter(matchFilter);
        let totalH = 0, totalS = 0, totalI = 0, totalA = 0;
        absenData.forEach(d => {
            const st = String(d.status || '').toUpperCase().trim();
            if (st === 'H') totalH++;
            else if (st === 'S') totalS++;
            else if (st === 'I') totalI++;
            else if (st === 'A') totalA++;
        });

        const totalPresensi = totalH + totalS + totalI + totalA;
        const persenHadir = totalPresensi > 0 ? ((totalH / totalPresensi) * 100).toFixed(1) : 0;

        // Update KPI Presensi
        const kpiKehadiran = document.getElementById('kpi-kehadiran');
        const kpiKehadiranDetail = document.getElementById('kpi-kehadiran-detail');
        const badgeTotalKehadiran = document.getElementById('badge-total-kehadiran');
        if (kpiKehadiran && kpiKehadiranDetail) {
            if (totalPresensi > 0) {
                kpiKehadiran.textContent = `${persenHadir}%`;
                kpiKehadiranDetail.innerHTML = `<span style="color:#15803d; font-weight:600;">${totalH} Hadir</span> • ${totalS} Sakit • ${totalI} Izin • ${totalA} Alpa`;
            } else {
                kpiKehadiran.textContent = '-%';
                kpiKehadiranDetail.textContent = 'Belum ada data presensi';
            }
        }
        if (badgeTotalKehadiran) {
            badgeTotalKehadiran.textContent = `Total: ${totalPresensi} Rekaman`;
        }

        if (window.chartAbsensi) window.chartAbsensi.destroy();
        const canvasAb = document.getElementById('chart-absensi');
        if (canvasAb) {
            const ctxAb = canvasAb.getContext('2d');
            window.chartAbsensi = new Chart(ctxAb, {
                type: 'doughnut',
                data: {
                    labels: [
                        `Hadir (${totalH})`,
                        `Sakit (${totalS})`,
                        `Izin (${totalI})`,
                        `Alpa (${totalA})`
                    ],
                    datasets: [{
                        data: totalPresensi > 0 ? [totalH, totalS, totalI, totalA] : [1, 0, 0, 0],
                        backgroundColor: totalPresensi > 0 ? ['#10b981', '#f59e0b', '#3b82f6', '#ef4444'] : ['#e5e7eb', '#e5e7eb', '#e5e7eb', '#e5e7eb'],
                        borderWidth: 2,
                        hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '68%',
                    plugins: {
                        legend: { position: 'bottom', labels: { usePointStyle: true, padding: 12, font: { size: 11 } } },
                        tooltip: {
                            callbacks: {
                                label: function (context) {
                                    if (totalPresensi === 0) return 'Tidak ada data presensi';
                                    const val = context.raw || 0;
                                    const pct = ((val / totalPresensi) * 100).toFixed(1);
                                    return ` ${context.label}: ${val} pertemuan (${pct}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }

        // ----------------------------------------------------
        // 3. DATA G7KAIH (KARAKTER)
        // ----------------------------------------------------
        const rawG7 = window.analitikDataCache.g7kaih || [];
        const g7Data = rawG7.filter(matchFilter);
        const predikatScore = { 'Sangat Baik': 4, 'Baik': 3, 'Cukup': 2, 'Kurang': 1, 'Perlu Bimbingan': 1 };

        // 7 Kebiasaan Standar DTBS / G7KAIH
        const defaultDimensi = [
            '1. Bangun Pagi',
            '2. Beribadah Tepat Waktu',
            '3. Berolahraga Teratur',
            '4. Makan Sehat & Halal',
            '5. Gemar Membaca / Literasi',
            '6. Bersih, Rapi & Disiplin',
            '7. Istirahat Cukup'
        ];

        const g7FokusMap = {};
        let totalG7Score = 0;
        let totalG7Count = 0;

        g7Data.forEach(d => {
            const f = d.fokus || 'Umum';
            const score = typeof d.predikat === 'number' ? d.predikat : (predikatScore[d.predikat] || 0);
            if (score > 0) {
                if (!g7FokusMap[f]) g7FokusMap[f] = { sum: 0, count: 0 };
                g7FokusMap[f].sum += score;
                g7FokusMap[f].count += 1;
                totalG7Score += score;
                totalG7Count += 1;
            }
        });

        let g7Labels = Object.keys(g7FokusMap);
        let g7Values = [];

        if (g7Labels.length === 0) {
            g7Labels = defaultDimensi;
            g7Values = [0, 0, 0, 0, 0, 0, 0];
        } else {
            g7Values = g7Labels.map(f => (g7FokusMap[f].sum / g7FokusMap[f].count).toFixed(1));
        }

        // Update KPI Karakter
        const kpiKarakter = document.getElementById('kpi-karakter');
        const kpiKarakterStatus = document.getElementById('kpi-karakter-status');
        if (kpiKarakter && kpiKarakterStatus) {
            if (totalG7Count > 0) {
                const avgG7 = (totalG7Score / totalG7Count).toFixed(2);
                kpiKarakter.innerHTML = `${avgG7} <small style="font-size:14px; font-weight: normal; color:var(--text-muted);">/ 4.0</small>`;

                const num = parseFloat(avgG7);
                if (num >= 3.5) {
                    kpiKarakterStatus.className = 'kpi-badge kpi-badge-success';
                    kpiKarakterStatus.textContent = '🌟 Sangat Baik (Membudaya)';
                } else if (num >= 3.0) {
                    kpiKarakterStatus.className = 'kpi-badge kpi-badge-info';
                    kpiKarakterStatus.textContent = '👍 Baik (Berkembang)';
                } else if (num >= 2.0) {
                    kpiKarakterStatus.className = 'kpi-badge kpi-badge-warning';
                    kpiKarakterStatus.textContent = '🟡 Cukup (Mulai Terlihat)';
                } else {
                    kpiKarakterStatus.className = 'kpi-badge kpi-badge-danger';
                    kpiKarakterStatus.textContent = '🔴 Perlu Bimbingan (PB)';
                }
            } else {
                kpiKarakter.innerHTML = `- <small style="font-size:14px; font-weight: normal; color:var(--text-muted);">/ 4.0</small>`;
                kpiKarakterStatus.className = 'kpi-badge kpi-badge-info';
                kpiKarakterStatus.textContent = 'Belum ada data';
            }
        }

        // Update Total Siswa Terpilih KPI
        const kpiTotalSiswa = document.getElementById('kpi-total-siswa');
        const kpiTotalSub = document.getElementById('kpi-total-sub');
        if (kpiTotalSiswa && kpiTotalSub) {
            if (nis) {
                kpiTotalSiswa.textContent = '1 Siswa';
                kpiTotalSub.textContent = 'Analisis individu terpilih';
            } else if (kelas && window.appData && window.appData.siswa) {
                const countSiswaKelas = window.appData.siswa.filter(s => s.kelas === kelas).length;
                kpiTotalSiswa.textContent = `${countSiswaKelas} Siswa`;
                kpiTotalSub.textContent = `Rata-rata kelas ${kelas}`;
            } else if (window.appData && window.appData.siswa) {
                kpiTotalSiswa.textContent = `${window.appData.siswa.length} Siswa`;
                kpiTotalSub.textContent = 'Seluruh siswa terdaftar';
            } else {
                kpiTotalSiswa.textContent = '-';
            }
        }

        if (window.chartG7KAIH) window.chartG7KAIH.destroy();
        const canvasG7 = document.getElementById('chart-g7kaih');
        if (canvasG7) {
            const ctxG7 = canvasG7.getContext('2d');
            window.chartG7KAIH = new Chart(ctxG7, {
                type: 'radar',
                data: {
                    labels: g7Labels,
                    datasets: [{
                        label: 'Indeks Capaian Kebiasaan',
                        data: g7Values,
                        backgroundColor: 'rgba(16, 185, 129, 0.22)',
                        borderColor: '#10b981',
                        borderWidth: 2,
                        pointBackgroundColor: '#10b981',
                        pointBorderColor: '#fff',
                        pointHoverBackgroundColor: '#fff',
                        pointHoverBorderColor: '#10b981',
                        pointRadius: 4,
                        pointHoverRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: function (context) {
                                    const val = parseFloat(context.raw) || 0;
                                    let desc = 'Perlu Bimbingan';
                                    if (val >= 3.5) desc = 'Sangat Baik / Membudaya';
                                    else if (val >= 3.0) desc = 'Baik / Berkembang';
                                    else if (val >= 2.0) desc = 'Cukup / Mulai Terlihat';
                                    return `Skor: ${val} / 4.0 (${desc})`;
                                }
                            }
                        }
                    },
                    scales: {
                        r: {
                            min: 0,
                            max: 4,
                            ticks: {
                                stepSize: 1,
                                backdropColor: 'transparent',
                                font: { size: 10, weight: '600' },
                                callback: function (val) {
                                    if (val === 1) return '1 (PB)';
                                    if (val === 2) return '2 (Cukup)';
                                    if (val === 3) return '3 (Baik)';
                                    if (val === 4) return '4 (Sangat Baik)';
                                    return '';
                                }
                            },
                            pointLabels: {
                                font: { size: 11, weight: '600' },
                                color: 'var(--text-main, #374151)'
                            },
                            grid: { color: 'rgba(0,0,0,0.08)' },
                            angleLines: { color: 'rgba(0,0,0,0.08)' }
                        }
                    }
                }
            });
        }
    }

    function getMockAnalitikData() {
        const n = [];
        const a = [];
        const g = [];
        const now = new Date();
        for (let i = 30; i >= 0; i -= 3) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const iso = d.toISOString();
            n.push({ timestamp: iso, nis: '23001', rata: 75 + Math.random() * 20 });
            n.push({ timestamp: iso, nis: '23002', rata: 70 + Math.random() * 20 });
            a.push({ timestamp: iso, nis: '23001', status: Math.random() > 0.1 ? 'H' : 'S' });
            a.push({ timestamp: iso, nis: '23002', status: 'H' });
            g.push({ timestamp: iso, nis: '23001', fokus: '1. Bangun Pagi', predikat: 'Baik' });
            g.push({ timestamp: iso, nis: '23001', fokus: '2. Beribadah Tepat Waktu', predikat: 'Sangat Baik' });
            g.push({ timestamp: iso, nis: '23001', fokus: '3. Berolahraga Teratur', predikat: 'Baik' });
            g.push({ timestamp: iso, nis: '23001', fokus: '4. Makan Sehat & Halal', predikat: 'Sangat Baik' });
            g.push({ timestamp: iso, nis: '23001', fokus: '5. Gemar Membaca / Literasi', predikat: 'Baik' });
            g.push({ timestamp: iso, nis: '23001', fokus: '6. Bersih, Rapi & Disiplin', predikat: 'Sangat Baik' });
            g.push({ timestamp: iso, nis: '23001', fokus: '7. Istirahat Cukup', predikat: 'Baik' });
        }
        return { nilai: n, absensi: a, g7kaih: g };
    }

    window.toggleSelectAllSiswa = function (source) {
        const checkboxes = document.querySelectorAll('.siswa-checkbox');
        checkboxes.forEach(cb => cb.checked = source.checked);
        updateBulkDeleteBtn();
    };

    window.updateBulkDeleteBtn = function () {
        const checkboxes = document.querySelectorAll('.siswa-checkbox:checked');
        const btn = document.getElementById('btn-hapus-terpilih');
        const countSpan = document.getElementById('count-terpilih');
        if (btn && countSpan) {
            if (checkboxes.length > 0) {
                btn.style.display = 'inline-flex';
                countSpan.textContent = checkboxes.length;
            } else {
                btn.style.display = 'none';
                countSpan.textContent = '0';
            }
        }
        const selectAll = document.getElementById('selectAllSiswa');
        if (selectAll) {
            const totalCheckboxes = document.querySelectorAll('.siswa-checkbox');
            selectAll.checked = totalCheckboxes.length > 0 && totalCheckboxes.length === checkboxes.length;
        }
    };

    window.hapusSiswaTerpilih = function () {
        const checkboxes = document.querySelectorAll('.siswa-checkbox:checked');
        if (checkboxes.length === 0) return;

        const nisArray = Array.from(checkboxes).map(cb => cb.value);

        Swal.fire({
            title: 'Hapus Massal?',
            text: `Yakin ingin menghapus ${nisArray.length} data siswa terpilih?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Ya, hapus semua!',
            cancelButtonText: 'Batal'
        }).then((result) => {
            if (result.isConfirmed) {
                if (typeof google !== 'undefined' && google.script) {
                    Swal.fire({
                        title: 'Menghapus...',
                        text: 'Mohon tunggu sebentar',
                        allowOutsideClick: false,
                        didOpen: () => {
                            Swal.showLoading();
                        }
                    });

                    google.script.run
                        .withSuccessHandler(res => {
                            if (res.success) {
                                Swal.fire('Terhapus!', res.message, 'success');
                                const btn = document.getElementById('btn-hapus-terpilih');
                                if (btn) btn.style.display = 'none';
                                initApp(); // Refresh data
                            } else {
                                Swal.fire('Gagal', res.message, 'error');
                            }
                        })
                        .withFailureHandler(err => {
                            Swal.fire('Error', err.message, 'error');
                        })
                        .hapusSiswaBulk(nisArray);
                } else {
                    // Offline testing
                    console.log('Menghapus massal:', nisArray);
                    Swal.fire('Offline Mode', 'Fungsi hapus massal berjalan di console.', 'info');
                }
            }
        });
    };

    window.appData.raporPage = window.appData.raporPage || 1;

    window.renderRaporTable = function () {
        const tbody = document.getElementById('rapor-tbody');
        if (!tbody) return;

        const kelas = document.getElementById('rapor-kelas')?.value;
        const mapel = document.getElementById('rapor-mapel')?.value;
        const menu = document.getElementById('rapor-menu')?.value;
        const search = document.getElementById('rapor-search')?.value.toLowerCase().trim();

        if (!kelas || !mapel) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--text-muted);">Silakan pilih Kelas dan Mata Pelajaran terlebih dahulu.</td></tr>';
            if (document.getElementById('rapor-info')) {
                document.getElementById('rapor-info').textContent = 'Menampilkan 0-0 dari 0 data';
                document.getElementById('rapor-pages').textContent = 'Halaman 1 dari 1';
                document.getElementById('rapor-prev').disabled = true;
                document.getElementById('rapor-next').disabled = true;
            }
            return;
        }

        let siswa = [];
        if (window.appData.siswa) {
            siswa = typeof window.getSiswaByKelas === 'function'
                ? window.getSiswaByKelas(kelas)
                : window.appData.siswa.filter(s => s.kelas === kelas);
        }

        // Apply pencarian
        if (search) {
            siswa = siswa.filter(s => String(s.nama).toLowerCase().includes(search));
        }

        // Apply filter menu
        if (menu) {
            siswa = siswa.filter(s => s.menu && s.menu.trim() === menu);
        }

        const itemsPerPage = 10;
        const totalData = siswa.length;
        const totalPages = Math.ceil(totalData / itemsPerPage) || 1;

        if (window.appData.raporPage > totalPages) window.appData.raporPage = totalPages;
        if (window.appData.raporPage < 1) window.appData.raporPage = 1;

        if (totalData === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 24px; color: var(--text-muted);">Tidak ada data siswa ditemukan.</td></tr>';

            if (document.getElementById('rapor-info')) {
                document.getElementById('rapor-info').textContent = 'Menampilkan 0-0 dari 0 data';
                document.getElementById('rapor-pages').textContent = 'Halaman 1 dari 1';
                document.getElementById('rapor-prev').disabled = true;
                document.getElementById('rapor-next').disabled = true;
            }
            return;
        }

        const startIndex = (window.appData.raporPage - 1) * itemsPerPage;
        const endIndex = Math.min(startIndex + itemsPerPage, totalData);
        const paginatedData = siswa.slice(startIndex, endIndex);

        let html = '';
        const showRaporKelas = typeof window.isAggregateKelasSelection === 'function' && window.isAggregateKelasSelection(kelas);
        const pRapor = window.appData.pengaturan || {};
        const kkmRapor = typeof window.getKKMForMapel === 'function'
            ? window.getKKMForMapel(mapel, pRapor)
            : ((pRapor['KKM'] !== undefined && pRapor['KKM'] !== '' && !isNaN(parseFloat(pRapor['KKM']))) ? parseFloat(pRapor['KKM']) : 75);
        paginatedData.forEach((s, i) => {
            const nis = s.nis;
            const nama = s.nama;
            const gradeInfo = typeof window.resolveStudentRaporGrade === 'function'
                ? window.resolveStudentRaporGrade(s, mapel)
                : { finalText: calculateNilaiAkhir(nis, mapel), finalNum: parseFloat(calculateNilaiAkhir(nis, mapel)), converted: false, rawText: '' };
            const finalGrade = gradeInfo.finalText;
            const finalNum = gradeInfo.finalNum;
            const isBelowKkm = !isNaN(finalNum) && finalNum > 0 && finalNum < kkmRapor;

            const savedNarasi = window.appData.narasiCache && window.appData.narasiCache[nis] ? window.appData.narasiCache[nis] : { tertinggi: '', terendah: '' };
            const autoRaporDesc = (!savedNarasi.tertinggi || !savedNarasi.terendah) && typeof window.buildAutoCapaianDeskripsi === 'function'
                ? window.buildAutoCapaianDeskripsi(s, mapel, kkmRapor)
                : { tertinggi: '', terendah: '' };
            const displayTinggi = savedNarasi.tertinggi || autoRaporDesc.tertinggi || '';
            const displayRendah = savedNarasi.terendah || autoRaporDesc.terendah || '';
            const kelasSub = showRaporKelas ? `<div style="font-size:11px; color:var(--text-muted);">${escapeHtml(s.kelas || '')}${s.menu ? ' • Menu ' + escapeHtml(s.menu) : ''}</div>` : '';
            const convSubRapor = gradeInfo.converted ? `<div style="font-size:10.5px; font-weight:500; color:var(--text-muted);">Konversi ON (Asli: ${gradeInfo.rawText})</div>` : '';
            const kkmBadgeRapor = isBelowKkm ? `<div><span class="badge-below-kkm">Di Bawah KKM</span></div>` : '';

            html += `
                <tr data-nis="${nis}" class="${isBelowKkm ? 'rekap-row-below-kkm' : ''}">
                    <td style="text-align:center;"><input type="checkbox" class="rapor-checkbox" value="${nis}"></td>
                    <td style="font-weight: 500;">${nama}${kelasSub}</td>
                    <td style="text-align: center; font-weight: bold; color: ${isBelowKkm ? '#ef4444' : 'var(--primary-color)'};">${finalGrade}${convSubRapor}${kkmBadgeRapor}</td>
                    <td><textarea class="catatan-input narasi-tinggi" data-nis="${nis}" rows="2" style="font-size:12px;" placeholder="Klik Auto Generate...">${escapeHtml(displayTinggi)}</textarea></td>
                    <td><textarea class="catatan-input narasi-rendah" data-nis="${nis}" rows="2" style="font-size:12px;" placeholder="Klik Auto Generate...">${escapeHtml(displayRendah)}</textarea></td>
                </tr>
                `;
        });
        tbody.innerHTML = html;

        if (document.getElementById('rapor-info')) {
            document.getElementById('rapor-info').textContent = `Menampilkan ${startIndex + 1}-${endIndex} dari ${totalData} data`;
            document.getElementById('rapor-pages').textContent = `Halaman ${window.appData.raporPage} dari ${totalPages}`;
            document.getElementById('rapor-prev').disabled = window.appData.raporPage <= 1;
            document.getElementById('rapor-next').disabled = window.appData.raporPage >= totalPages;
        }

        // Uncheck 'Select All' when page changes
        const selectAll = document.getElementById('selectAllRapor');
        if (selectAll) selectAll.checked = false;
    };

    window.toggleSelectAllRapor = function (source) {
        const checkboxes = document.querySelectorAll('.rapor-checkbox');
        checkboxes.forEach(cb => cb.checked = source.checked);
    };

    window.exportExcelRapor = function () {
        const checkboxes = document.querySelectorAll('.rapor-checkbox:checked');
        const trs = document.querySelectorAll('#rapor-tbody tr[data-nis]');

        if (trs.length === 0) {
            Swal.fire('Info', 'Tidak ada data di tabel untuk diekspor.', 'info');
            return;
        }

        let dataToExport = [];
        let indexNo = 1;

        trs.forEach((tr) => {
            const nis = tr.getAttribute('data-nis');
            const checkbox = tr.querySelector('.rapor-checkbox');

            // If checkboxes are checked, only export selected. If none checked, export all.
            if (checkboxes.length > 0 && !checkbox.checked) return;

            const nama = tr.children[1].textContent.trim();
            const nilaiAkhir = tr.children[2].textContent.trim();
            const tinggi = tr.querySelector('.narasi-tinggi')?.value || '';
            const rendah = tr.querySelector('.narasi-rendah')?.value || '';

            dataToExport.push({
                'No': indexNo++,
                'NIS': nis,
                'Nama Siswa': nama,
                'Nilai Akhir': parseFloat(nilaiAkhir) || 0,
                'Capaian Tertinggi': tinggi,
                'Capaian Terendah': rendah
            });
        });

        if (dataToExport.length === 0) {
            Swal.fire('Info', 'Tidak ada data yang diproses untuk diekspor.', 'info');
            return;
        }

        const kelas = document.getElementById('rapor-kelas')?.value || 'Unknown';
        const mapel = document.getElementById('rapor-mapel')?.value || 'Unknown';

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(dataToExport);

        // Adjust column widths
        const wscols = [
            { wch: 5 },  // No
            { wch: 15 }, // NIS
            { wch: 35 }, // Nama Siswa
            { wch: 12 }, // Nilai Akhir
            { wch: 60 }, // Capaian Tertinggi
            { wch: 60 }  // Capaian Terendah
        ];
        ws['!cols'] = wscols;

        XLSX.utils.book_append_sheet(wb, ws, "Data Rapor");
        XLSX.writeFile(wb, `Data_Rapor_${kelas}_${mapel}.xlsx`);
    };

    document.getElementById('rapor-kelas')?.addEventListener('change', () => {
        window.appData.raporPage = 1;
        window.renderRaporTable();
        if (typeof window.refreshNilaiSilently === 'function') window.refreshNilaiSilently({ includeNarasi: true });
    });
    document.getElementById('rapor-mapel')?.addEventListener('change', () => {
        window.appData.raporPage = 1;
        window.renderRaporTable();
        if (typeof window.refreshNilaiSilently === 'function') window.refreshNilaiSilently({ includeNarasi: true });
    });
    document.getElementById('rapor-menu')?.addEventListener('change', () => { window.appData.raporPage = 1; window.renderRaporTable(); });
    document.getElementById('rapor-search')?.addEventListener('input', () => { window.appData.raporPage = 1; window.renderRaporTable(); });

    document.getElementById('rapor-prev')?.addEventListener('click', () => {
        if (window.appData.raporPage > 1) {
            window.appData.raporPage--;
            window.renderRaporTable();
        }
    });
    document.getElementById('rapor-next')?.addEventListener('click', () => {
        window.appData.raporPage++;
        window.renderRaporTable();
    });

    function resolveStudentRaporGrade(siswaObj, mapel) {
        if (typeof window.computeStudentRekap !== 'function') {
            return { rawNum: 0, rawText: '0', finalNum: 0, finalText: '0', converted: false, config: null };
        }
        const sObj = typeof siswaObj === 'object' && siswaObj ? siswaObj : { nis: siswaObj };
        const res = window.computeStudentRekap(sObj, mapel);
        const rawNum = res.finalGradeNum;
        const rawText = rawNum !== null && rawNum !== undefined && !isNaN(rawNum) ? Number(rawNum).toFixed(1) : '0';
        if (rawNum === null || rawNum === undefined || isNaN(rawNum)) {
            return { rawNum: null, rawText: '0', finalNum: 0, finalText: '0', converted: false, config: null };
        }

        const studentMatch = (!sObj.kelas && Array.isArray(window.appData.siswa))
            ? (window.appData.siswa.find(st => String(st.nis).trim() === String(sObj.nis).trim()) || sObj)
            : sObj;
        const cfg = typeof findMatchingKonversiConfig === 'function'
            ? findMatchingKonversiConfig(studentMatch.kelas || '', studentMatch.menu || '', mapel, false)
            : null;
        if (cfg && cfg.aktif) {
            const saved = typeof findSavedKonversiNilaiRow === 'function'
                ? findSavedKonversiNilaiRow(cfg.configKey, studentMatch.nis, mapel)
                : null;
            let convFinal = null;
            if (saved && saved.aktif && saved.nilaiAkhirKonversi !== null && saved.nilaiAsli !== null && Math.abs(saved.nilaiAsli - rawNum) < 0.05) {
                convFinal = Number(saved.nilaiAkhirKonversi);
            } else if (typeof applyLinearConversionSingle === 'function') {
                const applied = applyLinearConversionSingle(rawNum, cfg);
                if (applied) convFinal = applied.finalConv;
            }
            if (convFinal !== null && !isNaN(convFinal)) {
                const digits = Math.max(0, Math.min(2, parseInt(cfg.pembulatan, 10) || 0));
                return {
                    rawNum,
                    rawText,
                    finalNum: convFinal,
                    finalText: formatScoreDisplay(convFinal, digits),
                    converted: true,
                    config: cfg
                };
            }
        }
        return { rawNum, rawText, finalNum: rawNum, finalText: rawText, converted: false, config: null };
    }
    window.resolveStudentRaporGrade = resolveStudentRaporGrade;

    function calculateNilaiAkhir(nis, mapel) {
        return resolveStudentRaporGrade({ nis }, mapel).finalText;
    }

    window.generateNarasiBulk = function () {
        const mapel = document.getElementById('rapor-mapel').value;
        const kelas = document.getElementById('rapor-kelas').value;
        if (!kelas || !mapel) {
            Swal.fire('Info', 'Pilih Kelas dan Mata Pelajaran terlebih dahulu.', 'info');
            return;
        }

        const pRaporGen = window.appData.pengaturan || {};
        const kkmRaporGen = typeof window.getKKMForMapel === 'function'
            ? window.getKKMForMapel(mapel, pRaporGen)
            : 75;
        const trs = document.querySelectorAll('#rapor-tbody tr[data-nis]');

        trs.forEach(tr => {
            const nis = tr.getAttribute('data-nis');
            const generated = typeof window.buildAutoCapaianDeskripsi === 'function'
                ? window.buildAutoCapaianDeskripsi({ nis }, mapel, kkmRaporGen)
                : { tertinggi: '', terendah: '' };

            if (generated.tertinggi || generated.terendah) {
                const tinggiText = generated.tertinggi;
                const rendahText = generated.terendah;

                // Update DOM textareas
                const elTinggi = tr.querySelector('.narasi-tinggi');
                const elRendah = tr.querySelector('.narasi-rendah');
                if (elTinggi) elTinggi.value = tinggiText;
                if (elRendah) elRendah.value = rendahText;

                // Save to cache
                window.appData.narasiCache = window.appData.narasiCache || {};
                window.appData.narasiCache[nis] = {
                    nis: nis,
                    tertinggi: tinggiText,
                    terendah: rendahText
                };
            }
        });

        Swal.fire({
            title: 'Berhasil',
            text: 'Semua narasi pada halaman ini berhasil di-generate.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
        });
    };

    window.simpanSemuaNarasi = function () {
        if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Narasi Rapor')) return;
        const trs = document.querySelectorAll('#rapor-tbody tr[data-nis]');
        if (trs.length === 0) {
            Swal.fire('Info', 'Tidak ada data siswa untuk disimpan.', 'info');
            return;
        }

        let payloadArray = [];
        trs.forEach(tr => {
            const nis = tr.getAttribute('data-nis');
            const tinggi = tr.querySelector('.narasi-tinggi')?.value || '';
            const rendah = tr.querySelector('.narasi-rendah')?.value || '';

            const data = {
                nis: nis,
                tertinggi: tinggi,
                terendah: rendah
            };
            payloadArray.push(data);

            // Save locally
            window.appData.narasiCache = window.appData.narasiCache || {};
            window.appData.narasiCache[nis] = data;
        });

        const btn = document.getElementById('btn-simpan-narasi-bulk');
        const oldText = btn.innerHTML;
        btn.innerHTML = 'Menyimpan...';
        btn.disabled = true;

        if (typeof google !== 'undefined' && google.script) {
            google.script.run
                .withSuccessHandler(res => {
                    btn.innerHTML = oldText;
                    btn.disabled = false;
                    if (res.success) {
                        Swal.fire({ title: 'Berhasil', text: 'Semua narasi berhasil disimpan.', icon: 'success', timer: 1500, showConfirmButton: false });
                    } else {
                        Swal.fire('Gagal', res.message, 'error');
                    }
                })
                .withFailureHandler(err => {
                    btn.innerHTML = oldText;
                    btn.disabled = false;
                    Swal.fire('Error', String(err), 'error');
                })
                .simpanNarasiBulkBackend(payloadArray, typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
        } else {
            setTimeout(() => {
                btn.innerHTML = oldText;
                btn.disabled = false;
                Swal.fire({ title: 'Tersimpan (Lokal)', text: 'Semua narasi berhasil disimpan di cache lokal.', icon: 'success', timer: 1500, showConfirmButton: false });
            }, 1000);
        }
    };
    function loadDataNarasi() {
        if (typeof google !== 'undefined' && google.script) {
            google.script.run
                .withSuccessHandler(function (response) {
                    window.appData.narasiCache = {};
                    if (response.success && response.data) {
                        response.data.forEach(item => {
                            window.appData.narasiCache[item.nis] = item;
                        });
                    }
                })
                .withFailureHandler(function (error) {
                    console.error("Gagal load Data Narasi:", error);
                })
                .getSemuaNarasi(typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
        }
    }

    // =========================================================================
    // CETAK RAPOR RESMI A4 (KURIKULUM MERDEKA - WAJIB/PILIHAN/KOKURIKULER/EKSKUL)
    // =========================================================================
    const RAPOR_WAJIB_ORDER = [
        'pendidikan agama', 'pendidikan pancasila', 'bahasa indonesia', 'bahasa inggris',
        'matematika (umum)', 'matematika umum', 'matematika', 'sejarah',
        'pendidikan jasmani', 'pjok', 'seni dan budaya', 'seni budaya',
        'muatan lokal', 'bahasa daerah', 'bahasa sunda'
    ];

    const DEFAULT_RAPOR_CATATAN_WALI = 'Barakallah shalihah, pertahankan hal-hal baik yang telah dilakukan dan terus tingkatkan kualitas diri. Jadikan setiap tantangan sebagai kesempatan untuk belajar menjadi pribadi yang lebih tangguh, mandiri, dan bertanggung jawab. Teruslah bersemangat dalam menuntut ilmu, menjaga akhlak, dan memberikan yang terbaik dalam setiap kesempatan.';

    function createDefaultKokurikuler(kegiatanName) {
        const keg = String(kegiatanName || 'Project Based Learning').trim() || 'Project Based Learning';
        return {
            kegiatan: keg,
            pembuka: `Pada semester ini, ananda menunjukkan capaian yang sangat baik dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler ${keg}.`,
            dimensi: [
                { dimensi: 'penalaran kritis', subdimensi: 'penyampaian argumentasi', predikat: 'mahir' },
                { dimensi: 'kreativitas', subdimensi: 'karya', predikat: 'mahir' },
                { dimensi: 'kolaborasi', subdimensi: 'kerja sama', predikat: 'mahir' }
            ]
        };
    }

    function createDefaultEkskulList() {
        return [
            { nama: 'Pramuka Wajib', keterangan: 'Ananda {NAMA} menunjukkan penguasaan pengetahuan dan keterampilan kepramukaan yang sangat baik, disertai sikap disiplin, tanggung jawab, mandiri, peduli, serta mampu bekerja sama dan menerapkan nilai-nilai Dasa Darma dalam kegiatan sehari-hari.' },
            { nama: 'Memanah Wajib', keterangan: 'Ananda {NAMA} mampu menerapkan posisi berdiri (Munasabatul Intisob) dengan tepat, memahami dan melaksanakan teknik memanah 5 rukun secara sangat baik, serta memiliki akurasi tembakan yang tinggi dan konsisten.' },
            { nama: 'Berkuda Wajib', keterangan: 'Ananda {NAMA} mampu melakukan teknik pegang rein, sikap duduk, posisi kaki, handling, balancing, serta instruksi gerak dengan sangat baik dan konsisten.' },
            { nama: 'Club Renang', keterangan: 'Ananda {NAMA} menunjukkan semangat dan kedisiplinan sangat baik dalam mengikuti kegiatan ekstrakurikuler renang. Ananda juga sangat aktif selama proses pembelajaran serta menunjukkan perkembangan keterampilan dalam menguasai tiga gaya renang.' },
            { nama: 'Tata Boga', keterangan: 'Ananda {NAMA} menunjukkan kemampuan yang sangat baik dalam mengikuti kegiatan ekstrakurikuler Tata Boga. Ananda mampu mengikuti rangkaian kegiatan praktik dengan baik serta menunjukkan keterampilan dalam mengolah berbagai jenis hidangan, mulai dari hidangan berat, aneka makanan ringan, kudapan manis, hingga aneka minuman. Ananda juga menunjukkan sikap disiplin, tanggung jawab, dan kerja sama yang sangat baik selama kegiatan praktik.' }
        ];
    }

    function getAllKnownMapelsForRapor() {
        const set = new Set();
        (window.appData.nilaiData || []).forEach(n => { if (n.mapel) set.add(String(n.mapel).trim()); });
        (window.appData.atp || []).forEach(a => { if (a.mapel) set.add(String(a.mapel).trim()); });
        (window.appData.daftarMapel || []).forEach(m => { if (m) set.add(String(m).trim()); });
        const sel = document.getElementById('rapor-mapel');
        if (sel) {
            Array.from(sel.options || []).forEach(o => { if (o.value) set.add(String(o.value).trim()); });
        }
        return Array.from(set).sort((a, b) => {
            const rank = (name) => {
                const low = name.toLowerCase();
                const isLanjut = /tingkat lanjut/i.test(low);
                if (!isLanjut) {
                    const idx = RAPOR_WAJIB_ORDER.findIndex(k => low.includes(k));
                    if (idx !== -1) return idx;
                }
                return 100;
            };
            const ra = rank(a), rb = rank(b);
            if (ra !== rb) return ra - rb;
            return a.localeCompare(b, 'id');
        });
    }

    function getDefaultRaporMapelGroup(mapelName) {
        const cfg = window.appData.raporMapelConfig || {};
        if (cfg[mapelName] === 'Wajib' || cfg[mapelName] === 'Pilihan') {
            return cfg[mapelName];
        }
        const low = String(mapelName || '').toLowerCase();
        if (/tingkat lanjut|ekonomi|informatika|biologi|fisika|kimia|sosiologi|geografi|antropologi|bahasa arab|bahasa jepang/i.test(low)) {
            return 'Pilihan';
        }
        return 'Wajib';
    }

    function ensureRaporCetakState() {
        if (!window.appData.raporLengkapByNis) window.appData.raporLengkapByNis = {};
        if (!window.appData.raporAbsensiByNis) window.appData.raporAbsensiByNis = {};
        if (!window.appData.raporMapelConfig) {
            let parsedCfg = {};
            try {
                const rawCfg = window.appData.pengaturan && window.appData.pengaturan['Rapor Mapel Config'];
                if (rawCfg) parsedCfg = JSON.parse(String(rawCfg));
            } catch (_e) {}
            window.appData.raporMapelConfig = parsedCfg;
        }
    }

    window.switchRaporTab = function (tabName) {
        const tgt = tabName === 'cetak' ? 'cetak' : 'narasi';
        window.appData.activeRaporTab = tgt;
        document.getElementById('tab-rapor-narasi')?.classList.toggle('active', tgt === 'narasi');
        document.getElementById('tab-rapor-cetak')?.classList.toggle('active', tgt === 'cetak');
        const pNarasi = document.getElementById('rapor-pane-narasi');
        const pCetak = document.getElementById('rapor-pane-cetak');
        if (pNarasi) pNarasi.style.display = tgt === 'narasi' ? 'block' : 'none';
        if (pCetak) pCetak.style.display = tgt === 'cetak' ? 'block' : 'none';

        if (tgt === 'cetak') {
            ensureRaporCetakState();
            const kSel = document.getElementById('rapor-cetak-kelas');
            if (kSel && !kSel.value && (window.appData.kelasList || []).length > 0) {
                const mainKelas = document.getElementById('rapor-kelas')?.value;
                kSel.value = (mainKelas && Array.from(kSel.options || []).some(o => o.value === mainKelas))
                    ? mainKelas
                    : window.appData.kelasList[0];
            }
            initRaporTemplateInputs();
            renderRaporMapelGroupChips();
            populateRaporCetakSiswaDropdown();
            if (!window.appData.__raporLengkapLoadedOnce) {
                window.loadRaporLengkapData(false);
            } else {
                loadCurrentStudentIntoRaporEditor();
                window.renderOfficialRaporPreview();
            }
        } else if (typeof window.renderRaporTable === 'function') {
            window.renderRaporTable();
        }
    };

    function formatTitimangsaWib() {
        const d = typeof getWibNowDate === 'function' ? getWibNowDate() : new Date();
        const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        const p = window.appData.pengaturan || {};
        const addr = String(p['Alamat Sekolah'] || '');
        const city = /bandung/i.test(addr) ? 'Bandung' : (String(p['Kota Sekolah'] || 'Bandung').trim() || 'Bandung');
        return `${city}, ${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
    }

    function inferFaseFromKelas(kelasStr) {
        const k = String(kelasStr || '').trim().toUpperCase();
        if (/^XII|^XI\b|^XI\s|^11\b|^12\b/.test(k)) return 'F';
        if (/^X\b|^X\s|^10\b/.test(k)) return 'E';
        return 'F';
    }

    function initRaporTemplateInputs() {
        const p = window.appData.pengaturan || {};
        const curUser = window.appData.currentUser || {};
        const kelasVal = document.getElementById('rapor-cetak-kelas')?.value || '';

        const faseEl = document.getElementById('rapor-cetak-fase');
        if (faseEl && !faseEl.value) faseEl.value = inferFaseFromKelas(kelasVal);

        const titiEl = document.getElementById('rapor-cetak-titimangsa');
        if (titiEl && !titiEl.value) {
            titiEl.value = String(p['Titimangsa Rapor'] || '').trim() || formatTitimangsaWib();
        }

        const waliNamaEl = document.getElementById('rapor-cetak-wali-nama');
        if (waliNamaEl && !waliNamaEl.value) {
            waliNamaEl.value = String(p['Nama Guru'] || curUser.nama || '').trim();
        }

        const kepsekNipyEl = document.getElementById('rapor-cetak-kepsek-nipy');
        if (kepsekNipyEl && !kepsekNipyEl.value && p['NIPY Kepala Sekolah']) {
            kepsekNipyEl.value = String(p['NIPY Kepala Sekolah']).trim();
        }
    }

    window.renderRaporMapelGroupChips = function () {
        const wrap = document.getElementById('rapor-mapel-group-chips');
        if (!wrap) return;
        ensureRaporCetakState();
        const mapels = getAllKnownMapelsForRapor();
        if (mapels.length === 0) {
            wrap.innerHTML = '<span style="font-size:12px; color:var(--text-muted);">Belum ada mata pelajaran terdeteksi.</span>';
            return;
        }
        wrap.innerHTML = mapels.map(m => {
            const grp = getDefaultRaporMapelGroup(m);
            const isWajib = grp === 'Wajib';
            const escM = escapeHtml(m);
            return `
                <button type="button" class="rapor-mapel-chip ${isWajib ? 'is-wajib' : 'is-pilihan'}" onclick="toggleRaporMapelGroup('${escM}')" title="Klik untuk ubah Wajib / Pilihan">
                    <span>${escapeHtml(m)}</span>
                    <span style="font-size:10px; opacity:0.85; padding:1px 6px; border-radius:999px; background:rgba(255,255,255,0.22);">${grp}</span>
                </button>
            `;
        }).join('');
    };

    window.toggleRaporMapelGroup = function (mapelName) {
        ensureRaporCetakState();
        const cur = getDefaultRaporMapelGroup(mapelName);
        window.appData.raporMapelConfig[mapelName] = cur === 'Wajib' ? 'Pilihan' : 'Wajib';
        renderRaporMapelGroupChips();
        window.renderOfficialRaporPreview();
    };

    function getRaporCetakFilteredStudents() {
        const kelas = document.getElementById('rapor-cetak-kelas')?.value || '';
        const menu = String(document.getElementById('rapor-cetak-menu')?.value || '').trim();
        let list = typeof window.getSiswaByKelas === 'function'
            ? window.getSiswaByKelas(kelas)
            : (window.appData.siswa || []).slice();
        if (menu) {
            list = list.filter(s => String(s.menu || '').trim() === menu);
        }
        return list.slice().sort(compareStudentNames);
    }

    function populateRaporCetakSiswaDropdown() {
        const sel = document.getElementById('rapor-cetak-siswa');
        if (!sel) return;
        const students = getRaporCetakFilteredStudents();
        const prev = sel.value;
        if (students.length === 0) {
            sel.innerHTML = '<option value="">Tidak ada murid untuk filter ini</option>';
            return;
        }
        sel.innerHTML = students.map(s => `<option value="${escapeHtml(s.nis)}">${escapeHtml(s.nama)} (${escapeHtml(s.kelas)} • ${escapeHtml(s.nis)})</option>`).join('');
        if (prev && students.some(s => String(s.nis) === String(prev))) {
            sel.value = prev;
        }
    }

    window.onRaporCetakKelasChange = function () {
        const kelas = document.getElementById('rapor-cetak-kelas')?.value || '';
        const faseEl = document.getElementById('rapor-cetak-fase');
        if (faseEl && kelas) faseEl.value = inferFaseFromKelas(kelas);
        populateRaporCetakSiswaDropdown();
        loadCurrentStudentIntoRaporEditor();
        window.renderOfficialRaporPreview();
    };

    window.onRaporCetakSiswaChange = function () {
        loadCurrentStudentIntoRaporEditor();
        window.renderOfficialRaporPreview();
    };

    window.stepRaporCetakSiswa = function (delta) {
        const sel = document.getElementById('rapor-cetak-siswa');
        if (!sel || !sel.options || sel.options.length === 0) return;
        const nextIdx = Math.max(0, Math.min(sel.options.length - 1, sel.selectedIndex + delta));
        if (nextIdx !== sel.selectedIndex) {
            sel.selectedIndex = nextIdx;
            window.onRaporCetakSiswaChange();
        }
    };

    function getSelectedRaporStudent() {
        const nis = document.getElementById('rapor-cetak-siswa')?.value || '';
        if (!nis) return null;
        return (window.appData.siswa || []).find(s => String(s.nis) === String(nis)) || null;
    }

    function renderKokDimensiEditorRows(dimList) {
        const wrap = document.getElementById('rapor-kok-dimensi-list');
        if (!wrap) return;
        const rows = Array.isArray(dimList) && dimList.length > 0 ? dimList : createDefaultKokurikuler().dimensi;
        wrap.innerHTML = rows.map((d, idx) => `
            <div class="rapor-kok-dim-row" style="display:grid; grid-template-columns: 1fr 1.2fr 85px 28px; gap:5px; align-items:center;">
                <input type="text" class="kok-dim-name" value="${escapeHtml(d.dimensi || '')}" placeholder="Dimensi (mis. penalaran kritis)" style="font-size:11.5px; padding:5px 7px;" oninput="renderOfficialRaporPreview()">
                <input type="text" class="kok-dim-sub" value="${escapeHtml(d.subdimensi || '')}" placeholder="Subdimensi" style="font-size:11.5px; padding:5px 7px;" oninput="renderOfficialRaporPreview()">
                <input type="text" class="kok-dim-pred" value="${escapeHtml(d.predikat || 'mahir')}" placeholder="mahir" style="font-size:11.5px; padding:5px 7px;" oninput="renderOfficialRaporPreview()">
                <button type="button" class="btn-secondary" onclick="this.parentElement.remove(); renderOfficialRaporPreview();" style="padding:4px; font-size:11px; color:#ef4444;" title="Hapus">✕</button>
            </div>
        `).join('');
    }

    window.addRaporKokDimensiRow = function () {
        const cur = readKokurikulerFromEditor();
        cur.dimensi.push({ dimensi: '', subdimensi: '', predikat: 'mahir' });
        renderKokDimensiEditorRows(cur.dimensi);
        window.renderOfficialRaporPreview();
    };

    function readKokurikulerFromEditor() {
        const kegiatan = document.getElementById('rapor-kok-kegiatan')?.value || 'Project Based Learning';
        const pembuka = document.getElementById('rapor-kok-pembuka')?.value || '';
        const dimRows = Array.from(document.querySelectorAll('#rapor-kok-dimensi-list .rapor-kok-dim-row')).map(row => ({
            dimensi: row.querySelector('.kok-dim-name')?.value.trim() || '',
            subdimensi: row.querySelector('.kok-dim-sub')?.value.trim() || '',
            predikat: row.querySelector('.kok-dim-pred')?.value.trim() || 'mahir'
        })).filter(d => d.dimensi || d.subdimensi);
        return { kegiatan, pembuka, dimensi: dimRows };
    }

    function renderEkskulEditorRows(ekskulList) {
        const wrap = document.getElementById('rapor-ekskul-editor-list');
        if (!wrap) return;
        const rows = Array.isArray(ekskulList) && ekskulList.length > 0 ? ekskulList : createDefaultEkskulList();
        wrap.innerHTML = rows.map(ex => `
            <div class="rapor-ekskul-edit-row" style="border:1px solid var(--border-color); border-radius:7px; padding:7px; background:var(--card-bg);">
                <div style="display:flex; gap:6px; align-items:center; margin-bottom:4px;">
                    <input type="text" class="eks-nama" value="${escapeHtml(ex.nama || '')}" placeholder="Nama Ekstrakurikuler" style="flex:1; font-size:12px; font-weight:600; padding:4px 7px;" oninput="renderOfficialRaporPreview()">
                    <button type="button" class="btn-secondary" onclick="this.closest('.rapor-ekskul-edit-row').remove(); renderOfficialRaporPreview();" style="padding:3px 7px; font-size:11px; color:#ef4444;" title="Hapus">✕</button>
                </div>
                <textarea class="eks-ket" rows="2" style="width:100%; font-size:11.5px; padding:4px 7px;" placeholder="Keterangan capaian..." oninput="renderOfficialRaporPreview()">${escapeHtml(ex.keterangan || '')}</textarea>
            </div>
        `).join('');
    }

    window.addRaporEkskulRow = function () {
        const cur = readEkskulFromEditor();
        cur.push({ nama: '', keterangan: 'Ananda {NAMA} aktif mengikuti kegiatan ekstrakurikuler dengan baik.' });
        renderEkskulEditorRows(cur);
        window.renderOfficialRaporPreview();
    };

    function readEkskulFromEditor() {
        return Array.from(document.querySelectorAll('#rapor-ekskul-editor-list .rapor-ekskul-edit-row')).map(row => ({
            nama: row.querySelector('.eks-nama')?.value.trim() || '',
            keterangan: row.querySelector('.eks-ket')?.value.trim() || ''
        })).filter(x => x.nama || x.keterangan);
    }

    window.applyDefaultCatatanWali = function () {
        const el = document.getElementById('rapor-cetak-catatan');
        if (el) {
            el.value = DEFAULT_RAPOR_CATATAN_WALI;
            window.renderOfficialRaporPreview();
        }
    };

    window.syncAbsensiToCurrentRapor = function (showToast) {
        ensureRaporCetakState();
        const student = getSelectedRaporStudent();
        if (!student) return;
        const abs = window.appData.raporAbsensiByNis[student.nis] || { S: 0, I: 0, A: 0 };
        const sEl = document.getElementById('rapor-cetak-sakit');
        const iEl = document.getElementById('rapor-cetak-izin');
        const aEl = document.getElementById('rapor-cetak-alfa');
        if (sEl) sEl.value = abs.S || 0;
        if (iEl) iEl.value = abs.I || 0;
        if (aEl) aEl.value = abs.A || 0;
        window.renderOfficialRaporPreview();
        if (showToast) {
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Absensi ditarik: S=${abs.S}, I=${abs.I}, A=${abs.A}`, timer: 1800, showConfirmButton: false });
        }
    };

    function loadCurrentStudentIntoRaporEditor() {
        ensureRaporCetakState();
        const student = getSelectedRaporStudent();
        const rec = student ? (window.appData.raporLengkapByNis[student.nis] || null) : null;
        const abs = student ? (window.appData.raporAbsensiByNis[student.nis] || { S: 0, I: 0, A: 0 }) : { S: 0, I: 0, A: 0 };

        const kok = (rec && rec.kokurikuler) ? rec.kokurikuler : createDefaultKokurikuler();
        const kokKeg = document.getElementById('rapor-kok-kegiatan');
        const kokPem = document.getElementById('rapor-kok-pembuka');
        if (kokKeg) kokKeg.value = kok.kegiatan || 'Project Based Learning';
        if (kokPem) kokPem.value = kok.pembuka || createDefaultKokurikuler().pembuka;
        renderKokDimensiEditorRows(kok.dimensi);

        const eks = (rec && Array.isArray(rec.ekskul) && rec.ekskul.length > 0) ? rec.ekskul : createDefaultEkskulList();
        renderEkskulEditorRows(eks);

        const catEl = document.getElementById('rapor-cetak-catatan');
        if (catEl) catEl.value = (rec && rec.catatanWali) ? rec.catatanWali : DEFAULT_RAPOR_CATATAN_WALI;

        const sEl = document.getElementById('rapor-cetak-sakit');
        const iEl = document.getElementById('rapor-cetak-izin');
        const aEl = document.getElementById('rapor-cetak-alfa');
        if (sEl) sEl.value = (rec && rec.sakit !== null && rec.sakit !== undefined) ? rec.sakit : (abs.S || 0);
        if (iEl) iEl.value = (rec && rec.izin !== null && rec.izin !== undefined) ? rec.izin : (abs.I || 0);
        if (aEl) aEl.value = (rec && rec.alfa !== null && rec.alfa !== undefined) ? rec.alfa : (abs.A || 0);

        if (rec && rec.waliKelas) {
            const wEl = document.getElementById('rapor-cetak-wali-nama');
            if (wEl) wEl.value = rec.waliKelas;
        }
        if (rec && rec.nipyWali !== undefined && rec.nipyWali !== '') {
            const wnEl = document.getElementById('rapor-cetak-wali-nipy');
            if (wnEl) wnEl.value = rec.nipyWali;
        }
        if (rec && rec.titimangsa) {
            const tEl = document.getElementById('rapor-cetak-titimangsa');
            if (tEl) tEl.value = rec.titimangsa;
        }
    }

    function cleanOfficialNarrativeText(rawStr) {
        let s = String(rawStr || '').trim().replace(/\s+\./g, '.');
        if (!s) return '';
        // Hapus pengulangan kalimat identik bila ada duplikasi
        const parts = s.split(/(?<=[.])\s+/);
        const seen = new Set();
        const deduped = [];
        parts.forEach(p => {
            const key = p.trim().toLowerCase();
            if (key && !seen.has(key)) {
                seen.add(key);
                deduped.push(p.trim());
            }
        });
        return deduped.join(' ');
    }

    function getStudentSubjectRowsForOfficialRapor(student) {
        const mapels = getAllKnownMapelsForRapor();
        const p = window.appData.pengaturan || {};
        const wajibRows = [];
        const pilihanRows = [];

        mapels.forEach(mapel => {
            const hasScore = (window.appData.nilaiData || []).some(n =>
                String(n.mapel || '').trim() === mapel &&
                String(n.nis || '').trim() === String(student.nis || '').trim() &&
                Array.isArray(n.scores) && n.scores.some(v => v !== '' && v !== null && !isNaN(v))
            );
            if (!hasScore) return;

            const gradeInfo = resolveStudentRaporGrade(student, mapel);
            const scoreRounded = (gradeInfo.finalNum !== null && !isNaN(gradeInfo.finalNum))
                ? Math.round(gradeInfo.finalNum)
                : '-';
            const kkmVal = typeof window.getKKMForMapel === 'function' ? window.getKKMForMapel(mapel, p) : 75;
            const autoDesc = typeof window.buildAutoCapaianDeskripsi === 'function'
                ? window.buildAutoCapaianDeskripsi(student, mapel, kkmVal)
                : { tertinggi: '', terendah: '' };

            const tinggiClean = cleanOfficialNarrativeText(autoDesc.tertinggi);
            const rendahClean = cleanOfficialNarrativeText(autoDesc.terendah);
            const descLines = [];
            if (tinggiClean) descLines.push(tinggiClean);
            if (rendahClean && rendahClean !== tinggiClean) descLines.push(rendahClean);

            const rowObj = {
                mapel,
                nilai: scoreRounded,
                deskripsiHtml: descLines.length > 0 ? descLines.map(l => escapeHtml(l)).join('<br>') : '-'
            };
            if (getDefaultRaporMapelGroup(mapel) === 'Pilihan') pilihanRows.push(rowObj);
            else wajibRows.push(rowObj);
        });

        return { wajibRows, pilihanRows };
    }

    function buildOfficialRaporPagesHtml(student, dataOverride) {
        if (!student) return '<div class="empty-state">Data murid belum dipilih.</div>';
        const p = window.appData.pengaturan || {};
        const schoolName = String(p['Nama Sekolah'] || 'SMA DAARUT TAUHIID BOARDING SCHOOL PUTRI').trim();
        const schoolAddr = String(p['Alamat Sekolah'] || 'Jl. Gegerkalong Girang No. 67').trim();
        const logoRaw = String(p['Link Logo'] || '').trim();
        const logoUrl = logoRaw && typeof normalizeWaliFotoUrl === 'function' ? normalizeWaliFotoUrl(logoRaw) : logoRaw;

        const periodPayload = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : {};
        const tpLabel = String((periodPayload && periodPayload.tahunPelajaran) || p['Tahun Pelajaran'] || '2026-2027').replace('-', '/');
        const semRaw = String((periodPayload && periodPayload.semester) || p['Semester'] || '1 / Ganjil');
        const semNo = /2|genap/i.test(semRaw) ? '2' : '1';

        const rawNisn = String(student.nisn || '').trim();
        const isUrlNisn = /^(https?:\/\/|www\.)/i.test(rawNisn) || /googleusercontent\.com|drive\.google\.com|blogspot\.com/i.test(rawNisn);
        const nisNisnLabel = (!isUrlNisn && rawNisn) ? `${student.nis || '-'} / ${rawNisn}` : (student.nis || '-');

        const faseVal = dataOverride.fase || inferFaseFromKelas(student.kelas);
        const titimangsa = dataOverride.titimangsa || formatTitimangsaWib();
        const kepsekNama = String(p['Nama Kepala Sekolah'] || 'Kepala Sekolah').trim();
        const kepsekNipy = dataOverride.nipyKepsek || String(p['NIPY Kepala Sekolah'] || '').trim();
        const waliNama = dataOverride.waliKelas || String(p['Nama Guru'] || 'Wali Kelas').trim();
        const waliNipy = dataOverride.nipyWali || '';

        const headerBlock = `
            <table class="rapor-a4-id-table">
                <tr>
                    <td style="width:26mm;">Nama Murid</td>
                    <td style="width:3mm;">:</td>
                    <td style="width:82mm;"><strong>${escapeHtml(String(student.nama || '-').toUpperCase())}</strong></td>
                    <td style="width:24mm;">Kelas</td>
                    <td style="width:3mm;">:</td>
                    <td>${escapeHtml(student.kelas || '-')}</td>
                </tr>
                <tr>
                    <td>NIS/NISN</td>
                    <td>:</td>
                    <td>${escapeHtml(nisNisnLabel)}</td>
                    <td>Fase</td>
                    <td>:</td>
                    <td>${escapeHtml(faseVal)}</td>
                </tr>
                <tr>
                    <td>Sekolah</td>
                    <td>:</td>
                    <td>${escapeHtml(schoolName.toUpperCase())}</td>
                    <td>Semester</td>
                    <td>:</td>
                    <td>${escapeHtml(semNo)}</td>
                </tr>
                <tr>
                    <td>Alamat</td>
                    <td>:</td>
                    <td>${escapeHtml(schoolAddr)}</td>
                    <td>Tahun Ajaran</td>
                    <td>:</td>
                    <td>${escapeHtml(tpLabel)}</td>
                </tr>
            </table>
        `;

        const watermarkHtml = logoUrl
            ? `<div class="rapor-a4-watermark"><img src="${escapeHtml(logoUrl)}" referrerpolicy="no-referrer" alt=""></div>`
            : '';

        const wrapPage = (innerHtml, pageNo) => `
            <div class="rapor-a4-page">
                ${watermarkHtml}
                <div class="rapor-a4-content">
                    ${headerBlock}
                    ${innerHtml}
                </div>
                <div class="rapor-a4-footer">
                    <span>${escapeHtml(student.kelas || '-')} &nbsp;|&nbsp; ${escapeHtml(String(student.nama || '-').toUpperCase())} &nbsp;|&nbsp; ${escapeHtml(student.nis || '-')}</span>
                    <span>Halaman : ${pageNo}</span>
                </div>
            </div>
        `;

        const { wajibRows, pilihanRows } = getStudentSubjectRowsForOfficialRapor(student);
        const allSubjectsEmpty = wajibRows.length === 0 && pilihanRows.length === 0;

        // Bagi mapel agar halaman 1 menampung hingga ~10 baris rapi dan sisanya masuk awal halaman 2
        const PAGE1_CAPACITY = 10;
        const p1Wajib = wajibRows.slice(0, PAGE1_CAPACITY);
        const remAfterWajib = Math.max(0, PAGE1_CAPACITY - p1Wajib.length);
        const p1Pilihan = pilihanRows.slice(0, remAfterWajib);
        const p2WajibOverflow = wajibRows.slice(p1Wajib.length);
        const p2PilihanOverflow = pilihanRows.slice(p1Pilihan.length);

        const renderSubjectRows = (rows, startNo) => rows.map((r, i) => `
            <tr>
                <td style="text-align:center; width:8mm;">${startNo + i}</td>
                <td style="width:37mm;">${escapeHtml(r.mapel)}</td>
                <td style="text-align:center; width:17mm; font-weight:600;">${escapeHtml(String(r.nilai))}</td>
                <td style="text-align:left;">${r.deskripsiHtml}</td>
            </tr>
        `).join('');

        let p1TableRows = '';
        if (allSubjectsEmpty) {
            p1TableRows = `<tr><td colspan="4" style="text-align:center; padding:12px; color:#64748b;">Belum ada nilai masuk untuk murid ini pada periode aktif.</td></tr>`;
        } else {
            if (p1Wajib.length > 0) {
                p1TableRows += `<tr class="rapor-a4-group-row"><td colspan="4">Mata Pelajaran Wajib</td></tr>`;
                p1TableRows += renderSubjectRows(p1Wajib, 1);
            }
            if (p1Pilihan.length > 0) {
                p1TableRows += `<tr class="rapor-a4-group-row"><td colspan="4">Mata Pelajaran Pilihan</td></tr>`;
                p1TableRows += renderSubjectRows(p1Pilihan, 1);
            }
        }

        const page1Body = `
            <div class="rapor-a4-title">LAPORAN HASIL BELAJAR</div>
            <table class="rapor-a4-table">
                <thead>
                    <tr>
                        <th style="width:8mm;">No</th>
                        <th style="width:37mm;">Mata Pelajaran</th>
                        <th style="width:17mm;">Nilai Akhir</th>
                        <th>Capaian Kompetensi</th>
                    </tr>
                </thead>
                <tbody>${p1TableRows}</tbody>
            </table>
        `;

        // Halaman 2: lanjutan mapel (jika ada) + Kokurikuler + Ekstrakurikuler
        let p2OverflowHtml = '';
        if (p2WajibOverflow.length > 0 || p2PilihanOverflow.length > 0) {
            let ovRows = '';
            if (p2WajibOverflow.length > 0) {
                ovRows += renderSubjectRows(p2WajibOverflow, p1Wajib.length + 1);
            }
            if (p2PilihanOverflow.length > 0) {
                if (p1Pilihan.length === 0) ovRows += `<tr class="rapor-a4-group-row"><td colspan="4">Mata Pelajaran Pilihan</td></tr>`;
                ovRows += renderSubjectRows(p2PilihanOverflow, p1Pilihan.length + 1);
            }
            p2OverflowHtml = `
                <table class="rapor-a4-table">
                    <thead>
                        <tr>
                            <th style="width:8mm;">No</th>
                            <th style="width:37mm;">Mata Pelajaran</th>
                            <th style="width:17mm;">Nilai Akhir</th>
                            <th>Capaian Kompetensi</th>
                        </tr>
                    </thead>
                    <tbody>${ovRows}</tbody>
                </table>
            `;
        }

        const kok = dataOverride.kokurikuler || createDefaultKokurikuler();
        const kokDimLines = (kok.dimensi || []).map(d =>
            `Pada dimensi ${escapeHtml(d.dimensi)}, ananda ${escapeHtml(d.predikat || 'mahir')} dalam subdimensi ${escapeHtml(d.subdimensi)}.`
        ).join('<br>');

        const kokHtml = `
            <div class="rapor-a4-box-title">Kokurikuler</div>
            <div class="rapor-a4-box-body">
                <div>${escapeHtml(kok.pembuka || '')}</div>
                ${kokDimLines ? `<div style="margin-top:2px;">${kokDimLines}</div>` : ''}
            </div>
        `;

        const namaFirstCap = String(student.nama || 'Murid')
            .toLowerCase()
            .replace(/\b\w/g, c => c.toUpperCase());
        const eksRowsHtml = (dataOverride.ekskul || []).map((ex, i) => {
            const ketTxt = String(ex.keterangan || '-').replace(/\{NAMA\}/gi, namaFirstCap);
            return `
                <tr>
                    <td style="text-align:center; width:8mm;">${i + 1}</td>
                    <td style="width:38mm;">${escapeHtml(ex.nama || '-')}</td>
                    <td>${escapeHtml(ketTxt)}</td>
                </tr>
            `;
        }).join('') || `<tr><td colspan="3" style="text-align:center; color:#64748b;">Tidak ada catatan ekstrakurikuler.</td></tr>`;

        const ekskulHtml = `
            <table class="rapor-a4-table">
                <thead>
                    <tr>
                        <th style="width:8mm;">No</th>
                        <th style="width:38mm;">Ekstrakurikuler</th>
                        <th>Keterangan</th>
                    </tr>
                </thead>
                <tbody>${eksRowsHtml}</tbody>
            </table>
        `;

        const page2Body = p2OverflowHtml + kokHtml + ekskulHtml;

        // Halaman 3: Ketidakhadiran + Catatan Wali Kelas + Tanggapan Orang Tua + Tanda Tangan
        const page3Body = `
            <div class="rapor-a4-p3-top">
                <div>
                    <div class="rapor-a4-box-title">Ketidakhadiran</div>
                    <table class="rapor-a4-table" style="margin-bottom:0;">
                        <tr><td style="width:31mm;">Sakit</td><td style="width:3mm; border-right:none;">:</td><td style="border-left:none;">${Number(dataOverride.sakit || 0)} hari</td></tr>
                        <tr><td>Izin</td><td style="border-right:none;">:</td><td style="border-left:none;">${Number(dataOverride.izin || 0)} hari</td></tr>
                        <tr><td>Tanpa Keterangan</td><td style="border-right:none;">:</td><td style="border-left:none;">${Number(dataOverride.alfa || 0)} hari</td></tr>
                    </table>
                </div>
                <div>
                    <div class="rapor-a4-box-title">Catatan Wali Kelas</div>
                    <div class="rapor-a4-box-body" style="margin-bottom:0; min-height:20mm;">
                        ${escapeHtml(dataOverride.catatanWali || DEFAULT_RAPOR_CATATAN_WALI)}
                    </div>
                </div>
            </div>

            <div class="rapor-a4-box-title">Tanggapan Orang Tua/Wali Murid</div>
            <div class="rapor-a4-box-body" style="min-height:16mm;"></div>

            <div class="rapor-a4-sig-grid">
                <div>
                    <div>&nbsp;</div>
                    <div>Orang Tua Murid</div>
                    <div class="rapor-a4-sig-space"></div>
                    <div>........................................</div>
                </div>
                <div>
                    <div>&nbsp;</div>
                    <div>Kepala Sekolah</div>
                    <div class="rapor-a4-sig-space"></div>
                    <div class="rapor-a4-sig-name">${escapeHtml(kepsekNama)}</div>
                    <div>NIPY${kepsekNipy ? ' ' + escapeHtml(kepsekNipy) : ''}</div>
                </div>
                <div>
                    <div>${escapeHtml(titimangsa)}</div>
                    <div>Wali Kelas</div>
                    <div class="rapor-a4-sig-space"></div>
                    <div class="rapor-a4-sig-name">${escapeHtml(waliNama)}</div>
                    <div>NIPY${waliNipy ? ' ' + escapeHtml(waliNipy) : ''}</div>
                </div>
            </div>
        `;

        return wrapPage(page1Body, 1) + wrapPage(page2Body, 2) + wrapPage(page3Body, 3);
    }

    function collectCurrentRaporEditorOverride() {
        return {
            fase: document.getElementById('rapor-cetak-fase')?.value.trim() || 'F',
            titimangsa: document.getElementById('rapor-cetak-titimangsa')?.value.trim() || formatTitimangsaWib(),
            waliKelas: document.getElementById('rapor-cetak-wali-nama')?.value.trim() || 'Wali Kelas',
            nipyWali: document.getElementById('rapor-cetak-wali-nipy')?.value.trim() || '',
            nipyKepsek: document.getElementById('rapor-cetak-kepsek-nipy')?.value.trim() || '',
            sakit: parseInt(document.getElementById('rapor-cetak-sakit')?.value || '0', 10) || 0,
            izin: parseInt(document.getElementById('rapor-cetak-izin')?.value || '0', 10) || 0,
            alfa: parseInt(document.getElementById('rapor-cetak-alfa')?.value || '0', 10) || 0,
            catatanWali: document.getElementById('rapor-cetak-catatan')?.value || DEFAULT_RAPOR_CATATAN_WALI,
            kokurikuler: readKokurikulerFromEditor(),
            ekskul: readEkskulFromEditor()
        };
    }

    window.renderOfficialRaporPreview = function () {
        const preview = document.getElementById('rapor-print-preview');
        if (!preview) return;
        const student = getSelectedRaporStudent();
        if (!student) {
            preview.innerHTML = '<div class="empty-state">Silakan pilih Kelas dan Murid untuk menampilkan pratinjau Rapor A4.</div>';
            return;
        }
        const override = collectCurrentRaporEditorOverride();
        preview.innerHTML = buildOfficialRaporPagesHtml(student, override);
    };

    window.loadRaporLengkapData = function (showToast) {
        ensureRaporCetakState();
        const kelas = document.getElementById('rapor-cetak-kelas')?.value || 'Semua Kelas';
        const periodOpt = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            loadCurrentStudentIntoRaporEditor();
            window.renderOfficialRaporPreview();
            return;
        }
        google.script.run
            .withSuccessHandler(res => {
                window.appData.__raporLengkapLoadedOnce = true;
                if (res && res.success) {
                    window.appData.raporLengkapByNis = res.recordsByNis || {};
                    window.appData.raporAbsensiByNis = res.absensiSummaryByNis || {};
                    if (res.mapelConfig && Object.keys(res.mapelConfig).length > 0) {
                        window.appData.raporMapelConfig = res.mapelConfig;
                    }
                    if (res.templateMeta) {
                        const knEl = document.getElementById('rapor-cetak-kepsek-nipy');
                        const tEl = document.getElementById('rapor-cetak-titimangsa');
                        if (knEl && res.templateMeta.nipyKepsek) knEl.value = res.templateMeta.nipyKepsek;
                        if (tEl && res.templateMeta.titimangsa) tEl.value = res.templateMeta.titimangsa;
                    }
                    renderRaporMapelGroupChips();
                    loadCurrentStudentIntoRaporEditor();
                    window.renderOfficialRaporPreview();
                    if (showToast) {
                        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Data Rapor & Ketidakhadiran dimuat!', timer: 1600, showConfirmButton: false });
                    }
                }
            })
            .withFailureHandler(() => {
                loadCurrentStudentIntoRaporEditor();
                window.renderOfficialRaporPreview();
            })
            .getRaporLengkapBundle(kelas, periodOpt);
    };

    window.saveCurrentRaporLengkap = function () {
        if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Rapor Resmi')) return;
        const student = getSelectedRaporStudent();
        if (!student) {
            Swal.fire('Pilih Murid', 'Silakan pilih murid terlebih dahulu.', 'warning');
            return;
        }
        ensureRaporCetakState();
        const ov = collectCurrentRaporEditorOverride();
        window.appData.raporLengkapByNis[student.nis] = {
            nis: student.nis,
            kelas: student.kelas,
            ...ov
        };

        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            Swal.fire({ icon: 'success', title: 'Tersimpan (Lokal)', timer: 1400, showConfirmButton: false });
            return;
        }
        Swal.fire({ title: 'Menyimpan Rapor Murid...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const periodOpt = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
        google.script.run
            .withSuccessHandler(res => {
                if (res && res.success) {
                    Swal.fire({ icon: 'success', title: 'Tersimpan!', text: res.message, timer: 1700, showConfirmButton: false });
                } else {
                    Swal.fire('Gagal', (res && res.message) || 'Tidak dapat menyimpan data rapor.', 'error');
                }
            })
            .withFailureHandler(err => {
                Swal.fire('Error', (err && err.message) || 'Gagal terhubung ke server.', 'error');
            })
            .simpanRaporLengkap({
                nis: student.nis,
                kelas: student.kelas,
                kokurikuler: ov.kokurikuler,
                ekskul: ov.ekskul,
                catatanWali: ov.catatanWali,
                sakit: ov.sakit,
                izin: ov.izin,
                alfa: ov.alfa,
                waliKelas: ov.waliKelas,
                nipyWali: ov.nipyWali,
                titimangsa: ov.titimangsa,
                nipyKepsek: ov.nipyKepsek,
                mapelConfig: window.appData.raporMapelConfig
            }, periodOpt);
    };

    window.saveRaporTemplateSettingsOnly = function () {
        if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Pengaturan Rapor')) return;
        ensureRaporCetakState();
        const ov = collectCurrentRaporEditorOverride();
        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            Swal.fire({ icon: 'success', title: 'Pengaturan Kelompok Mapel Disimpan (Lokal)', timer: 1400, showConfirmButton: false });
            return;
        }
        Swal.fire({ title: 'Menyimpan Template...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const periodOpt = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
        google.script.run
            .withSuccessHandler(res => {
                if (res && res.success) {
                    Swal.fire({ icon: 'success', title: 'Tersimpan!', text: res.message, timer: 1500, showConfirmButton: false });
                } else {
                    Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan pengaturan rapor.', 'error');
                }
            })
            .withFailureHandler(err => {
                Swal.fire('Error', (err && err.message) || 'Gagal terhubung ke server.', 'error');
            })
            .simpanRaporLengkap({
                mapelConfig: window.appData.raporMapelConfig,
                nipyKepsek: ov.nipyKepsek,
                titimangsa: ov.titimangsa
            }, periodOpt);
    };

    window.applyKokurikulerToClassAction = function () {
        if (typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Terapkan Kokurikuler')) return;
        const students = getRaporCetakFilteredStudents();
        if (!students.length) {
            Swal.fire('Info', 'Tidak ada murid pada kelas terpilih.', 'info');
            return;
        }
        const ov = collectCurrentRaporEditorOverride();
        ensureRaporCetakState();
        students.forEach(st => {
            const prev = window.appData.raporLengkapByNis[st.nis] || { nis: st.nis, kelas: st.kelas };
            prev.kokurikuler = JSON.parse(JSON.stringify(ov.kokurikuler));
            prev.waliKelas = ov.waliKelas;
            prev.nipyWali = ov.nipyWali;
            prev.titimangsa = ov.titimangsa;
            window.appData.raporLengkapByNis[st.nis] = prev;
        });

        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            Swal.fire({ icon: 'success', title: `Kokurikuler diterapkan ke ${students.length} murid (Lokal)`, timer: 1500, showConfirmButton: false });
            return;
        }
        Swal.fire({ title: `Menerapkan ke ${students.length} Murid...`, allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const periodOpt = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;
        google.script.run
            .withSuccessHandler(res => {
                if (res && res.success) {
                    Swal.fire({ icon: 'success', title: 'Berhasil!', text: res.message, timer: 1800, showConfirmButton: false });
                } else {
                    Swal.fire('Gagal', (res && res.message) || 'Tidak dapat menerapkan ke kelas.', 'error');
                }
            })
            .withFailureHandler(err => {
                Swal.fire('Error', (err && err.message) || 'Gagal terhubung ke server.', 'error');
            })
            .simpanRaporLengkap({
                kokurikuler: ov.kokurikuler,
                waliKelas: ov.waliKelas,
                nipyWali: ov.nipyWali,
                titimangsa: ov.titimangsa,
                nipyKepsek: ov.nipyKepsek,
                mapelConfig: window.appData.raporMapelConfig,
                applyKokurikulerToStudents: students.map(s => ({ nis: s.nis, kelas: s.kelas }))
            }, periodOpt);
    };

    window.printOfficialRapor = function (allInClass) {
        const preview = document.getElementById('rapor-print-preview');
        if (!preview) return;

        let restoreHtml = null;
        if (allInClass) {
            const students = getRaporCetakFilteredStudents();
            if (!students.length) {
                Swal.fire('Info', 'Tidak ada murid di kelas terpilih untuk dicetak.', 'info');
                return;
            }
            restoreHtml = preview.innerHTML;
            const ovBase = collectCurrentRaporEditorOverride();
            ensureRaporCetakState();
            preview.innerHTML = students.map(st => {
                const rec = window.appData.raporLengkapByNis[st.nis] || null;
                const abs = window.appData.raporAbsensiByNis[st.nis] || { S: 0, I: 0, A: 0 };
                const stData = {
                    fase: inferFaseFromKelas(st.kelas),
                    titimangsa: (rec && rec.titimangsa) || ovBase.titimangsa,
                    waliKelas: (rec && rec.waliKelas) || ovBase.waliKelas,
                    nipyWali: (rec && rec.nipyWali !== undefined && rec.nipyWali !== '') ? rec.nipyWali : ovBase.nipyWali,
                    nipyKepsek: ovBase.nipyKepsek,
                    sakit: (rec && rec.sakit !== null && rec.sakit !== undefined) ? rec.sakit : (abs.S || 0),
                    izin: (rec && rec.izin !== null && rec.izin !== undefined) ? rec.izin : (abs.I || 0),
                    alfa: (rec && rec.alfa !== null && rec.alfa !== undefined) ? rec.alfa : (abs.A || 0),
                    catatanWali: (rec && rec.catatanWali) ? rec.catatanWali : DEFAULT_RAPOR_CATATAN_WALI,
                    kokurikuler: (rec && rec.kokurikuler) ? rec.kokurikuler : ovBase.kokurikuler,
                    ekskul: (rec && Array.isArray(rec.ekskul) && rec.ekskul.length > 0) ? rec.ekskul : createDefaultEkskulList()
                };
                return buildOfficialRaporPagesHtml(st, stData);
            }).join('');
        } else {
            const student = getSelectedRaporStudent();
            if (!student) {
                Swal.fire('Pilih Murid', 'Pilih kelas dan murid terlebih dahulu.', 'warning');
                return;
            }
            window.renderOfficialRaporPreview();
        }

        document.body.classList.add('printing-official-rapor');
        let cleaned = false;
        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            document.body.classList.remove('printing-official-rapor');
            if (restoreHtml !== null) preview.innerHTML = restoreHtml;
            window.removeEventListener('afterprint', cleanup);
            window.removeEventListener('pointerdown', cleanup);
        };
        window.addEventListener('afterprint', cleanup);
        setTimeout(() => {
            window.addEventListener('pointerdown', cleanup, { once: true });
            window.print();
        }, 120);
    };

    // =========================================================================
    // MODUL ADMINISTRASI GURU WALI JAVASCRIPT ENGINE
    // =========================================================================

    window.appData.guruWali = {
        activeTab: 'tab-profil',
        jurnalMode: 'kelompok',
        cache: {
            'Wali_Profil_Murid': [],
            'Wali_Asesmen_NonKognitif': [],
            'Wali_Rencana_Karir': [],
            'Wali_Jurnal_Kelompok': [],
            'Wali_Jurnal_Individu': [],
            'Wali_Catatan_Perkembangan': [],
            'Wali_Rekap_Kehadiran': [],
            'Wali_Instrumen_Evaluasi': []
        }
    };

    const WALI_SHEET_MAP = {
        'tab-profil': 'Wali_Profil_Murid',
        'tab-nonkognitif': 'Wali_Asesmen_NonKognitif',
        'tab-karir': 'Wali_Rencana_Karir',
        'tab-jurnal': 'Wali_Jurnal_Kelompok',
        'tab-perkembangan': 'Wali_Catatan_Perkembangan',
        'tab-kehadiran': 'Wali_Rekap_Kehadiran',
        'tab-evaluasi': 'Wali_Instrumen_Evaluasi'
    };

    window.initGuruWaliView = function () {
        if (typeof populateKelasDropdowns === 'function') {
            populateKelasDropdowns();
        }
        // Preload Wali_Profil_Murid agar Link Foto & data profil tersedia di semua tab Guru Wali
        if ((!window.appData.guruWali.cache['Wali_Profil_Murid'] || window.appData.guruWali.cache['Wali_Profil_Murid'].length === 0) &&
            typeof google !== 'undefined' && google.script) {
            google.script.run
                .withSuccessHandler(res => {
                    if (res && res.success) {
                        window.appData.guruWali.cache['Wali_Profil_Murid'] = res.data || [];
                        const activeTab = window.appData.guruWali.activeTab || 'tab-profil';
                        const prefixMap = {
                            'tab-profil': 'profil',
                            'tab-nonkognitif': 'nonkognitif',
                            'tab-karir': 'karir',
                            'tab-perkembangan': 'perkembangan',
                            'tab-kehadiran': 'kehadiran',
                            'tab-evaluasi': 'evaluasi'
                        };
                        if (prefixMap[activeTab]) {
                            syncWaliMuridDropdown(prefixMap[activeTab]);
                        }
                        if (activeTab === 'tab-profil') {
                            renderWaliTable('Wali_Profil_Murid');
                        }
                    }
                })
                .getGuruWaliData('Wali_Profil_Murid', '');
        }
        const activeTab = window.appData.guruWali.activeTab || 'tab-profil';
        window.switchWaliTab(activeTab);
    };

    window.switchWaliTab = function (tabId) {
        window.appData.guruWali.activeTab = tabId;

        // Update button states
        document.querySelectorAll('.wali-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-wali-tab') === tabId);
        });

        // Update pane visibility
        document.querySelectorAll('.wali-tab-pane').forEach(pane => {
            pane.classList.toggle('active', pane.id === `pane-${tabId}`);
        });

        // Sync dropdowns
        const prefixMap = {
            'tab-profil': 'profil',
            'tab-nonkognitif': 'nonkognitif',
            'tab-karir': 'karir',
            'tab-perkembangan': 'perkembangan',
            'tab-kehadiran': 'kehadiran',
            'tab-evaluasi': 'evaluasi'
        };
        if (prefixMap[tabId]) {
            syncWaliMuridDropdown(prefixMap[tabId]);
        }

        if (tabId === 'tab-evaluasi') {
            const jenis = document.getElementById('evaluasi-jenis')?.value || 'Karakter';
            renderEvaluasiQuestions(jenis);
        }

        // Load active sheet data
        let sheetName = WALI_SHEET_MAP[tabId];
        if (tabId === 'tab-jurnal') {
            sheetName = window.appData.guruWali.jurnalMode === 'individu' ? 'Wali_Jurnal_Individu' : 'Wali_Jurnal_Kelompok';
        }
        if (sheetName) {
            loadWaliTable(sheetName);
        }
    };

    function getWaliPhotoFromRecord(rec) {
        if (!rec) return '';
        return String(rec['Link Foto'] || rec['link_foto'] || rec['Foto'] || rec['foto'] || '').trim();
    }

    function normalizeWaliFotoUrl(url) {
        const raw = String(url || '').trim();
        if (!raw) return '';
        // Dukungan link Google Drive share jika suatu saat user menempelkan URL Drive
        const driveMatch = raw.match(/drive\.google\.com\/file\/d\/([^/]+)/i) || raw.match(/drive\.google\.com\/open\?id=([^&]+)/i);
        if (driveMatch && driveMatch[1]) {
            return `https://drive.google.com/thumbnail?id=${driveMatch[1]}&sz=w400`;
        }
        return raw;
    }

    function findWaliProfilRecord(nis, nama, kelas) {
        const list = window.appData.guruWali.cache['Wali_Profil_Murid'] || [];
        const targetNis = String(nis || '').trim();
        const targetNama = String(nama || '').trim().toLowerCase();
        const targetKelas = String(kelas || '').trim().toLowerCase();

        if (targetNis) {
            const byNis = list.find(r => {
                const rn = String(r['NIS'] || '').trim();
                if (!rn) return false;
                if (rn === targetNis) return true;
                const d1 = rn.replace(/[^0-9]/g, '');
                const d2 = targetNis.replace(/[^0-9]/g, '');
                return Boolean(d1 && d2 && d1 === d2);
            });
            if (byNis) return byNis;
        }

        if (targetNama) {
            const byName = list.find(r => {
                const rNama = String(r['Nama Siswa'] || '').trim().toLowerCase();
                const rKelas = String(r['Kelas'] || '').trim().toLowerCase();
                return rNama === targetNama && (!targetKelas || !rKelas || rKelas === targetKelas);
            });
            if (byName) return byName;
        }

        return null;
    }

    window.openWaliPhotoZoom = function (el) {
        if (!el) return;
        const url = el.getAttribute('data-photo-url') || el.getAttribute('src') || '';
        const caption = el.getAttribute('data-photo-caption') || el.getAttribute('alt') || '';
        if (!url) return;

        let overlay = document.getElementById('wali-photo-lightbox');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'wali-photo-lightbox';
            overlay.className = 'wali-photo-lightbox';
            overlay.innerHTML = `
                <div class="wali-photo-lightbox-card" onclick="event.stopPropagation()">
                    <button type="button" class="wali-photo-lightbox-close" onclick="closeWaliPhotoZoom()" title="Tutup">&times;</button>
                    <div class="wali-photo-lightbox-img-wrap">
                        <img id="wali-photo-lightbox-img" src="" alt="" referrerpolicy="no-referrer" onclick="this.classList.toggle('zoomed-2x')" title="Klik foto untuk perbesar / perkecil">
                    </div>
                    <div class="wali-photo-lightbox-caption" id="wali-photo-lightbox-caption"></div>
                    <div style="font-size: 12px; color: var(--text-muted);">Klik foto untuk zoom 1.75x &bull; Tekan Esc atau klik luar untuk menutup</div>
                </div>
            `;
            overlay.addEventListener('click', window.closeWaliPhotoZoom);
            document.body.appendChild(overlay);
        }

        const img = document.getElementById('wali-photo-lightbox-img');
        const cap = document.getElementById('wali-photo-lightbox-caption');
        if (img) {
            img.classList.remove('zoomed-2x');
            img.src = url;
            img.alt = caption;
        }
        if (cap) cap.textContent = caption;
        overlay.classList.add('active');
    };

    window.closeWaliPhotoZoom = function () {
        const overlay = document.getElementById('wali-photo-lightbox');
        if (overlay) {
            overlay.classList.remove('active');
            const img = document.getElementById('wali-photo-lightbox-img');
            if (img) img.classList.remove('zoomed-2x');
        }
    };

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            const overlay = document.getElementById('wali-photo-lightbox');
            if (overlay && overlay.classList.contains('active')) {
                window.closeWaliPhotoZoom();
            }
        }
    });

    function renderWaliStudentPhoto(prefix, info) {
        const form = document.getElementById(`form-wali-${prefix}`);
        if (!form) return;

        let banner = document.getElementById(`wali-photo-banner-${prefix}`);
        if (!banner) {
            banner = document.createElement('div');
            banner.id = `wali-photo-banner-${prefix}`;
            banner.className = 'wali-photo-banner';
            banner.style.display = 'none';
            form.insertBefore(banner, form.firstChild);
        }

        if (!info || (!info.nama && !info.linkFoto)) {
            banner.style.display = 'none';
            banner.innerHTML = '';
            return;
        }

        const photoUrl = normalizeWaliFotoUrl(info.linkFoto);
        const safeNama = escapeHtml(info.nama || 'Santri / Siswa');
        const safeNis = escapeHtml(info.nis || '-');
        const safeKelas = escapeHtml(info.kelas || '-');
        const jkText = info.jk ? (String(info.jk).toUpperCase().startsWith('P') ? 'Perempuan (P)' : 'Laki-laki (L)') : '';

        const captionText = `${info.nama || 'Santri / Siswa'}${info.nis ? ` (${info.nis})` : ''}${info.kelas ? ` - ${info.kelas}` : ''}`;
        const safeCaption = escapeHtml(captionText);
        const imgHtml = photoUrl
            ? `<img src="${escapeHtml(photoUrl)}" alt="${safeNama}" data-photo-url="${escapeHtml(photoUrl)}" data-photo-caption="${safeCaption}" onclick="openWaliPhotoZoom(this)" title="Klik untuk memperbesar foto" referrerpolicy="no-referrer" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"><div class="wali-photo-fallback" style="display:none;"><span>👤</span></div>`
            : `<div class="wali-photo-fallback"><span>👤</span></div>`;

        banner.innerHTML = `
            <div class="wali-photo-frame">${imgHtml}</div>
            <div class="wali-photo-meta">
                <h4>${safeNama}</h4>
                <div class="wali-photo-sub">
                    <span><strong>NIS:</strong> ${safeNis}</span>
                    <span>•</span>
                    <span><strong>Kelas:</strong> ${safeKelas}</span>
                    ${jkText ? `<span>•</span><span>${escapeHtml(jkText)}</span>` : ''}
                </div>
                <div style="font-size: 12px; color: var(--text-muted); margin-top: 2px;">
                    ${photoUrl ? '📷 Foto profil santri aktif' : 'ℹ️ Belum ada link foto di sheet Wali_Profil_Murid'}
                </div>
            </div>
        `;
        banner.style.display = 'flex';
    }

    window.clearWaliStudentPhoto = function (prefix) {
        const banner = document.getElementById(`wali-photo-banner-${prefix}`);
        if (banner) {
            banner.style.display = 'none';
            banner.innerHTML = '';
        }
    };

    window.previewProfilFotoInput = function (url) {
        const nama = document.getElementById('profil-nama')?.value.trim() || '';
        const nis = document.getElementById('profil-nis')?.value.trim() || '';
        const kelas = document.getElementById('profil-kelas')?.value || '';
        const jk = document.getElementById('profil-jk')?.value || '';
        if (!url && !nama) {
            window.clearWaliStudentPhoto('profil');
            return;
        }
        renderWaliStudentPhoto('profil', { nama: nama || 'Pratinjau Foto Santri', nis, kelas, jk, linkFoto: url });
    };

    window.syncWaliMuridDropdown = function (prefix) {
        const kelasSelect = document.getElementById(`${prefix}-kelas`);
        const studentPicker = document.getElementById(`${prefix}-siswa-picker`);
        if (!kelasSelect || !studentPicker) return;

        const selectedKelas = String(kelasSelect.value || '').trim();
        const prevVal = studentPicker.value;
        studentPicker.innerHTML = '<option value="">-- Pilih dari Database Siswa --</option>';

        if (!selectedKelas) return;
        const targetKelasLower = selectedKelas.toLowerCase();

        const siswaMap = new Map();
        (window.appData.siswa || []).forEach(s => {
            if (String(s.kelas || '').trim().toLowerCase() === targetKelasLower) {
                const key = s.nis ? `NIS:${String(s.nis).trim()}` : `NAME:${String(s.nama || '').trim().toLowerCase()}`;
                if (!siswaMap.has(key)) {
                    siswaMap.set(key, {
                        value: s.nis ? String(s.nis).trim() : `NAME:${s.nama}`,
                        nis: s.nis || '',
                        nama: s.nama || '',
                        jk: s.jk || '-',
                        kelas: s.kelas || selectedKelas
                    });
                }
            }
        });

        // Gabungkan juga data dari Wali_Profil_Murid bila ada siswa yang belum masuk Data_Siswa
        const profilList = window.appData.guruWali.cache['Wali_Profil_Murid'] || [];
        profilList.forEach(r => {
            if (String(r['Kelas'] || '').trim().toLowerCase() === targetKelasLower) {
                const rNis = String(r['NIS'] || '').trim();
                const rNama = String(r['Nama Siswa'] || '').trim();
                if (!rNis && !rNama) return;
                const key = rNis ? `NIS:${rNis}` : `NAME:${rNama.toLowerCase()}`;
                if (!siswaMap.has(key)) {
                    siswaMap.set(key, {
                        value: rNis || `NAME:${rNama}`,
                        nis: rNis,
                        nama: rNama || rNis,
                        jk: r['Jenis Kelamin'] || '-',
                        kelas: r['Kelas'] || selectedKelas
                    });
                }
            }
        });

        const sorted = Array.from(siswaMap.values()).sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
        sorted.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.value;
            opt.textContent = `${s.nama}${s.nis ? ` (${s.nis})` : ''} - ${s.jk || '-'}`;
            studentPicker.appendChild(opt);
        });

        if (prevVal && Array.from(studentPicker.options).some(o => o.value === prevVal)) {
            studentPicker.value = prevVal;
        }
    };

    window.autoFillWaliSiswa = function (prefix, pickerValue) {
        if (!pickerValue) {
            window.clearWaliStudentPhoto(prefix);
            return;
        }

        const kelasSelect = document.getElementById(`${prefix}-kelas`);
        const selectedKelas = kelasSelect ? String(kelasSelect.value || '').trim() : '';
        const isNameKey = String(pickerValue).startsWith('NAME:');
        const lookupVal = isNameKey ? String(pickerValue).slice(5).trim() : String(pickerValue).trim();

        let student = null;
        if (window.appData.siswa) {
            student = window.appData.siswa.find(s => {
                if (isNameKey) {
                    return String(s.nama || '').trim().toLowerCase() === lookupVal.toLowerCase() &&
                        (!selectedKelas || String(s.kelas || '').trim().toLowerCase() === selectedKelas.toLowerCase());
                }
                return String(s.nis || '').trim() === lookupVal;
            });
        }

        const profilRecord = isNameKey
            ? findWaliProfilRecord('', lookupVal, selectedKelas)
            : findWaliProfilRecord(lookupVal, student ? student.nama : '', selectedKelas);

        if (!student && profilRecord) {
            student = {
                nis: profilRecord['NIS'] || '',
                nama: profilRecord['Nama Siswa'] || '',
                jk: profilRecord['Jenis Kelamin'] || '',
                kelas: profilRecord['Kelas'] || selectedKelas
            };
        }
        if (!student) return;

        const nisInput = document.getElementById(`${prefix}-nis`);
        const namaInput = document.getElementById(`${prefix}-nama`);
        const jkSelect = document.getElementById(`${prefix}-jk`);

        if (nisInput) nisInput.value = student.nis || '';
        if (namaInput) namaInput.value = student.nama || '';
        if (jkSelect && student.jk) jkSelect.value = String(student.jk).toUpperCase().startsWith('P') ? 'P' : 'L';

        const linkFoto = getWaliPhotoFromRecord(profilRecord);
        renderWaliStudentPhoto(prefix, {
            nama: student.nama,
            nis: student.nis,
            kelas: student.kelas || selectedKelas,
            jk: student.jk,
            linkFoto
        });

        // Jika di tab Profil Murid dan santri sudah punya baris di Wali_Profil_Murid (misalnya sudah berisi Link Foto), muat datanya agar update aman
        if (prefix === 'profil') {
            const fotoInput = document.getElementById('profil-foto');
            if (fotoInput) fotoInput.value = linkFoto;

            if (profilRecord) {
                document.getElementById('profil-id').value = profilRecord.ID || '';
                document.getElementById('profil-ttl').value = profilRecord['TTL'] || '';
                document.getElementById('profil-goldarah').value = profilRecord['Golongan Darah'] || '-';
                document.getElementById('profil-ayah').value = profilRecord['Nama & Pekerjaan Ayah'] || '';
                document.getElementById('profil-ayah-status').value = profilRecord['Status Ayah'] || 'Masih Hidup';
                document.getElementById('profil-ibu').value = profilRecord['Nama & Pekerjaan Ibu'] || '';
                document.getElementById('profil-ibu-status').value = profilRecord['Status Ibu'] || 'Masih Hidup';
                document.getElementById('profil-saudara').value = profilRecord['Jumlah Saudara'] || '';
                document.getElementById('profil-anakke').value = profilRecord['Anak Ke'] || '';
                document.getElementById('profil-jarak').value = profilRecord['Jarak Rumah (km/waktu)'] || '';
                document.getElementById('profil-transportasi').value = profilRecord['Transportasi'] || '';
                document.getElementById('profil-hp-murid').value = profilRecord['No HP Siswa'] || '';
                document.getElementById('profil-hp-ortu').value = profilRecord['No HP Orang Tua'] || '';
                const btnProfil = document.getElementById('btn-simpan-profil');
                if (btnProfil && profilRecord.ID) {
                    btnProfil.innerHTML = '<span class="icon">🔄</span> Update Profil Murid';
                }
            } else {
                document.getElementById('profil-id').value = '';
                const btnProfil = document.getElementById('btn-simpan-profil');
                if (btnProfil) {
                    btnProfil.innerHTML = '<span class="icon">💾</span> Simpan Profil Murid';
                }
            }
        }
    };

    window.setWaliJurnalMode = function (mode) {
        window.appData.guruWali.jurnalMode = mode;
        const btnKelompok = document.getElementById('btn-mode-jurnal-kelompok');
        const btnIndividu = document.getElementById('btn-mode-jurnal-individu');
        const wrapKelompok = document.getElementById('wrapper-form-jurnal-kelompok');
        const wrapIndividu = document.getElementById('wrapper-form-jurnal-individu');

        if (mode === 'kelompok') {
            btnKelompok.className = 'btn-primary';
            btnIndividu.className = 'btn-secondary';
            wrapKelompok.style.display = 'block';
            wrapIndividu.style.display = 'none';
            loadWaliTable('Wali_Jurnal_Kelompok');
        } else {
            btnKelompok.className = 'btn-secondary';
            btnIndividu.className = 'btn-primary';
            wrapKelompok.style.display = 'none';
            wrapIndividu.style.display = 'block';
            syncWaliMuridDropdown('jurnal-individu');
            loadWaliTable('Wali_Jurnal_Individu');
        }
    };

    window.hitungPersentaseKehadiran = function () {
        const total = parseFloat(document.getElementById('kehadiran-total')?.value) || 0;
        const hadir = parseFloat(document.getElementById('kehadiran-hadir')?.value) || 0;
        const persenEl = document.getElementById('kehadiran-persen');
        if (!persenEl) return;

        if (total <= 0) {
            persenEl.value = '0%';
        } else {
            const pct = Math.min(100, Math.max(0, Math.round((hadir / total) * 100)));
            persenEl.value = pct + '%';
        }
    };

    // Evaluasi Questions Generator
    const KARAKTER_ITEMS = [
        "1. Saya berkata jujur dalam setiap tindakan dan perkataan saya (misalnya, tidak menyontek atau berbohong).",
        "2. Saya disiplin dalam mengerjakan tugas sekolah dan datang tepat waktu.",
        "3. Saya menghargai perbedaan pendapat, budaya, atau latar belakang teman saya.",
        "4. Saya bekerja keras untuk menyelesaikan tugas atau mencapai tujuan saya tanpa menyerah.",
        "5. Saya tidak melakukan bullying, baik secara fisik, verbal, maupun sosial terhadap teman saya.",
        "6. Saya tidak menggunakan kata-kata kotor atau kasar saat berbicara dengan orang lain."
    ];

    const DIMENSI_ITEMS = [
        { dim: "1. Keimanan & Ketakwaan", text: "1.1 Saya melaksanakan ibadah sesuai keyakinan saya dengan penuh kesadaran." },
        { dim: "1. Keimanan & Ketakwaan", text: "1.2 Saya menunjukkan akhlak mulia, seperti jujur dan sopan, dalam kehidupan sehari-hari." },
        { dim: "2. Kewargaan", text: "2.1 Saya memahami dan menghormati hak serta kewajiban sebagai warga negara Indonesia." },
        { dim: "2. Kewargaan", text: "2.2 Saya berpartisipasi dalam kegiatan sosial atau lingkungan di sekolah/komunitas." },
        { dim: "3. Penalaran Kritis", text: "3.1 Saya mampu menganalisis informasi atau masalah sebelum mengambil keputusan." },
        { dim: "3. Penalaran Kritis", text: "3.2 Saya sering bertanya atau mencari solusi logis saat menghadapi tantangan belajar." },
        { dim: "4. Kreativitas", text: "4.1 Saya menghasilkan ide atau karya baru dalam tugas sekolah atau kegiatan kreatif." },
        { dim: "4. Kreativitas", text: "4.2 Saya berani mencoba pendekatan baru untuk menyelesaikan masalah." },
        { dim: "5. Kolaborasi", text: "5.1 Saya bekerja sama dengan teman dalam kelompok untuk mencapai tujuan bersama." },
        { dim: "5. Kolaborasi", text: "5.2 Saya menghargai pendapat dan kontribusi anggota kelompok lain." },
        { dim: "6. Kemandirian", text: "6.1 Saya mampu menyelesaikan tugas tanpa selalu bergantung pada bantuan orang lain." },
        { dim: "6. Kemandirian", text: "6.2 Saya mengatur waktu dan tugas saya sendiri dengan baik." },
        { dim: "7. Komunikasi", text: "7.1 Saya menyampaikan ide atau pendapat dengan jelas dan sopan dalam diskusi." },
        { dim: "7. Komunikasi", text: "7.2 Saya mendengarkan dengan penuh perhatian saat orang lain berbicara." },
        { dim: "8. Kesehatan", text: "8.1 Saya menjaga kesehatan fisik dengan rutin berolahraga atau makan sehat." },
        { dim: "8. Kesehatan", text: "8.2 Saya mengelola stres atau emosi dengan cara yang sehat." }
    ];

    window.renderEvaluasiQuestions = function (jenis) {
        const container = document.getElementById('evaluasi-questions-container');
        if (!container) return;

        let html = '';
        if (jenis === 'Karakter') {
            html += `<h4 style="margin-bottom: 12px; font-size: 15px; font-weight: 600; color: var(--text-main);">ðŸ“‹ Pernyataan Refleksi Nilai Karakter:</h4>`;
            KARAKTER_ITEMS.forEach((q, idx) => {
                html += `
                    <div class="eval-question-card">
                        <div class="eval-question-text">${q}</div>
                        <div class="eval-options-group">
                            <label class="eval-radio-label">
                                <input type="radio" name="eval_q_${idx}" value="Ya" checked> Ya
                            </label>
                            <label class="eval-radio-label">
                                <input type="radio" name="eval_q_${idx}" value="Tidak"> Tidak
                            </label>
                        </div>
                    </div>
                `;
            });
        } else {
            html += `<h4 style="margin-bottom: 12px; font-size: 15px; font-weight: 600; color: var(--text-main);">ðŸŒŸ Pernyataan Kuesioner 8 Dimensi Profil Lulusan (Skala SB / B / C / K):</h4>`;
            DIMENSI_ITEMS.forEach((q, idx) => {
                html += `
                    <div class="eval-question-card">
                        <div class="eval-question-text">
                            <span style="font-weight: 600; color: var(--primary-color); display:block; font-size:12px; margin-bottom: 2px;">${q.dim}</span>
                            ${q.text}
                        </div>
                        <div class="eval-options-group">
                            <label class="eval-radio-label" title="Sangat Baik"><input type="radio" name="eval_q_${idx}" value="SB"> <span class="badge-scale badge-scale-sb">SB</span></label>
                            <label class="eval-radio-label" title="Baik"><input type="radio" name="eval_q_${idx}" value="B" checked> <span class="badge-scale badge-scale-b">B</span></label>
                            <label class="eval-radio-label" title="Cukup"><input type="radio" name="eval_q_${idx}" value="C"> <span class="badge-scale badge-scale-c">C</span></label>
                            <label class="eval-radio-label" title="Kurang"><input type="radio" name="eval_q_${idx}" value="K"> <span class="badge-scale badge-scale-k">K</span></label>
                        </div>
                    </div>
                `;
            });
        }
        container.innerHTML = html;
    };

    // Form submission & CRUD operations
    window.handleWaliFormSubmit = function (sheetName, event) {
        event.preventDefault();
        const waliPeriodic = ['Wali_Jurnal_Kelompok', 'Wali_Jurnal_Individu', 'Wali_Catatan_Perkembangan', 'Wali_Rekap_Kehadiran', 'Wali_Instrumen_Evaluasi'];
        if (waliPeriodic.includes(sheetName) && typeof window.guardArchiveWriteAction === 'function' && window.guardArchiveWriteAction('Simpan Catatan Guru Wali')) {
            return;
        }
        const record = {};

        if (sheetName === 'Wali_Profil_Murid') {
            record.ID = document.getElementById('profil-id').value;
            record['Kelas'] = document.getElementById('profil-kelas').value;
            record['NIS'] = document.getElementById('profil-nis').value;
            record['Nama Siswa'] = document.getElementById('profil-nama').value;
            record['Jenis Kelamin'] = document.getElementById('profil-jk').value;
            record['TTL'] = document.getElementById('profil-ttl').value;
            record['Golongan Darah'] = document.getElementById('profil-goldarah').value;
            record['Nama & Pekerjaan Ayah'] = document.getElementById('profil-ayah').value;
            record['Status Ayah'] = document.getElementById('profil-ayah-status').value;
            record['Nama & Pekerjaan Ibu'] = document.getElementById('profil-ibu').value;
            record['Status Ibu'] = document.getElementById('profil-ibu-status').value;
            record['Jumlah Saudara'] = document.getElementById('profil-saudara').value;
            record['Anak Ke'] = document.getElementById('profil-anakke').value;
            record['Jarak Rumah (km/waktu)'] = document.getElementById('profil-jarak').value;
            record['Transportasi'] = document.getElementById('profil-transportasi').value;
            record['No HP Siswa'] = document.getElementById('profil-hp-murid').value;
            record['No HP Orang Tua'] = document.getElementById('profil-hp-ortu').value;
            record['Link Foto'] = document.getElementById('profil-foto')?.value.trim() || '';
        } else if (sheetName === 'Wali_Asesmen_NonKognitif') {
            record.ID = document.getElementById('nonkognitif-id').value;
            record['Kelas'] = document.getElementById('nonkognitif-kelas').value;
            record['NIS'] = document.getElementById('nonkognitif-nis').value;
            record['Nama Siswa'] = document.getElementById('nonkognitif-nama').value;
            record['Bakat Minat RIASEC'] = document.getElementById('nonkognitif-riasec').value;
            record['Gaya Belajar'] = document.getElementById('nonkognitif-gayabelajar').value;
            record['Kesulitan Belajar'] = document.getElementById('nonkognitif-kesulitan').value;
            record['Mapel Paling Mudah'] = document.getElementById('nonkognitif-mapel-mudah').value;
            record['Mapel Paling Sulit'] = document.getElementById('nonkognitif-mapel-sulit').value;
            record['Mapel Pilihan'] = document.getElementById('nonkognitif-mapel-pilihan').value;
            record['Guru Mapel Pilihan'] = document.getElementById('nonkognitif-guru-mapel').value;
        } else if (sheetName === 'Wali_Rencana_Karir') {
            record.ID = document.getElementById('karir-id').value;
            record['Kelas'] = document.getElementById('karir-kelas').value;
            record['NIS'] = document.getElementById('karir-nis').value;
            record['Nama Siswa'] = document.getElementById('karir-nama').value;
            record['Bakat Minat RIASEC'] = document.getElementById('karir-riasec').value;
            record['Profesi Minat Bakat'] = document.getElementById('karir-profesi').value;
            record['Rencana Karir'] = document.getElementById('karir-rencana').value;
            record['Prodi / Sasaran Karir'] = document.getElementById('karir-prodi').value;
            record['Mapel Pilihan Pendukung'] = document.getElementById('karir-mapel-pendukung').value;
        } else if (sheetName === 'Wali_Jurnal_Kelompok') {
            record.ID = document.getElementById('jurnal-kelompok-id').value;
            record['Kelas'] = document.getElementById('jurnal-kelompok-kelas').value;
            record['Tanggal Pertemuan'] = document.getElementById('jurnal-kelompok-tanggal').value;
            record['Kegiatan'] = document.getElementById('jurnal-kelompok-kegiatan').value;
            record['Rekomendasi Tindak Lanjut'] = document.getElementById('jurnal-kelompok-rekomendasi').value;
            record['Keterangan'] = document.getElementById('jurnal-kelompok-keterangan').value;
        } else if (sheetName === 'Wali_Jurnal_Individu') {
            record.ID = document.getElementById('jurnal-individu-id').value;
            record['Kelas'] = document.getElementById('jurnal-individu-kelas').value;
            record['NIS'] = document.getElementById('jurnal-individu-nis').value;
            record['Nama Siswa'] = document.getElementById('jurnal-individu-nama').value;
            record['Tanggal Pertemuan'] = document.getElementById('jurnal-individu-tanggal').value;
            record['Topik / Masalah'] = document.getElementById('jurnal-individu-topik').value;
            record['Rekomendasi Tindak Lanjut'] = document.getElementById('jurnal-individu-rekomendasi').value;
            record['Hasil Tindak Lanjut'] = document.getElementById('jurnal-individu-hasil').value;
        } else if (sheetName === 'Wali_Catatan_Perkembangan') {
            record.ID = document.getElementById('perkembangan-id').value;
            record['Kelas'] = document.getElementById('perkembangan-kelas').value;
            record['NIS'] = document.getElementById('perkembangan-nis').value;
            record['Nama Siswa'] = document.getElementById('perkembangan-nama').value;
            record['Periode Pemantauan'] = document.getElementById('perkembangan-periode').value;
            record['Tanggal'] = document.getElementById('perkembangan-tanggal').value;
            record['Akademik'] = document.getElementById('perkembangan-akademik').value;
            record['Keterampilan'] = document.getElementById('perkembangan-keterampilan').value;
            record['Karakter'] = document.getElementById('perkembangan-karakter').value;
            record['Kompetensi'] = document.getElementById('perkembangan-kompetensi').value;
            record['Hasil'] = document.getElementById('perkembangan-hasil').value;
            record['Tindak Lanjut'] = document.getElementById('perkembangan-tindaklanjut').value;
        } else if (sheetName === 'Wali_Rekap_Kehadiran') {
            record.ID = document.getElementById('kehadiran-id').value;
            record['Kelas'] = document.getElementById('kehadiran-kelas').value;
            record['Bulan'] = document.getElementById('kehadiran-bulan').value;
            record['NIS'] = document.getElementById('kehadiran-nis').value;
            record['Nama Siswa'] = document.getElementById('kehadiran-nama').value;
            record['Jumlah Pertemuan'] = document.getElementById('kehadiran-total').value;
            record['Jumlah Hadir'] = document.getElementById('kehadiran-hadir').value;
            record['Jumlah Tidak Hadir'] = document.getElementById('kehadiran-tidak-hadir').value;
            record['Persentase Kehadiran'] = document.getElementById('kehadiran-persen').value;
        } else if (sheetName === 'Wali_Instrumen_Evaluasi') {
            record.ID = document.getElementById('evaluasi-id').value;
            record['Kelas'] = document.getElementById('evaluasi-kelas').value;
            record['NIS'] = document.getElementById('evaluasi-nis').value;
            record['Nama Siswa'] = document.getElementById('evaluasi-nama').value;
            record['Jenis Instrumen'] = document.getElementById('evaluasi-jenis').value;
            record['Refleksi Singkat'] = document.getElementById('evaluasi-refleksi').value;

            // Collect scores
            const skorObj = {};
            const radios = document.querySelectorAll('#evaluasi-questions-container input[type="radio"]:checked');
            radios.forEach(r => {
                skorObj[r.name] = r.value;
            });
            record['Data Skor JSON'] = JSON.stringify(skorObj);
        }

        Swal.fire({
            title: 'Menyimpan...',
            text: 'Sedang memproses data ke Google Spreadsheet...',
            allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
        });

        if (typeof google !== 'undefined' && google.script) {
            google.script.run
                .withSuccessHandler(res => {
                    if (res.success) {
                        Swal.fire({ icon: 'success', title: 'Berhasil!', text: res.message, timer: 1500, showConfirmButton: false });
                        resetWaliForm(sheetName);
                        loadWaliTable(sheetName, true);
                    } else {
                        Swal.fire({ icon: 'error', title: 'Gagal Menyimpan', text: res.message });
                    }
                })
                .withFailureHandler(err => {
                    Swal.fire({ icon: 'error', title: 'Kesalahan Sistem', text: String(err) });
                })
                .simpanGuruWaliRecord(sheetName, record, typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
        } else {
            // Local dev mode fallback
            setTimeout(() => {
                record.ID = record.ID || ('WALI-LOCAL-' + new Date().getTime());
                window.appData.guruWali.cache[sheetName] = window.appData.guruWali.cache[sheetName] || [];
                const existIdx = window.appData.guruWali.cache[sheetName].findIndex(r => r.ID === record.ID);
                if (existIdx >= 0) {
                    window.appData.guruWali.cache[sheetName][existIdx] = record;
                } else {
                    window.appData.guruWali.cache[sheetName].push(record);
                }
                Swal.fire({ icon: 'success', title: 'Tersimpan (Mode Lokal)', text: 'Data tersimpan di memori browser.', timer: 1500, showConfirmButton: false });
                resetWaliForm(sheetName);
                renderWaliTable(sheetName);
            }, 500);
        }
    };

    window.loadWaliTable = function (sheetName, forceRefresh) {
        if (!sheetName) return;

        if (window.appData.guruWali.cache[sheetName] && window.appData.guruWali.cache[sheetName].length > 0 && !forceRefresh) {
            renderWaliTable(sheetName);
            return;
        }

        const tbodyId = getTbodyIdForSheet(sheetName);
        const tbody = document.getElementById(tbodyId);
        if (tbody) {
            tbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding: 24px; color: var(--text-muted);">â³ Mengambil data dari Google Sheets...</td></tr>`;
        }

        if (typeof google !== 'undefined' && google.script) {
            google.script.run
                .withSuccessHandler(res => {
                    if (res.success) {
                        window.appData.guruWali.cache[sheetName] = res.data || [];
                        renderWaliTable(sheetName);
                        if (sheetName === 'Wali_Profil_Murid') {
                            const activeTab = window.appData.guruWali.activeTab || 'tab-profil';
                            const prefixMap = {
                                'tab-profil': 'profil',
                                'tab-nonkognitif': 'nonkognitif',
                                'tab-karir': 'karir',
                                'tab-perkembangan': 'perkembangan',
                                'tab-kehadiran': 'kehadiran',
                                'tab-evaluasi': 'evaluasi'
                            };
                            if (prefixMap[activeTab]) syncWaliMuridDropdown(prefixMap[activeTab]);
                            if (activeTab === 'tab-jurnal' && window.appData.guruWali.jurnalMode === 'individu') {
                                syncWaliMuridDropdown('jurnal-individu');
                            }
                        }
                    } else {
                        if (tbody) tbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding: 24px; color:#ef4444;">Gagal memuat: ${res.message}</td></tr>`;
                    }
                })
                .withFailureHandler(err => {
                    if (tbody) tbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding: 24px; color:#ef4444;">Error koneksi: ${err}</td></tr>`;
                })
                .getGuruWaliData(sheetName, '', typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null);
        } else {
            renderWaliTable(sheetName);
        }
    };

    function getTbodyIdForSheet(sheetName) {
        const map = {
            'Wali_Profil_Murid': 'tbody-wali-profil',
            'Wali_Asesmen_NonKognitif': 'tbody-wali-nonkognitif',
            'Wali_Rencana_Karir': 'tbody-wali-karir',
            'Wali_Jurnal_Kelompok': 'tbody-wali-jurnal-kelompok',
            'Wali_Jurnal_Individu': 'tbody-wali-jurnal-individu',
            'Wali_Catatan_Perkembangan': 'tbody-wali-perkembangan',
            'Wali_Rekap_Kehadiran': 'tbody-wali-kehadiran',
            'Wali_Instrumen_Evaluasi': 'tbody-wali-evaluasi'
        };
        return map[sheetName];
    }

    function getRiasecBadge(riasecStr) {
        if (!riasecStr) return '-';
        let char = 'R';
        if (riasecStr.includes('(R)')) char = 'r';
        else if (riasecStr.includes('(I)')) char = 'i';
        else if (riasecStr.includes('(A)')) char = 'a';
        else if (riasecStr.includes('(S)')) char = 's';
        else if (riasecStr.includes('(E)')) char = 'e';
        else if (riasecStr.includes('(C)')) char = 'c';
        return `<span class="badge-riasec badge-riasec-${char}">${riasecStr}</span>`;
    }

    function normalizeWaliKelasKey(val) {
        return String(val || '').trim().toLowerCase().replace(/[\s-]+/g, '');
    }

    function updateWaliPaginationUI(sheetName, tbody, totalFiltered, startIndex, endIndex, totalPages) {
        const containerId = `pagination-${sheetName}`;
        let container = document.getElementById(containerId);
        if (!container && tbody) {
            const tableResp = tbody.closest('.table-responsive');
            if (tableResp && tableResp.parentElement) {
                container = document.createElement('div');
                container.className = 'pagination';
                container.id = containerId;
                container.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-top: 16px; flex-wrap: wrap; gap: 10px;';
                container.innerHTML = `
                    <span class="pagination-info" id="pagination-info-${sheetName}">Menampilkan 0-0 dari 0 data</span>
                    <div class="pagination-controls" style="display: flex; gap: 8px; align-items: center;">
                        <button type="button" class="btn-secondary" id="pagination-prev-${sheetName}" style="padding: 6px 12px;" disabled>Sebelumnya</button>
                        <span class="pagination-pages" id="pagination-pages-${sheetName}" style="font-size: 14px; font-weight: 500;">Halaman 1 dari 1</span>
                        <button type="button" class="btn-secondary" id="pagination-next-${sheetName}" style="padding: 6px 12px;" disabled>Selanjutnya</button>
                    </div>
                `;
                tableResp.insertAdjacentElement('afterend', container);
            }
        }
        if (!container) return;

        const infoEl = document.getElementById(`pagination-info-${sheetName}`);
        const pagesEl = document.getElementById(`pagination-pages-${sheetName}`);
        const prevBtn = document.getElementById(`pagination-prev-${sheetName}`);
        const nextBtn = document.getElementById(`pagination-next-${sheetName}`);

        const currentPage = (window.appData.guruWali.pages && window.appData.guruWali.pages[sheetName]) || 1;

        if (infoEl) {
            infoEl.textContent = totalFiltered === 0
                ? 'Menampilkan 0-0 dari 0 data'
                : `Menampilkan ${startIndex + 1}-${Math.min(endIndex, totalFiltered)} dari ${totalFiltered} data`;
        }
        if (pagesEl) {
            pagesEl.textContent = `Halaman ${currentPage} dari ${totalPages}`;
        }
        if (prevBtn) {
            prevBtn.disabled = currentPage <= 1 || totalFiltered === 0;
            prevBtn.onclick = () => {
                window.appData.guruWali.pages = window.appData.guruWali.pages || {};
                if ((window.appData.guruWali.pages[sheetName] || 1) > 1) {
                    window.appData.guruWali.pages[sheetName] = (window.appData.guruWali.pages[sheetName] || 1) - 1;
                    window.renderWaliTable(sheetName);
                }
            };
        }
        if (nextBtn) {
            nextBtn.disabled = currentPage >= totalPages || totalFiltered === 0;
            nextBtn.onclick = () => {
                window.appData.guruWali.pages = window.appData.guruWali.pages || {};
                if ((window.appData.guruWali.pages[sheetName] || 1) < totalPages) {
                    window.appData.guruWali.pages[sheetName] = (window.appData.guruWali.pages[sheetName] || 1) + 1;
                    window.renderWaliTable(sheetName);
                }
            };
        }
    }

    window.renderWaliTable = function (sheetName) {
        const tbodyId = getTbodyIdForSheet(sheetName);
        const tbody = document.getElementById(tbodyId);
        if (!tbody) return;

        const data = window.appData.guruWali.cache[sheetName] || [];

        // Apply filters
        let filterKelas = '';
        let filterSearch = '';
        let filterExtra = '';
        let countElId = '';
        let countUnit = 'Data';

        if (sheetName === 'Wali_Profil_Murid') {
            filterKelas = document.getElementById('filter-wali-profil-kelas')?.value || '';
            filterSearch = document.getElementById('filter-wali-profil-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-profil';
            countUnit = 'Murid';
        } else if (sheetName === 'Wali_Asesmen_NonKognitif') {
            filterKelas = document.getElementById('filter-wali-nonkognitif-kelas')?.value || '';
            filterSearch = document.getElementById('filter-wali-nonkognitif-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-nonkognitif';
            countUnit = 'Murid';
        } else if (sheetName === 'Wali_Rencana_Karir') {
            filterKelas = document.getElementById('filter-wali-karir-kelas')?.value || '';
            filterSearch = document.getElementById('filter-wali-karir-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-karir';
            countUnit = 'Murid';
        } else if (sheetName === 'Wali_Jurnal_Kelompok') {
            filterKelas = document.getElementById('filter-wali-jurnal-kelompok-kelas')?.value || '';
            filterSearch = document.getElementById('filter-wali-jurnal-kelompok-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-jurnal-kelompok';
            countUnit = 'Pertemuan';
        } else if (sheetName === 'Wali_Jurnal_Individu') {
            filterKelas = document.getElementById('filter-wali-jurnal-individu-kelas')?.value || '';
            filterSearch = document.getElementById('filter-wali-jurnal-individu-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-jurnal-individu';
            countUnit = 'Catatan';
        } else if (sheetName === 'Wali_Catatan_Perkembangan') {
            filterKelas = document.getElementById('filter-wali-perkembangan-kelas')?.value || '';
            filterSearch = document.getElementById('filter-wali-perkembangan-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-perkembangan';
            countUnit = 'Catatan';
        } else if (sheetName === 'Wali_Rekap_Kehadiran') {
            filterKelas = document.getElementById('filter-wali-kehadiran-kelas')?.value || '';
            filterExtra = document.getElementById('filter-wali-kehadiran-bulan')?.value || '';
            filterSearch = document.getElementById('filter-wali-kehadiran-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-kehadiran';
            countUnit = 'Rekapan';
        } else if (sheetName === 'Wali_Instrumen_Evaluasi') {
            filterKelas = document.getElementById('filter-wali-evaluasi-kelas')?.value || '';
            filterExtra = document.getElementById('filter-wali-evaluasi-jenis')?.value || '';
            filterSearch = document.getElementById('filter-wali-evaluasi-search')?.value.toLowerCase().trim() || '';
            countElId = 'count-wali-evaluasi';
            countUnit = 'Hasil';
        }

        const normFilterKelas = normalizeWaliKelasKey(filterKelas);
        const filtered = data.filter(row => {
            if (filterKelas && filterKelas !== 'Semua' && filterKelas !== 'Semua Kelas') {
                if (normalizeWaliKelasKey(row['Kelas']) !== normFilterKelas) {
                    return false;
                }
            }
            if (filterExtra && filterExtra !== 'Semua' && filterExtra !== '') {
                if (sheetName === 'Wali_Rekap_Kehadiran' && String(row['Bulan'] || '').trim() !== filterExtra) return false;
                if (sheetName === 'Wali_Instrumen_Evaluasi' && String(row['Jenis Instrumen'] || '').trim() !== filterExtra) return false;
            }
            if (filterSearch) {
                const combined = Object.values(row).join(' ').toLowerCase();
                if (!combined.includes(filterSearch)) return false;
            }
            return true;
        });

        if (sheetName !== 'Wali_Jurnal_Kelompok') {
            filtered.sort((a, b) => (typeof window.compareStudentNames === 'function'
                ? window.compareStudentNames(a, b)
                : String(a['Nama Siswa'] || '').localeCompare(String(b['Nama Siswa'] || ''), 'id')));
        }

        const countEl = countElId ? document.getElementById(countElId) : null;
        if (countEl) {
            countEl.textContent = (filtered.length === data.length)
                ? `Total: ${data.length} ${countUnit}`
                : `Menampilkan ${filtered.length} dari ${data.length} ${countUnit}`;
        }

        window.appData.guruWali.pages = window.appData.guruWali.pages || {};
        window.appData.guruWali.lastFilters = window.appData.guruWali.lastFilters || {};
        const filterSig = `${filterKelas}||${filterExtra}||${filterSearch}`;
        if (window.appData.guruWali.lastFilters[sheetName] !== filterSig) {
            window.appData.guruWali.lastFilters[sheetName] = filterSig;
            window.appData.guruWali.pages[sheetName] = 1;
        }

        const perPage = 10;
        const totalFiltered = filtered.length;
        const totalPages = Math.ceil(totalFiltered / perPage) || 1;
        let currentPage = window.appData.guruWali.pages[sheetName] || 1;
        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;
        window.appData.guruWali.pages[sheetName] = currentPage;

        if (totalFiltered === 0) {
            tbody.innerHTML = `<tr><td colspan="12" style="text-align: center; padding: 28px; color: var(--text-muted);">Tidak ada data yang sesuai filter.</td></tr>`;
            updateWaliPaginationUI(sheetName, tbody, 0, 0, 0, 1);
            return;
        }

        const startIndex = (currentPage - 1) * perPage;
        const endIndex = startIndex + perPage;
        const paginated = filtered.slice(startIndex, endIndex);

        let rowsHtml = '';
        paginated.forEach((r, idx) => {
            const rowId = r.ID || r.id || (r._rowIndex ? `ROW_${r._rowIndex}` : `IDX_${startIndex + idx}`);
            rowsHtml += `<tr>`;
            rowsHtml += `<td style="text-align: center; font-weight: 500;">${startIndex + idx + 1}</td>`;

            if (sheetName === 'Wali_Profil_Murid') {
                const ayahBadge = r['Status Ayah'] === 'Meninggal' ? `<span class="badge-status-meninggal">Alm</span>` : `<span class="badge-status-hidup">Hidup</span>`;
                const ibuBadge = r['Status Ibu'] === 'Meninggal' ? `<span class="badge-status-meninggal">Almh</span>` : `<span class="badge-status-hidup">Hidup</span>`;
                const fotoUrl = normalizeWaliFotoUrl(getWaliPhotoFromRecord(r));
                const rowCaption = escapeHtml(`${r['Nama Siswa'] || '-'}${r['NIS'] ? ` (${r['NIS']})` : ''}${r['Kelas'] ? ` - ${r['Kelas']}` : ''}`);
                const avatarHtml = fotoUrl
                    ? `<img src="${escapeHtml(fotoUrl)}" alt="${escapeHtml(r['Nama Siswa'] || '')}" data-photo-url="${escapeHtml(fotoUrl)}" data-photo-caption="${rowCaption}" onclick="openWaliPhotoZoom(this)" title="Klik untuk memperbesar foto" class="wali-table-avatar" referrerpolicy="no-referrer" onerror="this.style.display='none';">`
                    : '';

                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td><code>${r['NIS'] || '-'}</code></td>`;
                rowsHtml += `<td><div style="display:flex; align-items:center; gap:8px;">${avatarHtml}<strong>${r['Nama Siswa'] || '-'}</strong></div></td>`;
                rowsHtml += `<td><span class="badge-scale ${r['Jenis Kelamin'] === 'P' ? 'badge-scale-b' : 'badge-scale-sb'}">${r['Jenis Kelamin'] || '-'}</span></td>`;
                rowsHtml += `<td>${r['TTL'] || '-'}</td>`;
                rowsHtml += `<td style="text-align:center;"><strong>${r['Golongan Darah'] || '-'}</strong></td>`;
                rowsHtml += `<td><div>Ayah: ${r['Nama & Pekerjaan Ayah'] || '-'} ${ayahBadge}</div><div style="margin-top:2px;">Ibu: ${r['Nama & Pekerjaan Ibu'] || '-'} ${ibuBadge}</div></td>`;
                rowsHtml += `<td>${r['Jarak Rumah (km/waktu)'] || '-'}<br><small style="color:var(--text-muted);">${r['Transportasi'] || '-'}</small></td>`;
                rowsHtml += `<td>Murid: ${r['No HP Siswa'] || '-'}<br><small style="color:var(--text-muted);">Ortu: ${r['No HP Orang Tua'] || '-'}</small></td>`;
            } else if (sheetName === 'Wali_Asesmen_NonKognitif') {
                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td><code>${r['NIS'] || '-'}</code></td>`;
                rowsHtml += `<td><strong>${r['Nama Siswa'] || '-'}</strong></td>`;
                rowsHtml += `<td>${getRiasecBadge(r['Bakat Minat RIASEC'])}</td>`;
                rowsHtml += `<td><span class="badge-scale badge-scale-b">${r['Gaya Belajar'] || '-'}</span></td>`;
                rowsHtml += `<td style="max-width: 200px;">${r['Kesulitan Belajar'] || '-'}</td>`;
                rowsHtml += `<td><span style="color:#10b981;">âœ” ${r['Mapel Paling Mudah'] || '-'}</span><br><span style="color:#ef4444;">âœ– ${r['Mapel Paling Sulit'] || '-'}</span></td>`;
                rowsHtml += `<td>${r['Mapel Pilihan'] || '-'}<br><small style="color:var(--text-muted);">${r['Guru Mapel Pilihan'] || '-'}</small></td>`;
            } else if (sheetName === 'Wali_Rencana_Karir') {
                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td><code>${r['NIS'] || '-'}</code></td>`;
                rowsHtml += `<td><strong>${r['Nama Siswa'] || '-'}</strong></td>`;
                rowsHtml += `<td>${getRiasecBadge(r['Bakat Minat RIASEC'])}</td>`;
                rowsHtml += `<td>${r['Profesi Minat Bakat'] || '-'}</td>`;
                rowsHtml += `<td><span class="badge-scale badge-scale-sb">${r['Rencana Karir'] || '-'}</span></td>`;
                rowsHtml += `<td>${r['Prodi / Sasaran Karir'] || '-'}</td>`;
                rowsHtml += `<td>${r['Mapel Pilihan Pendukung'] || '-'}</td>`;
            } else if (sheetName === 'Wali_Jurnal_Kelompok') {
                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td>${r['Tanggal Pertemuan'] || '-'}</td>`;
                rowsHtml += `<td style="max-width: 250px;">${r['Kegiatan'] || '-'}</td>`;
                rowsHtml += `<td style="max-width: 200px;">${r['Rekomendasi Tindak Lanjut'] || '-'}</td>`;
                rowsHtml += `<td>${r['Keterangan'] || '-'}</td>`;
            } else if (sheetName === 'Wali_Jurnal_Individu') {
                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td><code>${r['NIS'] || '-'}</code></td>`;
                rowsHtml += `<td><strong>${r['Nama Siswa'] || '-'}</strong></td>`;
                rowsHtml += `<td>${r['Tanggal Pertemuan'] || '-'}</td>`;
                rowsHtml += `<td style="max-width: 220px;">${r['Topik / Masalah'] || '-'}</td>`;
                rowsHtml += `<td style="max-width: 200px;">${r['Rekomendasi Tindak Lanjut'] || '-'}</td>`;
                rowsHtml += `<td style="max-width: 200px;">${r['Hasil Tindak Lanjut'] || '-'}</td>`;
            } else if (sheetName === 'Wali_Catatan_Perkembangan') {
                rowsHtml += `<td>${r['Periode Pemantauan'] || '-'}<br><small style="color:var(--text-muted);">${r['Tanggal'] || '-'}</small></td>`;
                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td><strong>${r['Nama Siswa'] || '-'}</strong><br><small style="color:var(--text-muted);">${r['NIS'] || '-'}</small></td>`;
                rowsHtml += `<td style="max-width:180px;">${r['Akademik'] || '-'}</td>`;
                rowsHtml += `<td style="max-width:180px;">${r['Keterampilan'] || '-'}</td>`;
                rowsHtml += `<td style="max-width:180px;">${r['Karakter'] || '-'}</td>`;
                rowsHtml += `<td style="max-width:180px;">${r['Kompetensi'] || '-'}</td>`;
                rowsHtml += `<td style="max-width:200px;"><strong>Hasil:</strong> ${r['Hasil'] || '-'}<br><strong>Tindak Lanjut:</strong> ${r['Tindak Lanjut'] || '-'}</td>`;
            } else if (sheetName === 'Wali_Rekap_Kehadiran') {
                rowsHtml += `<td><span class="badge-scale badge-scale-b">${r['Bulan'] || '-'}</span></td>`;
                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td><code>${r['NIS'] || '-'}</code></td>`;
                rowsHtml += `<td><strong>${r['Nama Siswa'] || '-'}</strong></td>`;
                rowsHtml += `<td style="text-align:center;">${r['Jumlah Pertemuan'] || '0'}</td>`;
                rowsHtml += `<td style="text-align:center; font-weight:700; color:#10b981;">${r['Jumlah Hadir'] || '0'}</td>`;
                rowsHtml += `<td style="text-align:center; font-weight:700; color:#ef4444;">${r['Jumlah Tidak Hadir'] || '0'}</td>`;
                rowsHtml += `<td style="text-align:center; font-weight:700; color:var(--primary-color);">${r['Persentase Kehadiran'] || '0%'}</td>`;
            } else if (sheetName === 'Wali_Instrumen_Evaluasi') {
                rowsHtml += `<td><strong>${r['Kelas'] || '-'}</strong></td>`;
                rowsHtml += `<td><code>${r['NIS'] || '-'}</code></td>`;
                rowsHtml += `<td><strong>${r['Nama Siswa'] || '-'}</strong></td>`;
                rowsHtml += `<td><span class="badge-scale badge-scale-sb">${r['Jenis Instrumen'] || '-'}</span></td>`;

                let skorDisplay = '-';
                try {
                    const parsed = JSON.parse(r['Data Skor JSON'] || '{}');
                    const keys = Object.keys(parsed);
                    if (keys.length > 0) {
                        skorDisplay = `<small>${keys.length} Butir terisi</small>`;
                    }
                } catch (e) { }
                rowsHtml += `<td>${skorDisplay}</td>`;
                rowsHtml += `<td style="max-width:250px;">${r['Refleksi Singkat'] || '-'}</td>`;
            }

            rowsHtml += `
                <td style="text-align: center;">
                    <div style="display:flex; gap:6px; justify-content:center;">
                        <button type="button" class="btn-table-action btn-table-edit" onclick="editWaliRecord('${sheetName}', '${rowId}')" title="Edit Data">✏️</button>
                        <button type="button" class="btn-table-action btn-table-delete" onclick="deleteWaliRecord('${sheetName}', '${rowId}')" title="Hapus Data">🗑️</button>
                    </div>
                </td>
            `;
            rowsHtml += `</tr>`;
        });

        tbody.innerHTML = rowsHtml;
        updateWaliPaginationUI(sheetName, tbody, totalFiltered, startIndex, endIndex, totalPages);
    };

    window.editWaliRecord = function (sheetName, recordId) {
        const data = window.appData.guruWali.cache[sheetName] || [];
        const record = data.find((r, i) => (r.ID || r.id || (r._rowIndex ? `ROW_${r._rowIndex}` : `IDX_${i}`)) === recordId);
        if (!record) return;

        if (sheetName === 'Wali_Profil_Murid') {
            document.getElementById('profil-id').value = record.ID || '';
            document.getElementById('profil-kelas').value = record['Kelas'] || '';
            syncWaliMuridDropdown('profil');
            document.getElementById('profil-nis').value = record['NIS'] || '';
            document.getElementById('profil-nama').value = record['Nama Siswa'] || '';
            document.getElementById('profil-jk').value = record['Jenis Kelamin'] || 'L';
            document.getElementById('profil-ttl').value = record['TTL'] || '';
            document.getElementById('profil-goldarah').value = record['Golongan Darah'] || '-';
            document.getElementById('profil-ayah').value = record['Nama & Pekerjaan Ayah'] || '';
            document.getElementById('profil-ayah-status').value = record['Status Ayah'] || 'Masih Hidup';
            document.getElementById('profil-ibu').value = record['Nama & Pekerjaan Ibu'] || '';
            document.getElementById('profil-ibu-status').value = record['Status Ibu'] || 'Masih Hidup';
            document.getElementById('profil-saudara').value = record['Jumlah Saudara'] || '';
            document.getElementById('profil-anakke').value = record['Anak Ke'] || '';
            document.getElementById('profil-jarak').value = record['Jarak Rumah (km/waktu)'] || '';
            document.getElementById('profil-transportasi').value = record['Transportasi'] || '';
            document.getElementById('profil-hp-murid').value = record['No HP Siswa'] || '';
            document.getElementById('profil-hp-ortu').value = record['No HP Orang Tua'] || '';
            const fotoUrl = getWaliPhotoFromRecord(record);
            if (document.getElementById('profil-foto')) document.getElementById('profil-foto').value = fotoUrl;
            renderWaliStudentPhoto('profil', {
                nama: record['Nama Siswa'],
                nis: record['NIS'],
                kelas: record['Kelas'],
                jk: record['Jenis Kelamin'],
                linkFoto: fotoUrl
            });
            document.getElementById('btn-simpan-profil').innerHTML = '<span class="icon">🔄</span> Update Profil Murid';
        } else if (sheetName === 'Wali_Asesmen_NonKognitif') {
            document.getElementById('nonkognitif-id').value = record.ID;
            document.getElementById('nonkognitif-kelas').value = record['Kelas'] || '';
            syncWaliMuridDropdown('nonkognitif');
            document.getElementById('nonkognitif-nis').value = record['NIS'] || '';
            document.getElementById('nonkognitif-nama').value = record['Nama Siswa'] || '';
            renderWaliStudentPhoto('nonkognitif', {
                nama: record['Nama Siswa'],
                nis: record['NIS'],
                kelas: record['Kelas'],
                linkFoto: getWaliPhotoFromRecord(findWaliProfilRecord(record['NIS'], record['Nama Siswa'], record['Kelas']))
            });
            document.getElementById('nonkognitif-riasec').value = record['Bakat Minat RIASEC'] || 'Realistic (R)';
            document.getElementById('nonkognitif-gayabelajar').value = record['Gaya Belajar'] || 'Visual';
            document.getElementById('nonkognitif-kesulitan').value = record['Kesulitan Belajar'] || '';
            document.getElementById('nonkognitif-mapel-mudah').value = record['Mapel Paling Mudah'] || '';
            document.getElementById('nonkognitif-mapel-sulit').value = record['Mapel Paling Sulit'] || '';
            document.getElementById('nonkognitif-mapel-pilihan').value = record['Mapel Pilihan'] || '';
            document.getElementById('nonkognitif-guru-mapel').value = record['Guru Mapel Pilihan'] || '';
            document.getElementById('btn-simpan-nonkognitif').innerHTML = '<span class="icon">🔄</span> Update Asesmen';
        } else if (sheetName === 'Wali_Rencana_Karir') {
            document.getElementById('karir-id').value = record.ID;
            document.getElementById('karir-kelas').value = record['Kelas'] || '';
            syncWaliMuridDropdown('karir');
            document.getElementById('karir-nis').value = record['NIS'] || '';
            document.getElementById('karir-nama').value = record['Nama Siswa'] || '';
            renderWaliStudentPhoto('karir', {
                nama: record['Nama Siswa'],
                nis: record['NIS'],
                kelas: record['Kelas'],
                linkFoto: getWaliPhotoFromRecord(findWaliProfilRecord(record['NIS'], record['Nama Siswa'], record['Kelas']))
            });
            document.getElementById('karir-riasec').value = record['Bakat Minat RIASEC'] || 'Realistic (R)';
            document.getElementById('karir-profesi').value = record['Profesi Minat Bakat'] || '';
            document.getElementById('karir-rencana').value = record['Rencana Karir'] || 'Kuliah (Perguruan Tinggi)';
            document.getElementById('karir-prodi').value = record['Prodi / Sasaran Karir'] || '';
            document.getElementById('karir-mapel-pendukung').value = record['Mapel Pilihan Pendukung'] || '';
            document.getElementById('btn-simpan-karir').innerHTML = '<span class="icon">🔄</span> Update Rencana Karir';
        } else if (sheetName === 'Wali_Jurnal_Kelompok') {
            document.getElementById('jurnal-kelompok-id').value = record.ID;
            document.getElementById('jurnal-kelompok-kelas').value = record['Kelas'] || '';
            document.getElementById('jurnal-kelompok-tanggal').value = record['Tanggal Pertemuan'] || '';
            document.getElementById('jurnal-kelompok-kegiatan').value = record['Kegiatan'] || '';
            document.getElementById('jurnal-kelompok-rekomendasi').value = record['Rekomendasi Tindak Lanjut'] || '';
            document.getElementById('jurnal-kelompok-keterangan').value = record['Keterangan'] || '';
            document.getElementById('btn-simpan-jurnal-kelompok').innerHTML = '<span class="icon">🔄</span> Update Jurnal';
        } else if (sheetName === 'Wali_Jurnal_Individu') {
            document.getElementById('jurnal-individu-id').value = record.ID;
            document.getElementById('jurnal-individu-kelas').value = record['Kelas'] || '';
            syncWaliMuridDropdown('jurnal-individu');
            document.getElementById('jurnal-individu-nis').value = record['NIS'] || '';
            document.getElementById('jurnal-individu-nama').value = record['Nama Siswa'] || '';
            renderWaliStudentPhoto('jurnal-individu', {
                nama: record['Nama Siswa'],
                nis: record['NIS'],
                kelas: record['Kelas'],
                linkFoto: getWaliPhotoFromRecord(findWaliProfilRecord(record['NIS'], record['Nama Siswa'], record['Kelas']))
            });
            document.getElementById('jurnal-individu-tanggal').value = record['Tanggal Pertemuan'] || '';
            document.getElementById('jurnal-individu-topik').value = record['Topik / Masalah'] || '';
            document.getElementById('jurnal-individu-rekomendasi').value = record['Rekomendasi Tindak Lanjut'] || '';
            document.getElementById('jurnal-individu-hasil').value = record['Hasil Tindak Lanjut'] || '';
            document.getElementById('btn-simpan-jurnal-individu').innerHTML = '<span class="icon">🔄</span> Update Jurnal';
        } else if (sheetName === 'Wali_Catatan_Perkembangan') {
            document.getElementById('perkembangan-id').value = record.ID;
            document.getElementById('perkembangan-kelas').value = record['Kelas'] || '';
            syncWaliMuridDropdown('perkembangan');
            document.getElementById('perkembangan-nis').value = record['NIS'] || '';
            document.getElementById('perkembangan-nama').value = record['Nama Siswa'] || '';
            renderWaliStudentPhoto('perkembangan', {
                nama: record['Nama Siswa'],
                nis: record['NIS'],
                kelas: record['Kelas'],
                linkFoto: getWaliPhotoFromRecord(findWaliProfilRecord(record['NIS'], record['Nama Siswa'], record['Kelas']))
            });
            document.getElementById('perkembangan-periode').value = record['Periode Pemantauan'] || '';
            document.getElementById('perkembangan-tanggal').value = record['Tanggal'] || '';
            document.getElementById('perkembangan-akademik').value = record['Akademik'] || '';
            document.getElementById('perkembangan-keterampilan').value = record['Keterampilan'] || '';
            document.getElementById('perkembangan-karakter').value = record['Karakter'] || '';
            document.getElementById('perkembangan-kompetensi').value = record['Kompetensi'] || '';
            document.getElementById('perkembangan-hasil').value = record['Hasil'] || '';
            document.getElementById('perkembangan-tindaklanjut').value = record['Tindak Lanjut'] || '';
            document.getElementById('btn-simpan-perkembangan').innerHTML = '<span class="icon">🔄</span> Update Catatan';
        } else if (sheetName === 'Wali_Rekap_Kehadiran') {
            document.getElementById('kehadiran-id').value = record.ID;
            document.getElementById('kehadiran-kelas').value = record['Kelas'] || '';
            syncWaliMuridDropdown('kehadiran');
            document.getElementById('kehadiran-nis').value = record['NIS'] || '';
            document.getElementById('kehadiran-nama').value = record['Nama Siswa'] || '';
            renderWaliStudentPhoto('kehadiran', {
                nama: record['Nama Siswa'],
                nis: record['NIS'],
                kelas: record['Kelas'],
                linkFoto: getWaliPhotoFromRecord(findWaliProfilRecord(record['NIS'], record['Nama Siswa'], record['Kelas']))
            });
            document.getElementById('kehadiran-bulan').value = record['Bulan'] || 'Juli';
            document.getElementById('kehadiran-total').value = record['Jumlah Pertemuan'] || '4';
            document.getElementById('kehadiran-hadir').value = record['Jumlah Hadir'] || '4';
            document.getElementById('kehadiran-tidak-hadir').value = record['Jumlah Tidak Hadir'] || '0';
            document.getElementById('kehadiran-persen').value = record['Persentase Kehadiran'] || '100%';
            document.getElementById('btn-simpan-kehadiran').innerHTML = '<span class="icon">🔄</span> Update Kehadiran';
        } else if (sheetName === 'Wali_Instrumen_Evaluasi') {
            document.getElementById('evaluasi-id').value = record.ID;
            document.getElementById('evaluasi-kelas').value = record['Kelas'] || '';
            syncWaliMuridDropdown('evaluasi');
            document.getElementById('evaluasi-nis').value = record['NIS'] || '';
            document.getElementById('evaluasi-nama').value = record['Nama Siswa'] || '';
            renderWaliStudentPhoto('evaluasi', {
                nama: record['Nama Siswa'],
                nis: record['NIS'],
                kelas: record['Kelas'],
                linkFoto: getWaliPhotoFromRecord(findWaliProfilRecord(record['NIS'], record['Nama Siswa'], record['Kelas']))
            });
            document.getElementById('evaluasi-jenis').value = record['Jenis Instrumen'] || 'Karakter';
            renderEvaluasiQuestions(record['Jenis Instrumen'] || 'Karakter');
            document.getElementById('evaluasi-refleksi').value = record['Refleksi Singkat'] || '';

            // Restore scores
            try {
                const parsed = JSON.parse(record['Data Skor JSON'] || '{}');
                for (let k in parsed) {
                    const el = document.querySelector(`input[name="${k}"][value="${parsed[k]}"]`);
                    if (el) el.checked = true;
                }
            } catch (e) { }
            document.getElementById('btn-simpan-evaluasi').innerHTML = '<span class="icon">🔄</span> Update Evaluasi';
        }

        // Scroll to form smoothly
        window.scrollTo({ top: 100, behavior: 'smooth' });
    };

    window.deleteWaliRecord = function (sheetName, recordId) {
        Swal.fire({
            title: 'Hapus Data?',
            text: 'Data yang dihapus tidak dapat dikembalikan.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#6b7280',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal'
        }).then(result => {
            if (result.isConfirmed) {
                Swal.fire({ title: 'Menghapus...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });

                if (typeof google !== 'undefined' && google.script) {
                    google.script.run
                        .withSuccessHandler(res => {
                            if (res.success) {
                                Swal.fire({ icon: 'success', title: 'Terhapus!', text: res.message, timer: 1200, showConfirmButton: false });
                                loadWaliTable(sheetName, true);
                            } else {
                                Swal.fire({ icon: 'error', title: 'Gagal', text: res.message });
                            }
                        })
                        .withFailureHandler(err => {
                            Swal.fire({ icon: 'error', title: 'Error', text: String(err) });
                        })
                        .hapusGuruWaliRecord(sheetName, recordId);
                } else {
                    window.appData.guruWali.cache[sheetName] = (window.appData.guruWali.cache[sheetName] || []).filter(r => (r.ID || r.id) !== recordId);
                    Swal.fire({ icon: 'success', title: 'Terhapus (Lokal)!', timer: 1200, showConfirmButton: false });
                    renderWaliTable(sheetName);
                }
            }
        });
    };

    window.resetWaliForm = function (sheetName) {
        if (sheetName === 'Wali_Profil_Murid') {
            document.getElementById('form-wali-profil').reset();
            document.getElementById('profil-id').value = '';
            window.clearWaliStudentPhoto('profil');
            document.getElementById('btn-simpan-profil').innerHTML = '<span class="icon">💾</span> Simpan Profil Murid';
        } else if (sheetName === 'Wali_Asesmen_NonKognitif') {
            document.getElementById('form-wali-nonkognitif').reset();
            document.getElementById('nonkognitif-id').value = '';
            window.clearWaliStudentPhoto('nonkognitif');
            document.getElementById('btn-simpan-nonkognitif').innerHTML = '<span class="icon">💾</span> Simpan Asesmen Non-Kognitif';
        } else if (sheetName === 'Wali_Rencana_Karir') {
            document.getElementById('form-wali-karir').reset();
            document.getElementById('karir-id').value = '';
            window.clearWaliStudentPhoto('karir');
            document.getElementById('btn-simpan-karir').innerHTML = '<span class="icon">💾</span> Simpan Rencana Karir';
        } else if (sheetName === 'Wali_Jurnal_Kelompok') {
            document.getElementById('form-wali-jurnal-kelompok').reset();
            document.getElementById('jurnal-kelompok-id').value = '';
            document.getElementById('btn-simpan-jurnal-kelompok').innerHTML = '<span class="icon">💾</span> Simpan Jurnal Kelompok';
        } else if (sheetName === 'Wali_Jurnal_Individu') {
            document.getElementById('form-wali-jurnal-individu').reset();
            document.getElementById('jurnal-individu-id').value = '';
            window.clearWaliStudentPhoto('jurnal-individu');
            document.getElementById('btn-simpan-jurnal-individu').innerHTML = '<span class="icon">💾</span> Simpan Jurnal Individu';
        } else if (sheetName === 'Wali_Catatan_Perkembangan') {
            document.getElementById('form-wali-perkembangan').reset();
            document.getElementById('perkembangan-id').value = '';
            window.clearWaliStudentPhoto('perkembangan');
            document.getElementById('btn-simpan-perkembangan').innerHTML = '<span class="icon">💾</span> Simpan Catatan Perkembangan';
        } else if (sheetName === 'Wali_Rekap_Kehadiran') {
            document.getElementById('form-wali-kehadiran').reset();
            document.getElementById('kehadiran-id').value = '';
            document.getElementById('kehadiran-persen').value = '100%';
            window.clearWaliStudentPhoto('kehadiran');
            document.getElementById('btn-simpan-kehadiran').innerHTML = '<span class="icon">💾</span> Simpan Rekap Kehadiran';
        } else if (sheetName === 'Wali_Instrumen_Evaluasi') {
            document.getElementById('form-wali-evaluasi').reset();
            document.getElementById('evaluasi-id').value = '';
            window.clearWaliStudentPhoto('evaluasi');
            renderEvaluasiQuestions('Karakter');
            document.getElementById('btn-simpan-evaluasi').innerHTML = '<span class="icon">💾</span> Simpan Hasil Evaluasi';
        }
    };

    window.refreshActiveWaliTab = function () {
        const tabId = window.appData.guruWali.activeTab || 'tab-profil';
        let sheetName = WALI_SHEET_MAP[tabId];
        if (tabId === 'tab-jurnal') {
            sheetName = window.appData.guruWali.jurnalMode === 'individu' ? 'Wali_Jurnal_Individu' : 'Wali_Jurnal_Kelompok';
        }
        if (sheetName) {
            loadWaliTable(sheetName, true);
        }
    };

    window.exportWaliTabExcel = function () {
        const activeTabId = window.appData.guruWali.activeTab || 'tab-profil';
        let activeSheetName = WALI_SHEET_MAP[activeTabId];
        if (activeTabId === 'tab-jurnal') {
            activeSheetName = window.appData.guruWali.jurnalMode === 'individu' ? 'Wali_Jurnal_Individu' : 'Wali_Jurnal_Kelompok';
        }

        Swal.fire({
            title: 'Pilih Mode Export Excel',
            text: 'Bagaimana Anda ingin mengekspor data administrasi guru wali?',
            icon: 'question',
            showCancelButton: true,
            showDenyButton: true,
            confirmButtonColor: '#3b82f6',
            denyButtonColor: '#10b981',
            cancelButtonColor: '#6b7280',
            confirmButtonText: '📄 Export Tab Ini Saja',
            denyButtonText: '📚 Export Semua Tab (1 File Excel)',
            cancelButtonText: 'Batal'
        }).then(result => {
            if (result.isConfirmed) {
                // Export single active tab
                exportSingleWaliSheet(activeSheetName);
            } else if (result.isDenied) {
                // Export all sheets into 1 workbook
                exportAllWaliSheets();
            }
        });
    };

    function cleanWaliDataForExport(dataList) {
        return (dataList || []).map(item => {
            const clean = {};
            for (let k in item) {
                if (k !== '_rowIndex' && k !== 'ID' && k !== 'id' && k !== 'Data Skor JSON') {
                    clean[k] = item[k];
                }
            }
            return clean;
        });
    }

    function exportSingleWaliSheet(sheetName) {
        const data = window.appData.guruWali.cache[sheetName] || [];
        if (data.length === 0) {
            Swal.fire('Info', `Tidak ada data pada ${sheetName} untuk diexport.`, 'info');
            return;
        }

        const exportData = cleanWaliDataForExport(data);
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, sheetName.replace('Wali_', '').substring(0, 31));

        const fileName = `${sheetName}_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(wb, fileName);
        Swal.fire({ icon: 'success', title: 'Export Berhasil', text: `File ${fileName} telah diunduh.`, timer: 1500, showConfirmButton: false });
    }

    function exportAllWaliSheets() {
        Swal.fire({
            title: 'Menyiapkan Data...',
            text: 'Sedang mengumpulkan seluruh data sheet administrasi...',
            allowOutsideClick: false,
            didOpen: () => { Swal.showLoading(); }
        });

        const allSheets = [
            'Wali_Profil_Murid',
            'Wali_Asesmen_NonKognitif',
            'Wali_Rencana_Karir',
            'Wali_Jurnal_Kelompok',
            'Wali_Jurnal_Individu',
            'Wali_Catatan_Perkembangan',
            'Wali_Rekap_Kehadiran',
            'Wali_Instrumen_Evaluasi'
        ];

        const wb = XLSX.utils.book_new();
        let totalRecords = 0;

        allSheets.forEach(sName => {
            const data = window.appData.guruWali.cache[sName] || [];
            const exportData = cleanWaliDataForExport(data);
            totalRecords += exportData.length;

            const ws = exportData.length > 0
                ? XLSX.utils.json_to_sheet(exportData)
                : XLSX.utils.json_to_sheet([{ Keterangan: 'Belum ada data' }]);

            const sheetShortName = sName.replace('Wali_', '').replace('_', ' ').substring(0, 31);
            XLSX.utils.book_append_sheet(wb, ws, sheetShortName);
        });

        const fileName = `Administrasi_Guru_Wali_Lengkap_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(wb, fileName);
        Swal.fire({
            icon: 'success',
            title: 'Export Lengkap Berhasil!',
            text: `File ${fileName} (8 Sheet) telah diunduh. Total data: ${totalRecords} baris.`,
            timer: 2000,
            showConfirmButton: false
        });
    }

    // =========================================================================
    // MODUL CETAK & EXPORT MICROSOFT WORD (.DOC) LAPORAN RESMI GURU WALI
    // =========================================================================

    window.openWaliReportModal = function () {
        const modal = document.getElementById('modalWaliReport');
        if (!modal) return;

        // Inisialisasi dropdown kelas di modal jika belum ada opsi
        const kelasSelect = document.getElementById('doc-filter-kelas');
        if (kelasSelect && typeof populateKelasDropdowns === 'function') {
            populateKelasDropdowns();
        }

        // Set kelas sesuai tab atau default
        const activeFilterKelas = document.getElementById('filter-wali-profil-kelas')?.value || '';
        if (kelasSelect && activeFilterKelas) {
            kelasSelect.value = activeFilterKelas;
        }

        syncDocSiswaDropdown(kelasSelect ? kelasSelect.value : '');

        modal.classList.add('active');
        renderWaliReportDocument();
    };

    window.closeWaliReportModal = function () {
        const modal = document.getElementById('modalWaliReport');
        if (modal) modal.classList.remove('active');
    };

    window.onDocKelasChange = function () {
        const kelas = document.getElementById('doc-filter-kelas')?.value || '';
        syncDocSiswaDropdown(kelas);
        renderWaliReportDocument();
    };

    window.syncDocSiswaDropdown = function (selectedKelas) {
        const siswaSelect = document.getElementById('doc-filter-siswa');
        if (!siswaSelect) return;

        siswaSelect.innerHTML = '<option value="">Semua Siswa</option>';

        // Kumpulkan siswa unik dari database siswa dan cache Profil Murid
        const siswaMap = new Map();

        // 1. Dari appData.siswa
        if (window.appData.siswa && Array.isArray(window.appData.siswa)) {
            window.appData.siswa.forEach(s => {
                if (!selectedKelas || selectedKelas === 'Semua' || String(s.kelas).trim().toLowerCase() === String(selectedKelas).trim().toLowerCase()) {
                    if (s.nis) {
                        siswaMap.set(String(s.nis).trim(), { nis: s.nis, nama: s.nama, kelas: s.kelas });
                    }
                }
            });
        }

        // 2. Dari cache Profil Murid jika ada data tambahan
        const profilList = window.appData.guruWali.cache['Wali_Profil_Murid'] || [];
        profilList.forEach(r => {
            if (!selectedKelas || selectedKelas === 'Semua' || String(r.Kelas).trim().toLowerCase() === String(selectedKelas).trim().toLowerCase()) {
                if (r.NIS && !siswaMap.has(String(r.NIS).trim())) {
                    siswaMap.set(String(r.NIS).trim(), { nis: r.NIS, nama: r['Nama Siswa'] || r.NIS, kelas: r.Kelas });
                }
            }
        });

        // Urutkan berdasarkan nama
        const sortedSiswa = Array.from(siswaMap.values()).sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));

        sortedSiswa.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s.nis;
            opt.textContent = `${s.nama} (${s.nis})`;
            siswaSelect.appendChild(opt);
        });
    };

    window.renderWaliReportDocument = function () {
        const paper = document.getElementById('wali-doc-paper');
        if (!paper) return;

        const kelas = document.getElementById('doc-filter-kelas')?.value || '';
        const selectedSiswaNis = document.getElementById('doc-filter-siswa')?.value || '';
        const jenis = document.getElementById('doc-filter-jenis')?.value || 'lengkap';

        const p = window.appData.pengaturan || {};
        const namaSekolah = p['Nama Sekolah'] || 'SMA / SMK NEGERI CONTOH';
        const alamatSekolah = p['Alamat Sekolah'] || 'Jl. Pendidikan No. 123, Kabupaten / Kota';
        const namaGuru = p['Nama Guru'] || 'Nama Guru Wali, S.Pd.';
        const nipGuru = p['NIP Guru'] || '-';
        const namaKepsek = p['Nama Kepala Sekolah'] || 'Nama Kepala Sekolah, M.Pd.';
        const nipKepsek = p['NIP Kepala Sekolah'] || '-';
        const thnAjaran = p['Tahun Pelajaran'] || p['Tahun Ajaran'] || '2025/2026';
        const semester = p['Semester'] || 'Ganjil';
        const tglHariIni = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

        const txtKelas = kelas && kelas !== 'Semua' ? `Kelas ${kelas}` : 'Seluruh Kelas Binaan';

        // Cari nama siswa jika filter nama aktif
        let targetSiswaNama = '';
        if (selectedSiswaNis) {
            const siswaSelect = document.getElementById('doc-filter-siswa');
            const selectedOpt = siswaSelect?.options[siswaSelect.selectedIndex];
            targetSiswaNama = selectedOpt ? selectedOpt.textContent : selectedSiswaNis;
        }

        // 1. Kop Surat Resmi & Judul
        let docTitle = 'LAPORAN ADMINISTRASI PENDAMPINGAN GURU WALI';
        let subTitle = `<strong>${txtKelas} &bull; Semester ${semester} &bull; Tahun Ajaran ${thnAjaran}</strong>`;

        if (selectedSiswaNis) {
            docTitle = 'LAPORAN REKAPITULASI PENDAMPINGAN MURID';
            subTitle = `
                <div style="margin-top: 4px; font-size: 11.5pt;">
                    <strong>Siswa: ${targetSiswaNama}</strong> &bull; <strong>${txtKelas}</strong>
                </div>
                <div style="font-size: 10pt; color: #333; margin-top: 2px;">
                    Semester ${semester} &bull; Tahun Ajaran ${thnAjaran}
                </div>
            `;
        }

        let docHtml = `
            <div class="doc-kop-wrapper">
                <div class="doc-kop-text">
                    <h2>PEMERINTAH PROVINSI / DAERAH</h2>
                    <h2>DINAS PENDIDIKAN DAN KEBUDAYAAN</h2>
                    <h3>${namaSekolah}</h3>
                    <p>${alamatSekolah}</p>
                </div>
            </div>
            <div class="doc-kop-divider"></div>

            <div class="doc-title-section">
                <h3>${docTitle}</h3>
                <p>${subTitle}</p>
            </div>
        `;

        // Helper filter data per sheet
        function getFiltered(sheetName) {
            let list = window.appData.guruWali.cache[sheetName] || [];
            if (kelas && kelas !== 'Semua') {
                list = list.filter(r => String(r.Kelas || '').trim().toLowerCase() === String(kelas).trim().toLowerCase());
            }
            if (selectedSiswaNis) {
                list = list.filter(r => {
                    const rowNis = String(r.NIS || '').trim();
                    const rowNama = String(r['Nama Siswa'] || '').trim().toLowerCase();
                    return rowNis === String(selectedSiswaNis).trim() || targetSiswaNama.toLowerCase().includes(rowNama);
                });
            }
            return list;
        }

        // 2. Bagian I: Profil Murid
        if (jenis === 'lengkap' || jenis === 'profil_karir') {
            const dataProfil = getFiltered('Wali_Profil_Murid');
            docHtml += `
                <div class="doc-section-heading">I. IDENTIFIKASI PROFIL & BIODATA MURID</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 60px;">Kelas</th>
                            <th style="width: 75px;">NIS</th>
                            <th>Nama Siswa</th>
                            <th style="width: 35px;">JK</th>
                            <th>Tempat, Tgl Lahir</th>
                            <th>Nama Orang Tua / Wali</th>
                            <th>No. Kontak HP</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataProfil.length === 0) {
                docHtml += `<tr><td colspan="8" style="text-align: center; color: #666; font-style: italic;">Tidak ada data profil murid.</td></tr>`;
            } else {
                dataProfil.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${r['Kelas'] || '-'}</td>
                            <td style="text-align: center;">${r['NIS'] || '-'}</td>
                            <td><strong>${r['Nama Siswa'] || '-'}</strong></td>
                            <td style="text-align: center;">${r['Jenis Kelamin'] || '-'}</td>
                            <td>${r['TTL'] || '-'}</td>
                            <td>Ayah: ${r['Nama & Pekerjaan Ayah'] || '-'} (${r['Status Ayah'] || 'Hidup'})<br>Ibu: ${r['Nama & Pekerjaan Ibu'] || '-'} (${r['Status Ibu'] || 'Hidup'})</td>
                            <td>Murid: ${r['No HP Siswa'] || '-'}<br>Ortu: ${r['No HP Orang Tua'] || '-'}</td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;
        }

        // 3. Bagian II: Asesmen Non-Kognitif & Rencana Karir
        if (jenis === 'lengkap' || jenis === 'profil_karir') {
            const dataNonKog = getFiltered('Wali_Asesmen_NonKognitif');
            docHtml += `
                <div class="doc-section-heading">II. HASIL ASESMEN NON-KOGNITIF (RIASEC & GAYA BELAJAR)</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 75px;">NIS</th>
                            <th>Nama Siswa</th>
                            <th>Bakat RIASEC</th>
                            <th>Gaya Belajar</th>
                            <th>Kesulitan Belajar</th>
                            <th>Mapel Mudah / Sulit</th>
                            <th>Peminatan Mapel</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataNonKog.length === 0) {
                docHtml += `<tr><td colspan="8" style="text-align: center; color: #666; font-style: italic;">Tidak ada data asesmen non-kognitif.</td></tr>`;
            } else {
                dataNonKog.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${r['NIS'] || '-'}</td>
                            <td><strong>${r['Nama Siswa'] || '-'}</strong></td>
                            <td style="text-align: center;">${r['Bakat Minat RIASEC'] || '-'}</td>
                            <td style="text-align: center;">${r['Gaya Belajar'] || '-'}</td>
                            <td>${r['Kesulitan Belajar'] || '-'}</td>
                            <td>Mudah: ${r['Mapel Paling Mudah'] || '-'}<br>Sulit: ${r['Mapel Paling Sulit'] || '-'}</td>
                            <td>${r['Mapel Pilihan'] || '-'}</td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;

            const dataKarir = getFiltered('Wali_Rencana_Karir');
            docHtml += `
                <div class="doc-section-heading">III. PEMETAAN RENCANA KARIR & STUDI LANJUTAN</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 75px;">NIS</th>
                            <th>Nama Siswa</th>
                            <th>Profesi Idaman</th>
                            <th>Rencana Karir</th>
                            <th>Prodi / Target Karir</th>
                            <th>Mapel Pendukung</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataKarir.length === 0) {
                docHtml += `<tr><td colspan="7" style="text-align: center; color: #666; font-style: italic;">Tidak ada data rencana karir.</td></tr>`;
            } else {
                dataKarir.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${r['NIS'] || '-'}</td>
                            <td><strong>${r['Nama Siswa'] || '-'}</strong></td>
                            <td>${r['Profesi Minat Bakat'] || '-'}</td>
                            <td style="text-align: center;"><strong>${r['Rencana Karir'] || '-'}</strong></td>
                            <td>${r['Prodi / Sasaran Karir'] || '-'}</td>
                            <td>${r['Mapel Pilihan Pendukung'] || '-'}</td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;
        }

        // 4. Bagian IV: Jurnal Pendampingan (Kelompok & Individu)
        if (jenis === 'lengkap' || jenis === 'jurnal') {
            const dataJurnalKel = getFiltered('Wali_Jurnal_Kelompok');
            docHtml += `
                <div class="doc-section-heading">IV. JURNAL PENDAMPINGAN KELOMPOK / KELAS</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 90px;">Tanggal</th>
                            <th>Kegiatan Pendampingan</th>
                            <th>Rekomendasi Tindak Lanjut</th>
                            <th style="width: 100px;">Keterangan</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataJurnalKel.length === 0) {
                docHtml += `<tr><td colspan="5" style="text-align: center; color: #666; font-style: italic;">Tidak ada data jurnal pendampingan kelompok.</td></tr>`;
            } else {
                dataJurnalKel.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${r['Tanggal Pertemuan'] || '-'}</td>
                            <td>${r['Kegiatan'] || '-'}</td>
                            <td>${r['Rekomendasi Tindak Lanjut'] || '-'}</td>
                            <td>${r['Keterangan'] || '-'}</td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;

            const dataJurnalInd = getFiltered('Wali_Jurnal_Individu');
            docHtml += `
                <div class="doc-section-heading">V. JURNAL PENDAMPINGAN INDIVIDU MURID</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 85px;">Tanggal</th>
                            <th style="width: 75px;">NIS</th>
                            <th>Nama Siswa</th>
                            <th>Topik / Masalah</th>
                            <th>Rekomendasi Tindak Lanjut</th>
                            <th>Hasil Tindak Lanjut</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataJurnalInd.length === 0) {
                docHtml += `<tr><td colspan="7" style="text-align: center; color: #666; font-style: italic;">Tidak ada data jurnal pendampingan individu.</td></tr>`;
            } else {
                dataJurnalInd.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${r['Tanggal Pertemuan'] || '-'}</td>
                            <td style="text-align: center;">${r['NIS'] || '-'}</td>
                            <td><strong>${r['Nama Siswa'] || '-'}</strong></td>
                            <td>${r['Topik / Masalah'] || '-'}</td>
                            <td>${r['Rekomendasi Tindak Lanjut'] || '-'}</td>
                            <td>${r['Hasil Tindak Lanjut'] || '-'}</td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;
        }

        // 5. Bagian V: Catatan Perkembangan & Kehadiran
        if (jenis === 'lengkap' || jenis === 'perkembangan_presensi') {
            const dataPerkembangan = getFiltered('Wali_Catatan_Perkembangan');
            docHtml += `
                <div class="doc-section-heading">VI. CATATAN PERKEMBANGAN & EVALUASI 4 PILAR MURID</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 80px;">Periode</th>
                            <th>Nama Siswa</th>
                            <th>Akademik</th>
                            <th>Keterampilan</th>
                            <th>Karakter</th>
                            <th>Hasil & Tindak Lanjut</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataPerkembangan.length === 0) {
                docHtml += `<tr><td colspan="7" style="text-align: center; color: #666; font-style: italic;">Tidak ada catatan perkembangan murid.</td></tr>`;
            } else {
                dataPerkembangan.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${r['Periode Pemantauan'] || '-'}</td>
                            <td><strong>${r['Nama Siswa'] || '-'}</strong><br><small>NIS: ${r['NIS'] || '-'}</small></td>
                            <td>${r['Akademik'] || '-'}</td>
                            <td>${r['Keterampilan'] || '-'}</td>
                            <td>${r['Karakter'] || '-'}</td>
                            <td><strong>Hasil:</strong> ${r['Hasil'] || '-'}<br><strong>TL:</strong> ${r['Tindak Lanjut'] || '-'}</td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;

            const dataPresensi = getFiltered('Wali_Rekap_Kehadiran');
            docHtml += `
                <div class="doc-section-heading">VII. REKAPITULASI PRESENSI / KEHADIRAN BULANAN</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 70px;">Bulan</th>
                            <th style="width: 75px;">NIS</th>
                            <th>Nama Siswa</th>
                            <th style="width: 60px;">Total</th>
                            <th style="width: 60px;">Hadir</th>
                            <th style="width: 60px;">Absen</th>
                            <th style="width: 80px;">Persentase</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataPresensi.length === 0) {
                docHtml += `<tr><td colspan="8" style="text-align: center; color: #666; font-style: italic;">Tidak ada rekapan kehadiran bulanan.</td></tr>`;
            } else {
                dataPresensi.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;"><strong>${r['Bulan'] || '-'}</strong></td>
                            <td style="text-align: center;">${r['NIS'] || '-'}</td>
                            <td><strong>${r['Nama Siswa'] || '-'}</strong></td>
                            <td style="text-align: center;">${r['Jumlah Pertemuan'] || '0'}</td>
                            <td style="text-align: center;">${r['Jumlah Hadir'] || '0'}</td>
                            <td style="text-align: center;">${r['Jumlah Tidak Hadir'] || '0'}</td>
                            <td style="text-align: center;"><strong>${r['Persentase Kehadiran'] || '0%'}</strong></td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;
        }

        // 6. Bagian VI: Evaluasi Karakter & 8 Dimensi
        if (jenis === 'lengkap' || jenis === 'evaluasi') {
            const dataEvaluasi = getFiltered('Wali_Instrumen_Evaluasi');
            docHtml += `
                <div class="doc-section-heading">VIII. REKAPITULASI INSTRUMEN REFLEKSI & KUESIONER 8 DIMENSI</div>
                <table class="doc-table">
                    <thead>
                        <tr>
                            <th style="width: 30px;">No</th>
                            <th style="width: 75px;">NIS</th>
                            <th>Nama Siswa</th>
                            <th style="width: 140px;">Jenis Instrumen</th>
                            <th>Refleksi Singkat & Komitmen Murid</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            if (dataEvaluasi.length === 0) {
                docHtml += `<tr><td colspan="5" style="text-align: center; color: #666; font-style: italic;">Tidak ada data instrumen evaluasi.</td></tr>`;
            } else {
                dataEvaluasi.forEach((r, idx) => {
                    docHtml += `
                        <tr>
                            <td style="text-align: center;">${idx + 1}</td>
                            <td style="text-align: center;">${r['NIS'] || '-'}</td>
                            <td><strong>${r['Nama Siswa'] || '-'}</strong></td>
                            <td style="text-align: center;">${r['Jenis Instrumen'] || '-'}</td>
                            <td>${r['Refleksi Singkat'] || '-'}</td>
                        </tr>
                    `;
                });
            }
            docHtml += `</tbody></table>`;
        }

        // 7. Pengesahan & Tanda Tangan
        docHtml += `
            <div class="doc-signature-wrapper">
                <div class="doc-signature-box">
                    <p style="margin: 0;">Mengetahui,</p>
                    <p style="margin: 0;"><strong>Kepala Sekolah</strong></p>
                    <div class="doc-signature-space"></div>
                    <p style="margin: 0; text-decoration: underline;"><strong>${namaKepsek}</strong></p>
                    <p style="margin: 0;">NIP. ${nipKepsek}</p>
                </div>
                <div class="doc-signature-box">
                    <p style="margin: 0;">Dibuat di: ${alamatSekolah.split(',')[0] || 'Sekolah'}</p>
                    <p style="margin: 0;">Pada Tanggal: ${tglHariIni}</p>
                    <p style="margin: 0;"><strong>Guru Wali Kelas</strong></p>
                    <div class="doc-signature-space"></div>
                    <p style="margin: 0; text-decoration: underline;"><strong>${namaGuru}</strong></p>
                    <p style="margin: 0;">NIP. ${nipGuru}</p>
                </div>
            </div>
        `;

        paper.innerHTML = docHtml;
    };

    window.downloadWaliWordDoc = function () {
        const paper = document.getElementById('wali-doc-paper');
        if (!paper) return;

        const kelas = document.getElementById('doc-filter-kelas')?.value || 'Semua';
        const contentHtml = paper.innerHTML;

        const wordTemplate = `
            <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
            <head>
                <meta charset='utf-8'>
                <title>Laporan Administrasi Guru Wali</title>
                <!--[if gte mso 9]>
                <xml>
                <w:WordDocument>
                <w:View>Print</w:View>
                <w:Zoom>100</w:Zoom>
                <w:DoNotOptimizeForBrowser/>
                </w:WordDocument>
                </xml>
                <![endif]-->
                <style>
                    @page Section1 {
                        size: 595.3pt 841.9pt; /* A4 */
                        margin: 2.0cm 2.0cm 2.0cm 2.0cm;
                        mso-header-margin: 36.0pt;
                        mso-footer-margin: 36.0pt;
                        mso-paper-source: 0;
                    }
                    div.Section1 { page: Section1; }
                    body {
                        font-family: 'Times New Roman', Times, serif;
                        font-size: 11pt;
                        line-height: 1.35;
                        color: #000000;
                    }
                    h2, h3, h4, p, td, th {
                        color: #000000;
                    }
                    .doc-kop-wrapper {
                        text-align: center;
                        margin-bottom: 6pt;
                    }
                    .doc-kop-text h2 {
                        font-size: 13pt;
                        font-weight: bold;
                        margin: 0;
                        text-transform: uppercase;
                    }
                    .doc-kop-text h3 {
                        font-size: 12pt;
                        font-weight: bold;
                        margin: 2pt 0;
                        text-transform: uppercase;
                    }
                    .doc-kop-text p {
                        font-size: 9.5pt;
                        margin: 2pt 0 0 0;
                    }
                    .doc-kop-divider {
                        border-top: 2pt solid #000000;
                        border-bottom: 0.75pt solid #000000;
                        height: 3pt;
                        margin: 6pt 0 16pt 0;
                    }
                    .doc-title-section {
                        text-align: center;
                        margin-bottom: 16pt;
                    }
                    .doc-title-section h3 {
                        font-size: 12pt;
                        font-weight: bold;
                        text-decoration: underline;
                        text-transform: uppercase;
                        margin: 0;
                    }
                    .doc-title-section p {
                        font-size: 10.5pt;
                        margin: 3pt 0 0 0;
                    }
                    .doc-section-heading {
                        font-size: 11pt;
                        font-weight: bold;
                        margin: 16pt 0 6pt 0;
                    }
                    table.doc-table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-bottom: 14pt;
                    }
                    table.doc-table th, table.doc-table td {
                        border: 0.5pt solid #000000;
                        padding: 4.5pt 6pt;
                        font-size: 9.5pt;
                        vertical-align: top;
                    }
                    table.doc-table th {
                        background-color: #f2f2f2;
                        font-weight: bold;
                        text-align: center;
                    }
                    .doc-signature-wrapper {
                        margin-top: 30pt;
                        width: 100%;
                    }
                    .doc-signature-box {
                        width: 45%;
                        text-align: center;
                    }
                    .doc-signature-space {
                        height: 55pt;
                    }
                </style>
            </head>
            <body>
                <div class="Section1">
                    ${contentHtml}
                </div>
            </body>
            </html>
        `;

        const blob = new Blob(['\ufeff', wordTemplate], {
            type: 'application/msword;charset=utf-8'
        });

        const selectedSiswaNis = document.getElementById('doc-filter-siswa')?.value || '';
        let cleanSiswa = '';
        if (selectedSiswaNis) {
            const siswaSelect = document.getElementById('doc-filter-siswa');
            const selectedOpt = siswaSelect?.options[siswaSelect.selectedIndex];
            const rawNama = selectedOpt ? selectedOpt.textContent.split('(')[0].trim() : selectedSiswaNis;
            cleanSiswa = rawNama.replace(/[^a-zA-Z0-9]/g, '_') + '_';
        }

        const cleanKelas = (kelas && kelas !== 'Semua') ? `Kelas_${kelas}_` : '';
        const fileName = `Laporan_Resmi_Guru_Wali_${cleanKelas}${cleanSiswa}${new Date().toISOString().slice(0, 10)}.doc`;

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        Swal.fire({
            icon: 'success',
            title: 'Berhasil Diexport!',
            text: `Dokumen resmi Word (${fileName}) telah siap dan diunduh.`,
            timer: 2000,
            showConfirmButton: false
        });
    };

    window.printWaliReportDoc = function () {
        window.print();
    };

    // =========================================================================
    // MODUL MANAJEMEN DATA PENGGUNA (ADMIN & GURU) & SUB-TAB PENGATURAN
    // =========================================================================

    window.appData.usersCache = [];

        window.toggleStorageProviderUI = function () {
            const sel = document.getElementById('setting-Storage Provider');
            const provider = String((sel && sel.value) || 'Google Drive').trim().toLowerCase();
            const isOd = provider.includes('onedrive');
            const gGroup = document.getElementById('google-drive-storage-group');
            const odCard = document.getElementById('onedrive-config-card');
            if (gGroup) gGroup.style.display = isOd ? 'none' : '';
            if (odCard) odCard.style.display = isOd ? 'block' : 'none';
            if (isOd && typeof window.cekStatusOneDrive === 'function') {
                window.cekStatusOneDrive(false);
            }
        };

        window.copyOneDriveRedirectUri = function () {
            const uri = document.getElementById('od-redirect-uri')?.textContent || '';
            if (!uri || uri.startsWith('Memuat')) return;
            navigator.clipboard?.writeText(uri).then(() => {
                Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Redirect URI disalin!', timer: 1400, showConfirmButton: false });
            });
        };

        window.cekStatusOneDrive = function (showToast) {
            const fallbackUri = (window.ADMGURU_CONFIG && window.ADMGURU_CONFIG.GAS_API_URL) || '';
            const uriEl = document.getElementById('od-redirect-uri');
            if (uriEl && fallbackUri) uriEl.textContent = fallbackUri;

            if (typeof google === 'undefined' || !google.script) return;
            google.script.run
                .withSuccessHandler(res => {
                    if (!res || !res.success) return;
                    const pill = document.getElementById('od-connection-status');
                    const acc = document.getElementById('od-account-label');
                    const btnDisc = document.getElementById('btn-od-disconnect');
                    const cid = document.getElementById('od-client-id');
                    const csec = document.getElementById('od-client-secret');
                    const fld = document.getElementById('od-folder-name');
                    const ten = document.getElementById('od-tenant-id');

                    if (uriEl && (res.redirectUri || fallbackUri)) uriEl.textContent = res.redirectUri || fallbackUri;
                    if (cid && res.clientId && !cid.value) cid.value = res.clientId;
                    if (csec && res.hasClientSecret) csec.placeholder = '•••••••• (Sudah tersimpan aman)';
                    if (fld && res.folderName) fld.value = res.folderName;
                    if (ten && res.tenantId) ten.value = res.tenantId;

                    if (pill) {
                        pill.textContent = res.connected ? '✅ Terhubung' : (res.configured ? 'Siap Dihubungkan' : 'Belum Dikonfigurasi');
                        pill.classList.toggle('connected', Boolean(res.connected));
                    }
                    if (acc) {
                        acc.textContent = res.connected
                            ? `Akun: ${res.accountName || 'Microsoft OneDrive'} • Folder: ${res.folderName || 'AdmGuru_Files'}`
                            : (res.configured ? 'Konfigurasi tersimpan. Klik "Hubungkan Akun OneDrive".' : 'Isi Azure Client ID & Client Secret lalu simpan.');
                    }
                    if (btnDisc) btnDisc.style.display = res.connected ? 'inline-flex' : 'none';
                    if (res.folderUrl && window.appData.pengaturan) {
                        window.appData.pengaturan['OneDrive Folder URL'] = res.folderUrl;
                    }
                    if (showToast) {
                        Swal.fire({ toast: true, position: 'top-end', icon: res.connected ? 'success' : 'info', title: res.connected ? 'OneDrive Terhubung!' : 'Belum Terhubung', timer: 1600, showConfirmButton: false });
                    }
                })
                .withFailureHandler(() => {})
                .getOneDriveStatus();
        };

        window.simpanKonfigurasiOneDrive = function () {
            const clientId = document.getElementById('od-client-id')?.value || '';
            const clientSecret = document.getElementById('od-client-secret')?.value || '';
            const folderName = document.getElementById('od-folder-name')?.value || 'AdmGuru_Files';
            const tenantId = document.getElementById('od-tenant-id')?.value || 'common';
            if (typeof google === 'undefined' || !google.script) return;
            Swal.showLoading();
            google.script.run
                .withSuccessHandler(res => {
                    Swal.close();
                    if (res && res.success) {
                        Swal.fire('Tersimpan', res.message, 'success');
                        window.cekStatusOneDrive(false);
                    } else {
                        Swal.fire('Gagal', (res && res.message) || 'Gagal menyimpan konfigurasi OneDrive.', 'warning');
                    }
                })
                .withFailureHandler(err => {
                    Swal.close();
                    Swal.fire('Error', (err && err.message) || 'Pastikan Code.gs terbaru sudah di-deploy.', 'error');
                })
                .saveOneDriveConfig(clientId, clientSecret, folderName, tenantId);
        };

        window.hubungkanOneDrive = function () {
            if (typeof google === 'undefined' || !google.script) return;
            Swal.showLoading();
            google.script.run
                .withSuccessHandler(res => {
                    Swal.close();
                    if (res && res.success && res.authUrl) {
                        window.open(res.authUrl, '_blank', 'noopener');
                        Swal.fire({
                            icon: 'info',
                            title: 'Selesaikan Login di Tab Baru',
                            html: 'Setelah berhasil login Microsoft &amp; memberi izin di tab baru, tutup tab tersebut lalu klik <b>Cek Status</b>.',
                            confirmButtonText: 'Cek Status Sekarang'
                        }).then(() => window.cekStatusOneDrive(true));
                    } else {
                        Swal.fire('Perhatian', (res && res.message) || 'Gagal membuat tautan otorisasi OneDrive.', 'warning');
                    }
                })
                .withFailureHandler(err => {
                    Swal.close();
                    Swal.fire('Error', (err && err.message) || 'Gagal memulai otorisasi OneDrive.', 'error');
                })
                .getOneDriveAuthUrl();
        };

        window.putuskanOneDrive = function () {
            if (typeof google === 'undefined' || !google.script) return;
            Swal.fire({
                title: 'Putuskan Koneksi OneDrive?',
                text: 'File lama di OneDrive tidak terhapus, namun upload baru tidak bisa memakai OneDrive sampai dihubungkan kembali.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Ya, Putuskan',
                cancelButtonText: 'Batal'
            }).then(r => {
                if (!r.isConfirmed) return;
                google.script.run
                    .withSuccessHandler(res => {
                        if (res && res.success) {
                            window.cekStatusOneDrive(false);
                            Swal.fire('Diputuskan', res.message, 'info');
                        }
                    })
                    .disconnectOneDrive();
            });
        };

        window.switchPengaturanTab = function (tabKey) {
        const btnSekolah = document.getElementById('tab-btn-setting-sekolah');
        const btnPengguna = document.getElementById('tab-btn-setting-pengguna');
        const paneSekolah = document.getElementById('pane-pengaturan-sekolah');
        const panePengguna = document.getElementById('pane-pengaturan-pengguna');

        if (tabKey === 'sekolah') {
            btnSekolah?.classList.add('active');
            btnPengguna?.classList.remove('active');
            if (paneSekolah) paneSekolah.style.display = 'block';
            if (panePengguna) panePengguna.style.display = 'none';
        } else if (tabKey === 'pengguna') {
            btnSekolah?.classList.remove('active');
            btnPengguna?.classList.add('active');
            if (paneSekolah) paneSekolah.style.display = 'none';
            if (panePengguna) panePengguna.style.display = 'block';
        }
    };

    window.initDataGuruView = function () {
        const isAdmin = String(window.appData?.currentUser?.role || '').trim().toLowerCase() === 'admin';
        const formCard = document.getElementById('guru-form-card');
        const thPwd = document.getElementById('th-guru-password');
        const thAksi = document.getElementById('th-guru-aksi');
        if (formCard) formCard.style.display = isAdmin ? 'block' : 'none';
        if (thPwd) thPwd.style.display = isAdmin ? '' : 'none';
        if (thAksi) thAksi.style.display = isAdmin ? '' : 'none';

        if (isAdmin) {
            if (typeof window.populateMapelGuruDatalist === 'function') window.populateMapelGuruDatalist();
            const pwdInput = document.getElementById('user-password');
            const isEdit = document.getElementById('user-is-edit')?.value === 'true';
            if (!isEdit && pwdInput && !pwdInput.value && typeof window.fillGeneratedStaffPassword === 'function') {
                window.fillGeneratedStaffPassword();
            }
        }
        window.loadUserData(false);
    };

    window.generateRandomStaffPassword = function () {
        const digits = '0123456789';
        const lowers = 'abcdefghijkmnopqrstuvwxyz';
        const uppers = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
        const chars = [];
        for (let i = 0; i < 6; i++) {
            chars.push(digits.charAt(Math.floor(Math.random() * digits.length)));
        }
        chars.push(lowers.charAt(Math.floor(Math.random() * lowers.length)));
        chars.push(uppers.charAt(Math.floor(Math.random() * uppers.length)));
        for (let i = chars.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = chars[i];
            chars[i] = chars[j];
            chars[j] = tmp;
        }
        return chars.join('');
    };

    window.fillGeneratedStaffPassword = function () {
        const pwdEl = document.getElementById('user-password');
        if (!pwdEl) return '';
        const newPwd = window.generateRandomStaffPassword();
        pwdEl.value = newPwd;
        pwdEl.type = 'text';
        return newPwd;
    };

    window.onUserRoleSelectChange = function () {
        const role = document.getElementById('user-role')?.value || 'Guru';
        const lbl = document.getElementById('user-mapel-label');
        const inp = document.getElementById('user-mapel');
        const isTendik = String(role).toLowerCase() === 'tenaga kependidikan';
        if (lbl) lbl.textContent = isTendik ? 'Bidang Tugas / Jabatan (Tendik)' : 'Mata Pelajaran yang Diampu';
        if (inp) inp.placeholder = isTendik ? 'Misal: Operator Sekolah / Kepala TU / Pustakawan' : 'Pilih atau ketik Mata Pelajaran (mis. Biologi)';
    };

    window.populateMapelGuruDatalist = function () {
        const dl = document.getElementById('list-mapel-guru');
        if (!dl) return;
        const set = new Set([
            'Pendidikan Agama Islam', 'Pendidikan Pancasila', 'Bahasa Indonesia', 'Matematika',
            'Bahasa Inggris', 'Fisika', 'Kimia', 'Biologi', 'Sejarah', 'Geografi', 'Ekonomi',
            'Sosiologi', 'Informatika', 'PJOK', 'Seni Budaya', 'Prakarya', 'Bahasa Arab',
            'Tahfidz', 'Bimbingan Konseling',
            'Kepala Tata Usaha', 'Operator Sekolah', 'Staf Tata Usaha', 'Pustakawan', 'Laboran'
        ]);
        (window.appData?.daftarMapel || []).forEach(m => { if (m) set.add(String(m).trim()); });
        (window.appData?.atp || []).forEach(a => { if (a.mapel) set.add(String(a.mapel).trim()); });
        (window.appData?.nilaiData || []).forEach(n => { if (n.mapel) set.add(String(n.mapel).trim()); });
        (window.appData?.usersCache || []).forEach(u => { if (u.mapel) set.add(String(u.mapel).trim()); });
        dl.innerHTML = Array.from(set).sort((a, b) => a.localeCompare(b, 'id'))
            .map(m => `<option value="${escapeHtml(m)}"></option>`).join('');
    };

    window.togglePasswordVisibility = function (inputId, btnEl) {
        const input = document.getElementById(inputId);
        if (!input) return;
        if (input.type === 'password') {
            input.type = 'text';
            if (btnEl) btnEl.textContent = '🔒';
        } else {
            input.type = 'password';
            if (btnEl) btnEl.textContent = '👁️';
        }
    };

    window.loadUserData = function (forceRefresh = false) {
        const tbody = document.getElementById('tbody-data-pengguna');
        const isAdmin = String(window.appData?.currentUser?.role || '').trim().toLowerCase() === 'admin';
        const thPwd = document.getElementById('th-guru-password');
        const thAksi = document.getElementById('th-guru-aksi');
        if (thPwd) thPwd.style.display = isAdmin ? '' : 'none';
        if (thAksi) thAksi.style.display = isAdmin ? '' : 'none';

        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="${isAdmin ? 8 : 6}" style="text-align: center; padding: 24px; color: var(--text-muted);">
                        <span class="icon">⏳</span> Mengambil data guru &amp; tenaga kependidikan dari spreadsheet...
                    </td>
                </tr>
            `;
        }

        if (typeof google !== 'undefined' && google.script && google.script.run) {
            const onOk = (res) => {
                if (res && res.success) {
                    window.appData.usersCache = res.data || [];
                    if (typeof window.populateMapelGuruDatalist === 'function') window.populateMapelGuruDatalist();
                    renderUserTable();
                } else if (tbody) {
                    tbody.innerHTML = `
                        <tr>
                            <td colspan="${isAdmin ? 8 : 6}" style="text-align: center; padding: 24px; color: #ef4444;">
                                <div><strong>Gagal Memuat Data Guru &amp; Tendik:</strong> ${escapeHtml(res?.message || 'Terjadi kesalahan sistem.')}</div>
                                <button class="btn-secondary mt-16" onclick="loadUserData(true)" style="margin-top: 10px; display: inline-flex; align-items: center; gap: 6px;">
                                    <span>🔄</span> Coba Lagi
                                </button>
                            </td>
                        </tr>
                    `;
                }
            };
            const onErr = (err) => {
                console.error('Error loadUserData:', err);
                if (tbody) {
                    tbody.innerHTML = `
                        <tr>
                            <td colspan="${isAdmin ? 8 : 6}" style="text-align: center; padding: 24px; color: #ef4444;">
                                <div><strong>Gagal Terhubung ke Backend:</strong> ${escapeHtml(err.message || String(err))}</div>
                                <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Pastikan Anda telah menyalin dan deploy ulang file <code>Code.gs</code> terbaru ke Google Apps Script Editor.</div>
                                <button class="btn-secondary mt-16" onclick="loadUserData(true)" style="margin-top: 10px; display: inline-flex; align-items: center; gap: 6px;">
                                    <span>🔄</span> Coba Muat Ulang
                                </button>
                            </td>
                        </tr>
                    `;
                }
            };
            const runner = google.script.run.withSuccessHandler(onOk).withFailureHandler(onErr);
            if (isAdmin) runner.getDataPengguna();
            else runner.getGuruKartuDirectory();
        } else {
            window.appData.usersCache = [
                { username: 'admin', email: '', password: '••••••••', nama: 'Administrator', role: 'Admin', telp: '', nik: '', nuptk: '', mapel: '', timestamp: '2026-08-18' },
                { username: 'guru@sekolah.sch.id', email: 'guru@sekolah.sch.id', password: '••••••••', nama: 'Guru Mata Pelajaran', role: 'Guru', telp: '081234567890', nik: '3273011234560001', nuptk: '1234567890123456', mapel: 'Biologi', timestamp: '2026-08-18' }
            ];
            renderUserTable();
        }
    };

    function getFilteredUsersList() {
        const searchQuery = (document.getElementById('filter-user-search')?.value || '').trim().toLowerCase();
        const roleFilter = (document.getElementById('filter-user-role')?.value || '').trim().toLowerCase();
        let users = window.appData.usersCache || [];
        if (roleFilter) {
            users = users.filter(u => String(u.role || '').trim().toLowerCase() === roleFilter);
        }
        if (searchQuery) {
            users = users.filter(u =>
                (u.username || '').toLowerCase().includes(searchQuery) ||
                (u.email || '').toLowerCase().includes(searchQuery) ||
                (u.nama || '').toLowerCase().includes(searchQuery) ||
                (u.telp || '').toLowerCase().includes(searchQuery) ||
                (u.nik || '').toLowerCase().includes(searchQuery) ||
                (u.nuptk || '').toLowerCase().includes(searchQuery) ||
                (u.mapel || '').toLowerCase().includes(searchQuery) ||
                (u.role || '').toLowerCase().includes(searchQuery)
            );
        }
        return users;
    }

    window.renderUserTable = function () {
        const tbody = document.getElementById('tbody-data-pengguna');
        if (!tbody) return;

        const users = getFilteredUsersList();

        const totalUsers = users.length;
        const perPage = window.appData.userPerPage || 10;
        const totalPages = Math.max(1, Math.ceil(totalUsers / perPage));

        if (window.appData.userPage > totalPages) window.appData.userPage = totalPages;
        if (window.appData.userPage < 1) window.appData.userPage = 1;

        const currentPage = window.appData.userPage;
        const startIndex = (currentPage - 1) * perPage;
        const endIndex = Math.min(startIndex + perPage, totalUsers);
        const paginatedUsers = users.slice(startIndex, endIndex);

        const infoEl = document.getElementById('user-pagination-info');
        const pagesEl = document.getElementById('user-pagination-pages');
        const prevBtn = document.getElementById('user-prev-btn');
        const nextBtn = document.getElementById('user-next-btn');

        if (infoEl) {
            infoEl.textContent = totalUsers === 0
                ? 'Menampilkan 0-0 dari 0 data'
                : `Menampilkan ${startIndex + 1}-${endIndex} dari ${totalUsers} data`;
        }
        if (pagesEl) pagesEl.textContent = `Halaman ${currentPage} dari ${totalPages}`;
        if (prevBtn) prevBtn.disabled = (currentPage <= 1);
        if (nextBtn) nextBtn.disabled = (currentPage >= totalPages);

        const isAdminRole = String(window.appData?.currentUser?.role || '').trim().toLowerCase() === 'admin';
        if (totalUsers === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="${isAdminRole ? 8 : 6}" style="text-align: center; padding: 24px; color: var(--text-muted);">
                        Belum ada data guru / tenaga kependidikan yang sesuai.
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        paginatedUsers.forEach((u, idx) => {
            const rowNumber = startIndex + idx + 1;
            const rl = String(u.role || 'Guru').trim().toLowerCase();
            const isAdmin = rl === 'admin';
            const isTendik = rl === 'tenaga kependidikan' || rl === 'tendik';
            const roleBadge = isAdmin
                ? `<span class="badge-role-admin">Admin</span>`
                : (isTendik ? `<span class="badge-role-tendik">Tendik</span>` : `<span class="badge-role-guru">Guru</span>`);

            const pwdMaskId = `pwd-mask-${rowNumber}`;
            const pwdVal = String(u.password || '');
            const maskedPwd = '•'.repeat(Math.min(Math.max(pwdVal.length, 6), 10));
            const loginKey = u.email || u.username;
            const encodedKey = encodeURIComponent(u.username || u.email);
            const rawFoto = String(u.foto || '').trim();
            const normFoto = rawFoto && typeof normalizeWaliFotoUrl === 'function' ? normalizeWaliFotoUrl(rawFoto) : rawFoto;
            const initChar = escapeHtml((u.nama || 'G').charAt(0).toUpperCase());
            const avatarHtml = normFoto
                ? `<div class="staff-table-avatar"><img src="${escapeHtml(normFoto)}" referrerpolicy="no-referrer" alt="" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='inline';"><span style="display:none;">${initChar}</span></div>`
                : `<div class="staff-table-avatar">${initChar}</div>`;

            const pwdCellHtml = isAdminRole ? `
                    <td>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span id="${pwdMaskId}" style="font-family: monospace; font-size: 12.5px; color: var(--text-muted);">${maskedPwd}</span>
                            <button type="button" onclick="toggleTableRowPassword('${pwdMaskId}', decodeURIComponent('${encodeURIComponent(pwdVal)}'), this)" title="Lihat/Sembunyikan" style="background: transparent; border: none; cursor: pointer; font-size: 14px; padding: 2px;">
                                👁️
                            </button>
                        </div>
                    </td>` : '';
            const aksiCellHtml = isAdminRole ? `
                    <td style="text-align: center;">
                        <div style="display: flex; gap: 5px; justify-content: center;">
                            <button type="button" class="btn-secondary" onclick="copyStaffLoginWa(decodeURIComponent('${encodedKey}'))" style="padding: 4px 7px; font-size: 12px; color: #10b981;" title="Salin Akun Login (Email & Password)">
                                📋
                            </button>
                            <button type="button" class="btn-secondary" onclick="editUser(decodeURIComponent('${encodedKey}'))" style="padding: 4px 7px; font-size: 12px;" title="Edit Data">
                                ✏️
                            </button>
                            <button type="button" class="btn-secondary" onclick="deleteUser(decodeURIComponent('${encodedKey}'))" style="padding: 4px 7px; font-size: 12px; color: #ef4444;" title="Hapus Pengguna">
                                🗑️
                            </button>
                        </div>
                    </td>` : '';

            html += `
                <tr>
                    <td style="text-align: center; font-weight: 500;">${rowNumber}</td>
                    <td>
                        <div style="display: flex; align-items: center; gap: 9px;">
                            ${avatarHtml}
                            <div>
                                <div style="font-weight: 600; color: var(--text-main);">${escapeHtml(u.nama)}</div>
                                ${u.telp ? `<div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px;">📞 ${escapeHtml(u.telp)}</div>` : ''}
                            </div>
                        </div>
                    </td>
                    <td>
                        <div style="font-size: 11.5px; font-family: monospace; color: var(--text-main);">NIK: ${escapeHtml(u.nik || '-')}</div>
                        <div style="font-size: 11.5px; font-family: monospace; color: var(--text-muted); margin-top: 2px;">NUPTK: ${escapeHtml(u.nuptk || '-')}</div>
                    </td>
                    <td>
                        ${u.mapel ? `<span class="tp-atp-badge">${escapeHtml(u.mapel)}</span>` : '<span style="color:var(--text-muted); font-size:12px;">-</span>'}
                    </td>
                    <td>
                        <div style="font-weight: 600; color: var(--text-main); font-family: monospace; font-size: 12px;">${escapeHtml(loginKey)}</div>
                    </td>
                    ${pwdCellHtml}
                    <td style="text-align: center;">${roleBadge}</td>
                    ${aksiCellHtml}
                </tr>
            `;
        });

        tbody.innerHTML = html;
    };

    window.changeUserPage = function (delta) {
        const users = getFilteredUsersList();
        const totalPages = Math.max(1, Math.ceil(users.length / (window.appData.userPerPage || 10)));
        const newPage = (window.appData.userPage || 1) + delta;
        if (newPage >= 1 && newPage <= totalPages) {
            window.appData.userPage = newPage;
            renderUserTable();
        }
    };

    window.copyStaffLoginWa = function (key) {
        const norm = String(key || '').trim().toLowerCase();
        const user = (window.appData.usersCache || []).find(u =>
            String(u.username || '').trim().toLowerCase() === norm ||
            String(u.email || '').trim().toLowerCase() === norm
        );
        if (!user) return;
        const p = window.appData.pengaturan || {};
        const sekolah = p['Nama Sekolah'] || 'Sekolah';
        const loginEmail = user.email || user.username;
        const text = [
            `*AKUN LOGIN APLIKASI ADMINISTRASI*`,
            sekolah,
            `Nama : ${user.nama}`,
            `Hak Akses : ${user.role}${user.mapel ? ' (' + user.mapel + ')' : ''}`,
            ``,
            `Email Login : ${loginEmail}`,
            `Password : ${user.password}`,
            ``,
            `Silakan login menggunakan email dan password di atas.`
        ].join('\n');
        if (typeof copyTextToClipboard === 'function') {
            copyTextToClipboard(text, `Akun login ${user.nama} disalin!`);
        } else if (navigator.clipboard?.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Akun login ${user.nama} disalin!`, timer: 2000, showConfirmButton: false });
            });
        }
    };

    window.exportDataGuruExcel = function () {
        const list = getFilteredUsersList();
        if (!list.length) {
            Swal.fire('Info', 'Tidak ada data guru/tenaga kependidikan untuk diekspor.', 'info');
            return;
        }
        if (typeof XLSX === 'undefined') {
            Swal.fire('Info', 'Library Excel belum siap.', 'warning');
            return;
        }
        const rows = list.map((u, idx) => ({
            No: idx + 1,
            'Nama Lengkap': u.nama || '',
            'Hak Akses': u.role || '',
            'Mata Pelajaran / Bidang Tugas': u.mapel || '',
            'Email Login': u.email || u.username || '',
            Password: u.password || '',
            'No. Telp / WA': u.telp || '',
            NIK: u.nik || '',
            NUPTK: u.nuptk || '',
            'Link Foto': u.foto || '',
            'Terakhir Diperbarui': u.timestamp || ''
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Data_Guru_Tendik');
        XLSX.writeFile(wb, `Data_Guru_Tendik_${getLocalYmdDate()}.xlsx`);
    };

    window.toggleTableRowPassword = function (spanId, rawPassword, btnEl) {
        const span = document.getElementById(spanId);
        if (!span) return;
        if (span.getAttribute('data-shown') === 'true') {
            span.textContent = '•'.repeat(Math.min(Math.max(rawPassword.length, 6), 10));
            span.setAttribute('data-shown', 'false');
            if (btnEl) btnEl.textContent = '👁️';
        } else {
            span.textContent = rawPassword;
            span.setAttribute('data-shown', 'true');
            if (btnEl) btnEl.textContent = '🔒';
        }
    };

    window.previewStaffFotoInput = function (rawUrl) {
        const box = document.getElementById('user-foto-preview');
        if (!box) return;
        const clean = String(rawUrl || '').trim();
        const url = clean && typeof normalizeWaliFotoUrl === 'function' ? normalizeWaliFotoUrl(clean) : clean;
        if (!url) {
            box.innerHTML = '<span>👤</span>';
            return;
        }
        box.innerHTML = `<img src="${escapeHtml(url)}" referrerpolicy="no-referrer" alt="Foto" onerror="this.parentElement.innerHTML='<span>👤</span>';">`;
    };

    window.uploadStaffFotoFile = function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        if (!/^image\//i.test(file.type || '')) {
            Swal.fire('Format Tidak Didukung', 'Pilih file gambar (.jpg, .png, .webp).', 'warning');
            inputEl.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = function (ev) {
            const img = new Image();
            img.onload = function () {
                const maxSide = 480;
                let w = img.width || maxSide;
                let h = img.height || maxSide;
                if (w > h && w > maxSide) { h = Math.round((h * maxSide) / w); w = maxSide; }
                else if (h >= w && h > maxSide) { w = Math.round((w * maxSide) / h); h = maxSide; }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
                const base64 = dataUrl.split(',')[1] || '';

                const fotoInput = document.getElementById('user-foto');
                const namaRaw = (document.getElementById('user-nama')?.value || 'Guru').replace(/[^a-zA-Z0-9_-]+/g, '_');
                const fileName = `Foto_${namaRaw}_${Date.now()}.jpg`;
                const folderId = (window.appData?.pengaturan && window.appData.pengaturan['ID Folder Drive']) || '';

                if (typeof google !== 'undefined' && google.script && google.script.run) {
                    Swal.fire({ title: 'Mengunggah Foto...', text: 'Menyimpan foto profil ke Google Drive...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                    google.script.run
                        .withSuccessHandler(urlRes => {
                            Swal.close();
                            const finalUrl = (typeof urlRes === 'string' && urlRes.trim())
                                ? urlRes.trim()
                                : (urlRes && urlRes.url ? String(urlRes.url).trim() : '');
                            if (fotoInput) fotoInput.value = finalUrl || dataUrl;
                            window.previewStaffFotoInput(finalUrl || dataUrl);
                            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: finalUrl ? 'Foto diunggah ke Drive!' : 'Foto dimuat!', timer: 2000, showConfirmButton: false });
                        })
                        .withFailureHandler(() => {
                            Swal.close();
                            if (fotoInput) fotoInput.value = dataUrl;
                            window.previewStaffFotoInput(dataUrl);
                            Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Upload Drive gagal; foto disimpan ringkas lokal.', timer: 2200, showConfirmButton: false });
                        })
                        .uploadFileToDrive(base64, fileName, 'image/jpeg', folderId);
                } else {
                    if (fotoInput) fotoInput.value = dataUrl;
                    window.previewStaffFotoInput(dataUrl);
                }
                inputEl.value = '';
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    };

    window.handleUserFormSubmit = function (event) {
        event.preventDefault();

        const isEdit = document.getElementById('user-is-edit').value === 'true';
        const oldUsername = document.getElementById('user-old-username').value;
        const emailVal = (document.getElementById('user-email')?.value || '').trim();
        const hiddenUsername = (document.getElementById('user-username')?.value || '').trim();
        let password = (document.getElementById('user-password')?.value || '').trim();
        const nama = (document.getElementById('user-nama')?.value || '').trim();
        const role = document.getElementById('user-role')?.value || 'Guru';
        const telp = (document.getElementById('user-telp')?.value || '').trim();
        const nik = (document.getElementById('user-nik')?.value || '').trim();
        const nuptk = (document.getElementById('user-nuptk')?.value || '').trim();
        const mapel = (document.getElementById('user-mapel')?.value || '').trim();
        const foto = (document.getElementById('user-foto')?.value || '').trim();

        if (!password && !isEdit) {
            password = window.fillGeneratedStaffPassword();
        }

        const isLegacyAdminKey = isEdit && String(oldUsername).toLowerCase() === 'admin' && !emailVal.includes('@');
        const loginIdentifier = emailVal || hiddenUsername;
        if (!loginIdentifier || !password || !nama || !role) {
            Swal.fire({ icon: 'warning', title: 'Data Belum Lengkap', text: 'Harap isi Nama Lengkap, Email Login, Password, dan Hak Akses!' });
            return;
        }
        if (!isLegacyAdminKey && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
            Swal.fire({ icon: 'warning', title: 'Format Email Tidak Valid', text: 'Masukkan alamat email yang valid (contoh: nama@sekolah.sch.id) untuk akses login.' });
            return;
        }

        const submitBtn = document.getElementById('btn-submit-user');
        const origText = submitBtn.innerHTML;
        submitBtn.innerHTML = '<span class="icon">⏳</span> Menyimpan...';
        submitBtn.disabled = true;

        const payload = {
            isEdit: isEdit,
            oldUsername: oldUsername,
            username: isLegacyAdminKey ? oldUsername : emailVal.toLowerCase(),
            email: isLegacyAdminKey ? '' : emailVal.toLowerCase(),
            password: password,
            nama: nama,
            role: role,
            telp: telp,
            nik: nik,
            nuptk: nuptk,
            mapel: mapel,
            foto: foto
        };

        if (typeof google !== 'undefined' && google.script && google.script.run) {
            google.script.run
                .withSuccessHandler(res => {
                    submitBtn.innerHTML = origText;
                    submitBtn.disabled = false;

                    if (res && res.success) {
                        window.appData.guruKartuCache = null;
                        Swal.fire({
                            icon: 'success',
                            title: 'Berhasil!',
                            text: res.message,
                            timer: 2000,
                            showConfirmButton: false
                        });
                        resetUserForm();
                        loadUserData(true);
                    } else {
                        Swal.fire({
                            icon: 'error',
                            title: 'Gagal Menyimpan',
                            text: res?.message || 'Terjadi kesalahan saat menyimpan data pengguna.'
                        });
                    }
                })
                .withFailureHandler(err => {
                    submitBtn.innerHTML = origText;
                    submitBtn.disabled = false;
                    Swal.fire({ icon: 'error', title: 'Kesalahan Server', text: err.message || err });
                })
                .simpanDataPengguna(payload);
        } else {
            submitBtn.innerHTML = origText;
            submitBtn.disabled = false;
            Swal.fire({ icon: 'success', title: 'Berhasil (Demo)', text: 'Data guru/tendik tersimpan.', timer: 1500, showConfirmButton: false });
            resetUserForm();
        }
    };

    window.editUser = function (username) {
        const keyNorm = String(username || '').trim().toLowerCase();
        const user = (window.appData.usersCache || []).find(u =>
            String(u.username || '').trim().toLowerCase() === keyNorm ||
            String(u.email || '').trim().toLowerCase() === keyNorm
        );
        if (!user) return;

        document.getElementById('user-is-edit').value = 'true';
        document.getElementById('user-old-username').value = user.username || user.email || '';
        document.getElementById('user-username').value = user.username || user.email || '';
        document.getElementById('user-email').value = user.email || user.username || '';
        document.getElementById('user-password').value = user.password || '';
        document.getElementById('user-nama').value = user.nama || '';
        document.getElementById('user-role').value = user.role || 'Guru';
        if (document.getElementById('user-telp')) document.getElementById('user-telp').value = user.telp || '';
        if (document.getElementById('user-nik')) document.getElementById('user-nik').value = user.nik || '';
        if (document.getElementById('user-nuptk')) document.getElementById('user-nuptk').value = user.nuptk || '';
        if (document.getElementById('user-mapel')) document.getElementById('user-mapel').value = user.mapel || '';
        if (document.getElementById('user-foto')) document.getElementById('user-foto').value = user.foto || '';
        if (typeof window.previewStaffFotoInput === 'function') window.previewStaffFotoInput(user.foto || '');
        if (typeof window.onUserRoleSelectChange === 'function') window.onUserRoleSelectChange();

        document.getElementById('user-form-title').textContent = `Edit Data: ${user.nama || user.username}`;
        const submitBtn = document.getElementById('btn-submit-user');
        if (submitBtn) {
            submitBtn.innerHTML = '<span class="icon">🔄</span> Update Data &amp; Akun';
        }

        document.getElementById('form-user-management')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    window.deleteUser = function (username) {
        Swal.fire({
            title: 'Hapus Pengguna?',
            text: `Apakah Anda yakin ingin menghapus akun '${username}' dari sistem?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#6b7280',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal'
        }).then((result) => {
            if (result.isConfirmed) {
                if (typeof google !== 'undefined' && google.script && google.script.run) {
                    Swal.showLoading();
                    google.script.run
                        .withSuccessHandler(res => {
                            if (res && res.success) {
                                Swal.fire({ icon: 'success', title: 'Terhapus!', text: res.message, timer: 1800, showConfirmButton: false });
                                loadUserData(true);
                            } else {
                                Swal.fire({ icon: 'error', title: 'Gagal Menghapus', text: res?.message || 'Pengguna tidak dapat dihapus.' });
                            }
                        })
                        .withFailureHandler(err => {
                            Swal.fire({ icon: 'error', title: 'Error', text: err.message || err });
                        })
                        .hapusDataPengguna(username);
                }
            }
        });
    };

    window.resetUserForm = function () {
        document.getElementById('user-is-edit').value = 'false';
        document.getElementById('user-old-username').value = '';
        if (document.getElementById('user-username')) document.getElementById('user-username').value = '';
        if (document.getElementById('user-foto-file')) document.getElementById('user-foto-file').value = '';
        document.getElementById('form-user-management')?.reset();
        if (typeof window.previewStaffFotoInput === 'function') window.previewStaffFotoInput('');
        document.getElementById('user-form-title').textContent = 'Tambah Data Guru / Tenaga Kependidikan';
        const submitBtn = document.getElementById('btn-submit-user');
        if (submitBtn) {
            submitBtn.innerHTML = '<span class="icon">💾</span> Simpan Data &amp; Akun';
        }
        if (typeof window.onUserRoleSelectChange === 'function') window.onUserRoleSelectChange();
        if (typeof window.fillGeneratedStaffPassword === 'function') window.fillGeneratedStaffPassword();
    };

    // =========================================================================
    // KARTU PELAJAR CR80 LANDSCAPE (85.6mm x 53.98mm) + QR CODE ABSENSI
    // =========================================================================
    window.buildStudentQrPayload = function (student) {
        if (!student) return '';
        const nis = String(student.nis || '').trim();
        if (nis) return `ADMGURU|NIS|${nis}`;
        const kelas = String(student.kelas || '').trim();
        const nama = String(student.nama || '').trim();
        return `ADMGURU|NAMA|${kelas}|${nama}`;
    };

    window.parseStudentQrPayload = function (rawText) {
        const raw = String(rawText || '').trim();
        if (!raw) return null;
        if (raw.startsWith('ADMGURU|NIS|')) {
            return { type: 'nis', nis: raw.slice('ADMGURU|NIS|'.length).trim(), raw };
        }
        if (raw.startsWith('ADMGURU|NAMA|')) {
            const parts = raw.slice('ADMGURU|NAMA|'.length).split('|');
            return { type: 'nama', kelas: (parts[0] || '').trim(), nama: (parts.slice(1).join('|') || '').trim(), raw };
        }
        try {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.nis) return { type: 'nis', nis: String(parsed.nis).trim(), raw };
        } catch (_e) {}
        if (/^[0-9A-Za-z._-]+$/.test(raw)) {
            return { type: 'nis', nis: raw, raw };
        }
        return null;
    };

    function getKartuStudentKey(student) {
        const nis = String(student?.nis || '').trim();
        if (nis) return `nis:${nis}`;
        return `nm:${String(student?.kelas || '').trim()}::${String(student?.nama || '').trim()}`;
    }

    function generateStudentQrSvg(payload) {
        if (!payload) return '';
        try {
            if (typeof qrcode === 'function') {
                const qr = qrcode(0, 'M');
                qr.addData(payload);
                qr.make();
                return qr.createSvgTag({ cellSize: 3, margin: 0, scalable: true });
            }
        } catch (err) {
            console.warn('Gagal membuat QR Code:', err);
        }
        return '<svg viewBox="0 0 40 40"><rect width="40" height="40" fill="#f1f5f9"/><text x="20" y="22" font-size="7" text-anchor="middle" fill="#64748b">QR</text></svg>';
    }

    function getKartuFilteredStudents() {
        const kelasVal = document.getElementById('kartu-kelas')?.value || 'Semua Kelas';
        const menuVal = String(document.getElementById('kartu-menu')?.value || '').trim();
        const searchVal = String(document.getElementById('kartu-search')?.value || '').trim().toLowerCase();

        let list = typeof window.getSiswaByKelas === 'function'
            ? window.getSiswaByKelas(kelasVal === 'Semua Kelas' ? '' : kelasVal)
            : (window.appData.siswa || []).slice();
        if (menuVal) {
            list = list.filter(s => String(s.menu || '').trim() === menuVal);
        }
        if (searchVal) {
            list = list.filter(s =>
                String(s.nama || '').toLowerCase().includes(searchVal) ||
                String(s.nis || '').toLowerCase().includes(searchVal) ||
                String(s.nisn || '').toLowerCase().includes(searchVal) ||
                String(s.kelas || '').toLowerCase().includes(searchVal)
            );
        }
        return list;
    }

    function updateKartuSelectionUI(visibleStudents) {
        const selectedSet = window.appData.selectedKartuKeys instanceof Set
            ? window.appData.selectedKartuKeys
            : (window.appData.selectedKartuKeys = new Set());
        const visibleSelected = visibleStudents.filter(s => selectedSet.has(getKartuStudentKey(s))).length;
        const countEl = document.getElementById('kartu-selected-count');
        if (countEl) countEl.textContent = String(visibleSelected);

        const sumSelEl = document.getElementById('kartu-summary-selected');
        if (sumSelEl) sumSelEl.textContent = String(visibleSelected);
        const sumTotEl = document.getElementById('kartu-summary-total');
        if (sumTotEl) sumTotEl.textContent = String(visibleStudents.length);

        const allChecked = visibleStudents.length > 0 && visibleSelected === visibleStudents.length;
        const masterCb = document.getElementById('kartu-select-all-checkbox');
        if (masterCb) {
            masterCb.checked = allChecked;
            masterCb.indeterminate = visibleSelected > 0 && visibleSelected < visibleStudents.length;
        }

        const toggleBtn = document.getElementById('btn-kartu-toggle-all');
        if (toggleBtn) {
            toggleBtn.innerHTML = allChecked ? '✖️ Batal Pilih' : '☑️ Pilih Semua';
        }
    }

    window.toggleKartuSelection = function (key, isChecked) {
        if (!(window.appData.selectedKartuKeys instanceof Set)) {
            window.appData.selectedKartuKeys = new Set();
        }
        if (isChecked) window.appData.selectedKartuKeys.add(key);
        else window.appData.selectedKartuKeys.delete(key);

        const escapedKey = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(key) : key.replace(/"/g, '\\"');
        const pairEl = document.querySelector(`.idcard-pair[data-kartu-key="${escapedKey}"]`);
        if (pairEl) pairEl.classList.toggle('is-selected', Boolean(isChecked));
        updateKartuSelectionUI(getKartuFilteredStudents());
    };

    window.toggleSelectAllKartuPelajar = function (forceState) {
        const students = getKartuFilteredStudents();
        if (!students.length) return;
        if (!(window.appData.selectedKartuKeys instanceof Set)) {
            window.appData.selectedKartuKeys = new Set();
        }
        const selectedSet = window.appData.selectedKartuKeys;
        const shouldSelect = typeof forceState === 'boolean'
            ? forceState
            : !students.every(s => selectedSet.has(getKartuStudentKey(s)));
        students.forEach(s => {
            const key = getKartuStudentKey(s);
            if (shouldSelect) selectedSet.add(key);
            else selectedSet.delete(key);
        });
        window.renderKartuPelajar();
    };

    const IDCARD_SILHOUETTE_SVG = `
        <svg viewBox="0 0 64 64" width="38" height="38" fill="currentColor" aria-hidden="true">
            <circle cx="32" cy="23" r="11"></circle>
            <path d="M12 56c0-11 9-18 20-18s20 7 20 18z"></path>
        </svg>
    `;

    window.renderKartuPelajar = function () {
        const grid = document.getElementById('kartu-pelajar-grid');
        if (!grid) return;

        const students = getKartuFilteredStudents();
        const sideMode = document.getElementById('kartu-side-mode')?.value || 'front';
        const accent = document.getElementById('kartu-accent')?.value || '#0b57d0';
        const settings = window.appData.pengaturan || {};
        const schoolName = String(settings['Nama Sekolah'] || 'SMART TEACHER SCHOOL').trim();
        const schoolLogo = String(settings['Link Logo'] || '').trim();
        const logoThumbUrl = schoolLogo ? normalizeWaliFotoUrl(schoolLogo) : '';

        const summaryTextEl = document.getElementById('kartu-summary-text');
        if (summaryTextEl) {
            summaryTextEl.textContent = `Dimensi ATM 85,6 × 53,98 mm (Landscape)`;
        }

        updateKartuSelectionUI(students);

        if (students.length === 0) {
            grid.innerHTML = `<div class="empty-state" style="width:100%;">Tidak ada data siswa yang cocok dengan filter saat ini.</div>`;
            return;
        }

        if (!(window.appData.selectedKartuKeys instanceof Set)) {
            window.appData.selectedKartuKeys = new Set();
        }
        const selectedSet = window.appData.selectedKartuKeys;

        const headerLogoHtml = logoThumbUrl
            ? `<img src="${escapeHtml(logoThumbUrl)}" class="idcard-school-logo" referrerpolicy="no-referrer" alt="Logo" onerror="this.style.display='none'">`
            : `<div class="idcard-school-logo">🏫</div>`;

        const backLogoHtml = logoThumbUrl
            ? `<div class="idcard-back-logo-wrap"><img src="${escapeHtml(logoThumbUrl)}" referrerpolicy="no-referrer" alt="Logo"></div>`
            : `<div class="idcard-back-logo-wrap">🏫</div>`;

        grid.innerHTML = students.map(s => {
            const key = getKartuStudentKey(s);
            const isSelected = selectedSet.has(key);
            const rawNisn = String(s.nisn || '').trim();
            const isNisnUrl = /^(https?:\/\/|www\.)/i.test(rawNisn) || /googleusercontent\.com|drive\.google\.com|blogspot\.com/i.test(rawNisn);
            const safeNisn = isNisnUrl ? '' : rawNisn;

            const profilRec = typeof findWaliProfilRecord === 'function' ? findWaliProfilRecord(s.nis, s.nama, s.kelas) : null;
            const rawFoto = (profilRec && typeof getWaliPhotoFromRecord === 'function' ? getWaliPhotoFromRecord(profilRec) : '')
                || String(s.foto || '').trim()
                || (isNisnUrl ? rawNisn : '');
            const fotoUrl = rawFoto && typeof normalizeWaliFotoUrl === 'function' ? normalizeWaliFotoUrl(rawFoto) : rawFoto;
            const qrPayload = window.buildStudentQrPayload(s);
            const qrSvg = generateStudentQrSvg(qrPayload);

            const photoHtml = fotoUrl
                ? `<img src="${escapeHtml(fotoUrl)}" alt="${escapeHtml(s.nama)}" referrerpolicy="no-referrer" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"><div class="idcard-photo-silhouette" style="display:none;">${IDCARD_SILHOUETTE_SVG}</div>`
                : `<div class="idcard-photo-silhouette">${IDCARD_SILHOUETTE_SVG}</div>`;

            const frontCardHtml = `
                <div class="idcard-card idcard-front" style="--idcard-accent: ${escapeHtml(accent)};">
                    <div class="idcard-header">
                        ${headerLogoHtml}
                        <div class="idcard-header-text">
                            <div class="idcard-school-name">${escapeHtml(schoolName)}</div>
                            <div class="idcard-doc-title">KARTU PELAJAR</div>
                        </div>
                    </div>
                    <div class="idcard-body">
                        <div class="idcard-photo-box">${photoHtml}</div>
                        <div class="idcard-info">
                            <div class="idcard-student-name">${escapeHtml(s.nama || '-')}</div>
                            <div class="idcard-student-kelas">Kelas ${escapeHtml(s.kelas || '-')}</div>
                            <table class="idcard-meta-table">
                                <tr>
                                    <td class="idcard-meta-label">NIS</td>
                                    <td class="idcard-meta-val">: ${escapeHtml(s.nis || '-')}</td>
                                </tr>
                                <tr>
                                    <td class="idcard-meta-label">NISN</td>
                                    <td class="idcard-meta-val">: ${escapeHtml(safeNisn || '-')}</td>
                                </tr>
                                <tr>
                                    <td class="idcard-meta-label">Berlaku</td>
                                    <td class="idcard-meta-val">: Selama menjadi siswa</td>
                                </tr>
                            </table>
                        </div>
                        <div class="idcard-qr-col">
                            <div class="idcard-qr-box" title="${escapeHtml(qrPayload)}">${qrSvg}</div>
                            <div class="idcard-qr-caption">QR ABSENSI</div>
                        </div>
                    </div>
                    <div class="idcard-footer">KARTU IDENTITAS &amp; ABSENSI DIGITAL</div>
                </div>
            `;

            const backCardHtml = sideMode === 'both' ? `
                <div class="idcard-card idcard-back" style="--idcard-accent: ${escapeHtml(accent)};">
                    <div>
                        ${backLogoHtml}
                        <div class="idcard-back-school">${escapeHtml(schoolName)}</div>
                    </div>
                    <div class="idcard-back-desc">
                        Kartu ini adalah identitas siswa sekaligus kartu absensi digital.<br><br>
                        Bila menemukan kartu ini, mohon dikembalikan ke sekolah.
                    </div>
                    <div class="idcard-back-note">Desain mengikuti identitas sekolah • QR Code Absensi</div>
                </div>
            ` : '';

            return `
                <div class="idcard-pair ${isSelected ? 'is-selected' : ''}" data-kartu-key="${escapeHtml(key)}">
                    <div class="idcard-pair-bar">
                        <label class="idcard-select-label">
                            <input type="checkbox" ${isSelected ? 'checked' : ''} data-kartu-key="${escapeHtml(key)}" onchange="toggleKartuSelection(this.getAttribute('data-kartu-key'), this.checked)">
                            <span>${escapeHtml(s.nama)}</span>
                        </label>
                        <span>${escapeHtml(s.kelas)} • NIS ${escapeHtml(s.nis || '-')}</span>
                    </div>
                    <div class="idcard-cards-row">
                        ${frontCardHtml}
                        ${backCardHtml}
                    </div>
                </div>
            `;
        }).join('');
    };

    window.refreshKartuPelajarPhotos = function (silent) {
        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            window.renderKartuPelajar();
            return;
        }
        if (!silent) {
            Swal.fire({ toast: true, position: 'top-end', icon: 'info', title: 'Memuat foto profil siswa...', showConfirmButton: false, timer: 1400 });
        }
        google.script.run
            .withSuccessHandler(res => {
                if (res && res.success) {
                    if (!window.appData.guruWali) window.appData.guruWali = { cache: {} };
                    if (!window.appData.guruWali.cache) window.appData.guruWali.cache = {};
                    window.appData.guruWali.cache['Wali_Profil_Murid'] = Array.isArray(res.data) ? res.data : [];
                    window.__kartuPhotoLoadedOnce = true;
                }
                window.renderKartuPelajar();
            })
            .withFailureHandler(() => {
                window.renderKartuPelajar();
            })
            .getGuruWaliData('Wali_Profil_Murid', '');
    };

    window.switchKartuTab = function (tabName) {
        const tgt = tabName === 'guru' ? 'guru' : 'siswa';
        window.appData.activeKartuTab = tgt;

        document.getElementById('tab-kartu-siswa')?.classList.toggle('active', tgt === 'siswa');
        document.getElementById('tab-kartu-guru')?.classList.toggle('active', tgt === 'guru');
        const paneSiswa = document.getElementById('kartu-pane-siswa');
        const paneGuru = document.getElementById('kartu-pane-guru');
        const actSiswa = document.getElementById('kartu-siswa-actions');
        const actGuru = document.getElementById('kartu-guru-actions');

        if (paneSiswa) paneSiswa.style.display = tgt === 'siswa' ? 'block' : 'none';
        if (paneGuru) paneGuru.style.display = tgt === 'guru' ? 'block' : 'none';
        if (actSiswa) actSiswa.style.display = tgt === 'siswa' ? 'flex' : 'none';
        if (actGuru) actGuru.style.display = tgt === 'guru' ? 'flex' : 'none';

        if (tgt === 'guru') {
            if (!Array.isArray(window.appData.guruKartuCache)) {
                window.loadKartuGuruDirectory(false);
            } else {
                window.renderKartuGuru();
            }
        } else {
            window.renderKartuPelajar();
        }
    };

    window.initKartuPelajarView = function () {
        const kelasSel = document.getElementById('kartu-kelas');
        if (kelasSel && kelasSel.options.length <= 1 && (window.appData.kelasList || []).length > 0) {
            if (typeof window.populateKelasDropdowns === 'function') window.populateKelasDropdowns();
            if (typeof window.populateMenuDropdown === 'function') window.populateMenuDropdown();
        }
        if (kelasSel && !kelasSel.value) {
            kelasSel.value = 'Semua Kelas';
        }
        window.switchKartuTab(window.appData.activeKartuTab || 'siswa');

        const cachedProfil = window.appData.guruWali?.cache?.['Wali_Profil_Murid'] || [];
        if (cachedProfil.length === 0 && !window.__kartuPhotoLoadedOnce) {
            window.__kartuPhotoLoadedOnce = true;
            window.refreshKartuPelajarPhotos(true);
        }
    };

    // =========================================================================
    // KARTU IDENTITAS GURU & TENAGA KEPENDIDIKAN (PORTRAIT CR80 CENTERED + QR)
    // =========================================================================
    window.buildGuruQrPayload = function (guru) {
        if (!guru) return '';
        const idVal = String(guru.email || guru.username || guru.nuptk || guru.nama || '').trim();
        return `ADMGURU|GURU|${idVal}`;
    };

    function getKartuGuruKey(guru) {
        const k = String(guru?.email || guru?.username || guru?.nama || '').trim().toLowerCase();
        return `guru:${k}`;
    }

    function getKartuFilteredGuruList() {
        const roleVal = String(document.getElementById('kartu-guru-role')?.value || '').trim().toLowerCase();
        const searchVal = String(document.getElementById('kartu-guru-search')?.value || '').trim().toLowerCase();
        const raw = Array.isArray(window.appData.guruKartuCache)
            ? window.appData.guruKartuCache
            : (Array.isArray(window.appData.usersCache) ? window.appData.usersCache : []);

        let list = raw.slice();
        if (roleVal) {
            list = list.filter(g => String(g.role || '').trim().toLowerCase() === roleVal);
        }
        if (searchVal) {
            list = list.filter(g =>
                String(g.nama || '').toLowerCase().includes(searchVal) ||
                String(g.mapel || '').toLowerCase().includes(searchVal) ||
                String(g.nuptk || '').toLowerCase().includes(searchVal) ||
                String(g.nik || '').toLowerCase().includes(searchVal) ||
                String(g.email || '').toLowerCase().includes(searchVal)
            );
        }
        return list.sort((a, b) => String(a.nama || '').localeCompare(String(b.nama || ''), 'id'));
    }

    function updateKartuGuruSelectionUI(visibleList) {
        const selectedSet = window.appData.selectedKartuGuruKeys instanceof Set
            ? window.appData.selectedKartuGuruKeys
            : (window.appData.selectedKartuGuruKeys = new Set());
        const visibleSelected = visibleList.filter(g => selectedSet.has(getKartuGuruKey(g))).length;
        const countEl = document.getElementById('kartu-guru-selected-count');
        if (countEl) countEl.textContent = String(visibleSelected);

        const sumSelEl = document.getElementById('kartu-guru-summary-selected');
        if (sumSelEl) sumSelEl.textContent = String(visibleSelected);
        const sumTotEl = document.getElementById('kartu-guru-summary-total');
        if (sumTotEl) sumTotEl.textContent = String(visibleList.length);

        const allChecked = visibleList.length > 0 && visibleSelected === visibleList.length;
        const masterCb = document.getElementById('kartu-guru-select-all-checkbox');
        if (masterCb) {
            masterCb.checked = allChecked;
            masterCb.indeterminate = visibleSelected > 0 && visibleSelected < visibleList.length;
        }
        const toggleBtn = document.getElementById('btn-kartu-guru-toggle-all');
        if (toggleBtn) {
            toggleBtn.innerHTML = allChecked ? '✖️ Batal Pilih' : '☑️ Pilih Semua';
        }
    }

    window.toggleKartuGuruSelection = function (key, isChecked) {
        if (!(window.appData.selectedKartuGuruKeys instanceof Set)) {
            window.appData.selectedKartuGuruKeys = new Set();
        }
        if (isChecked) window.appData.selectedKartuGuruKeys.add(key);
        else window.appData.selectedKartuGuruKeys.delete(key);

        const escapedKey = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(key) : key.replace(/"/g, '\\"');
        const pairEl = document.querySelector(`#kartu-guru-grid .idcard-pair[data-kartu-key="${escapedKey}"]`);
        if (pairEl) pairEl.classList.toggle('is-selected', Boolean(isChecked));
        updateKartuGuruSelectionUI(getKartuFilteredGuruList());
    };

    window.toggleSelectAllKartuGuru = function (forceState) {
        const list = getKartuFilteredGuruList();
        if (!list.length) return;
        if (!(window.appData.selectedKartuGuruKeys instanceof Set)) {
            window.appData.selectedKartuGuruKeys = new Set();
        }
        const selectedSet = window.appData.selectedKartuGuruKeys;
        const shouldSelect = typeof forceState === 'boolean'
            ? forceState
            : !list.every(g => selectedSet.has(getKartuGuruKey(g)));
        list.forEach(g => {
            const key = getKartuGuruKey(g);
            if (shouldSelect) selectedSet.add(key);
            else selectedSet.delete(key);
        });
        window.renderKartuGuru();
    };

    window.loadKartuGuruDirectory = function (showToast) {
        const grid = document.getElementById('kartu-guru-grid');
        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            if (!Array.isArray(window.appData.guruKartuCache)) {
                window.appData.guruKartuCache = Array.isArray(window.appData.usersCache) ? window.appData.usersCache.slice() : [];
            }
            window.renderKartuGuru();
            return;
        }
        if (grid && !Array.isArray(window.appData.guruKartuCache)) {
            grid.innerHTML = `<div class="empty-state" style="width:100%;">⏳ Memuat data foto &amp; profil Guru/Tendik...</div>`;
        }
        google.script.run
            .withSuccessHandler(res => {
                if (res && res.success) {
                    window.appData.guruKartuCache = Array.isArray(res.data) ? res.data : [];
                    if (showToast) {
                        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Dimuat ${window.appData.guruKartuCache.length} kartu guru/tendik`, timer: 1600, showConfirmButton: false });
                    }
                }
                window.renderKartuGuru();
            })
            .withFailureHandler(() => {
                window.renderKartuGuru();
            })
            .getGuruKartuDirectory();
    };

    window.renderKartuGuru = function () {
        const grid = document.getElementById('kartu-guru-grid');
        if (!grid) return;

        const list = getKartuFilteredGuruList();
        const sideMode = document.getElementById('kartu-guru-side-mode')?.value || 'front';
        const accent = document.getElementById('kartu-guru-accent')?.value || '#0b57d0';
        const settings = window.appData.pengaturan || {};
        const schoolName = String(settings['Nama Sekolah'] || 'SMART TEACHER SCHOOL').trim();
        const schoolLogo = String(settings['Link Logo'] || '').trim();
        const logoThumbUrl = schoolLogo ? normalizeWaliFotoUrl(schoolLogo) : '';

        updateKartuGuruSelectionUI(list);

        if (list.length === 0) {
            grid.innerHTML = `<div class="empty-state" style="width:100%;">Belum ada data Guru / Tenaga Kependidikan yang sesuai filter. Tambahkan di Pengaturan Admin → Data Guru, Tendik &amp; Akun.</div>`;
            return;
        }

        if (!(window.appData.selectedKartuGuruKeys instanceof Set)) {
            window.appData.selectedKartuGuruKeys = new Set();
        }
        const selectedSet = window.appData.selectedKartuGuruKeys;

        const headerLogoHtml = logoThumbUrl
            ? `<img src="${escapeHtml(logoThumbUrl)}" class="idcard-school-logo" referrerpolicy="no-referrer" alt="Logo" onerror="this.style.display='none'">`
            : `<div class="idcard-school-logo">🏫</div>`;

        const backLogoHtml = logoThumbUrl
            ? `<div class="idcard-back-logo-wrap"><img src="${escapeHtml(logoThumbUrl)}" referrerpolicy="no-referrer" alt="Logo"></div>`
            : `<div class="idcard-back-logo-wrap">🏫</div>`;

        grid.innerHTML = list.map(g => {
            const key = getKartuGuruKey(g);
            const isSelected = selectedSet.has(key);
            const rawFoto = String(g.foto || '').trim();
            const fotoUrl = rawFoto && typeof normalizeWaliFotoUrl === 'function' ? normalizeWaliFotoUrl(rawFoto) : rawFoto;
            const qrPayload = window.buildGuruQrPayload(g);
            const qrSvg = generateStudentQrSvg(qrPayload);

            const roleStr = String(g.role || 'Guru').trim();
            const isTendik = /tendik|tenaga kependidikan/i.test(roleStr);
            const docTitle = isTendik ? 'KARTU TENDIK' : 'KARTU IDENTITAS GURU';
            const mapelText = String(g.mapel || '').trim() || roleStr;
            const subIdText = g.nuptk ? `NUPTK: ${g.nuptk}` : (g.nik ? `NIK: ${g.nik}` : roleStr);

            const photoHtml = fotoUrl
                ? `<img src="${escapeHtml(fotoUrl)}" alt="${escapeHtml(g.nama)}" referrerpolicy="no-referrer" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';"><div class="idcard-photo-silhouette" style="display:none;">${IDCARD_SILHOUETTE_SVG}</div>`
                : `<div class="idcard-photo-silhouette">${IDCARD_SILHOUETTE_SVG}</div>`;

            const frontCardHtml = `
                <div class="idcard-card idcard-portrait idcard-front" style="--idcard-accent: ${escapeHtml(accent)};">
                    <div class="idcard-header">
                        ${headerLogoHtml}
                        <div class="idcard-header-text">
                            <div class="idcard-school-name">${escapeHtml(schoolName)}</div>
                            <div class="idcard-doc-title">${docTitle}</div>
                        </div>
                    </div>
                    <div class="idcard-portrait-body">
                        <div class="idcard-portrait-photo">${photoHtml}</div>
                        <div class="idcard-portrait-info">
                            <div class="idcard-portrait-name">${escapeHtml(g.nama || '-')}</div>
                            <div class="idcard-portrait-sub">${escapeHtml(subIdText)}</div>
                            <div class="idcard-portrait-mapel" title="${escapeHtml(mapelText)}">${escapeHtml(mapelText)}</div>
                        </div>
                        <div class="idcard-portrait-qr-wrap">
                            <div class="idcard-portrait-qr-box" title="${escapeHtml(qrPayload)}">${qrSvg}</div>
                            <div class="idcard-qr-caption">QR IDENTITAS</div>
                        </div>
                    </div>
                    <div class="idcard-footer">KARTU IDENTITAS PENDIDIK &amp; TENDIK</div>
                </div>
            `;

            const backCardHtml = sideMode === 'both' ? `
                <div class="idcard-card idcard-portrait idcard-back" style="--idcard-accent: ${escapeHtml(accent)};">
                    <div>
                        ${backLogoHtml}
                        <div class="idcard-back-school">${escapeHtml(schoolName)}</div>
                    </div>
                    <div class="idcard-back-desc">
                        Kartu ini adalah identitas resmi Guru / Tenaga Kependidikan.<br><br>
                        Email: ${escapeHtml(g.email || g.username || '-')}<br>
                        ${g.telp ? 'Telp: ' + escapeHtml(g.telp) : ''}
                    </div>
                    <div class="idcard-back-note">Desain Portrait Resmi • QR Identitas Digital</div>
                </div>
            ` : '';

            return `
                <div class="idcard-pair ${isSelected ? 'is-selected' : ''}" data-kartu-key="${escapeHtml(key)}">
                    <div class="idcard-pair-bar">
                        <label class="idcard-select-label">
                            <input type="checkbox" ${isSelected ? 'checked' : ''} data-kartu-key="${escapeHtml(key)}" onchange="toggleKartuGuruSelection(this.getAttribute('data-kartu-key'), this.checked)">
                            <span>${escapeHtml(g.nama || '-')}</span>
                        </label>
                        <span>${escapeHtml(mapelText)}</span>
                    </div>
                    <div class="idcard-cards-row">
                        ${frontCardHtml}
                        ${backCardHtml}
                    </div>
                </div>
            `;
        }).join('');
    };

    window.printKartuGuru = function (onlySelected) {
        const list = getKartuFilteredGuruList();
        if (!list.length) {
            Swal.fire({ icon: 'info', title: 'Tidak Ada Kartu', text: 'Tidak ada data guru/tendik yang ditampilkan untuk dicetak.' });
            return;
        }
        const selectedSet = window.appData.selectedKartuGuruKeys instanceof Set ? window.appData.selectedKartuGuruKeys : new Set();
        if (onlySelected) {
            const count = list.filter(g => selectedSet.has(getKartuGuruKey(g))).length;
            if (count === 0) {
                Swal.fire({ icon: 'warning', title: 'Belum Ada yang Dipilih', text: 'Centang minimal 1 kartu guru atau klik "Cetak Semua / PDF".' });
                return;
            }
        }

        const sideMode = document.getElementById('kartu-guru-side-mode')?.value || 'front';
        document.body.classList.add('printing-idcards', 'printing-guru-idcards');
        if (onlySelected) document.body.classList.add('printing-selected-idcards');
        if (sideMode === 'both') document.body.classList.add('printing-both-sides');

        let cleaned = false;
        const cleanupPrintClasses = () => {
            if (cleaned) return;
            cleaned = true;
            document.body.classList.remove('printing-idcards', 'printing-guru-idcards', 'printing-selected-idcards', 'printing-both-sides');
            window.removeEventListener('afterprint', cleanupPrintClasses);
            window.removeEventListener('pointerdown', cleanupPrintClasses);
        };
        window.addEventListener('afterprint', cleanupPrintClasses);
        setTimeout(() => {
            window.addEventListener('pointerdown', cleanupPrintClasses, { once: true });
            window.print();
        }, 120);
    };

    window.printKartuPelajar = function (onlySelected) {
        const students = getKartuFilteredStudents();
        if (!students.length) {
            Swal.fire({ icon: 'info', title: 'Tidak Ada Kartu', text: 'Tidak ada data siswa yang ditampilkan untuk dicetak.' });
            return;
        }
        const selectedSet = window.appData.selectedKartuKeys instanceof Set ? window.appData.selectedKartuKeys : new Set();
        if (onlySelected) {
            const count = students.filter(s => selectedSet.has(getKartuStudentKey(s))).length;
            if (count === 0) {
                Swal.fire({ icon: 'warning', title: 'Belum Ada yang Dipilih', text: 'Centang minimal 1 kartu siswa atau klik "Cetak Semua / PDF".' });
                return;
            }
        }

        const sideMode = document.getElementById('kartu-side-mode')?.value || 'front';
        document.body.classList.remove('printing-guru-idcards');
        document.body.classList.add('printing-idcards');
        if (onlySelected) document.body.classList.add('printing-selected-idcards');
        if (sideMode === 'both') document.body.classList.add('printing-both-sides');

        let cleaned = false;
        const cleanupPrintClasses = () => {
            if (cleaned) return;
            cleaned = true;
            document.body.classList.remove('printing-idcards', 'printing-guru-idcards', 'printing-selected-idcards', 'printing-both-sides');
            window.removeEventListener('afterprint', cleanupPrintClasses);
            window.removeEventListener('pointerdown', cleanupPrintClasses);
        };
        window.addEventListener('afterprint', cleanupPrintClasses);
        setTimeout(() => {
            window.addEventListener('pointerdown', cleanupPrintClasses, { once: true });
            window.print();
        }, 120);
    };

    window.addEventListener('beforeprint', () => {
        const kartuSec = document.getElementById('pelaksanaan-kartu');
        const waliModal = document.getElementById('modalWaliReport');
        const waliOpen = waliModal && waliModal.classList.contains('active');
        if (!waliOpen && kartuSec && kartuSec.classList.contains('active') && !document.body.classList.contains('printing-idcards')) {
            const isGuruTab = window.appData.activeKartuTab === 'guru';
            const sideMode = document.getElementById(isGuruTab ? 'kartu-guru-side-mode' : 'kartu-side-mode')?.value || 'front';
            document.body.classList.add('printing-idcards');
            if (isGuruTab) document.body.classList.add('printing-guru-idcards');
            if (sideMode === 'both') document.body.classList.add('printing-both-sides');
            const cleanupAuto = () => {
                document.body.classList.remove('printing-idcards', 'printing-guru-idcards', 'printing-selected-idcards', 'printing-both-sides');
                window.removeEventListener('afterprint', cleanupAuto);
            };
            window.addEventListener('afterprint', cleanupAuto);
        }
    });

    // =========================================================================
    // SCAN QR CODE (ABSENSI JURNAL & LOGIN SISWA) + NOTIFIKASI SAPAAN SUARA
    // =========================================================================
    const QR_VOICE_PREF_KEY = 'admguru-qr-voice-prefs';
    const QR_FACING_PREF_KEY = 'admguru-qr-facing';
    const SPEECH_GREETING_TEMPLATES = {
        assalamualaikum: 'Assalamualaikum, {nama}. Selamat datang dan semangat belajar hari ini!',
        selamat_datang: 'Selamat datang, {nama}. Kehadiranmu sudah tercatat dengan baik.',
        semangat: 'Semangat hari ini, {nama}! Semoga ilmumu berkah dan harimu menyenangkan.',
        pagi_cerah: 'Halo {nama}, terima kasih sudah hadir tepat waktu. Terus berprestasi ya!'
    };
    // ==========================================
    // GEOLOCATION GPS HELPERS (GURU & PORTAL SISWA)
    // ==========================================
    const GPS_CLIENT_CACHE = { coords: null, fetchedAt: 0 };

    function parseGpsPairClient(val) {
        if (!val) return null;
        if (typeof val === 'object' && val.lat !== undefined && val.lng !== undefined) {
            const lat = Number(val.lat), lng = Number(val.lng);
            return (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) ? { lat, lng } : null;
        }
        const m = String(val).trim().match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
        if (!m) return null;
        const lat = Number(m[1]), lng = Number(m[2]);
        return (!isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) ? { lat, lng } : null;
    }

    function calcHaversineMetersClient(lat1, lon1, lat2, lon2) {
        const toRad = d => d * (Math.PI / 180);
        const R = 6371000;
        const dLat = toRad(lat2 - lat1);
        const dLon = toRad(lon2 - lon1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }

    function formatGpsDistanceClient(m) {
        if (m === null || m === undefined || isNaN(m)) return '';
        return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
    }

    function getCurrentDeviceGpsPosition(forceRefresh) {
        const now = Date.now();
        if (!forceRefresh && GPS_CLIENT_CACHE.coords && (now - GPS_CLIENT_CACHE.fetchedAt) < 20000) {
            return Promise.resolve({ ok: true, ...GPS_CLIENT_CACHE.coords });
        }
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            return Promise.resolve({ ok: false, message: 'Browser/perangkat ini tidak mendukung fitur GPS.' });
        }
        return new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const lat = Number(pos.coords.latitude);
                    const lng = Number(pos.coords.longitude);
                    const accuracy = Math.round(Number(pos.coords.accuracy || 0));
                    const data = {
                        lat,
                        lng,
                        accuracy,
                        coordsStr: `${lat.toFixed(6)}, ${lng.toFixed(6)}`
                    };
                    GPS_CLIENT_CACHE.coords = data;
                    GPS_CLIENT_CACHE.fetchedAt = Date.now();
                    resolve({ ok: true, ...data });
                },
                (err) => {
                    let msg = 'Gagal membaca lokasi GPS perangkat.';
                    if (err && err.code === 1) {
                        msg = 'Izin lokasi GPS ditolak browser. Aktifkan izin Lokasi pada browser (dan pastikan iframe blog memiliki izin geolocation).';
                    } else if (err && err.code === 2) {
                        msg = 'Sinyal lokasi GPS tidak tersedia saat ini. Pastikan GPS/Lokasi perangkat menyala.';
                    } else if (err && err.code === 3) {
                        msg = 'Waktu tunggu pembacaan GPS habis. Coba dekati jendela/area terbuka lalu ulangi.';
                    }
                    resolve({ ok: false, code: err && err.code, message: msg });
                },
                { enableHighAccuracy: true, timeout: 12000, maximumAge: forceRefresh ? 0 : 15000 }
            );
        });
    }
    window.getCurrentDeviceGpsPosition = getCurrentDeviceGpsPosition;

    window.captureSchoolGpsCoordinates = async function () {
        const input = document.getElementById('setting-Koordinat GPS Sekolah');
        if (!input) return;
        Swal.fire({ title: 'Mengambil Lokasi Sekolah...', text: 'Mohon tunggu membaca koordinat GPS perangkat...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const res = await getCurrentDeviceGpsPosition(true);
        Swal.close();
        if (res.ok) {
            input.value = res.coordsStr;
            const modeSel = document.getElementById('setting-Mode Validasi GPS');
            if (modeSel && modeSel.value === 'Nonaktif') {
                modeSel.value = 'Catat Lokasi';
            }
            Swal.fire({
                icon: 'success',
                title: 'Koordinat Sekolah Diperbarui',
                html: `<b>${escapeHtml(res.coordsStr)}</b><br><span style="font-size:12px;color:#64748b;">Akurasi GPS perangkat: ±${res.accuracy} meter.<br>Klik "Simpan Semua Pengaturan" untuk menyimpan permanen.</span>`
            });
        } else {
            Swal.fire('Gagal Membaca GPS', res.message, 'warning');
        }
    };

    function getActiveGpsSettingsFromSource(settingsObj) {
        const p = settingsObj || window.appData.pengaturan || {};
        const mode = String(p['Mode Validasi GPS'] || 'Nonaktif').trim() || 'Nonaktif';
        const schoolCoords = parseGpsPairClient(p['Koordinat GPS Sekolah'] || '');
        const radNum = Number(p['Radius GPS Sekolah']);
        const radius = (!isNaN(radNum) && radNum >= 10) ? radNum : 150;
        const allowOnlineRaw = String(p['Izinkan Hadir Online'] || 'Aktif').trim().toLowerCase();
        const allowOnline = !(allowOnlineRaw === 'nonaktif' || allowOnlineRaw === 'false' || allowOnlineRaw === 'tidak' || allowOnlineRaw === '0');
        const siswaGpsRaw = String(p['Siswa Absen GPS Aktif'] || 'Aktif').trim().toLowerCase();
        const siswaAbsenAktif = !(siswaGpsRaw === 'nonaktif' || siswaGpsRaw === 'false' || siswaGpsRaw === 'tidak' || siswaGpsRaw === '0');
        return { mode, schoolCoords, radius, allowOnline, siswaAbsenAktif };
    }

    window.refreshQrGpsLocation = async function (forceRefresh) {
        const bar = document.getElementById('qr-gps-bar');
        const textEl = document.getElementById('qr-gps-status-text');
        const onlineWrap = document.getElementById('qr-gps-online-wrap');
        const cfg = getActiveGpsSettingsFromSource();
        if (!bar) return null;
        if (onlineWrap) onlineWrap.style.display = cfg.allowOnline ? 'inline-flex' : 'none';
        if (textEl) textEl.textContent = '📍 Mengambil lokasi GPS perangkat...';

        const res = await getCurrentDeviceGpsPosition(Boolean(forceRefresh));
        QR_SCANNER_STATE.gpsAttemptedInModal = true;
        if (!res.ok) {
            QR_SCANNER_STATE.lastGps = null;
            if (textEl) textEl.textContent = `⚠️ ${res.message}`;
            return null;
        }
        QR_SCANNER_STATE.lastGps = { lat: res.lat, lng: res.lng, accuracy: res.accuracy };
        if (cfg.schoolCoords) {
            const dist = calcHaversineMetersClient(res.lat, res.lng, cfg.schoolCoords.lat, cfg.schoolCoords.lng);
            const inRad = dist <= cfg.radius;
            const dLabel = formatGpsDistanceClient(dist);
            if (textEl) {
                textEl.innerHTML = inRad
                    ? `📍 <span style="color:#10b981;">Dalam Radius Sekolah (${escapeHtml(dLabel)} / batas ${cfg.radius} m • ±${res.accuracy} m)</span>`
                    : `📍 <span style="color:#f59e0b;">Di Luar Radius (${escapeHtml(dLabel)} / batas ${cfg.radius} m)</span>`;
            }
        } else if (textEl) {
            textEl.textContent = `📍 GPS Siap: ${res.coordsStr} (±${res.accuracy} m)`;
        }
        return QR_SCANNER_STATE.lastGps;
    };

    // Portal Siswa: Absensi Kehadiran GPS & Hadir Online
    window.renderStudentPortalAttendanceCard = function () {
        const card = document.getElementById('student-portal-absensi-card');
        if (!card) return;
        const portal = window.appData.studentPortal || {};
        const settings = portal.settings || window.appData.pengaturan || {};
        const cfg = getActiveGpsSettingsFromSource(settings);
        const selP = portal.selectedPeriod || {};
        const actP = portal.activePeriod || {};
        const isViewingArchive = Boolean(
            selP.tahunPelajaran && actP.tahunPelajaran &&
            (selP.tahunPelajaran !== actP.tahunPelajaran || selP.semester !== actP.semester)
        );

        if (!cfg.siswaAbsenAktif || isViewingArchive) {
            card.style.display = 'none';
            return;
        }
        card.style.display = 'block';

        const statusEl = document.getElementById('student-portal-absensi-status');
        const gpsInfoEl = document.getElementById('student-portal-gps-info');
        const actionsEl = document.getElementById('student-portal-absensi-actions');
        const btnOnline = document.getElementById('btn-student-absen-online');
        const todayAtt = portal.todayAttendance;
        const todayStr = getLocalYmdDate();

        if (todayAtt && String(todayAtt.tanggal || '') === todayStr) {
            const stCode = String(todayAtt.status || 'H').toUpperCase();
            const stLabel = stCode === 'H' ? '✅ Hadir' : (stCode === 'S' ? '🤒 Sakit' : (stCode === 'I' ? '📝 Izin' : '❌ Alfa'));
            const stColor = stCode === 'H' ? '#10b981' : (stCode === 'S' ? '#f59e0b' : (stCode === 'I' ? '#3b82f6' : '#ef4444'));
            if (statusEl) {
                statusEl.innerHTML = `<span style="color:${stColor};">${stLabel}</span> <span style="font-size:12px; color:var(--text-muted); font-weight:500;">• Tanggal ${escapeHtml(todayStr)}${todayAtt.timeRecorded ? ' pukul ' + escapeHtml(todayAtt.timeRecorded) : ''}</span>`;
            }
            if (gpsInfoEl) {
                const ket = todayAtt.ketLokasi ? `${escapeHtml(todayAtt.ketLokasi)}` : '';
                const mapLink = todayAtt.gpsLokasi
                    ? ` <a href="https://maps.google.com/?q=${encodeURIComponent(todayAtt.gpsLokasi)}" target="_blank" rel="noopener noreferrer" class="gps-loc-badge">🗺️ Lihat Lokasi</a>`
                    : '';
                gpsInfoEl.innerHTML = ket ? `Keterangan lokasi: <b>${ket}</b>${mapLink}` : 'Absensi hari ini sudah tercatat (maksimal 1× per hari).';
            }
            if (actionsEl) actionsEl.style.display = 'none';
            return;
        }

        if (actionsEl) actionsEl.style.display = 'flex';
        if (btnOnline) btnOnline.style.display = cfg.allowOnline ? 'inline-flex' : 'none';
        if (statusEl) {
            statusEl.innerHTML = `Belum Absen Hari Ini <span style="font-size:12px; color:var(--text-muted); font-weight:500;">(${escapeHtml(todayStr)})</span>`;
        }
        if (gpsInfoEl) {
            const modeTxt = cfg.mode === 'Wajib Radius'
                ? `Wajib berada dalam radius ${cfg.radius} m dari sekolah${cfg.allowOnline ? ', atau pilih Hadir Online bila belajar daring' : ''}.`
                : (cfg.mode === 'Catat Lokasi'
                    ? 'Lokasi GPS perangkat akan dicatat. Gunakan "Hadir Online" jika berada di luar area sekolah.'
                    : 'Klik Absen Hadir untuk mencatat kehadiran hari ini (atau Hadir Online jika pembelajaran daring).');
            gpsInfoEl.textContent = modeTxt;
        }
    };

    window.previewStudentGpsDistance = async function () {
        const gpsInfoEl = document.getElementById('student-portal-gps-info');
        const portal = window.appData.studentPortal || {};
        const cfg = getActiveGpsSettingsFromSource(portal.settings || window.appData.pengaturan);
        if (gpsInfoEl) gpsInfoEl.textContent = '📡 Membaca lokasi GPS perangkat...';

        const res = await getCurrentDeviceGpsPosition(true);
        if (!res.ok) {
            if (gpsInfoEl) gpsInfoEl.innerHTML = `<span style="color:#ef4444;">⚠️ ${escapeHtml(res.message)}</span>`;
            return null;
        }
        if (cfg.schoolCoords) {
            const dist = calcHaversineMetersClient(res.lat, res.lng, cfg.schoolCoords.lat, cfg.schoolCoords.lng);
            const dLabel = formatGpsDistanceClient(dist);
            const inRad = dist <= cfg.radius;
            if (gpsInfoEl) {
                gpsInfoEl.innerHTML = inRad
                    ? `<span style="color:#10b981; font-weight:600;">📍 Posisi Anda ${escapeHtml(dLabel)} dari sekolah (Dalam Radius ≤ ${cfg.radius} m, akurasi ±${res.accuracy} m)</span>`
                    : `<span style="color:#f59e0b; font-weight:600;">📍 Posisi Anda ${escapeHtml(dLabel)} dari sekolah (Di Luar Radius ${cfg.radius} m). Gunakan "Hadir Online" jika belajar daring.</span>`;
            }
        } else if (gpsInfoEl) {
            gpsInfoEl.textContent = `📍 Koordinat Anda: ${res.coordsStr} (akurasi ±${res.accuracy} m)`;
        }
        return res;
    };

    window.submitStudentPortalGpsAttendance = async function (isOnline) {
        const user = window.appData.currentUser || {};
        const portal = window.appData.studentPortal || {};
        const cfg = getActiveGpsSettingsFromSource(portal.settings || window.appData.pengaturan);
        const gpsInfoEl = document.getElementById('student-portal-gps-info');

        if (!isOnline && cfg.mode === 'Wajib Radius' && !cfg.schoolCoords) {
            Swal.fire('Konfigurasi Belum Lengkap', 'Admin belum mengatur koordinat lokasi sekolah.', 'warning');
            return;
        }

        if (gpsInfoEl) gpsInfoEl.textContent = isOnline ? '🌐 Memproses absensi Hadir Online...' : '📡 Mengambil lokasi GPS Anda...';
        const gpsRes = await getCurrentDeviceGpsPosition(true);
        let gpsPayload = null;
        if (gpsRes.ok) {
            gpsPayload = { lat: gpsRes.lat, lng: gpsRes.lng, accuracy: gpsRes.accuracy };
        } else if (!isOnline && cfg.mode === 'Wajib Radius') {
            Swal.fire('GPS Diperlukan', gpsRes.message + (cfg.allowOnline ? '\n\nJika Anda mengikuti pembelajaran daring dari rumah, silakan pilih tombol "Hadir Online".' : ''), 'warning');
            window.renderStudentPortalAttendanceCard();
            return;
        }

        if (!isOnline && gpsPayload && cfg.mode === 'Wajib Radius' && cfg.schoolCoords) {
            const dist = calcHaversineMetersClient(gpsPayload.lat, gpsPayload.lng, cfg.schoolCoords.lat, cfg.schoolCoords.lng);
            if (dist > cfg.radius) {
                const dLabel = formatGpsDistanceClient(dist);
                Swal.fire(
                    'Di Luar Radius Sekolah',
                    `Lokasi Anda berjarak ${dLabel} dari sekolah (batas ${cfg.radius} m).${cfg.allowOnline ? ' Silakan gunakan tombol "🌐 Hadir Online" jika mengikuti pembelajaran daring.' : ''}`,
                    'warning'
                );
                window.previewStudentGpsDistance();
                return;
            }
        }

        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            window.appData.studentPortal.todayAttendance = {
                tanggal: getLocalYmdDate(),
                status: 'H',
                timeRecorded: '07:05',
                gpsLokasi: gpsPayload ? `${gpsPayload.lat.toFixed(6)},${gpsPayload.lng.toFixed(6)}` : '',
                ketLokasi: isOnline ? 'Hadir Online' : 'Dalam Radius'
            };
            window.renderStudentPortalAttendanceCard();
            Swal.fire({ icon: 'success', title: 'Simulasi Presensi Tercatat', timer: 1400, showConfirmButton: false });
            return;
        }

        Swal.fire({ title: 'Mencatat Presensi...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const periodOpt = portal.activePeriod || null;
        google.script.run
            .withSuccessHandler(res => {
                Swal.close();
                if (!res || !res.success) {
                    Swal.fire('Presensi Ditolak', (res && res.message) || 'Tidak dapat mencatat presensi.', 'warning');
                    window.renderStudentPortalAttendanceCard();
                    return;
                }
                window.appData.studentPortal.todayAttendance = {
                    tanggal: res.tanggal || getLocalYmdDate(),
                    status: res.status || 'H',
                    timeRecorded: res.timeRecorded || '',
                    gpsLokasi: res.gpsLokasi || '',
                    jarakMeter: res.jarakMeter !== undefined ? res.jarakMeter : '',
                    ketLokasi: res.ketLokasi || ''
                };
                if (typeof saveAuthSession === 'function' && window.appData.studentCreds) {
                    saveAuthSession({
                        mode: 'student',
                        user: window.appData.currentUser,
                        portalData: window.appData.studentPortal,
                        studentCreds: window.appData.studentCreds
                    });
                }
                window.renderStudentPortalAttendanceCard();
                Swal.fire({
                    icon: res.alreadyRecorded ? 'info' : 'success',
                    title: res.alreadyRecorded ? 'Sudah Absen Hari Ini' : 'Presensi Berhasil!',
                    text: res.message || 'Kehadiran Anda hari ini telah tersimpan.',
                    timer: 2200,
                    showConfirmButton: false
                });
            })
            .withFailureHandler(err => {
                Swal.close();
                Swal.fire('Gagal', (err && err.message) || 'Gagal terhubung ke server Apps Script.', 'error');
                window.renderStudentPortalAttendanceCard();
            })
            .recordStudentGpsAttendance(
                { nis: user.nis || '', nama: user.nama || '', kelas: user.kelas || '' },
                { tanggal: getLocalYmdDate(), gps: gpsPayload, isOnline: Boolean(isOnline), period: periodOpt }
            );
    };

    const QR_SCANNER_STATE = {
        mode: 'attendance',
        facingMode: null,
        html5Qr: null,
        isScanning: false,
        alphaInitializedForBatch: false,
        lastGps: null,
        gpsAttemptedInModal: false,
        lastScanByStudent: {},
        scanHistory: [],
        randomCursor: 0,
        voicePrefs: {
            enabled: true,
            templateKey: 'random',
            customText: 'Assalamualaikum {nama}, selamat datang dan semangat hari ini!'
        }
    };

    function getDefaultQrFacingMode() {
        try {
            const saved = localStorage.getItem(QR_FACING_PREF_KEY);
            if (saved === 'user' || saved === 'environment') return saved;
        } catch (_e) {}
        const isSmartphone = (typeof window.innerWidth === 'number' && window.innerWidth <= 900) ||
            (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ''));
        return isSmartphone ? 'user' : 'environment';
    }

    function syncQrFacingButtonsUI() {
        const mode = QR_SCANNER_STATE.facingMode || getDefaultQrFacingMode();
        QR_SCANNER_STATE.facingMode = mode;
        const btnUser = document.getElementById('btn-qr-facing-user');
        const btnEnv = document.getElementById('btn-qr-facing-env');
        if (btnUser) btnUser.classList.toggle('active', mode === 'user');
        if (btnEnv) btnEnv.classList.toggle('active', mode === 'environment');
    }

    window.setQrFacingMode = function (mode) {
        const nextMode = mode === 'user' ? 'user' : 'environment';
        QR_SCANNER_STATE.facingMode = nextMode;
        try { localStorage.setItem(QR_FACING_PREF_KEY, nextMode); } catch (_e) {}
        const sel = document.getElementById('qr-camera-select');
        if (sel) sel.value = '';
        syncQrFacingButtonsUI();
        if (QR_SCANNER_STATE.isScanning || document.getElementById('modalScanQr')?.classList.contains('active')) {
            window.startQrCamera(true);
        }
    };

    window.onQrCameraSelectChange = function () {
        const sel = document.getElementById('qr-camera-select');
        if (!sel || !sel.value) return;
        const label = sel.options && sel.selectedIndex >= 0 ? String(sel.options[sel.selectedIndex].textContent || '') : '';
        if (/front|depan|user|facetime|selfie/i.test(label)) {
            QR_SCANNER_STATE.facingMode = 'user';
        } else if (/back|rear|belakang|environment/i.test(label)) {
            QR_SCANNER_STATE.facingMode = 'environment';
        }
        syncQrFacingButtonsUI();
        window.startQrCamera(false);
    };

    function loadQrVoicePreferences() {
        try {
            const raw = localStorage.getItem(QR_VOICE_PREF_KEY);
            if (raw) {
                const p = JSON.parse(raw);
                if (typeof p.enabled === 'boolean') QR_SCANNER_STATE.voicePrefs.enabled = p.enabled;
                if (p.templateKey) QR_SCANNER_STATE.voicePrefs.templateKey = String(p.templateKey);
                if (p.customText) QR_SCANNER_STATE.voicePrefs.customText = String(p.customText);
            }
        } catch (_e) {}
    }
    loadQrVoicePreferences();

    window.saveQrGreetingPreference = function () {
        const sel = document.getElementById('qr-greeting-template');
        const customInput = document.getElementById('qr-greeting-custom');
        if (sel) QR_SCANNER_STATE.voicePrefs.templateKey = sel.value || 'random';
        if (customInput && customInput.value.trim()) {
            QR_SCANNER_STATE.voicePrefs.customText = customInput.value.trim();
        }
        try {
            localStorage.setItem(QR_VOICE_PREF_KEY, JSON.stringify(QR_SCANNER_STATE.voicePrefs));
        } catch (_e) {}
    };

    function syncQrVoiceToolbarUI() {
        const btn = document.getElementById('btn-qr-voice-toggle');
        const sel = document.getElementById('qr-greeting-template');
        const customWrap = document.getElementById('qr-greeting-custom-wrap');
        const customInput = document.getElementById('qr-greeting-custom');
        const vp = QR_SCANNER_STATE.voicePrefs;

        if (btn) {
            btn.classList.toggle('active', Boolean(vp.enabled));
            btn.textContent = vp.enabled ? '🔊 Suara Aktif' : '🔇 Suara Mati';
        }
        if (sel && Array.from(sel.options || []).some(o => o.value === vp.templateKey)) {
            sel.value = vp.templateKey;
        }
        if (customInput && !customInput.value) {
            customInput.value = vp.customText;
        }
        if (customWrap) {
            customWrap.style.display = vp.templateKey === 'custom' ? 'block' : 'none';
        }
    }

    window.toggleQrVoiceEnabled = function () {
        QR_SCANNER_STATE.voicePrefs.enabled = !QR_SCANNER_STATE.voicePrefs.enabled;
        window.saveQrGreetingPreference();
        syncQrVoiceToolbarUI();
        if (QR_SCANNER_STATE.voicePrefs.enabled) {
            playQrBeepSound(false);
        }
    };

    window.onQrGreetingTemplateChange = function () {
        window.saveQrGreetingPreference();
        syncQrVoiceToolbarUI();
    };

    function formatNameForSpeech(rawName) {
        const clean = String(rawName || '').trim().replace(/\s+/g, ' ');
        if (!clean) return 'Ananda';
        return clean.split(' ').map(w => {
            if (!w) return '';
            return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        }).join(' ');
    }
    window.formatNameForSpeech = formatNameForSpeech;

    function buildQrGreetingMessage(rawName, mode) {
        const spokenName = formatNameForSpeech(rawName);
        if (mode === 'student-login') {
            return `Selamat datang di portal siswa, ${spokenName}. Semangat belajar hari ini!`;
        }
        const vp = QR_SCANNER_STATE.voicePrefs;
        let tpl = '';
        if (vp.templateKey === 'custom') {
            tpl = vp.customText || SPEECH_GREETING_TEMPLATES.assalamualaikum;
        } else if (vp.templateKey === 'random') {
            const keys = Object.keys(SPEECH_GREETING_TEMPLATES);
            const chosenKey = keys[QR_SCANNER_STATE.randomCursor % keys.length];
            QR_SCANNER_STATE.randomCursor++;
            tpl = SPEECH_GREETING_TEMPLATES[chosenKey];
        } else {
            tpl = SPEECH_GREETING_TEMPLATES[vp.templateKey] || SPEECH_GREETING_TEMPLATES.assalamualaikum;
        }
        if (!/\{nama\}/i.test(tpl)) {
            return `${tpl.trim()} ${spokenName}`;
        }
        return tpl.replace(/\{nama\}/gi, spokenName);
    }
    window.buildQrGreetingMessage = buildQrGreetingMessage;

    function playQrBeepSound(isError) {
        if (!QR_SCANNER_STATE.voicePrefs.enabled) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;
            const playTone = (freq, startOffset, dur) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = isError ? 'sawtooth' : 'sine';
                osc.frequency.setValueAtTime(freq, now + startOffset);
                gain.gain.setValueAtTime(0.001, now + startOffset);
                gain.gain.exponentialRampToValueAtTime(0.14, now + startOffset + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(now + startOffset);
                osc.stop(now + startOffset + dur);
            };
            if (isError) {
                playTone(290, 0, 0.22);
            } else {
                playTone(880, 0, 0.11);
                playTone(1318.5, 0.1, 0.16);
            }
            setTimeout(() => { if (ctx && typeof ctx.close === 'function') ctx.close().catch(() => {}); }, 600);
        } catch (_e) {}
    }

    function speakQrGreeting(text) {
        if (!QR_SCANNER_STATE.voicePrefs.enabled || !text) return;
        try {
            if (typeof window.speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = 'id-ID';
            utter.rate = 1.0;
            utter.pitch = 1.05;
            const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
            const idVoice = voices.find(v => /^id/i.test(String(v.lang || '')) || /indones/i.test(String(v.name || '')));
            if (idVoice) utter.voice = idVoice;
            window.speechSynthesis.speak(utter);
        } catch (_e) {}
    }
    window.speakQrGreeting = speakQrGreeting;

    window.testQrVoiceGreeting = function () {
        if (!QR_SCANNER_STATE.voicePrefs.enabled) {
            QR_SCANNER_STATE.voicePrefs.enabled = true;
            syncQrVoiceToolbarUI();
        }
        const sampleMsg = buildQrGreetingMessage('Adinda Anbar', QR_SCANNER_STATE.mode);
        playQrBeepSound(false);
        setTimeout(() => speakQrGreeting(sampleMsg), 150);
    };

    function showQrBanner(isError, titleText, subText, actionHtml) {
        const box = document.getElementById('qr-last-result');
        if (!box) return;
        box.className = `qr-last-result ${isError ? 'is-error' : ''}`;
        box.style.display = 'flex';
        box.innerHTML = `
            <div style="font-size: 22px; flex-shrink: 0;">${isError ? '⚠️' : '✅'}</div>
            <div style="min-width: 0; flex: 1;">
                <div style="font-size: 13px; font-weight: 700; color: ${isError ? '#ef4444' : '#047857'};">${escapeHtml(titleText)}</div>
                <div style="font-size: 11.5px; color: var(--text-main); margin-top: 2px;">${escapeHtml(subText || '')}</div>
                ${actionHtml ? `<div style="margin-top: 7px; display: flex; gap: 6px; flex-wrap: wrap;">${actionHtml}</div>` : ''}
            </div>
        `;
    }

    function updateQrAbsensiCounterUI() {
        const counter = document.getElementById('qr-absensi-counter');
        const container = document.getElementById('student-list-container');
        if (!counter || !container) return;
        const items = container.querySelectorAll('.student-item');
        const hadirCount = container.querySelectorAll('.student-item .chip.h.active').length;
        counter.textContent = `Hadir: ${hadirCount} / ${items.length}`;
    }

    window.resetAllJurnalToAlpha = function () {
        const container = document.getElementById('student-list-container');
        if (!container) return;
        const items = container.querySelectorAll('.student-item');
        items.forEach(item => {
            item.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            const chipA = item.querySelector('.chip.a');
            if (chipA) chipA.classList.add('active');
        });
        QR_SCANNER_STATE.alphaInitializedForBatch = true;
        updateQrAbsensiCounterUI();
    };

    function renderQrHistoryList() {
        const wrap = document.getElementById('qr-history-wrap');
        const listEl = document.getElementById('qr-scan-history');
        if (!wrap || !listEl) return;
        const hist = QR_SCANNER_STATE.scanHistory || [];
        if ((QR_SCANNER_STATE.mode !== 'attendance' && QR_SCANNER_STATE.mode !== 'kiosk-attendance') || hist.length === 0) {
            wrap.style.display = 'none';
            return;
        }
        wrap.style.display = 'block';
        listEl.innerHTML = hist.slice(0, 15).map(h => `
            <div class="qr-history-item">
                <div>
                    <strong>${escapeHtml(h.nama)}</strong>
                    <span style="color: var(--text-muted); font-size: 11px;"> • ${escapeHtml(h.kelas)} (${escapeHtml(h.nis || '-')})</span>
                </div>
                <span style="color: #10b981; font-weight: 700; white-space: nowrap;">HADIR • ${escapeHtml(h.time)}</span>
            </div>
        `).join('');
    }

    function resolveStudentFromQr(decodedText) {
        const parsed = typeof window.parseStudentQrPayload === 'function' ? window.parseStudentQrPayload(decodedText) : null;
        if (!parsed) return null;
        const siswaList = (window.appData && Array.isArray(window.appData.siswa)) ? window.appData.siswa : [];
        const normCode = v => String(v || '').replace(/[\u200B-\u200D\uFEFF\s]+/g, '').replace(/^'+/, '').toLowerCase();
        const sameNis = (a, b) => {
            const sa = normCode(a);
            const sb = normCode(b);
            if (!sa || !sb) return false;
            if (sa === sb) return true;
            const da = sa.replace(/^0+/, '');
            const db = sb.replace(/^0+/, '');
            return Boolean(da && db && da === db);
        };
        const normName = v => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();

        if (parsed.type === 'nis') {
            return siswaList.find(s => sameNis(s.nis, parsed.nis)) || null;
        }
        if (parsed.type === 'nama') {
            return siswaList.find(s =>
                normName(s.nama) === normName(parsed.nama) &&
                (!parsed.kelas || normName(s.kelas) === normName(parsed.kelas))
            ) || null;
        }
        return null;
    }

    function applyJurnalChipFromQrRecord(student, statusCode, timeRecorded) {
        if (!student) return;
        const kelasSel = document.getElementById('presensi-kelas');
        const menuSel = document.getElementById('presensi-menu');
        const container = document.getElementById('student-list-container');
        if (!container) return;

        const normCode = v => String(v || '').replace(/\s+/g, '').replace(/^0+/, '').toLowerCase();
        const findRenderedItem = () => {
            const items = Array.from(container.querySelectorAll('.student-item'));
            return items.find(el => {
                const elNis = el.getAttribute('data-nis') || '';
                const elNama = (el.getAttribute('data-nama') || '').trim().toLowerCase();
                if (student.nis && elNis && normCode(elNis) === normCode(student.nis)) return true;
                return elNama && elNama === String(student.nama || '').trim().toLowerCase();
            }) || null;
        };

        let targetEl = findRenderedItem();
        if (!targetEl && kelasSel && student.kelas) {
            kelasSel.value = student.kelas;
            if (menuSel && menuSel.value && student.menu !== menuSel.value) {
                menuSel.value = '';
            }
            if (typeof window.getSiswaByKelas === 'function') {
                kelasSel.dispatchEvent(new Event('change'));
            }
            targetEl = findRenderedItem();
        }

        const markAlphaInit = document.getElementById('qr-mark-alpha-init')?.checked;
        if (markAlphaInit && !QR_SCANNER_STATE.alphaInitializedForBatch) {
            window.resetAllJurnalToAlpha();
        }

        if (targetEl) {
            const stLower = String(statusCode || 'H').trim().toLowerCase();
            targetEl.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            const targetChip = targetEl.querySelector(`.chip.${stLower}`) || targetEl.querySelector('.chip.h');
            if (targetChip) targetChip.classList.add('active');

            const oldBadge = targetEl.querySelector('.qr-scan-badge');
            if (oldBadge) oldBadge.remove();
            if (stLower === 'h' && timeRecorded) {
                const nisEl = targetEl.querySelector('.student-nis');
                if (nisEl) {
                    nisEl.insertAdjacentHTML('beforeend', ` <span class="qr-scan-badge">✓ QR ${escapeHtml(timeRecorded)}</span>`);
                }
            }
            targetEl.classList.add('qr-just-scanned');
            if (typeof targetEl.scrollIntoView === 'function') {
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            setTimeout(() => targetEl.classList.remove('qr-just-scanned'), 1800);
        }
        updateQrAbsensiCounterUI();
    }

    function handleQrAttendanceScan(decodedText) {
        const parsed = typeof window.parseStudentQrPayload === 'function' ? window.parseStudentQrPayload(decodedText) : null;
        if (!parsed) {
            playQrBeepSound(true);
            showQrBanner(true, 'QR Tidak Valid', 'Gunakan QR Code pada Kartu Pelajar resmi.');
            return false;
        }

        const isKiosk = QR_SCANNER_STATE.mode === 'kiosk-attendance';
        const now = Date.now();
        const cooldownKey = String(decodedText).trim().toLowerCase();
        if (QR_SCANNER_STATE.lastScanByStudent[cooldownKey] && (now - QR_SCANNER_STATE.lastScanByStudent[cooldownKey]) < 2800) {
            return false;
        }
        if (QR_SCANNER_STATE.attendanceInFlight) return false;
        QR_SCANNER_STATE.lastScanByStudent[cooldownKey] = now;

        const targetDate = (!isKiosk ? document.getElementById('presensi-tanggal')?.value : '') || getLocalYmdDate();
        const isOnlineCheck = Boolean(document.getElementById('qr-gps-online-check')?.checked);
        const gpsCfg = getActiveGpsSettingsFromSource();
        const gpsPayload = QR_SCANNER_STATE.lastGps
            ? { lat: QR_SCANNER_STATE.lastGps.lat, lng: QR_SCANNER_STATE.lastGps.lng, accuracy: QR_SCANNER_STATE.lastGps.accuracy }
            : null;

        if (!gpsPayload && (!QR_SCANNER_STATE.gpsAttemptedInModal || (!isOnlineCheck && gpsCfg.mode === 'Wajib Radius'))) {
            QR_SCANNER_STATE.attendanceInFlight = true;
            showQrBanner(false, 'Mengambil Lokasi GPS...', 'Memverifikasi posisi perangkat sebelum mencatat absensi...');
            window.refreshQrGpsLocation(!QR_SCANNER_STATE.gpsAttemptedInModal ? false : true).then(freshGps => {
                QR_SCANNER_STATE.attendanceInFlight = false;
                QR_SCANNER_STATE.lastScanByStudent[cooldownKey] = 0;
                if (!freshGps && !isOnlineCheck && gpsCfg.mode === 'Wajib Radius') {
                    playQrBeepSound(true);
                    showQrBanner(true, 'GPS Diperlukan', 'Aktifkan izin lokasi GPS di perangkat atau centang "Tandai Hadir Online".');
                    return;
                }
                handleQrAttendanceScan(decodedText);
            });
            return true;
        }

        if (typeof google !== 'undefined' && google.script && google.script.run) {
            QR_SCANNER_STATE.attendanceInFlight = true;
            showQrBanner(false, 'Mencatat Kehadiran...', 'Memeriksa & menyimpan data absensi ke server...');
            const periodOpt = typeof window.getViewingPeriodPayload === 'function' ? window.getViewingPeriodPayload() : null;

            google.script.run
                .withSuccessHandler(res => {
                    QR_SCANNER_STATE.attendanceInFlight = false;
                    if (!res || !res.success) {
                        playQrBeepSound(true);
                        showQrBanner(true, 'Absensi Ditolak', (res && res.message) || 'Data siswa pada QR tidak ditemukan.');
                        return;
                    }

                    const stu = res.student || {};
                    if (res.alreadyRecorded) {
                        if (!isKiosk) {
                            applyJurnalChipFromQrRecord(stu, res.status || 'H', res.timeRecorded);
                        }
                        const spokenWarn = `Maaf, ${formatNameForSpeech(stu.nama)} sudah melakukan absensi hari ini.`;
                        playQrBeepSound(true);
                        setTimeout(() => speakQrGreeting(spokenWarn), 160);
                        showQrBanner(true, `${stu.nama} (${stu.kelas || '-'}) — Sudah Absen`, res.message || 'Tidak bisa absen dua kali di hari yang sama.');
                        return;
                    }

                    if (!isKiosk) {
                        applyJurnalChipFromQrRecord(stu, 'H', res.timeRecorded);
                    }
                    const greetingMsg = buildQrGreetingMessage(stu.nama, 'attendance');
                    QR_SCANNER_STATE.scanHistory.unshift({
                        nama: stu.nama,
                        kelas: stu.kelas,
                        nis: stu.nis,
                        time: (res.timeRecorded || new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })) + (res.ketLokasi ? ` • ${res.ketLokasi}` : '')
                    });
                    renderQrHistoryList();
                    showQrBanner(false, `${stu.nama} (${stu.kelas || '-'}) — HADIR`, `🔊 "${greetingMsg}"${res.ketLokasi ? ' • ' + res.ketLokasi : ''}`);
                    playQrBeepSound(false);
                    setTimeout(() => speakQrGreeting(greetingMsg), 160);
                    if (!isKiosk && typeof window.fetchDataAnalitik === 'function') {
                        window.fetchDataAnalitik(true);
                    }
                    if (!isKiosk && window.appData.activePresensiTab === 'rekap' && document.getElementById('pelaksanaan-rekap')?.classList.contains('active') && typeof window.loadRekapPresensi === 'function') {
                        window.loadRekapPresensi(true);
                    }
                })
                .withFailureHandler(err => {
                    QR_SCANNER_STATE.attendanceInFlight = false;
                    const msg = (err && err.message) || 'Gagal menghubungi server.';
                    if (!isKiosk && /tidak dikenali/i.test(msg)) {
                        // Fallback lokal UI Jurnal jika Code.gs belum di-deploy ulang
                        const localStu = resolveStudentFromQr(decodedText);
                        if (localStu) {
                            const localTime = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
                            applyJurnalChipFromQrRecord(localStu, 'H', localTime);
                            const greetingMsg = buildQrGreetingMessage(localStu.nama, 'attendance');
                            QR_SCANNER_STATE.scanHistory.unshift({ nama: localStu.nama, kelas: localStu.kelas, nis: localStu.nis, time: localTime });
                            renderQrHistoryList();
                            showQrBanner(false, `${localStu.nama} (${localStu.kelas}) — HADIR (Lokal)`, `🔊 "${greetingMsg}" • Deploy Code.gs agar tersimpan otomatis.`);
                            playQrBeepSound(false);
                            setTimeout(() => speakQrGreeting(greetingMsg), 160);
                            return;
                        }
                    }
                    playQrBeepSound(true);
                    showQrBanner(true, 'Gagal Mencatat Absensi', /tidak dikenali/i.test(msg) ? 'Server Code.gs perlu di-deploy ulang (versi terbaru) agar Absensi QR aktif.' : msg);
                })
                .recordQrAttendance(decodedText, {
                    fromKiosk: isKiosk,
                    kioskPin: QR_SCANNER_STATE.kioskPin || '',
                    tanggal: targetDate,
                    gps: gpsPayload,
                    isOnline: isOnlineCheck,
                    period: isKiosk ? null : periodOpt
                });
            return true;
        }

        // Mode Dev Lokal tanpa GAS
        const student = resolveStudentFromQr(decodedText);
        if (!student) {
            playQrBeepSound(true);
            showQrBanner(true, 'Kartu Tidak Dikenali', `QR (${decodedText}) tidak ditemukan di Data Siswa periode ini.`);
            return false;
        }
        const localKey = `local::${student.nis || student.nama}`;
        if (QR_SCANNER_STATE.scanHistory.some(h => h._localKey === localKey)) {
            playQrBeepSound(true);
            showQrBanner(true, `${student.nama} (${student.kelas}) — Sudah Absen`, 'Siswa sudah tercatat hadir hari ini — tidak dapat absen dua kali.');
            return false;
        }
        const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        if (!isKiosk) applyJurnalChipFromQrRecord(student, 'H', timeStr.slice(0, 5));
        const greetingMsg = buildQrGreetingMessage(student.nama, 'attendance');
        QR_SCANNER_STATE.scanHistory.unshift({ _localKey: localKey, nama: student.nama, kelas: student.kelas, nis: student.nis, time: timeStr });
        renderQrHistoryList();
        showQrBanner(false, `${student.nama} (${student.kelas}) — HADIR`, `🔊 "${greetingMsg}"`);
        playQrBeepSound(false);
        setTimeout(() => speakQrGreeting(greetingMsg), 160);
        return true;
    }
    window.handleQrAttendanceScan = handleQrAttendanceScan;

    function handleQrStudentLoginScan(decodedText) {
        if (QR_SCANNER_STATE.loginInFlight) return;
        const parsed = typeof window.parseStudentQrPayload === 'function' ? window.parseStudentQrPayload(decodedText) : null;
        if (!parsed) {
            playQrBeepSound(true);
            showQrBanner(true, 'QR Tidak Valid', 'Gunakan QR Code pada Kartu Pelajar resmi.');
            return;
        }

        if (typeof google === 'undefined' || !google.script || !google.script.run) {
            showQrBanner(true, 'Mode Lokal', 'Koneksi Google Apps Script belum aktif untuk verifikasi login siswa.');
            return;
        }

        QR_SCANNER_STATE.loginInFlight = true;
        window.stopQrCamera();
        showQrBanner(false, 'Memverifikasi Kartu Pelajar...', 'Mohon tunggu sebentar, membuka dashboard nilai Anda.');

        google.script.run
            .withSuccessHandler(res => {
                QR_SCANNER_STATE.loginInFlight = false;
                if (res && res.success) {
                    const greetingMsg = buildQrGreetingMessage(res.user?.nama || 'Siswa', 'student-login');
                    playQrBeepSound(false);
                    setTimeout(() => speakQrGreeting(greetingMsg), 140);

                    window.appData.currentUser = res.user;
                    window.appData.studentPortal = res.portalData || null;
                    window.appData.studentCreds = {
                        mode: 'qr',
                        qrPayload: decodedText,
                        nama: res.user?.nama || '',
                        nisn: res.user?.nisn || res.user?.nis || '',
                        kelas: res.user?.kelas || '',
                        menu: res.user?.menu || ''
                    };
                    if (typeof saveAuthSession === 'function') {
                        saveAuthSession({
                            mode: 'student',
                            user: res.user,
                            portalData: res.portalData,
                            studentCreds: window.appData.studentCreds
                        });
                    }
                    window.closeQrScannerModal();
                    const lw = document.getElementById('login-wrapper');
                    const ma = document.getElementById('main-app');
                    if (lw) {
                        lw.classList.add('hidden');
                        lw.style.display = 'none';
                    }
                    if (ma) ma.style.display = 'flex';
                    document.body.classList.remove('session-restoring');
                    if (typeof window.applyUserRoleAccess === 'function') {
                        window.applyUserRoleAccess(res.user);
                    }
                    if (typeof window.renderStudentPortalView === 'function') {
                        window.renderStudentPortalView();
                    }
                    Swal.fire({ icon: 'success', title: `Selamat Datang, ${res.user?.nama || 'Siswa'}!`, text: 'Login via QR Kartu Pelajar berhasil.', timer: 1800, showConfirmButton: false });
                } else {
                    playQrBeepSound(true);
                    const msg = (res && res.message) || 'Kartu Pelajar tidak cocok dengan database siswa.';
                    showQrBanner(true, 'Login QR Gagal', msg);
                }
            })
            .withFailureHandler(err => {
                QR_SCANNER_STATE.loginInFlight = false;
                playQrBeepSound(true);
                const msg = (err && err.message) || 'Gagal menghubungi server.';
                const hint = /tidak dikenali/i.test(msg)
                    ? 'Server Code.gs perlu di-deploy ulang versi terbaru agar endpoint verifyStudentQrLogin aktif.'
                    : msg;
                showQrBanner(true, 'Koneksi Gagal', hint);
            })
            .verifyStudentQrLogin(decodedText, null);
    }

    window.handleQrDecodedText = function (decodedText) {
        const clean = String(decodedText || '').trim();
        if (!clean) return;
        if (QR_SCANNER_STATE.mode === 'student-login') {
            handleQrStudentLoginScan(clean);
        } else {
            handleQrAttendanceScan(clean);
        }
    };

    window.submitQrManualInput = function () {
        const input = document.getElementById('qr-manual-input');
        if (!input) return;
        const val = input.value.trim();
        if (!val) return;
        input.value = '';
        window.handleQrDecodedText(val);
    };

    window.stopQrCamera = async function () {
        const btn = document.getElementById('btn-qr-cam-toggle');
        if (QR_SCANNER_STATE.html5Qr && QR_SCANNER_STATE.isScanning) {
            try {
                await QR_SCANNER_STATE.html5Qr.stop();
            } catch (_e) {}
        }
        QR_SCANNER_STATE.isScanning = false;
        if (btn) btn.innerHTML = '▶️ Nyalakan Kamera';
    };

    async function populateQrCameras() {
        const sel = document.getElementById('qr-camera-select');
        if (!sel) return [];
        if (typeof Html5Qrcode === 'undefined' || typeof Html5Qrcode.getCameras !== 'function') {
            sel.innerHTML = '<option value="">Scanner kamera siap ({ facingMode })</option>';
            return [];
        }
        try {
            const cams = await Html5Qrcode.getCameras();
            if (!cams || cams.length === 0) {
                sel.innerHTML = '<option value="">Kamera tidak ditemukan (gunakan foto / USB scanner)</option>';
                return [];
            }
            const curVal = sel.value;
            sel.innerHTML = '<option value="">Otomatis (' + (QR_SCANNER_STATE.facingMode === 'user' ? 'Kamera Depan' : 'Kamera Belakang') + ')</option>' +
                cams.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label || ('Kamera ' + c.id))}</option>`).join('');
            if (curVal && cams.some(c => c.id === curVal)) {
                sel.value = curVal;
            } else {
                const wantFront = QR_SCANNER_STATE.facingMode === 'user';
                const matchedCam = cams.find(c => wantFront
                    ? /front|depan|user|facetime|selfie/i.test(String(c.label || ''))
                    : /back|rear|belakang|environment/i.test(String(c.label || '')));
                if (matchedCam) sel.value = matchedCam.id;
            }
            return cams;
        } catch (_err) {
            sel.innerHTML = '<option value="">Izin kamera diperlukan / gunakan foto</option>';
            return [];
        }
    }

    window.startQrCamera = async function (preferFacingConstraint) {
        const regionId = 'qr-scanner-region';
        const btn = document.getElementById('btn-qr-cam-toggle');
        if (typeof Html5Qrcode === 'undefined') {
            showQrBanner(true, 'Library Scanner Belum Siap', 'Periksa koneksi internet atau gunakan input USB Scanner / Upload Foto.');
            return;
        }
        if (QR_SCANNER_STATE.isScanning) {
            await window.stopQrCamera();
        }
        const targetFacing = QR_SCANNER_STATE.facingMode || getDefaultQrFacingMode();
        QR_SCANNER_STATE.facingMode = targetFacing;
        syncQrFacingButtonsUI();

        try {
            if (!QR_SCANNER_STATE.html5Qr) {
                QR_SCANNER_STATE.html5Qr = new Html5Qrcode(regionId);
            }
            const selVal = preferFacingConstraint ? '' : document.getElementById('qr-camera-select')?.value;
            const cameraConfig = selVal ? selVal : { facingMode: targetFacing };
            const scanOpts = { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1.333 };
            try {
                await QR_SCANNER_STATE.html5Qr.start(
                    cameraConfig,
                    scanOpts,
                    (decodedText) => window.handleQrDecodedText(decodedText),
                    () => {}
                );
            } catch (firstErr) {
                const fMsg = String((firstErr && firstErr.message) || firstErr || '');
                // Jika perangkat hanya punya 1 kamera (Overconstrained/NotFound), coba otomatis sisi satunya
                if (!selVal && !/NotAllowedError|Permission|denied|izin/i.test(fMsg)) {
                    const altFacing = targetFacing === 'user' ? 'environment' : 'user';
                    await QR_SCANNER_STATE.html5Qr.start(
                        { facingMode: altFacing },
                        scanOpts,
                        (decodedText) => window.handleQrDecodedText(decodedText),
                        () => {}
                    );
                    QR_SCANNER_STATE.facingMode = altFacing;
                    syncQrFacingButtonsUI();
                } else {
                    throw firstErr;
                }
            }
            QR_SCANNER_STATE.isScanning = true;
            if (btn) btn.innerHTML = '⏹️ Matikan Kamera';
            populateQrCameras();
        } catch (err) {
            QR_SCANNER_STATE.isScanning = false;
            if (btn) btn.innerHTML = '▶️ Coba Lagi Kamera';
            const msg = String((err && err.message) || err || '');
            let inIframe = false;
            try { inIframe = window.self !== window.top; } catch (_e) { inIframe = true; }
            const isPermDenied = /NotAllowedError|Permission|denied|izin/i.test(msg);
            const directUrl = window.location.href;
            const helpActions = (inIframe && isPermDenied)
                ? `<a href="${escapeHtml(directUrl)}" target="_blank" rel="noopener noreferrer" class="btn-primary" style="text-decoration:none; padding:5px 10px; font-size:11.5px;">🔗 Buka di Tab Penuh (Kamera Langsung)</a>`
                : '';
            const extraHint = (inIframe && isPermDenied)
                ? 'Halaman Blog/iframe belum memiliki izin kamera. Klik "Buka di Tab Penuh" untuk memakai kamera langsung, atau gunakan "🖼️ Scan dari Foto" / USB Scanner.'
                : `${msg ? msg + '. ' : ''}Izinkan kamera pada browser atau gunakan "🖼️ Scan dari Foto" / USB Barcode Scanner.`;
            showQrBanner(true, 'Kamera Tidak Dapat Diakses', extraHint, helpActions);
        }
    };

    window.toggleQrCamera = function () {
        if (QR_SCANNER_STATE.isScanning) {
            window.stopQrCamera();
        } else {
            window.startQrCamera();
        }
    };

    window.handleQrFileUpload = async function (inputEl) {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file) return;
        if (typeof Html5Qrcode === 'undefined') {
            showQrBanner(true, 'Scanner Belum Siap', 'Library QR tidak termuat.');
            return;
        }
        try {
            await window.stopQrCamera();
            if (!QR_SCANNER_STATE.html5Qr) {
                QR_SCANNER_STATE.html5Qr = new Html5Qrcode('qr-scanner-region');
            }
            const decodedText = await QR_SCANNER_STATE.html5Qr.scanFile(file, true);
            window.handleQrDecodedText(decodedText);
        } catch (_err) {
            playQrBeepSound(true);
            showQrBanner(true, 'QR Tidak Terbaca di Foto', 'Pastikan foto QR Code Kartu Pelajar jelas, terang, dan tidak terpotong.');
        } finally {
            inputEl.value = '';
        }
    };

    window.openQrScannerModal = function (mode, opts) {
        const m = (mode === 'student-login' || mode === 'kiosk-attendance') ? mode : 'attendance';
        const options = opts || {};
        if (m === 'student-login') {
            const statusRaw = String((window.appData.pengaturan && window.appData.pengaturan['Login Siswa Aktif']) || 'Nonaktif').trim().toLowerCase();
            const isEnabled = (statusRaw === 'aktif' || statusRaw === 'true' || statusRaw === 'ya' || statusRaw === '1');
            if (!isEnabled) {
                Swal.fire('Akses Ditutup', 'Fitur Portal Nilai Siswa saat ini dinonaktifkan oleh Admin.', 'warning');
                return;
            }
        }

        QR_SCANNER_STATE.mode = m;
        QR_SCANNER_STATE.kioskPin = options.kioskPin || '';
        QR_SCANNER_STATE.loginInFlight = false;
        QR_SCANNER_STATE.attendanceInFlight = false;
        QR_SCANNER_STATE.alphaInitializedForBatch = false;
        QR_SCANNER_STATE.gpsAttemptedInModal = false;
        QR_SCANNER_STATE.lastScanByStudent = {};
        if (m === 'attendance' || m === 'kiosk-attendance') {
            QR_SCANNER_STATE.scanHistory = [];
        }

        const modal = document.getElementById('modalScanQr');
        const titleEl = document.getElementById('qr-modal-title');
        const subEl = document.getElementById('qr-modal-subtitle');
        const absensiOpts = document.getElementById('qr-absensi-options');
        const lastRes = document.getElementById('qr-last-result');
        const histWrap = document.getElementById('qr-history-wrap');

        if (titleEl) {
            titleEl.textContent = m === 'student-login'
                ? 'Scan QR Login Portal Nilai Siswa'
                : (m === 'kiosk-attendance' ? 'Pos Absensi QR Code Siswa' : 'Scan QR Absensi & Presensi Harian');
        }
        if (subEl) {
            subEl.textContent = m === 'student-login'
                ? 'Arahkan QR Code pada Kartu Pelajar Anda untuk masuk ke Portal Nilai'
                : 'Setiap siswa hanya dapat absen 1× per hari. Sapaan suara & pencatatan otomatis ke Data_Absensi aktif.';
        }
        if (absensiOpts) absensiOpts.style.display = m === 'attendance' ? 'flex' : 'none';
        const gpsBar = document.getElementById('qr-gps-bar');
        const gpsCfg = getActiveGpsSettingsFromSource();
        const showGpsBar = (m === 'attendance' || m === 'kiosk-attendance') && (gpsCfg.mode !== 'Nonaktif' || gpsCfg.allowOnline);
        if (gpsBar) {
            gpsBar.style.display = showGpsBar ? 'flex' : 'none';
            const onlineChk = document.getElementById('qr-gps-online-check');
            if (onlineChk) onlineChk.checked = false;
            if (showGpsBar) {
                window.refreshQrGpsLocation(false);
            }
        }
        if (lastRes) lastRes.style.display = 'none';
        if (histWrap) histWrap.style.display = 'none';

        syncQrVoiceToolbarUI();
        QR_SCANNER_STATE.facingMode = getDefaultQrFacingMode();
        syncQrFacingButtonsUI();
        updateQrAbsensiCounterUI();
        if (modal) modal.classList.add('active');

        // Warm-up daftar suara & mulai kamera langsung pada user gesture klik
        try {
            if (window.speechSynthesis && window.speechSynthesis.getVoices) {
                window.speechSynthesis.getVoices();
            }
        } catch (_e) {}

        window.startQrCamera();
    };

    window.closeQrScannerModal = function () {
        window.stopQrCamera();
        const modal = document.getElementById('modalScanQr');
        if (modal) modal.classList.remove('active');
    };

