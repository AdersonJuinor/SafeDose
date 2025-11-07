document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-paciente');
    const required = ['name', 'birthdate', 'weight'];

    required.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('input', () => {
            if (el.value.trim()) el.closest('.grupo-formulario').classList.remove('tem-erro');
        });
    });


    form.addEventListener('submit', (e) => {
        document.querySelectorAll('.grupo-formulario').forEach(g => g.classList.remove('tem-erro'));
        let valido = true;
        required.forEach(id => {
            const el = document.getElementById(id);
            if (!el.value.trim()) { el.closest('.grupo-formulario').classList.add('tem-erro'); valido = false; }
        });
        if (!valido) { e.preventDefault(); return; }


        const params = new URLSearchParams(window.location.search);
        const editIdLocal = params.get('edit_id');
        if (!editIdLocal) {

            e.preventDefault();
            const formData = new FormData(form);
            const payload = {};
            for (const [k, v] of formData.entries()) payload[k] = v;
            fetch('/paciente', { method: 'POST', body: formData, credentials: 'same-origin' })
                .then(res => {
                    if (res.redirected) {

                        window.location.href = res.url + (res.url.includes('?') ? '&' : '?') + '_ts=' + Date.now();
                        return;
                    }
                    if (res.ok) {
                        window.location.href = '/principal?_ts=' + Date.now();
                    } else {
                        alert('Erro ao cadastrar paciente.');
                    }
                }).catch(() => alert('Erro de conexão.'));
        }
    });


    const params = new URLSearchParams(window.location.search);
    const editId = params.get('edit_id');
    if (editId) {
        fetch(`/api/pacientes?q=${encodeURIComponent('')}`, { credentials: 'same-origin' })
            .then(r => r.json())
            .then(list => {
                const p = list.find(x => String(x.id) === String(editId));
                if (p) {
                    document.getElementById('name').value = p.nome || '';
                    document.getElementById('birthdate').value = p.data_nascimento || '';
                    document.getElementById('weight').value = p.peso || '';
                    document.getElementById('allergies').value = p.alergias || '';
                    document.getElementById('medications').value = p.medicamentos || '';
                    document.getElementById('renal_function').value = p.funcao_renal || 'Normal';
                    document.getElementById('hepatic_function').value = p.funcao_hepatica || 'Normal';


                    try {
                        const tituloCartao = document.querySelector('.cartao-titulo');
                        if (tituloCartao) {
                            tituloCartao.textContent = 'Editar Paciente';
                        }
                        if (document && document.title) {
                            document.title = 'Editar Paciente - SafeDose';
                        }
                        const submitBtn = form.querySelector('button[type="submit"]');
                        if (submitBtn) submitBtn.textContent = 'Salvar Alterações';
                    } catch (e) { }


                    const doEditSubmit = async (ev) => {
                        if (ev && ev.preventDefault) ev.preventDefault();

                        let validoEdit = true;
                        required.forEach(id => {
                            const el = document.getElementById(id);
                            if (!el || !String(el.value || '').trim()) { if (el) el.closest('.grupo-formulario').classList.add('tem-erro'); validoEdit = false; }
                        });
                        if (!validoEdit) { alert('Preencha os campos obrigatórios.'); return; }

                        const payload = {
                            id: editId,
                            name: document.getElementById('name').value,
                            birthdate: document.getElementById('birthdate').value,
                            weight: document.getElementById('weight').value,
                            allergies: document.getElementById('allergies').value,
                            medications: document.getElementById('medications').value,
                            renal_function: document.getElementById('renal_function').value,
                            hepatic_function: document.getElementById('hepatic_function').value
                        };
                        const res = await fetch('/paciente', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), credentials: 'same-origin' });
                        if (res.ok) window.location.href = '/principal';
                        else alert('Erro ao atualizar paciente.');
                    };


                    form.addEventListener('submit', doEditSubmit, { once: true });
                    form.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {

                            const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
                            if (tag === 'input' || tag === 'select' || tag === 'textarea') {
                                e.preventDefault();
                                doEditSubmit();
                            }
                        }
                    });
                }
            });
    }
});
