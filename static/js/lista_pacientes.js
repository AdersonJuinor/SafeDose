document.addEventListener('DOMContentLoaded', () => {
    const lista_pacientes = document.getElementById('lista_pacientes');
    const barra_busca = document.getElementById('barra_busca');
    const modal_confirmacao_exclusao = document.getElementById('modal-confirmacao-exclusao') || document.getElementById('modal_confirmacao_exclusao');
    const botao_confirmar_deletar = document.getElementById('botao_confirmar_deletar');
    const botao_cancelar_deletar = document.getElementById('botao_cancelar_deletar');
    let paciente_id_para_deletar = null;
    let _currentFetchController = null;
    let _searchTimeout = null;

    async function buscar_pacientes(query = '') {
        if (!lista_pacientes) return;
        try {

            if (_currentFetchController) {
                try { _currentFetchController.abort(); } catch (e) { }
            }
            _currentFetchController = new AbortController();

            const ts = Date.now();
            const url = `/api/pacientes?q=${encodeURIComponent(query)}&_ts=${ts}`;
            const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', signal: _currentFetchController.signal });
            if (!res.ok) {
                if (res.status === 401) {
                    lista_pacientes.innerHTML = '<p class="sem-resultados">Não autorizado. Faça login novamente.</p>';
                    return;
                }
                lista_pacientes.innerHTML = '<p class="sem-resultados">Erro ao buscar pacientes.</p>';
                return;
            }
            const pacientes = await res.json();
            renderizar_pacientes_simples(pacientes);
        } catch (e) {

            if (e && e.name === 'AbortError') return;
            console.error('Erro ao buscar pacientes:', e);
            lista_pacientes.innerHTML = '<p class="sem-resultados">Erro de conexão.</p>';
        }
    }

    function renderizar_pacientes_simples(pacientes) {
        if (!lista_pacientes) return;
        lista_pacientes.innerHTML = '';
        if (!Array.isArray(pacientes) || pacientes.length === 0) {
            lista_pacientes.innerHTML = '<p class="sem-resultados">Nenhum(a) paciente encontrado(a).</p>';
            return;
        }

        const fragment = document.createDocumentFragment();
        pacientes.forEach(p => {
            const card = document.createElement('div');
            card.className = 'cartao-paciente';

            const nome = p.nome || 'Sem nome';
            const idade = (p.idade !== undefined && p.idade !== null) ? p.idade : (p.age !== undefined ? p.age : 'N/D');

            let ageStr = 'N/D';
            if (idade === 'N/D' || idade === null || idade === undefined || String(idade).trim() === '') {
                ageStr = 'N/D';
            } else {
                const idadeNum = Number(idade);
                if (!isNaN(idadeNum)) {
                    ageStr = (idadeNum === 0 || idadeNum === 1) ? `${idadeNum} ano` : `${idadeNum} anos`;
                } else {
                    ageStr = String(idade);
                }
            }
            const peso = p.peso || 'N/D';
            const alergias = (p.alergias === null || p.alergias === undefined || String(p.alergias).trim() === '') ? 'Nenhuma' : p.alergias;
            const medicamentos = (p.medicamentos === null || p.medicamentos === undefined || String(p.medicamentos).trim() === '') ? 'Nenhum' : p.medicamentos;
            const funcao_renal = (p.funcao_renal === null || p.funcao_renal === undefined || String(p.funcao_renal).trim() === '') ? 'N/D' : p.funcao_renal;
            const funcao_hepatica = (p.funcao_hepatica === null || p.funcao_hepatica === undefined || String(p.funcao_hepatica).trim() === '') ? 'N/D' : p.funcao_hepatica;

            card.innerHTML = `
                <div class="info-paciente">
                    <h3>${escapeHtml(nome)}</h3>
                    <p><strong>Idade:</strong> ${escapeHtml(ageStr)}</p>
                    <p><strong>Peso:</strong> ${escapeHtml(String(peso))} kg</p>
                    <p><strong>Alergias:</strong> ${escapeHtml(alergias)}</p>
                    <p><strong>Medicamentos em Uso:</strong> ${escapeHtml(medicamentos)}</p>
                    <p><strong>Função renal:</strong> ${escapeHtml(funcao_renal)}</p>
                    <p><strong>Função hepática:</strong> ${escapeHtml(funcao_hepatica)}</p>
                </div>
                <div class="acoes-cartao-paciente">
                    <div class="acoes-esquerda">
                        <a href="/calculadora/${p.id}" class="botao-acao"><i class="fas fa-calculator"></i><span>Calcular</span></a>
                        <a href="/paciente?edit_id=${p.id}" class="botao-acao"><i class="fas fa-edit"></i><span>Editar</span></a>
                    </div>
                    <div class="acoes-direita">
                        <a href="/historico/${p.id}" class="botao-acao"><i class="fas fa-history"></i><span>Histórico</span></a>
                        <button class="botao-acao botao-deletar" data-id="${p.id}"><i class="fas fa-trash-alt"></i><span>Deletar</span></button>
                    </div>
                </div>
            `;
            fragment.appendChild(card);
        });
        lista_pacientes.appendChild(fragment);

        lista_pacientes.querySelectorAll('.botao-deletar').forEach(btn => btn.addEventListener('click', (e) => {
            paciente_id_para_deletar = e.currentTarget.dataset.id;
            if (modal_confirmacao_exclusao) modal_confirmacao_exclusao.classList.add('visivel');
        }));
    }

    function escapeHtml(str) {
        return String(str).replace(/[&"'<>]/g, function (s) {
            return ({ '&': '&amp;', '"': '&quot;', "'": "&#39;", '<': '&lt;', '>': '&gt;' })[s];
        });
    }

    if (botao_confirmar_deletar) {
        botao_confirmar_deletar.addEventListener('click', async () => {
            if (!paciente_id_para_deletar) return;
            try {
                const res = await fetch(`/api/pacientes/${paciente_id_para_deletar}`, { method: 'DELETE', credentials: 'same-origin' });
                if (res.ok) { buscar_pacientes(barra_busca ? barra_busca.value : ''); }
                else alert('Não foi possível deletar o paciente.');
            } catch (e) { alert('Erro de conexão.'); }
            if (modal_confirmacao_exclusao) modal_confirmacao_exclusao.classList.remove('visivel');
            paciente_id_para_deletar = null;
        });
    }

    if (botao_cancelar_deletar) botao_cancelar_deletar.addEventListener('click', () => { if (modal_confirmacao_exclusao) modal_confirmacao_exclusao.classList.remove('visivel'); paciente_id_para_deletar = null; });
    if (modal_confirmacao_exclusao) modal_confirmacao_exclusao.addEventListener('click', (e) => { if (e.target === modal_confirmacao_exclusao) modal_confirmacao_exclusao.classList.remove('visivel'); });

    if (barra_busca) {
        barra_busca.addEventListener('input', (e) => {
            const v = e.target.value || '';
            if (_searchTimeout) clearTimeout(_searchTimeout);
            _searchTimeout = setTimeout(() => buscar_pacientes(v), 180);
        });

        try {
            const icon = document.querySelector('.input-with-icon .icon-search');
            if (icon) {
                icon.addEventListener('click', () => { barra_busca.focus(); });
            }
        } catch (e) { /* no-op */ }
    }

    try { window.buscar_pacientes = buscar_pacientes; window.__listaPacientes_ready = true; } catch (e) { }

    buscar_pacientes();

    try {
        const botaoAdicionar = document.getElementById('botao-adicionar-paciente');
        if (botaoAdicionar) {
            botaoAdicionar.addEventListener('click', function () {
                const href = this.dataset && this.dataset.href ? this.dataset.href : '/paciente';
                try { location.href = href; } catch (e) { window.location = href; }
            });
        }
    } catch (e) { console.error('erro ao ligar botao-adicionar-paciente', e); }


    try { setTimeout(function () { if (window.buscar_pacientes) { window.buscar_pacientes(); } }, 250); } catch (e) { console.error('fallback buscar_pacientes erro', e); }
});
