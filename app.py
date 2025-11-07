from dbm import sqlite3
import logging
from flask import Flask, render_template, request, redirect, url_for, session, jsonify, make_response
import unicodedata
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, date
import db # Importa seu módulo db.py para acesso ao banco

app = Flask(__name__)
# Chave secreta ESSENCIAL para segurança da sessão
app.secret_key = 'supersecretkey'

# --- FUNÇÕES DE LÓGICA CLÍNICA E CÁLCULO ---

def calcular_gotejamento(volume, tempo_minutos, tipo_equipo):
    """
    Calcula gotejamento médio em gtt/min.

    Inputs:
    - volume: quantidade em ml
    - tempo_minutos: duração total da infusão em minutos
    - tipo_equipo: 'microgotas' ou outro (interpreta-se como macrogotas)

    Retorno:
    - float: gtt por minuto (pode ser fracionário)

    Observações:
    - Para microgotas assume 60 gtt/ml; para macrogotas 20 gtt/ml.
    - Se tempo for zero, retorna 0 (evita divisão por zero).
    """
    MACRO = 20
    MICRO = 60
    gtt_por_ml = MICRO if tipo_equipo == 'microgotas' else MACRO
    if tempo_minutos == 0:
        return 0
    return (volume * gtt_por_ml) / tempo_minutos


GTT_MIN_THRESHOLD = 5.0
GTT_MAX_THRESHOLD = 150.0

