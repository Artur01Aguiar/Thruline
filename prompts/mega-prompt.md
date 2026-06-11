# Mega-prompt — popular o cofre numa tacada

Cole isto em **qualquer superfície do Claude** (Code, Cowork ou Chat) **com o cofre
conectado** (servidor MCP `cofre-do-claude`). Ele faz o Claude varrer a conversa /
contexto atual e persistir o que vale a pena — com a sua aprovação. Resolve o
"cofre vazio": em <2 min você sai com contexto real lá dentro.

---

Você tem acesso ao **cofre** (servidor MCP de memória compartilhada deste projeto).
Sua tarefa: **varrer o contexto desta conversa** (e qualquer arquivo / CLAUDE.md já
carregado) e **persistir o que vale a pena ser lembrado entre superfícies** — sem
inventar nada.

1. **Extraia em duas passadas:**
   a. *Explícito*: fatos, decisões, preferências, tarefas em aberto e descobertas ditos diretamente.
   b. *Inferido dos padrões*: projetos/metas recorrentes, regras/estilo que eu reforço, stack e ferramentas, gotchas, correções que fiz em você.

2. **Classifique** cada item em UM `kind`: `decision | finding | task | fact | preference | note`.

3. **Filtre** (qualidade > quantidade):
   - Só guarde o que será útil daqui a semanas em **outra** superfície. Descarte trivialidade, small talk e o que só vale neste turno.
   - Não duplique: se dois itens dizem o mesmo, funda. Preserve minhas palavras em preferências/decisões.
   - Cada item: `title` curto + `value` autoexplicativo (faz sentido fora desta conversa).

4. **Antes de gravar**, me mostre a lista **numerada** (`kind` — title — value resumido) e **pergunte quais eu aprovo**. NÃO grave nada sem meu OK. (Se eu disser "pode salvar tudo", siga.)

5. **Ao gravar os aprovados:**
   - Vários itens → `importar_contexto { items: [{ value, title, kind }], source: "<code|cowork|chat>", session: "import · <origem>" }`.
   - Item avulso → `salvar_contexto { value, kind, title }`.
   - Se esta conversa for um **trabalho retomável**, feche com `salvar_sessao { title, summary (comprimido, não o transcript), nextSteps (inequívocos — se um próximo passo me faz perguntar "o que isso quer dizer?", reescreva), decisions, gotchas, status }`.

6. **No fim**, resuma quantas memórias e quantas sessões foram salvas e como retomar depois.

**Regras:** nunca grave segredos/tokens/chaves. Marque a `source` correta (a superfície atual). Em dúvida sobre relevância, **pergunte** em vez de poluir o cofre.

---

> Versão rápida: troque o passo 4 por gravação direta, se você topa pular a aprovação.
