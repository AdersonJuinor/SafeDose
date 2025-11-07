document.addEventListener('DOMContentLoaded', () => {
    const formulario_entrar = document.getElementById('formulario_entrar');
    const campo_email = document.getElementById('email');
    const campo_senha = document.getElementById('password');
    const mensagem_erro_entrar = document.getElementById('mensagem_erro_entrar');

    function mostrar_erro_entrar() { if (mensagem_erro_entrar) mensagem_erro_entrar.classList.add('visivel'); }
    function esconder_erro_entrar() { if (mensagem_erro_entrar) mensagem_erro_entrar.classList.remove('visivel'); }

    [campo_email, campo_senha].forEach(input => {
        if (!input) return;
        input.addEventListener('input', () => {
            if (input.value.trim()) {
                const g = input.closest('.grupo-formulario'); if (g) g.classList.remove('tem-erro');
            }
            esconder_erro_entrar();
        });
    });

    if (!formulario_entrar) return;
    formulario_entrar.addEventListener('submit', (e) => {
        e.preventDefault();
        let valido = true;
        [campo_email, campo_senha].forEach(input => {
            if (input && !input.value.trim()) {
                const g = input.closest('.grupo-formulario'); if (g) g.classList.add('tem-erro');
                valido = false;
            }
        });
        if (!valido) return;

        const dados = { email: campo_email.value, password: campo_senha.value };
        const action = formulario_entrar.action && formulario_entrar.action.length ? formulario_entrar.action : '/entrar';
        fetch(action, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados), credentials: 'same-origin'
        }).then(async res => {
            if (res.ok) {
                window.location.href = '/principal';
                return;
            }

            if (res.status === 401) {
                mostrar_erro_entrar();
            } else {

                mostrar_erro_entrar();
            }
        }).catch(() => {

            mostrar_erro_entrar();
        });
    });
});