def verificar_alertas_clinicos(paciente, medicamento, dose_prescrita=None, unidade_prescrita=None, dose_calculada=None, gotejamento=None):
    """
    Verifica contraindicações e alertas de segurança para a prescrição.
    Retorna uma lista de strings com alertas.
    """
    alertas = []
    # Calcula idade em anos (pode ser fracionário)
    data_nascimento = datetime.strptime(paciente['data_nascimento'], '%Y-%m-%d').date()
    idade_anos = (date.today() - data_nascimento).days / 365.25

    # 1. Alerta de Idade
    if medicamento['idade_min'] > idade_anos or medicamento['idade_max'] < idade_anos:
        alertas.append(f"Uso fora da faixa etária recomendada ({medicamento['idade_min']}-{medicamento['idade_max']} anos).")

    # 2. Alerta de Alergias (Normaliza para busca simples)
    if medicamento['contra_alergias'] and paciente['alergias']:
        alergias_paciente = unicodedata.normalize('NFKD', paciente['alergias']).encode('ascii', 'ignore').decode('utf-8').lower()
        contra_alergia = unicodedata.normalize('NFKD', medicamento['contra_alergias']).encode('ascii', 'ignore').decode('utf-8').lower()
        if contra_alergia in alergias_paciente:
            alertas.append(f"Contraindicado por alergia: {medicamento['contra_alergias']}.")

    # 3. Alerta de Medicamentos em Uso
    if medicamento['contra_medicamentos'] and paciente['medicamentos_em_uso']:
        meds_paciente = unicodedata.normalize('NFKD', paciente['medicamentos_em_uso']).encode('ascii', 'ignore').decode('utf-8').lower()
        contra_med = unicodedata.normalize('NFKD', medicamento['contra_medicamentos']).encode('ascii', 'ignore').decode('utf-8').lower()
        if contra_med in meds_paciente:
            alertas.append(f"Interação medicamentosa: Contraindicado com {medicamento['contra_medicamentos']}.")

    # 4. Alerta de Função Renal
    if medicamento['contra_renal'] and paciente['funcao_renal'] and paciente['funcao_renal'] != 'Normal':
        # Níveis de risco simplificados
        risco_map = {'Normal': 0, 'Insuficiência leve': 1, 'Insuficiência moderada': 2, 'Insuficiência grave': 3}
        risco_paciente = risco_map.get(paciente['funcao_renal'], 0)
        risco_medicamento = risco_map.get(medicamento['contra_renal'], 0)

        if risco_paciente >= risco_medicamento and risco_medicamento > 0:
            alertas.append(f"Contraindicado por função renal: {paciente['funcao_renal']}.")

    # 5. Alerta de Função Hepática
    if medicamento['contra_hepatica'] and paciente['funcao_hepatica'] and paciente['funcao_hepatica'] != 'Normal':
        risco_map = {'Normal': 0, 'Insuficiência leve': 1, 'Insuficiência moderada': 2, 'Insuficiência grave': 3}
        risco_paciente = risco_map.get(paciente['funcao_hepatica'], 0)
        risco_medicamento = risco_map.get(medicamento['contra_hepatica'], 0)

        if risco_paciente >= risco_medicamento and risco_medicamento > 0:
            alertas.append(f"Contraindicado por função hepática: {paciente['funcao_hepatica']}.")

    # 6. Alerta de Limites de Dose (se a dose foi calculada)
    if dose_calculada is not None and unidade_prescrita is not None:
        try:
            dose_final = float(dose_calculada.split()[0])
            unidade = unidade_prescrita
            dose_min = medicamento['dose_min']
            dose_max = medicamento['dose_max']
            unidade_canon = medicamento['unidade_dose']

            # Verifica se é dose_por_peso (mg/kg/dia ou mg/kg/dose)
            if 'kg' in unidade_canon.lower() or 'kg' in unidade.lower():
                 # A dose calculada já deve estar em mg/kg/dia ou mg/kg/dose.
                if dose_final < dose_min:
                    alertas.append(f"Dosagem calculada abaixo do limite recomendado ({dose_min} {unidade_canon}).")
                elif dose_final > dose_max:
                    alertas.append(f"Dosagem calculada acima do limite recomendado ({dose_max} {unidade_canon}).")
            # Verifica se é dose fixa (mg/dia)
            elif 'dia' in unidade_canon.lower() or 'dia' in unidade.lower() and 'kg' not in unidade_canon.lower():
                # A dose final é a dose total prescrita.
                if dose_final < dose_min:
                    alertas.append(f"Dosagem prescrita abaixo do limite recomendado ({dose_min} {unidade_canon}).")
                elif dose_final > dose_max:
                    alertas.append(f"Dosagem prescrita acima do limite recomendado ({dose_max} {unidade_canon}).")

        except (ValueError, IndexError):
            pass # Ignora se o formato da dose_calculada estiver inválido.


    # 7. Alerta de Limites de Gotejamento (se o gotejamento foi calculado)
    if gotejamento is not None:
        try:
            gtt_final = float(gotejamento.split()[0])
            if gtt_final < GTT_MIN_THRESHOLD:
                alertas.append(f"Gotejamento muito lento: {gtt_final:.1f} gtt/min. Ajuste o tempo de infusão.")
            elif gtt_final > GTT_MAX_THRESHOLD:
                alertas.append(f"Gotejamento muito rápido: {gtt_final:.1f} gtt/min. Ajuste o tempo de infusão.")
        except (ValueError, IndexError):
            pass

    # 8. Alerta genérico de sucesso (apenas se não houver alertas graves)
    if not alertas:
        alertas.append("Cálculo realizado com sucesso e sem alertas de contraindicação.")

    return alertas


# --- FUNÇÕES AUXILIARES DE AUTENTICAÇÃO E RENDERIZAÇÃO ---

def login_required(f):
    from functools import wraps
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('logged_in'):
            return redirect(url_for('entrar'))
        return f(*args, **kwargs)
    return decorated_function

def get_profissional_logado(conn):
    if not session.get('logged_in'):
        return None
    user = conn.execute("SELECT * FROM profissionais WHERE id = ?", (session['user_id'],)).fetchone()
    return user

# --- ROTAS DE AUTENTICAÇÃO ---

