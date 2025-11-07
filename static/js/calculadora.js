document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-calculadora') || document.getElementById('form_calculadora');
    const resultsDiv = document.getElementById('resultado');
    const saudacaoSpan = document.getElementById('saudacao-profissional');
    const mainContainerForData = document.querySelector('main.container-geral') || document.querySelector('main');
    let alertsContainer = document.getElementById('caixa-alertas') || document.querySelector('.caixa-alertas');
    const dosageRow = document.getElementById('linha-dosagem') || document.getElementById('linha_dosagem');
    const gttRow = document.getElementById('linha-gotejamento') || document.getElementById('linha_gotejamento');

    const calcDoseRadio = document.getElementById('calc-dose');
    const calcGttRadio = document.getElementById('calc-gtt');
    const dosageFieldsDiv = document.getElementById('campos-dosagem') || document.getElementById('campos_dosagem');
    const gttFieldsDiv = document.getElementById('campos-gtt') || document.getElementById('gtt-fields');
    const prescribedUnitSelect = document.getElementById('unidade_prescrita');
    const medicationSelect = document.getElementById('medicamento');
    const unidadeCanonicaText = document.getElementById('unidade-canonica-text');
    const dosesPerDayGroup = document.getElementById('doses-por-dia-group') || document.getElementById('doses_por_dia_group');
    const dosesPerDayInput = document.getElementById('doses-por-dia') || document.getElementById('doses_por_dia');
    const resetButton = document.getElementById('botao-limpar') || document.getElementById('botao_limpar') || document.getElementById('reset-button');

    const renderAlertas = (alertas) => {
        alertsContainer.innerHTML = '';
        if (!alertas) { if (resultsDiv) resultsDiv.classList.add('oculto'); return; }

        let items = [];
        if (Array.isArray(alertas)) {
            alertas.forEach(a => {
                if (!a) return;
                if (typeof a === 'string') items.push({ type: 'warning', message: a.trim() });
                else items.push(a);
            });
        } else if (typeof alertas === 'string') {
            items = alertas.split(',').map(s => ({ type: 'warning', message: s.trim() })).filter(x => x.message);
        }

        if (!items || items.length === 0) { if (resultsDiv) resultsDiv.classList.add('oculto'); return; }

        items.forEach(alert => {
            const div = document.createElement('div');
            const msg = (alert && alert.message) ? String(alert.message) : String(alert);
            let cls = 'alerta-aviso';
            const type = alert && alert.type ? alert.type : '';
            if (type === 'success') cls = 'alerta-sucesso';
            if (type === 'error' || type === 'critical') cls = 'alerta-erro';

            const low = msg.toLowerCase();
            if (!type) {
                if (low.includes('contraindicado') || low.includes('contraindica') || low.includes('contra-indica')) cls = 'alerta-erro';
                else if (low.includes('intera') || low.includes('não recomendado') || low.includes('não recomend') || low.includes('idade')) cls = 'alerta-aviso';
                else cls = 'alerta-aviso';
            }

            div.className = `alerta-item ${cls}`;
            div.textContent = msg;
            alertsContainer.appendChild(div);
        });
        if (resultsDiv) resultsDiv.classList.remove('oculto');
    };

    const definirCamposObrigatorios = (visiveis, ocultos) => { visiveis.forEach(i => i.setAttribute('required','required')); ocultos.forEach(i => i.removeAttribute('required')); };

    const toggleFrequencyField = () => {
        const isDia = prescribedUnitSelect.value === 'mg/kg/dia';
        if (dosesPerDayGroup) { if (isDia) dosesPerDayGroup.classList.remove('oculto'); else dosesPerDayGroup.classList.add('oculto'); }
        if (isDia) dosesPerDayInput.setAttribute('required','required'); else dosesPerDayInput.removeAttribute('required');
    };

    const toggleForm = () => {
        if (calcDoseRadio.checked) {
            if (dosageFieldsDiv) dosageFieldsDiv.classList.remove('oculto'); if (gttFieldsDiv) gttFieldsDiv.classList.add('oculto');
            definirCamposObrigatorios(dosageFieldsDiv.querySelectorAll('input, select'), gttFieldsDiv ? gttFieldsDiv.querySelectorAll('input, select') : []);
            const ensureRequired = ['dose-prescrita','unidade_prescrita','concentracao-massa-valor','concentracao-massa-unidade','concentracao-volume-valor','concentracao-volume-unidade'];
            ensureRequired.forEach(id => { const el = document.getElementById(id); if (el) el.setAttribute('required','required'); });
            const removeRequiredGtt = ['volume-gtt','tempo-gtt','unidade-tempo-gtt','equipo-gtt'];
            removeRequiredGtt.forEach(id => { const el = document.getElementById(id); if (el) el.removeAttribute('required'); });
            toggleFrequencyField();
        } else {
            if (dosageFieldsDiv) dosageFieldsDiv.classList.add('oculto'); if (gttFieldsDiv) gttFieldsDiv.classList.remove('oculto');
            definirCamposObrigatorios(gttFieldsDiv.querySelectorAll('input, select'), dosageFieldsDiv ? dosageFieldsDiv.querySelectorAll('input, select') : []);
            const ensureRequiredGtt = ['volume-gtt','tempo-gtt','unidade-tempo-gtt','equipo-gtt'];
            ensureRequiredGtt.forEach(id => { const el = document.getElementById(id); if (el) el.setAttribute('required','required'); });
            const removeRequiredDose = ['dose-prescrita','unidade_prescrita','concentracao-massa-valor','concentracao-massa-unidade','concentracao-volume-valor','concentracao-volume-unidade','doses-por-dia'];
            removeRequiredDose.forEach(id => { const el = document.getElementById(id); if (el) el.removeAttribute('required'); });
        }
    };

    const aplicarUnidadeCanonica = () => {
        if (!medicationSelect || !prescribedUnitSelect) return;
        const opt = medicationSelect.options[medicationSelect.selectedIndex];
        const unidade = opt ? opt.dataset.unidade : '';
        if (unidadeCanonicaText) unidadeCanonicaText.innerText = unidade ? unidade : '—';
        if (!unidade) {
            Array.from(prescribedUnitSelect.options).forEach(o => { o.disabled = false; o.classList.remove('opcao-bloqueada'); });
            return;
        }
        let encontr = false;
        Array.from(prescribedUnitSelect.options).forEach(o => {
            if (o.value === unidade) { o.selected = true; encontr = true; }
        });
        Array.from(prescribedUnitSelect.options).forEach(o => {
            if (o.value && o.value !== unidade) { o.disabled = true; o.classList.add('opcao-bloqueada'); }
            else { o.disabled = false; o.classList.remove('opcao-bloqueada'); }
        });
        if (!encontr) {
            Array.from(prescribedUnitSelect.options).forEach(o => { o.disabled = false; o.classList.remove('opcao-bloqueada'); });
        }
        try { toggleFrequencyField(); } catch (e) { }
    };

    if (medicationSelect) medicationSelect.addEventListener('change', aplicarUnidadeCanonica);

    const setupValidation = () => {
        const selector = '#form-calculadora input, #form-calculadora select, #form_calculadora input, #form_calculadora select';
        const all = document.querySelectorAll(selector);
        all.forEach(i => {
            const g = i.closest('.grupo-formulario');
            i.addEventListener('input', () => { if (g) g.classList.remove('tem-erro'); });
            const validateField = () => {
                if (!i.hasAttribute('required')) { if (g) g.classList.remove('tem-erro'); return; }
                const visible = i.offsetParent !== null;
                const val = i.tagName.toLowerCase() === 'select' ? i.value : String(i.value || '').trim();
                if (visible && !val) { if (g) g.classList.add('tem-erro'); }
                else { if (g) g.classList.remove('tem-erro'); }
            };
            if (i.id !== 'medicamento') {
                i.addEventListener('blur', validateField);
                i.addEventListener('change', validateField);
            }
        });
    };

    const resetForm = () => {
        form.reset(); document.querySelectorAll('.grupo-formulario').forEach(g=>g.classList.remove('tem-erro'));
        if (resultsDiv) resultsDiv.classList.add('oculto'); alertsContainer.innerHTML = ''; toggleForm();
    };

    prescribedUnitSelect.addEventListener('change', toggleFrequencyField);
    calcDoseRadio.addEventListener('change', toggleForm);
    calcGttRadio.addEventListener('change', toggleForm);
    resetButton.addEventListener('click', resetForm);

    const urlParams = new URLSearchParams(window.location.search);
    const calcTypeFromUrl = urlParams.get('calc_type');
    if (calcTypeFromUrl === 'gtt') { calcGttRadio.checked = true; } else { calcDoseRadio.checked = true; }
    toggleForm(); setupValidation();

    form.addEventListener('submit', async (e) => {
        e.preventDefault(); document.querySelectorAll('.grupo-formulario').forEach(g=>g.classList.remove('tem-erro'));
        const requiredFields = form.querySelectorAll('[required]');
        const missing = [];
        for (let f of requiredFields) {
            const visivel = f.offsetParent !== null;
            const val = f.tagName.toLowerCase() === 'select' ? f.value : String(f.value || '').trim();
            if (visivel && !val) {
                const grp = f.closest('.grupo-formulario');
                if (grp) grp.classList.add('tem-erro');
                missing.push(f);
            }
        }
        if (missing.length > 0) {
            try { missing[0].focus(); } catch (e) {}
            return;
        }

        alertsContainer.innerHTML = ''; if (dosageRow) dosageRow.classList.add('oculto'); if (gttRow) gttRow.classList.add('oculto');

        const mainContainer = document.querySelector('main.container-geral-principal') || document.querySelector('main.container-geral') || document.querySelector('main');
        const pacienteIdFromDom = mainContainer ? mainContainer.getAttribute('data-paciente-id') : null;
        const data = { paciente_id: pacienteIdFromDom, calc_type: calcDoseRadio.checked ? 'dose' : 'gtt' };
        if (data.calc_type === 'dose') {
            data.nome_medicamento = form.querySelector('#medicamento') ? form.querySelector('#medicamento').value : null;
            data.dose_prescrita = form.querySelector('#dose-prescrita') ? form.querySelector('#dose-prescrita').value : (form.querySelector('#dose_prescrita') ? form.querySelector('#dose_prescrita').value : null);
            data.unidade_prescrita = form.querySelector('#unidade_prescrita') ? form.querySelector('#unidade_prescrita').value : null;
            data.concentracao_massa_valor = form.querySelector('#concentracao-massa-valor') ? form.querySelector('#concentracao-massa-valor').value : (form.querySelector('#concentracao_massa_valor') ? form.querySelector('#concentracao_massa_valor').value : (form.querySelector('#concentration-mass-value') ? form.querySelector('#concentration-mass-value').value : null));
            data.concentracao_massa_unidade = form.querySelector('#concentracao-massa-unidade') ? form.querySelector('#concentracao-massa-unidade').value : (form.querySelector('#concentracao_massa_unidade') ? form.querySelector('#concentracao_massa_unidade').value : (form.querySelector('#concentration-mass-unit') ? form.querySelector('#concentration-mass-unit').value : null));
            data.concentracao_volume_valor = form.querySelector('#concentracao-volume-valor') ? form.querySelector('#concentracao-volume-valor').value : (form.querySelector('#concentracao_volume_valor') ? form.querySelector('#concentracao_volume_valor').value : (form.querySelector('#concentration-volume-value') ? form.querySelector('#concentration-volume-value').value : null));
            data.concentracao_volume_unidade = form.querySelector('#concentracao-volume-unidade') ? form.querySelector('#concentracao-volume-unidade').value : (form.querySelector('#concentracao_volume_unidade') ? form.querySelector('#concentracao_volume_unidade').value : (form.querySelector('#concentration-volume-unit') ? form.querySelector('#concentration-volume-unit').value : null));
            if (data.unidade_prescrita === 'mg/kg/dia') data.frequencia = form.querySelector('#doses-por-dia') ? form.querySelector('#doses-por-dia').value : (form.querySelector('#doses_por_dia') ? form.querySelector('#doses_por_dia').value : (form.querySelector('#doses-per-day') ? form.querySelector('#doses-per-day').value : null));
        } else {
            data.gtt_volume = form.querySelector('#volume-gtt') ? form.querySelector('#volume-gtt').value : (form.querySelector('#volume_gtt') ? form.querySelector('#volume_gtt').value : (form.querySelector('#gtt-volume') ? form.querySelector('#gtt-volume').value : null));
            data.gtt_equipo = form.querySelector('#equipo-gtt') ? form.querySelector('#equipo-gtt').value : (form.querySelector('#equipo_gtt') ? form.querySelector('#equipo_gtt').value : (form.querySelector('#gtt-equipo') ? form.querySelector('#gtt-equipo').value : null));
            data.gtt_time = form.querySelector('#tempo-gtt') ? form.querySelector('#tempo-gtt').value : (form.querySelector('#tempo_gtt') ? form.querySelector('#tempo_gtt').value : (form.querySelector('#gtt-time') ? form.querySelector('#gtt-time').value : null));
            data.gtt_time_unit = form.querySelector('#unidade-tempo-gtt') ? form.querySelector('#unidade-tempo-gtt').value : (form.querySelector('#unidade_tempo_gtt') ? form.querySelector('#unidade_tempo_gtt').value : (form.querySelector('#gtt-time-unit') ? form.querySelector('#gtt-time-unit').value : null));
            if (form.querySelector('#medicamento')) data.nome_medicamento = form.querySelector('#medicamento').value;
            else if (form.querySelector('#medication')) data.nome_medicamento = form.querySelector('#medication').value;
            else data.nome_medicamento = null;
        }

        try {
            const payload = Object.assign({}, data);
            if (data.paciente_id) payload.patient_id = data.paciente_id;
            if (data.nome_medicamento) payload.medication_name = data.nome_medicamento;
            if (data.dose_prescrita) payload.prescribed_dose = data.dose_prescrita;
            if (data.unidade_prescrita) payload.prescribed_unit = data.unidade_prescrita;
            if (data.concentracao_massa_valor) payload.concentration_mass_value = data.concentracao_massa_valor;
            if (data.concentracao_massa_unidade) payload.concentration_mass_unit = data.concentracao_massa_unidade;
            if (data.concentracao_volume_valor) payload.concentration_volume_value = data.concentracao_volume_valor;
            if (data.concentracao_volume_unidade) payload.concentration_volume_unit = data.concentracao_volume_unidade;
            if (data.frequencia) payload.frequency = data.frequencia;
            if (data.gtt_volume) payload.gtt_volume = data.gtt_volume;
            if (data.gtt_equipo) payload.gtt_equipo = data.gtt_equipo;
            if (data.gtt_time) payload.gtt_time = data.gtt_time;
            if (data.gtt_time_unit) payload.gtt_time_unit = data.gtt_time_unit;

            try { console.debug('[calculadora] enviando payload', payload); } catch(e) {}
            if (payload.gtt_volume) payload.volume_gtt = payload.gtt_volume;
            if (payload.gtt_time) payload.tempo_gtt = payload.gtt_time;
            if (payload.gtt_time_unit) payload.unidade_tempo_gtt = payload.gtt_time_unit;
            if (payload.gtt_equipo) payload.equipo_gtt = payload.gtt_equipo;
            if (payload.calc_type) payload.tipo_calc = payload.calc_type;

            const res = await fetch('/api/calcular', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload), credentials: 'same-origin' });
            if (res.status === 401) { window.location.href = '/entrar'; return; }
            const result = await res.json();
            const receivedAlerts = result.alertas || [];
            try { console.debug('[calculadora] alertas recebidos', receivedAlerts); } catch(e) {}
            renderAlertas(receivedAlerts);

            try {
                const html = alertsContainer ? String(alertsContainer.innerHTML || '').trim() : '';
                if (html.length > 0) {
                    if (alertsContainer) alertsContainer.classList.remove('oculto');
                    if (resultsDiv) resultsDiv.classList.remove('oculto');
                } else {
                    if (Array.isArray(receivedAlerts) && receivedAlerts.length > 0) {
                        if (alertsContainer) alertsContainer.classList.remove('oculto');
                        if (resultsDiv) resultsDiv.classList.remove('oculto');
                    }
                }
            } catch (e) { }

            if (res.ok) {
                try { console.debug('[calculadora] resposta /api/calcular', res.status, result); } catch(e) {}
                if (data.calc_type === 'dose') {
                    const el = document.getElementById('dosagem-final') || document.getElementById('dosagem_final');
                    if (el) {
                        el.innerText = result.calculated_dose || 'N/D';
                    }
                    if (dosageRow) dosageRow.classList.remove('oculto');
                } else {
                    const el = document.getElementById('resultado_gotejamento') || document.getElementById('resultado-gotejamento');
                    if (el) el.innerText = result.gtt_result || 'N/D';
                    if (gttRow) gttRow.classList.remove('oculto');
                }
                if (resultsDiv) resultsDiv.classList.remove('oculto');
            }
        } catch (e) { renderAlertas([{type:'error', message:'Erro de conexão.'}]); }
    });

    const montarSaudacao = () => {
        try {
            if (!saudacaoSpan || !mainContainerForData) return;
            const nome = mainContainerForData.dataset.profName || (sessionStorage.getItem('prof_name') || '');
            const profissao = mainContainerForData.dataset.profession || (sessionStorage.getItem('prof_profession') || '');
            if (!nome) return;
            const p = (profissao || '').toLowerCase();
            let prefix = '';
            if (p.startsWith('m')) prefix = 'Dr(a). ';
            else if (p.startsWith('e')) prefix = 'Enf. ';
            else if (p.startsWith('f')) prefix = 'Farm. ';
            else if (p.startsWith('n')) prefix = 'Nutri. ';
            else if (p.startsWith('fi')) prefix = 'Fisio. ';
            saudacaoSpan.innerText = `Olá, ${prefix}${nome}`;
        } catch (e) { }
    };

    const botaoCalcular = document.querySelector('#form-calculadora button[type="submit"]');
    if (botaoCalcular) botaoCalcular.addEventListener('click', montarSaudacao);

    const param = name => urlParams.get(name) || urlParams.get(name.replace(/_/g,'-')) || urlParams.get(name.replace(/-/g,'_'));
    const medicationName = param('medication') || param('medicamento');
    const prescribedDose = param('prescribed_dose') || param('prescribed-dose') || param('dose_prescrita') || param('dose-prescrita');
    const concentration = param('concentration') || param('concentracao') || param('concentracao_full');
    const gttVolume = param('gtt_volume') || param('gtt-volume') || param('volume-gtt');
    const gttTime = param('gtt_time') || param('gtt-time') || param('tempo-gtt') || param('tempo_gtt');
    const gttTimeUnit = param('gtt_time_unit') || param('gtt-time-unit') || param('unidade-tempo-gtt') || '';
    const gttEquipo = param('gtt_equipo') || param('gtt-equipo') || param('equipo-gtt') || param('equipo_gtt');

    const selectByIdValue = (id, value) => {
        if (!value) return;
        const el = document.getElementById(id);
        if (!el) return;
        for (let o of el.options) if (o.value === value) { o.selected = true; break; }
    };

    if (medicationName) selectByIdValue('medicamento', medicationName) || selectByIdValue('medication', medicationName);
    if (prescribedDose) {
        const el = document.getElementById('dose-prescrita') || document.getElementById('prescribed-dose') || document.getElementById('dose_prescrita');
        const unitSelect = document.getElementById('unidade_prescrita') || document.getElementById('prescribed-unit') || document.getElementById('unidade-prescrita');
        const m = String(prescribedDose).trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*(.*)$/);
        if (m) {
            if (el) el.value = m[1];
            const unit = m[2] ? m[2].trim() : '';
            if (unit && unitSelect) {
                let found = false;
                Array.from(unitSelect.options).forEach(o => { if (!found && o.value && o.value.indexOf(unit) === 0) { o.selected = true; found = true; } });
                if (!found) Array.from(unitSelect.options).forEach(o => { if (o.value === unit) { o.selected = true; found = true; } });
            }
        } else {
            if (el) el.value = prescribedDose;
        }
        try { aplicarUnidadeCanonica(); } catch(e) {}
        try { toggleFrequencyField(); } catch(e) {}
    }
    if (concentration) {
        const parts = concentration.split('/').map(s=>s.trim());
        if (parts.length === 2) {
            const m = parts[0].split(' ').filter(Boolean); const v = parts[1].split(' ').filter(Boolean);
            const massValEl = document.getElementById('concentracao-massa-valor') || document.getElementById('concentration-mass-value') || document.getElementById('concentracao_massa_valor');
            const massUnitEl = document.getElementById('concentracao-massa-unidade') || document.getElementById('concentration-mass-unit') || document.getElementById('concentracao_massa_unidade');
            const volValEl = document.getElementById('concentracao-volume-valor') || document.getElementById('concentration-volume-value') || document.getElementById('concentracao_volume_valor');
            const volUnitEl = document.getElementById('concentracao-volume-unidade') || document.getElementById('concentration-volume-unit') || document.getElementById('concentracao_volume_unidade');
            const trySelectOption = (selectEl, value) => { if (!selectEl || !value) return; value = String(value).trim(); for (let o of selectEl.options) { if (o.value === value || o.value.indexOf(value) === 0) { o.selected = true; break; } } };
            if (m.length >= 2) { if (massValEl) massValEl.value = m[0]; if (massUnitEl) { trySelectOption(massUnitEl, m[1]); massUnitEl.value = massUnitEl.value || m[1]; } }
            if (v.length >= 2) { if (volValEl) volValEl.value = v[0]; if (volUnitEl) { trySelectOption(volUnitEl, v[1]); volUnitEl.value = volUnitEl.value || v[1]; } }
        }
    }
    if (gttVolume) { const el = document.getElementById('volume-gtt') || document.getElementById('gtt-volume') || document.getElementById('volume_gtt'); if (el) el.value = gttVolume; }
    if (gttTime) {
        const el = document.getElementById('tempo-gtt') || document.getElementById('gtt-time') || document.getElementById('tempo_gtt');
        const m = String(gttTime).trim().match(/^([0-9]+(?:\.[0-9]+)?)\s*(.*)$/);
        if (m) {
            if (el) el.value = m[1];
            const unitFromTime = (m[2] || '').toLowerCase();
            if (unitFromTime) {
                const unitEl = document.getElementById('unidade-tempo-gtt') || document.getElementById('gtt-time-unit') || document.getElementById('unidade_tempo_gtt');
                if (unitEl) {
                    if (unitFromTime.includes('hour') || unitFromTime.includes('h')) unitEl.value = 'hours';
                    else unitEl.value = 'minutes';
                }
            }
        } else {
            if (el) el.value = gttTime;
        }
    }
    if (gttTimeUnit) {
        const el = document.getElementById('unidade-tempo-gtt') || document.getElementById('gtt-time-unit') || document.getElementById('unidade_tempo_gtt');
        if (el) {
            const u = String(gttTimeUnit).toLowerCase();
            if (u.includes('hour') || u === 'h' || u === 'hours') el.value = 'hours';
            else el.value = 'minutes';
        }
    }
    if (gttEquipo) { const el = document.getElementById('equipo-gtt') || document.getElementById('gtt-equipo') || document.getElementById('equipo_gtt'); if (el) el.value = gttEquipo; }

    try { aplicarUnidadeCanonica(); } catch(e) { }
    try { toggleForm(); } catch(e) { }
});
