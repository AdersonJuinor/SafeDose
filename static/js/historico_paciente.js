document.addEventListener('DOMContentLoaded', () => {
    const barra_busca = document.getElementById('barra_busca');
    const lista_historico = document.getElementById('lista_historicos');

    const modal_confirmacao_exclusao = document.getElementById('modal-confirmacao-exclusao') || document.getElementById('modal_confirmacao_exclusao');
    const botao_confirmar_deletar = document.getElementById('botao_confirmar_deletar');
    const botao_cancelar_deletar = document.getElementById('botao_cancelar_deletar');
    let id_para_deletar = null;


    if (lista_historico) {
        lista_historico.addEventListener('click', (e) => {
            const btn = e.target.closest('.botao-deletar');
            if (!btn) return;
            id_para_deletar = btn.dataset.id;
            if (modal_confirmacao_exclusao) modal_confirmacao_exclusao.classList.add('visivel');
        });
    }

    if (botao_confirmar_deletar) {
        botao_confirmar_deletar.addEventListener('click', async () => {
            if (!id_para_deletar) return;
            try {
                const res = await fetch(`/api/historicos/${id_para_deletar}/delete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' });
                if (res.ok) {

                    await fetchAndRenderHistory();
                    if (modal_confirmacao_exclusao) modal_confirmacao_exclusao.classList.remove('visivel');
                } else {
                    const txt = await res.text();
                    alert('Não foi possível deletar: ' + txt);
                }
            } catch (e) { console.error(e); alert('Erro de conexão.'); }
        });
    }

    if (botao_cancelar_deletar) botao_cancelar_deletar.addEventListener('click', () => { id_para_deletar = null; if (modal_confirmacao_exclusao) modal_confirmacao_exclusao.classList.remove('visivel'); });


    let _histFetchController = null;
    let _histSearchTimeout = null;

    async function buscar_historicos_server(query = '') {
        if (!lista_historico) return;
        const pid = lista_historico.dataset.pacienteId;
        if (!pid) return;
        try {
            if (_histFetchController) {
                try { _histFetchController.abort(); } catch (e) { }
            }
            _histFetchController = new AbortController();
            const ts = Date.now();
            const url = `/api/historicos/${pid}?q=${encodeURIComponent(query)}&_ts=${ts}`;
            const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: _histFetchController.signal });
            if (!res.ok) {
                if (res.status === 401) {

                    lista_historico.innerHTML = '<p class="sem-resultados">Não autorizado. Faça login novamente.</p>';

                    return;
                }
                lista_historico.innerHTML = '<p class="sem-resultados">Erro ao buscar histórico.</p>';

                return;
            }
            const data = await res.json();
            renderHistoryEntries(data);
        } catch (e) {
            if (e && e.name === 'AbortError') return;
            console.error('Erro ao buscar históricos:', e);
            lista_historico.innerHTML = '<p class="sem-resultados">Erro de conexão.</p>';
            if (botaoRecalcular) botaoRecalcular.style.display = 'none';
        }
    }

    if (barra_busca) {
        barra_busca.addEventListener('input', (e) => {
            const v = e.target.value || '';
            if (_histSearchTimeout) clearTimeout(_histSearchTimeout);
            _histSearchTimeout = setTimeout(() => buscar_historicos_server(v), 180);
        });

        try {
            const icon = document.querySelector('.input-with-icon .icon-search');
            if (icon) icon.addEventListener('click', () => { barra_busca.focus(); });
        } catch (e) { /* ignore */ }
    }


    function renderHistoryEntries(entries) {
        if (!lista_historico) return;
        lista_historico.innerHTML = '';
        if (!entries || entries.length === 0) {

            const p = document.createElement('p');
            p.className = 'sem-resultados';
            p.textContent = 'Nenhum histórico encontrado.';
            lista_historico.appendChild(p);
            return;
        }

        entries.forEach(entry => {
            const article = document.createElement('article');
            article.className = 'cartao-historico';
            article.dataset.id = entry.id;

            const info = document.createElement('div');
            info.className = 'info-historico';
            let html = '';
            html += `<h3>${entry.nome_medicamento || ''}</h3>`;
            html += `<p><strong>Data:</strong> ${entry.formatted_timestamp || entry.timestamp || ''}</p>`;
            if (entry.dose_prescrita !== null && entry.dose_prescrita !== undefined && String(entry.dose_prescrita).trim() !== '') {
                html += `<p><strong>Tipo:</strong> Dosagem</p>`;
                html += `<p><strong>Dosagem Prescrita:</strong> ${entry.dose_prescrita}</p>`;
                html += `<p><strong>Concentração:</strong> ${entry.concentracao || 'Nenhuma'}</p>`;
                html += `<p><strong>Resultado:</strong> ${entry.dose_calculada || ''}</p>`;
            } else {
                html += `<p><strong>Tipo:</strong> Gotejamento</p>`;
                // mostrar unidade 'ml' se o volume for numérico e não contiver unidade
                let volDisplay = 'Nenhum';
                if (entry.gtt_volume) {
                    const volStr = String(entry.gtt_volume).trim();
                    const low = volStr.toLowerCase();
                    if (low.includes('ml') || low.includes('gtt') || low.includes('l')) volDisplay = volStr;
                    else volDisplay = volStr + ' ml';
                }
                html += `<p><strong>Volume:</strong> ${volDisplay}</p>`;
                html += `<p><strong>Tempo:</strong> ${entry.gtt_tempo || 'Nenhum'}</p>`;
                html += `<p><strong>Equipo:</strong> ${entry.gtt_equipo || 'Nenhum'}</p>`;
                html += `<p><strong>Resultado:</strong> ${entry.dose_calculada || ''}</p>`;
            }

            html += `<div id="caixa-alertas-historico" class="caixa-alertas"><h4>Alertas:</h4>`;

            let alertsHtml = '';
            let shownAny = false;
            if (entry.recomputed_alertas && entry.recomputed_alertas.length > 0) {

                entry.recomputed_alertas.forEach(a => {
                    const atype = a.type || '';
                    if (atype === 'success') return;
                    let cls = 'alerta-aviso';
                    if (atype === 'error' || atype === 'critical') cls = 'alerta-erro';
                    alertsHtml += `<p class="alerta-item ${cls}">${a.message || ''}</p>`;
                    shownAny = true;
                });
            } else if (entry.alertas && String(entry.alertas).trim() !== '') {
                entry.alertas.split(',').forEach(raw => {
                    const alert = raw.trim();
                    if (!alert) return;
                    let cls = 'alerta-aviso';
                    const low = alert.toLowerCase();

                    if (low.includes('sucesso') || low.includes('realizado com sucesso')) return;
                    if (low.includes('contraindicado') || low.includes('contra-indica')) cls = 'alerta-erro';
                    else if (low.includes('intera') || low.includes('não recomendado') || low.includes('idade')) cls = 'alerta-aviso';
                    alertsHtml += `<p class="alerta-item ${cls}">${alert}</p>`;
                    shownAny = true;
                });
            }
            if (!shownAny) alertsHtml += `<p class="alerta-item alerta-sucesso">Nenhum</p>`;
            html += alertsHtml;
            html += `</div>`;

            info.innerHTML = html;

            const acoes = document.createElement('div');
            acoes.className = 'acoes-cartao-paciente';


            const pacienteId = entry.paciente_id || entry.pacienteId || '';
            let editHref = '#';
            try {
                const med = entry.nome_medicamento || '';
                if (entry.dose_prescrita !== null && entry.dose_prescrita !== undefined && String(entry.dose_prescrita).trim() !== '') {

                    const pres = entry.dose_prescrita;
                    const conc = entry.concentracao || '';
                    editHref = `/calculadora/${pacienteId}?medication=${encodeURIComponent(med)}&prescribed_dose=${encodeURIComponent(pres)}&concentration=${encodeURIComponent(conc)}&calc_type=dose`;
                } else {

                    const vol = entry.gtt_volume || '';
                    const time = entry.gtt_tempo || '';
                    const equipo = entry.gtt_equipo || '';
                    editHref = `/calculadora/${pacienteId}?medication=${encodeURIComponent(med)}&calc_type=gtt&gtt_volume=${encodeURIComponent(vol)}&gtt_time=${encodeURIComponent(time)}&gtt_equipo=${encodeURIComponent(equipo)}`;
                }
            } catch (e) {
                console.error('Erro ao montar URL de edição', e);
            }

            const left = document.createElement('div');
            left.className = 'acoes-esquerda';
            const aEdit = document.createElement('a');
            aEdit.className = 'botao-acao';
            aEdit.href = editHref;
            aEdit.innerHTML = `<i class="fas fa-edit"></i><span>Editar</span>`;
            left.appendChild(aEdit);

            const right = document.createElement('div');
            right.className = 'acoes-direita';
            right.innerHTML = `<button class="botao-acao botao-deletar" data-id="${entry.id}"><i class="fas fa-trash-alt"></i><span>Deletar</span></button>`;

            acoes.appendChild(left);
            acoes.appendChild(right);

            article.appendChild(info);
            article.appendChild(acoes);
            lista_historico.appendChild(article);
        });
    }


    async function fetchAndRenderHistory() {
        if (!lista_historico) return;
        const pid = lista_historico.dataset.pacienteId;
        if (!pid) return;
        try {
            const res = await fetch(`/api/historicos/${pid}`, { cache: 'no-store', credentials: 'same-origin' });
            if (!res.ok) {
                console.error('Falha ao buscar histórico', res.status);
                return;
            }
            const data = await res.json();
            renderHistoryEntries(data);
        } catch (e) { console.error(e); }
    }


    fetchAndRenderHistory();


});