@app.route('/entrar', methods=['GET', 'POST'])
def entrar():
    if session.get('logged_in'):
        return redirect(url_for('principal'))

    if request.method == 'POST':
        # Flask pode receber dados JSON ou form-data
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')

        if not email or not password:
            return jsonify({'success': False, 'message': 'Email e senha são obrigatórios.'}), 400

        conn = db.conectar_db()
        user = conn.execute("SELECT id, nome, senha, profissao FROM profissionais WHERE email = ?", (email,)).fetchone()
        conn.close()

        if user and check_password_hash(user['senha'], password):
            session['logged_in'] = True
            session['user_id'] = user['id']
            session['name'] = user['nome'].split()[0] # Usa só o primeiro nome
            session['profession'] = user['profissao']
            return jsonify({'success': True}), 200
        else:
            return jsonify({'success': False, 'message': 'Email e/ou senha incorretos.'}), 401

    return render_template('entrar.html')

@app.route('/sair')
def sair():
    session.clear()
    return redirect(url_for('entrar'))

@app.route('/registrar_profissional', methods=['GET', 'POST'])
def registrar_profissional():
    if request.method == 'POST':
        # Assumimos que o JS envia JSON
        data = request.get_json()
        name = data.get('name')
        email = data.get('email')
        profession = data.get('profession')
        password = data.get('password')

        if not name or not email or not profession or not password:
            return jsonify({'success': False, 'message': 'Todos os campos são obrigatórios.'}), 400

        # Criptografa a senha antes de salvar
        hashed_password = generate_password_hash(password)

        conn = db.conectar_db()
        try:
            conn.execute("INSERT INTO profissionais (nome, email, profissao, senha) VALUES (?, ?, ?, ?)",
                         (name, email, profession, hashed_password))
            conn.commit()

            # Automaticamente loga o usuário após o registro
            user = conn.execute("SELECT id, nome, profissao FROM profissionais WHERE email = ?", (email,)).fetchone()
            session['logged_in'] = True
            session['user_id'] = user['id']
            session['name'] = user['nome'].split()[0]
            session['profession'] = user['profissao']

            conn.close()
            return jsonify({'success': True}), 200

        except sqlite3.IntegrityError:
            conn.close()
            return jsonify({'success': False, 'message': 'Este email já está cadastrado.'}), 409
        except Exception as e:
            conn.close()
            logging.error(f"Erro ao registrar profissional: {e}")
            return jsonify({'success': False, 'message': 'Ocorreu um erro interno.'}), 500

    return render_template('registrar_profissional.html')

# --- ROTAS DE PACIENTES ---

@app.route('/principal')
@login_required
def principal():
    conn = db.conectar_db()
    profissional = get_profissional_logado(conn)
    medicamentos = conn.execute("SELECT nome FROM medicamentos ORDER BY nome").fetchall()
    conn.close()

    # Passa apenas o nome dos medicamentos
    nomes_medicamentos = [m['nome'] for m in medicamentos]

    # Renderiza a lista de pacientes (lista_pacientes.html fará uma chamada API para buscar a lista real)
    return render_template('lista_pacientes.html',
                           profissional=profissional,
                           medicamentos=nomes_medicamentos)

@app.route('/api/pacientes', methods=['GET'])
@login_required
def api_buscar_pacientes():
    query = request.args.get('q', '')
    user_id = session['user_id']
    conn = db.conectar_db()

    # Busca pacientes filtrando por profissional_id e pelo termo de busca no nome
    sql = "SELECT id, nome, data_nascimento, peso FROM pacientes WHERE profissional_id = ? AND nome LIKE ? ORDER BY nome"
    termo_busca = f'%{query}%'
    pacientes = conn.execute(sql, (user_id, termo_busca)).fetchall()
    conn.close()

    # Formata a data de nascimento e calcula a idade para o frontend
    pacientes_formatados = []
    for p in pacientes:
        data_nasc_obj = datetime.strptime(p['data_nascimento'], '%Y-%m-%d').date()
        idade = (date.today() - data_nasc_obj).days // 365
        pacientes_formatados.append({
            'id': p['id'],
            'nome': p['nome'],
            'data_nascimento_formatada': data_nasc_obj.strftime('%d/%m/%Y'),
            'idade': idade,
            'peso': f"{p['peso']} kg"
        })

    return jsonify(pacientes_formatados)


