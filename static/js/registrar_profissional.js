document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-prof');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        document.querySelectorAll('.grupo-formulario').forEach(g => g.classList.remove('tem-erro'));
        const name = document.getElementById('name').value.trim();
        const email = document.getElementById('email').value.trim();
        const profession = document.getElementById('profession').value.trim();
        const password = document.getElementById('password').value;
        let valid = true;
        if (!name) { document.getElementById('name').closest('.grupo-formulario').classList.add('tem-erro'); valid = false; }
        if (!email) { document.getElementById('email').closest('.grupo-formulario').classList.add('tem-erro'); valid = false; }
        if (!profession) { document.getElementById('profession').closest('.grupo-formulario').classList.add('tem-erro'); valid = false; }
        if (!valid) return;

        const payload = { name, email, profession, password };
        try {
            const res = await fetch('/registrar_profissional', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), credentials: 'same-origin' });
            const result = await res.json();
            if (result.success) window.location.href = '/principal';
            else {
                const err = document.getElementById('email').closest('.grupo-formulario').querySelector('.mensagem-erro');
                err.textContent = result.message || 'Erro'; if (err) err.classList.add('visivel');
                document.getElementById('email').closest('.grupo-formulario').classList.add('tem-erro');
            }
        } catch (e) {
            alert('Erro de conexão.');
        }
    });

    try {
        const btnReset = form.querySelector('button[type="reset"]');
        if (btnReset) {
            btnReset.addEventListener('click', (ev) => {

                const isEditing = !!form.getAttribute('data-editing');
                if (isEditing) {
                    ev.preventDefault();

                    ['name', 'email', 'profession', 'password'].forEach(id => {
                        const el = document.getElementById(id);
                        if (!el) return;
                        if (el.tagName === 'SELECT') el.selectedIndex = 0;
                        else el.value = '';
                    });

                    form.querySelectorAll('.grupo-formulario').forEach(g => g.classList.remove('tem-erro'));
                    form.querySelectorAll('.mensagem-erro').forEach(m => m.classList.remove('visivel'));
                    const first = document.getElementById('name');
                    if (first) first.focus();
                } else {

                    setTimeout(() => {
                        form.querySelectorAll('.grupo-formulario').forEach(g => g.classList.remove('tem-erro'));
                        form.querySelectorAll('.mensagem-erro').forEach(m => m.classList.remove('visivel'));
                        const first = document.getElementById('name');
                        if (first) first.focus();
                    }, 10);
                }
            });
        }
    } catch (e) { /* ignore */ }
});
