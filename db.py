import sqlite3
import os

ARQUIVO_BANCO = 'database.db'


"""Módulo de utilitários para acesso e inicialização do banco SQLite.

Contém funções para conectar ao arquivo de banco definido por
`ARQUIVO_BANCO`, criar as tabelas necessárias e popular a tabela
`medicamentos` com exemplos iniciais.

Notas:
- As conexões usam `sqlite3.Row` como _row_factory_ para permitir acesso
    por nome das colunas (ex.: row['nome']).
- Essas funções são seguras para uso em scripts de inicialização e testes
    locais; não implementam pooling nem configurações avançadas de
    concorrência/PRAGMA.
"""


def conectar_db():
    """Cria e retorna uma conexão com o banco SQLite configurada.

    A conexão terá `row_factory` configurado como `sqlite3.Row`, o que
    permite acessar colunas por nome (por exemplo: `row['id']`).

    Retorno:
        sqlite3.Connection: objeto de conexão pronto para uso.

    Observações:
        - Não fecha a conexão; o chamador deve fechar quando apropriado.
        - Para utilizar em múltiplas threads/processos, adapte a política de
          abertura de conexões conforme necessário.
    """
    conn = sqlite3.connect(ARQUIVO_BANCO)
    conn.row_factory = sqlite3.Row
    return conn

def inicializar_db():
    """Cria as tabelas necessárias (profissionais, pacientes, medicamentos, historicos) e popula a tabela de medicamentos com exemplos, se ainda não existirem.

    A execução deste script diretamente no terminal (`python db.py`)
    garante que o arquivo de banco seja criado/atualizado com a estrutura.
    """
    conn = None
    try:
        conn = conectar_db()
        cursor = conn.cursor()

        # 1. Tabela Profissionais (Usuários)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS profissionais (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                profissao TEXT NOT NULL,
                senha TEXT NOT NULL
            );
        """)

        # 2. Tabela Pacientes
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS pacientes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                profissional_id INTEGER NOT NULL,
                nome TEXT NOT NULL,
                data_nascimento TEXT NOT NULL,
                peso REAL NOT NULL,
                alergias TEXT,
                medicamentos_em_uso TEXT,
                funcao_renal TEXT NOT NULL,
                funcao_hepatica TEXT NOT NULL,
                FOREIGN KEY (profissional_id) REFERENCES profissionais(id) ON DELETE CASCADE
            );
        """)

        # 3. Tabela Medicamentos (Regras)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS medicamentos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT UNIQUE NOT NULL,
                dose_min REAL,
                dose_max REAL,
                unidade_dose TEXT,
                idade_min INTEGER,
                idade_max INTEGER,
                contra_alergias TEXT,
                contra_medicamentos TEXT,
                contra_renal TEXT,
                contra_hepatica TEXT
            );
        """)

        # 4. Tabela Historico de Cálculos
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS historicos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                profissional_id INTEGER NOT NULL,
                paciente_id INTEGER NOT NULL,
                medicamento_nome TEXT NOT NULL,
                dose_prescrita TEXT,
                concentracao TEXT,
                volume_calculado TEXT,
                gotejamento_calculado TEXT,
                alertas TEXT,
                timestamp TEXT NOT NULL,
                FOREIGN KEY (profissional_id) REFERENCES profissionais(id) ON DELETE CASCADE,
                FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE CASCADE
            );
        """)


        # 5. População inicial de medicamentos (Insere apenas se o DB estiver vazio)
        medicamentos = [
            # nome, dose_min, dose_max, unidade_dose, idade_min, idade_max, contra_alergias, contra_medicamentos, contra_renal, contra_hepatica
            ('Amoxicilina', 25.0, 50.0, 'mg/kg/dia', 0, 99, 'Penicilina', '', '', ''),
            ('Dipirona', 15.0, 25.0, 'mg/kg/dose', 0, 99, 'Pirazolonas', 'Ciclosporina', 'Insuficiência grave', 'Insuficiência moderada'),
            ('Sinvastatina', 10.0, 40.0, 'mg/dia', 10, 99, '', 'Inibidores de CYP3A4', '', 'Insuficiência moderada'),
            ('Captopril', 0.5, 2.0, 'mg/kg/dia', 0, 99, 'IECA', 'Diuréticos poupadores de potássio', 'Insuficiência grave', ''),
            ('Ranitidina', 2.0, 4.0, 'mg/kg/dia', 0, 99, '', '', 'Insuficiência moderada', ''),
            ('Propranolol', 0.5, 1.0, 'mg/kg/dia', 0, 99, 'Beta-bloqueadores', '', '', ''),
            ('Hidralazina', 0.75, 7.5, 'mg/kg/dia', 0, 99, '', '', 'Insuficiência grave', ''),
            ('Ciprofloxacino', 10.0, 20.0, 'mg/kg/dia', 1, 99, 'Fluoroquinolonas', 'Teofilina', 'Insuficiência moderada', ''),
            ('Codeína', 0.5, 1.0, 'mg/kg/dose', 12, 99, 'Opióides', 'Álcool', 'Insuficiência grave', ''),
            ('Metronidazol', 15.0, 30.0, 'mg/kg/dia', 0, 99, '', 'Álcool', 'Insuficiência moderada', ''),
            ('Digoxina', 0.01, 0.02, 'mg/kg/dia', 0, 99, '', '', 'Insuficiência moderada', ''),
            ('Enalapril', 0.08, 0.6, 'mg/kg/dia', 0, 99, 'IECA', 'Diuréticos poupadores de potássio', 'Insuficiência grave', '')
        ]

        # Insere apenas se não existir (usa try/except para IntegrityError)
        for med in medicamentos:
            try:
                cursor.execute("""
                    INSERT INTO medicamentos (nome, dose_min, dose_max, unidade_dose, idade_min, idade_max,
                    contra_alergias, contra_medicamentos, contra_renal, contra_hepatica)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, med)
            except sqlite3.IntegrityError:
                pass # Medicamento já existe
        conn.commit()

    finally:
        if conn:
            conn.close()

if __name__ == '__main__':
    # Roda a inicialização quando o arquivo é executado diretamente
    inicializar_db()