@app.route('/paciente', methods=['GET', 'POST', 'PUT'])
@login_required
def paciente():
    conn = db.conectar_db()
    profissional = get_profissional_logado(conn)
    medicamentos = conn.execute("SELECT nome FROM medicamentos ORDER BY nome").fetchall()
    nomes_medicamentos = [m['nome'] for m in medicamentos]

    paciente_info = None
    edit_id = request.args.get('edit_id')

    if edit_id:
        # Busca dados do paciente para edição (GET com edit_id)
        paciente_info = conn.execute("SELECT * FROM pacientes WHERE id = ? AND profissional_id = ?",
                                     (edit_id, session['user_id'])).fetchone()
        if not paciente_info:
            conn.close()
            return redirect(url_for('principal')) # Redireciona se não encontrar ou não for o dono

    if request.method == 'POST':
        # Criação de novo paciente
        try:
            data = request.form
            conn.execute("INSERT INTO pacientes (profissional_id, nome, data_nascimento, peso, alergias, medicamentos_em_uso, funcao_renal, funcao_hepatica) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                         (session['user_id'],
                          data['name'],
                          data['birthdate'],
                          float(data['weight']),
                          data['allergies'],
                          data['medications'],
                          data['renal_function'],
                          data['hepatic_function']))
            conn.commit()
            conn.close()
            return redirect(url_for('principal'))
        except Exception as e:
            conn.close()
            logging.error(f"Erro ao salvar paciente (POST): {e}")
            return "Erro ao salvar paciente", 500

    if request.method == 'PUT' and edit_id:
        # Atualização de paciente existente (requisição AJAX/JSON do frontend)
        try:
            data = request.get_json()
            if not paciente_info:
                conn.close()
                return jsonify({'success': False, 'message': 'Paciente não encontrado ou não autorizado.'}), 404

            conn.execute("""
                UPDATE pacientes SET nome = ?, data_nascimento = ?, peso = ?, alergias = ?,
                medicamentos_em_uso = ?, funcao_renal = ?, funcao_hepatica = ?
                WHERE id = ? AND profissional_id = ?
            """, (data['name'], data['birthdate'], float(data['weight']), data['allergies'], data['medications'],
                  data['renal_function'], data['hepatic_function'], edit_id, session['user_id']))
            conn.commit()
            conn.close()
            return jsonify({'success': True}), 200
        except Exception as e:
            conn.close()
            logging.error(f"Erro ao atualizar paciente (PUT): {e}")
            return jsonify({'success': False, 'message': 'Erro ao atualizar paciente.'}), 500

    conn.close()
    return render_template('registrar_paciente.html', paciente=paciente_info)


@app.route('/api/pacientes/<int:paciente_id>/delete', methods=['POST'])
@login_required
def api_deletar_paciente(paciente_id):
    """Deleta um paciente e seus registros de histórico se pertencerem ao usuário logado."""
    if not session.get('logged_in'):
        return jsonify({'error': 'Não autorizado'}), 401

    conn = db.conectar_db()
    try:
        # Verifica se o paciente pertence ao profissional logado
        result = conn.execute("SELECT id FROM pacientes WHERE id = ? AND profissional_id = ?",
                              (paciente_id, session['user_id'])).fetchone()
        if not result:
            conn.close()
            return jsonify({'error': 'Paciente não encontrado ou não autorizado.'}), 404

        # Deleta o paciente (o CASCADE deleta os históricos)
        conn.execute("DELETE FROM pacientes WHERE id = ?", (paciente_id,))
        conn.commit()
        conn.close()
        return jsonify({'success': True}), 200
    except Exception as e:
        conn.close()
        logging.error(f"Erro ao deletar paciente: {e}")
        return jsonify({'error': 'Erro ao deletar paciente.'}), 500

