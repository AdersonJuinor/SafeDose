# 💊 SafeDose: Calculadora e Validador de Dosagem Pediátrica

O SafeDose é uma ferramenta web desenvolvida com **Flask (Python)** e **SQLite** para auxiliar profissionais de saúde (médicos, enfermeiros e farmacêuticos) no cálculo e na validação de dosagens medicamentosas, com foco em segurança e prevenção de erros, especialmente na pediatria.

Ele combina cálculos de dosagem e gotejamento com verificações automáticas de contraindicações baseadas nas condições clínicas do paciente e nos limites terapêuticos de medicamentos.

## ✨ Recursos Principais

* **Autenticação Segura:** Registro e login para profissionais de saúde.
* **Gerenciamento de Pacientes:** Cadastro detalhado de pacientes (peso, idade, alergias, função renal/hepática).
* **Cálculo de Dosagem e Gotejamento:** Cálculos precisos de volume final e velocidade de infusão.
* **Sistema de Alertas:** Validação automática contra:
    * Limites terapêuticos (dose mínima e máxima).
    * Idade do paciente.
    * Alergias e interações medicamentosas.
    * Comprometimento da função renal e hepática.
* **Histórico Completo:** Armazena todos os cálculos realizados por paciente para auditoria e acompanhamento.

## ⚙️ Tecnologias Utilizadas

| Categoria | Tecnologia |
| :--- | :--- |
| **Backend** | Python 3.x, Flask |
| **Banco de Dados**| SQLite 3 |
| **Frontend** | HTML5, CSS3, JavaScript |

## 🚀 Como Rodar o Projeto Localmente

### Pré-requisitos

* Python 3.8+
* `pip` (gerenciador de pacotes do Python)

### 1. Clonar o Repositório

```bash
git clone [https://www.youtube.com/shorts/3mMG25WHLkU](https://www.youtube.com/shorts/3mMG25WHLkU)
cd SafeDose_Novo
```

### 2. Instalar as Dependências

```bash
pip install -r requirements.txt
```

### 3. Iniciar a Aplicação

```bash
python app.py
```