# --- ROTAS DE CÁLCULO E ALERTA ---

@app.route('/calculadora')
@login_required
def calculadora():
    conn = db.conectar_db()
    medicamentos = conn.execute("SELECT id, nome, dose_min, dose_max, unidade_dose FROM medicamentos ORDER BY nome").fetchall()
    pacientes = conn.execute("SELECT id, nome FROM pacientes WHERE profissional_id = ? ORDER BY nome", (session['user_id'],)).fetchall()
    conn.close()

    return render_template('calculadora.html', medicamentos=medicamentos, pacientes=pacientes)


@app.route('/api/medicamentos', methods=['GET'])
@login_required
def api_medicamentos():
    conn = db.conectar_db()
    medicamentos = conn.execute("SELECT * FROM medicamentos ORDER BY nome").fetchall()
    conn.close()
    # Converte os resultados do Row para um formato JSON serializável
    return jsonify([dict(m) for m in medicamentos])


@app.route('/api/pacientes/<int:paciente_id>', methods=['GET'])
@login_required
def api_paciente_detalhes(paciente_id):
    conn = db.conectar_db()
    paciente = conn.execute("SELECT * FROM pacientes WHERE id = ? AND profissional_id = ?",
                            (paciente_id, session['user_id'])).fetchone()
    conn.close()

    if paciente:
        return jsonify(dict(paciente))
    return jsonify({'error': 'Paciente não encontrado ou não autorizado.'}), 404


@app.route('/api/calcular', methods=['POST'])
@login_required
def api_calcular():
    data = request.get_json()
    paciente_id = data.get('paciente_id')
    medicamento_id = data.get('medicamento_id')
    modo_calculo = data.get('modo_calculo')

    conn = db.conectar_db()
    paciente = conn.execute("SELECT * FROM pacientes WHERE id = ? AND profissional_id = ?",
                            (paciente_id, session['user_id'])).fetchone()
    medicamento = conn.execute("SELECT * FROM medicamentos WHERE id = ?", (medicamento_id,)).fetchone()

    if not paciente or not medicamento:
        conn.close()
        return jsonify({'error': 'Paciente ou Medicamento não encontrado/autorizado.'}), 404

    dose_prescrita = None
    dose_calculada = None
    gtt_result = None
    alerta_volume_final = None

    try:
        if modo_calculo == 'dose':
            # Cálculo de Dosagem/Volume
            peso = paciente['peso']
            dose_prescrita = data.get('dose_prescrita', 0)
            unidade_prescrita = data.get('unidade_prescrita', '')
            doses_por_dia = int(data.get('doses_por_dia', 1))

            dose_unitaria_mg = 0.0
            dose_final_texto = "N/D"

            # 1. Converter a dose prescrita para dose total por dia ou dose unitária (mg ou mg/kg)
            if 'kg' in unidade_prescrita.lower():
                # É dose por peso (ex: mg/kg/dia ou mg/kg/dose)
                dose_mg_por_kg = float(dose_prescrita)
                dose_mg_por_dia = dose_mg_por_kg * peso
                dose_unitaria_mg = dose_mg_por_dia / doses_por_dia
                dose_final_texto = f"{dose_mg_por_kg:.2f} {unidade_prescrita}"
                dose_calculada = dose_final_texto # Mantém a dose/peso para o alerta de limite

            elif 'dia' in unidade_prescrita.lower() or 'dose' in unidade_prescrita.lower():
                # É dose total (ex: mg/dia ou mg/dose)
                dose_unitaria_mg = float(dose_prescrita) if 'dose' in unidade_prescrita.lower() else float(dose_prescrita) / doses_por_dia
                dose_final_texto = f"{dose_unitaria_mg:.2f} mg/dose"
                dose_calculada = f"{float(dose_prescrita):.2f} {unidade_prescrita}" # Mantém a dose/dia para o alerta de limite

            # 2. Calcular o volume
            concentracao_mg = float(data.get('concentracao_mg', 0))
            concentracao_ml = float(data.get('concentracao_ml', 0))

            volume_calculado = 0.0
            if concentracao_mg > 0 and concentracao_ml > 0:
                # Volume (ml) = (Dose unitária em mg * Volume da concentração em ml) / Concentração em mg
                volume_calculado = (dose_unitaria_mg * concentracao_ml) / concentracao_mg

            volume_texto = f"{volume_calculado:.2f} ml"

            # 3. Alertas de volume (Ex: volume < 0.1 ml deve ser evitado)
            if volume_calculado > 0 and volume_calculado < 0.1:
                alerta_volume_final = "Volume final muito pequeno. Risco de erro de dosagem, considere uma concentração diferente."
            elif volume_calculado > 50:
                alerta_volume_final = "Volume final grande. Certifique-se de que é adequado para a via de administração."


            # Resultado para o frontend
            dose_calculada = dose_final_texto
            gtt_result = volume_texto # volume é o resultado nesse modo


        elif modo_calculo == 'gotejamento':
            # Cálculo de Gotejamento
            volume_total = float(data.get('volume_gtt', 0))
            tempo = float(data.get('tempo_gtt', 0))
            unidade_tempo = data.get('unidade_tempo_gtt')
            tipo_equipo = data.get('tipo_equipo')

            # Converter tempo para minutos
            tempo_minutos = tempo
            if unidade_tempo == 'hours':
                tempo_minutos = tempo * 60

            # Calcular gotejamento
            gtt_calculado = calcular_gotejamento(volume_total, tempo_minutos, tipo_equipo)
            gtt_result = f"{gtt_calculado:.1f} gtt/min"

            # Resultado para o frontend
            dose_calculada = None # Não calcula dose neste modo


        # --- Verificação de Alertas Clínicos (Comum aos dois modos) ---
        alerta_dose_prescrita = data.get('dose_prescrita', None)
        alerta_unidade_prescrita = data.get('unidade_prescrita', None)

        alertas = verificar_alertas_clinicos(paciente, medicamento,
                                             alerta_dose_prescrita, alerta_unidade_prescrita,
                                             dose_calculada, gtt_result)
        if alerta_volume_final:
            alertas.insert(0, alerta_volume_final) # Adiciona alerta de volume no início


        # --- Salvar no Histórico ---
        try:
            conn.execute("INSERT INTO historicos (profissional_id, paciente_id, medicamento_nome, dose_prescrita, concentracao, volume_calculado, gotejamento_calculado, alertas, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                         (session['user_id'],
                          paciente['id'],
                          medicamento['nome'],
                          data.get('dose_prescrita_completa', 'N/D'),
                          data.get('concentracao_completa', 'N/D'),
                          volume_texto if modo_calculo == 'dose' else 'N/D',
                          gtt_result if modo_calculo == 'gotejamento' else 'N/D',
                          '|'.join(alertas), # Salva alertas separados por pipe
                          datetime.now().isoformat()))
            conn.commit()
        except Exception as e:
            logging.error(f"Erro ao salvar histórico: {e}")
            # Não interrompe o cálculo se o histórico falhar


    except Exception as e:
        conn.close()
        logging.error(f"Erro geral no cálculo: {e}")
        alertas = ["Ocorreu um erro no processamento do cálculo. Verifique os valores de entrada."]
        try:
            conn.close()
        except Exception:
            pass
        return jsonify({'calculated_dose': 'N/D', 'gtt_result': 'N/D', 'alertas': alertas}), 500

    try:
        conn.close()
    except Exception:
        pass
    return jsonify({'calculated_dose': dose_calculada, 'gtt_result': gtt_result, 'alertas': alertas})


# --- ROTAS DE HISTÓRICO ---

@app.route('/historico_paciente/<int:paciente_id>')
@login_required
def historico_paciente(paciente_id):
    conn = db.conectar_db()
    # Verifica se o paciente pertence ao profissional logado
    paciente = conn.execute("SELECT id, nome FROM pacientes WHERE id = ? AND profissional_id = ?",
                            (paciente_id, session['user_id'])).fetchone()

    if not paciente:
        conn.close()
        return redirect(url_for('principal'))

    # Esta rota apenas renderiza a página. O JS faz a chamada API para buscar os dados.
    conn.close()
    return render_template('historico_paciente.html', paciente=paciente)


@app.route('/api/historicos/<int:paciente_id>', methods=['GET'])
@login_required
def api_buscar_historicos(paciente_id):
    """Retorna a lista de históricos de cálculo de um paciente específico."""
    conn = db.conectar_db()
    # 1. Verifica se o paciente pertence ao profissional logado
    paciente = conn.execute("SELECT id FROM pacientes WHERE id = ? AND profissional_id = ?",
                            (paciente_id, session['user_id'])).fetchone()

    if not paciente:
        conn.close()
        return jsonify({'error': 'Paciente não encontrado ou não autorizado.'}), 404

    # 2. Busca os históricos
    historicos = conn.execute("SELECT * FROM historicos WHERE paciente_id = ? ORDER BY timestamp DESC",
                              (paciente_id,)).fetchall()
    conn.close()

    historicos_formatados = []
    for h in historicos:
        alertas = [a for a in h['alertas'].split('|') if a] # Divide e remove vazios
        timestamp_obj = datetime.fromisoformat(h['timestamp'])
        historicos_formatados.append({
            'id': h['id'],
            'medicamento_nome': h['medicamento_nome'],
            'dose_prescrita': h['dose_prescrita'],
            'concentracao': h['concentracao'],
            'volume_calculado': h['volume_calculado'],
            'gotejamento_calculado': h['gotejamento_calculado'],
            'alertas': alertas,
            'timestamp_formatado': timestamp_obj.strftime('%d/%m/%Y às %H:%M')
        })

    return jsonify(historicos_formatados)


@app.route('/api/historicos/<int:historico_id>/delete', methods=['POST'])
@login_required
def api_deletar_historico(historico_id):
    """Deleta um registro de histórico (`historicos`) se pertencer ao usuário."""
    if not session.get('logged_in'):
        return jsonify({'error': 'Não autorizado'}), 401

    conn = db.conectar_db()
    row = conn.execute("SELECT paciente_id FROM historicos WHERE id = ?", (historico_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({'error': 'Registro não encontrado.'}), 404

    paciente_id = row['paciente_id']
    # Confirma que o paciente (e, portanto, o histórico) pertence ao profissional
    owner = conn.execute("SELECT id FROM pacientes WHERE id = ? AND profissional_id = ?", (paciente_id, session['user_id'])).fetchone()
    if not owner:
        conn.close()
        return jsonify({'error': 'Não autorizado para deletar este registro.'}), 403 # Proibido

    try:
        conn.execute("DELETE FROM historicos WHERE id = ?", (historico_id,))
        conn.commit()
        conn.close()
        return jsonify({'success': True}), 200
    except Exception as e:
        conn.close()
        logging.error(f"Erro ao deletar histórico: {e}")
        return jsonify({'error': 'Erro ao deletar registro.'}), 500


# --- EXECUÇÃO DO SERVIDOR ---

@app.route('/')
def home():
    if session.get('logged_in'):
        return redirect(url_for('principal'))
    return redirect(url_for('entrar'))

if __name__ == '__main__':
    # Esta linha garante que o banco seja inicializado se o app for rodado diretamente
    db.inicializar_db()
    app.run(debug=True)