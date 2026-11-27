const express = require("express");
const router = express.Router();
const verificarToken = require("../middleware/firebaseAuth");
router.use(verificarToken);

const { pool } = require("../database/postgres");

// ======================================================
// CONFIGURAÃ‡Ã•ES
// ======================================================

router.get("/configuracoes", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT *
      FROM financeiro_configuracoes
      ORDER BY id
      LIMIT 1
    `);

    res.json(resultado.rows[0] || null);
  } catch (erro) {
    console.error("âŒ Erro ao buscar configuraÃ§Ãµes:", erro);

    res.status(500).json({
      erro: "Erro ao buscar configuraÃ§Ãµes financeiras.",
    });
  }
});

router.put("/configuracoes", async (req, res) => {
  try {
    const {
      percentual_capital_giro = 50,
      percentual_lucro_proprietario = 50,
      margem_padrao = null,
      tipo_formacao_preco = "MARKUP",
    } = req.body;

    const capitalGiro = Number(percentual_capital_giro);
    const lucroProprietario = Number(percentual_lucro_proprietario);

    if (
      !Number.isFinite(capitalGiro) ||
      !Number.isFinite(lucroProprietario) ||
      capitalGiro < 0 ||
      capitalGiro > 100 ||
      lucroProprietario < 0 ||
      lucroProprietario > 100
    ) {
      return res.status(400).json({
        erro: "Os percentuais devem ser números entre 0 e 100.",
      });
    }

    if (capitalGiro + lucroProprietario !== 100) {
      return res.status(400).json({
        erro: "Capital de Giro + Lucro do Proprietário deve totalizar 100%.",
      });
    }

    const resultado = await pool.query(
      `
      UPDATE financeiro_configuracoes
      SET
        percentual_capital_giro = $1,
        percentual_lucro_proprietario = $2,
        margem_padrao = $3,
        tipo_formacao_preco = $4,
        atualizado_em = CURRENT_TIMESTAMP
      WHERE id = (
        SELECT id
        FROM financeiro_configuracoes
        ORDER BY id
        LIMIT 1
      )
      RETURNING *
      `,
      [
        capitalGiro,
        lucroProprietario,
        margem_padrao,
        tipo_formacao_preco,
      ]
    );

    res.json(resultado.rows[0]);
  } catch (erro) {
    console.error("âŒ Erro ao atualizar configuraÃ§Ãµes:", erro);

    res.status(500).json({
      erro: "Erro ao atualizar configuraÃ§Ãµes financeiras.",
    });
  }
});

// ======================================================
// INSUMOS
// ======================================================

router.get("/insumos", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT *
      FROM financeiro_insumos
      ORDER BY nome ASC
    `);

    res.json(resultado.rows);
  } catch (erro) {
    console.error("âŒ Erro ao buscar insumos:", erro);

    res.status(500).json({
      erro: "Erro ao buscar insumos.",
    });
  }
});

router.post("/insumos", async (req, res) => {
  try {
    const {
      nome,
      unidade,
      custo_unitario = 0,
    } = req.body;

    if (typeof nome !== "string" || !nome.trim() ||
        typeof unidade !== "string" || !unidade.trim()) {
      return res.status(400).json({
        erro: "Nome e unidade sÃ£o obrigatÃ³rios.",
      });
    }

    const custoInformado = Number(custo_unitario);

    if (custo_unitario === null ||
        custo_unitario === "" ||
        !Number.isFinite(custoInformado) ||
        custoInformado < 0) {
      return res.status(400).json({
        erro: "O custo unitÃ¡rio deve ser um nÃºmero finito e nÃ£o negativo.",
      });
    }

    const resultado = await pool.query(
      `
      INSERT INTO financeiro_insumos (
        nome,
        unidade,
        custo_unitario
      )
      VALUES ($1, $2, $3)
      RETURNING *
      `,
      [
        nome,
        unidade,
        custoInformado,
      ]
    );

    res.status(201).json(resultado.rows[0]);
  } catch (erro) {
    console.error("âŒ Erro ao criar insumo:", erro);

    res.status(500).json({
      erro: "Erro ao criar insumo.",
    });
  }
});

router.put("/insumos/:id", async (req, res) => {
  try {
    const {
      nome,
      unidade,
      custo_unitario,
      ativo,
    } = req.body;

    const idInsumo = Number(req.params.id);

    if (!Number.isInteger(idInsumo) || idInsumo <= 0) {
      return res.status(400).json({
        erro: "ID de insumo invÃ¡lido.",
      });
    }

    if (nome !== undefined &&
        (typeof nome !== "string" || !nome.trim())) {
      return res.status(400).json({
        erro: "O nome nÃ£o pode ficar vazio.",
      });
    }

    if (unidade !== undefined &&
        (typeof unidade !== "string" || !unidade.trim())) {
      return res.status(400).json({
        erro: "A unidade nÃ£o pode ficar vazia.",
      });
    }

    let custoValidado = custo_unitario;

    if (custo_unitario !== undefined) {
      custoValidado = Number(custo_unitario);

      if (custo_unitario === null ||
          custo_unitario === "" ||
          !Number.isFinite(custoValidado) ||
          custoValidado < 0) {
        return res.status(400).json({
          erro: "O custo unitÃ¡rio deve ser um nÃºmero finito e nÃ£o negativo.",
        });
      }
    }

    if (ativo !== undefined && typeof ativo !== "boolean") {
      return res.status(400).json({
        erro: "O status ativo deve ser verdadeiro ou falso.",
      });
    }

    const resultado = await pool.query(
      `
      UPDATE financeiro_insumos
      SET
        nome = COALESCE($1, nome),
        unidade = COALESCE($2, unidade),
        custo_unitario = COALESCE($3, custo_unitario),
        ativo = COALESCE($4, ativo),
        atualizado_em = CURRENT_TIMESTAMP
      WHERE id = $5
      RETURNING *
      `,
      [
        nome,
        unidade,
        custoValidado,
        ativo,
        idInsumo,
      ]
    );

    if (!resultado.rows.length) {
      return res.status(404).json({
        erro: "Insumo nÃ£o encontrado.",
      });
    }

    res.json(resultado.rows[0]);
  } catch (erro) {
    console.error("âŒ Erro ao atualizar insumo:", erro);

    res.status(500).json({
      erro: "Erro ao atualizar insumo.",
    });
  }
});

// ======================================================
// CUSTOS OPERACIONAIS
// ======================================================

router.get("/custos-operacionais", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT *
      FROM financeiro_custos_operacionais
      ORDER BY categoria, nome
    `);

    res.json(resultado.rows);
  } catch (erro) {
    console.error(
      "âŒ Erro ao buscar custos operacionais:",
      erro
    );

    res.status(500).json({
      erro: "Erro ao buscar custos operacionais.",
    });
  }
});

router.post("/custos-operacionais", async (req, res) => {
  try {
    const {
      nome,
      categoria,
      unidade,
      custo_unitario = 0,
    } = req.body;

    const custoInformado = Number(custo_unitario);

    if (
      custo_unitario === null ||
      custo_unitario === "" ||
      !Number.isFinite(custoInformado) ||
      custoInformado < 0
    ) {
      return res.status(400).json({
        erro: "O custo unitário deve ser um número finito e não negativo.",
      });
    }

    if (!nome || !categoria || !unidade) {
      return res.status(400).json({
        erro:
          "Nome, categoria e unidade sÃ£o obrigatÃ³rios.",
      });
    }

    const resultado = await pool.query(
      `
      INSERT INTO financeiro_custos_operacionais (
        nome,
        categoria,
        unidade,
        custo_unitario
      )
      VALUES ($1, $2, $3, $4)
      RETURNING *
      `,
      [
        nome,
        categoria,
        unidade,
        custoInformado,
      ]
    );

    res.status(201).json(resultado.rows[0]);
  } catch (erro) {
    console.error(
      "âŒ Erro ao criar custo operacional:",
      erro
    );

    res.status(500).json({
      erro: "Erro ao criar custo operacional.",
    });
  }
});

// ======================================================
// COMPOSIÃ‡ÃƒO DO PRODUTO
// ======================================================

router.get(
  "/produtos/:produtoId/composicao",
  async (req, res) => {
    try {
      const produtoId = req.params.produtoId;

      const [produto, insumos, configuracao] =
        await Promise.all([
          pool.query(
            `
            SELECT
              id,
              nome,
              preco,
              preco_promocional
            FROM produtos
            WHERE id = $1
            `,
            [produtoId]
          ),

          pool.query(
            `
            SELECT
              fpi.id,
              fpi.produto_id,
              fpi.insumo_id,
              fpi.quantidade,
              fi.nome,
              fi.unidade,
              fi.custo_unitario
            FROM financeiro_produto_insumos fpi
            INNER JOIN financeiro_insumos fi
              ON fi.id = fpi.insumo_id
            WHERE fpi.produto_id = $1
            ORDER BY fi.nome
            `,
            [produtoId]
          ),

          pool.query(
            `
            SELECT *
            FROM financeiro_produto_configuracoes
            WHERE produto_id = $1
            `,
            [produtoId]
          ),
        ]);

      if (!produto.rows.length) {
        return res.status(404).json({
          erro: "Produto nÃ£o encontrado.",
        });
      }

      res.json({
        produto: produto.rows[0],
        insumos: insumos.rows,
        configuracao:
          configuracao.rows[0] || null,
      });
    } catch (erro) {
      console.error(
        "âŒ Erro ao buscar composiÃ§Ã£o:",
        erro
      );

      res.status(500).json({
        erro:
          "Erro ao buscar composiÃ§Ã£o financeira do produto.",
      });
    }
  }
);

// ======================================================
// ADICIONAR INSUMO AO PRODUTO
// ======================================================

router.post(
  "/produtos/:produtoId/insumos",
  async (req, res) => {
    try {
      const {
        insumo_id,
        quantidade,
      } = req.body;

      if (
        !insumo_id ||
        quantidade === undefined
      ) {
        return res.status(400).json({
          erro:
            "Insumo e quantidade sÃ£o obrigatÃ³rios.",
        });
      }

      const resultado = await pool.query(
        `
        INSERT INTO financeiro_produto_insumos (
          produto_id,
          insumo_id,
          quantidade
        )
        VALUES ($1, $2, $3)
        ON CONFLICT (produto_id, insumo_id)
        DO UPDATE SET
          quantidade = EXCLUDED.quantidade
        RETURNING *
        `,
        [
          req.params.produtoId,
          insumo_id,
          quantidade,
        ]
      );

      res.status(201).json(resultado.rows[0]);
    } catch (erro) {
      console.error(
        "âŒ Erro ao adicionar insumo ao produto:",
        erro
      );

      res.status(500).json({
        erro:
          "Erro ao adicionar insumo ao produto.",
      });
    }
  }
);

// ======================================================
// CONFIGURAÃ‡ÃƒO DE PRODUÃ‡ÃƒO
// ======================================================

router.put(
  "/produtos/:produtoId/configuracao",
  async (req, res) => {
    try {
      const {
        tempo_producao_minutos = 0,
        custo_mao_obra_hora = 0,
        custo_energia_hora = 0,
        custo_maquina_hora = 0,
        custo_embalagem = 0,
        margem_percentual = null,
      } = req.body;

      const tempoProducao = Number(tempo_producao_minutos);
      const maoObra = Number(custo_mao_obra_hora);
      const energia = Number(custo_energia_hora);
      const maquina = Number(custo_maquina_hora);
      const embalagem = Number(custo_embalagem);
      const margem = margem_percentual === null ? null : Number(margem_percentual);

      const valoresInvalidos = [
        tempoProducao,
        maoObra,
        energia,
        maquina,
        embalagem,
      ].some(valor => !Number.isFinite(valor) || valor < 0);

      if (
        valoresInvalidos ||
        (margem !== null && (!Number.isFinite(margem) || margem < 0))
      ) {
        return res.status(400).json({
          erro: "Os valores de produção, custos e margem devem ser números válidos e não negativos.",
        });
      }

      const resultado = await pool.query(
        `
        INSERT INTO financeiro_produto_configuracoes (
          produto_id,
          tempo_producao_minutos,
          custo_mao_obra_hora,
          custo_energia_hora,
          custo_maquina_hora,
          custo_embalagem,
          margem_percentual
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (produto_id)
        DO UPDATE SET
          tempo_producao_minutos =
            EXCLUDED.tempo_producao_minutos,
          custo_mao_obra_hora =
            EXCLUDED.custo_mao_obra_hora,
          custo_energia_hora =
            EXCLUDED.custo_energia_hora,
          custo_maquina_hora =
            EXCLUDED.custo_maquina_hora,
          custo_embalagem =
            EXCLUDED.custo_embalagem,
          margem_percentual =
            EXCLUDED.margem_percentual
        RETURNING *
        `,
        [
          req.params.produtoId,
          tempoProducao,
          maoObra,
          energia,
          maquina,
          embalagem,
          margem,
        ]
      );

      res.json(resultado.rows[0]);
    } catch (erro) {
      console.error(
        "âŒ Erro ao salvar configuraÃ§Ã£o do produto:",
        erro
      );

      res.status(500).json({
        erro:
          "Erro ao salvar configuraÃ§Ã£o financeira do produto.",
      });
    }
  }
);

// ======================================================
// CALCULAR CUSTO DO PRODUTO
// ======================================================

router.get("/resumo", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT
        (
          SELECT COALESCE(SUM(p.total), 0)
          FROM pedidos p
          WHERE UPPER(TRIM(p.status)) = 'FINALIZADO'
        ) AS faturamento,

        (
          SELECT COUNT(DISTINCT pi.produto_id)
          FROM pedidos p
          INNER JOIN pedido_itens pi ON pi.pedido_id = p.id
          LEFT JOIN LATERAL (
            SELECT
              COUNT(DISTINCT fp.id) AS vinculos,
              COUNT(pm.id) AS materiais,
              COUNT(fi.id) AS materiais_validos
            FROM financeiro_produtos fp
            LEFT JOIN financeiro_produto_materiais pm
              ON pm.produto_financeiro_id = fp.id
            LEFT JOIN financeiro_insumos fi
              ON fi.id = pm.insumo_id
            WHERE fp.produto_comercial_id = pi.produto_id
          ) comp ON TRUE
          WHERE UPPER(TRIM(p.status)) = 'FINALIZADO'
            AND (
              COALESCE(comp.vinculos, 0) <> 1
              OR COALESCE(comp.materiais, 0) = 0
              OR COALESCE(comp.materiais_validos, 0)
                 <> COALESCE(comp.materiais, 0)
            )
        ) AS produtos_pendentes,

        (
          SELECT SUM(pi.quantidade * comp.custo_unitario)
          FROM pedidos p
          INNER JOIN pedido_itens pi ON pi.pedido_id = p.id
          CROSS JOIN LATERAL (
            SELECT
              COUNT(DISTINCT fp.id) AS vinculos,
              COUNT(pm.id) AS materiais,
              COUNT(fi.id) AS materiais_validos,
              SUM(pm.quantidade * fi.custo_unitario) AS custo_unitario
            FROM financeiro_produtos fp
            LEFT JOIN financeiro_produto_materiais pm
              ON pm.produto_financeiro_id = fp.id
            LEFT JOIN financeiro_insumos fi
              ON fi.id = pm.insumo_id
            WHERE fp.produto_comercial_id = pi.produto_id
          ) comp
          WHERE UPPER(TRIM(p.status)) = 'FINALIZADO'
            AND comp.vinculos = 1
            AND comp.materiais > 0
            AND comp.materiais_validos = comp.materiais
        ) AS custo_materiais,

        (
          SELECT COALESCE(SUM(valor), 0)
          FROM financeiro_lancamentos
          WHERE LOWER(TRIM(tipo)) LIKE '%desp%'
             OR LOWER(TRIM(tipo)) LIKE '%saida%'
             OR LOWER(TRIM(tipo)) LIKE '%custo%'
        ) AS despesas,

        (
          SELECT COALESCE(SUM(valor), 0)
          FROM financeiro_lancamentos
          WHERE LOWER(TRIM(tipo)) LIKE '%receb%'
             OR LOWER(TRIM(tipo)) LIKE '%entrada%'
             OR LOWER(TRIM(tipo)) LIKE '%receita%'
        ) AS recebimentos
    `);

    const dados = resultado.rows[0];
    const faturamento = Number(dados.faturamento || 0);
    const despesas = Number(dados.despesas || 0);
    const produtosPendentes = Number(dados.produtos_pendentes || 0);
    const resultadoCompleto = produtosPendentes === 0;

    const custoMateriais = resultadoCompleto
      ? Number(dados.custo_materiais || 0)
      : null;

    res.json({
      faturamento,
      custo_materiais: custoMateriais,
      despesas,
      recebimentos: Number(dados.recebimentos || 0),
      resultado: resultadoCompleto
        ? faturamento - custoMateriais - despesas
        : null,
      resultado_completo: resultadoCompleto,
      produtos_pendentes: produtosPendentes
    });
  } catch (erro) {
    console.error("Erro ao gerar resumo financeiro:", erro);
    res.status(500).json({
      erro: "NÃ£o foi possÃ­vel calcular o resumo financeiro."
    });
  }
});

router.get("/lancamentos", async (req, res) => {
  try {
    const resultado = await pool.query(`
      SELECT *
      FROM financeiro_lancamentos
      ORDER BY data_lancamento DESC, id DESC
    `);

    res.json(resultado.rows);
  } catch (erro) {
    console.error(
      "âŒ Erro ao buscar lanÃ§amentos:",
      erro
    );

    res.status(500).json({
      erro:
        "Erro ao buscar lanÃ§amentos financeiros.",
    });
  }
});

router.post("/lancamentos", async (req, res) => {
  try {
    const {
      tipo,
      categoria,
      descricao,
      valor = 0,
      forma_pagamento,
      pedido_id,
      produto_id,
      data_lancamento,
      observacoes,
    } = req.body;

    const valorNumerico = Number(valor);

    if (
      valor === null ||
      valor === "" ||
      !Number.isFinite(valorNumerico) ||
      valorNumerico < 0
    ) {
      return res.status(400).json({
        erro: "O valor do lançamento deve ser um número finito e não negativo.",
      });
    }

    if (!tipo || !categoria) {
      return res.status(400).json({
        erro:
          "Tipo e categoria sÃ£o obrigatÃ³rios.",
      });
    }

    const resultado = await pool.query(
      `
      INSERT INTO financeiro_lancamentos (
        tipo,
        categoria,
        descricao,
        valor,
        forma_pagamento,
        pedido_id,
        produto_id,
        data_lancamento,
        observacoes
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,
        COALESCE($8::date, CURRENT_DATE),
        $9
      )
      RETURNING *
      `,
      [
        tipo,
        categoria,
        descricao || null,
        valorNumerico,
        forma_pagamento || null,
        pedido_id || null,
        produto_id || null,
        data_lancamento || null,
        observacoes || null,
      ]
    );

    res.status(201).json(resultado.rows[0]);
  } catch (erro) {
    console.error(
      "âŒ Erro ao criar lanÃ§amento:",
      erro
    );

    res.status(500).json({
      erro:
        "Erro ao criar lanÃ§amento financeiro.",
    });
  }
});

module.exports = router;
// ============================================================
// PRODUTOS FINANCEIROS
// ============================================================

// LISTAR PRODUTOS FINANCEIROS

router.get("/produtos-comerciais", async (req, res) => {
    try {
        const resultado = await pool.query(
            "SELECT id, nome FROM produtos ORDER BY nome ASC"
        );
        res.json(resultado.rows);
    } catch (erro) {
        console.error("Erro ao listar produtos comerciais:", erro);
        res.status(500).json({
            erro: "NÃ£o foi possÃ­vel listar os produtos comerciais."
        });
    }
});

router.put("/produtos-financeiro/:id/vinculo-comercial", async (req, res) => {
    const idFinanceiro = req.params.id;
    const valorComercial = req.body.produto_comercial_id;

    if (!/^\d+$/.test(String(idFinanceiro))) {
        return res.status(400).json({ erro: "ID financeiro invÃ¡lido." });
    }

    const produtoComercialId =
        valorComercial === null || valorComercial === "" ||
        typeof valorComercial === "undefined"
            ? null
            : String(valorComercial);

    if (
        produtoComercialId !== null &&
        !/^\d+$/.test(produtoComercialId)
    ) {
        return res.status(400).json({ erro: "ID comercial invÃ¡lido." });
    }

    const cliente = await pool.connect();

    try {
        await cliente.query("BEGIN");

        const financeiro = await cliente.query(
            "SELECT id FROM financeiro_produtos WHERE id = $1 FOR UPDATE",
            [idFinanceiro]
        );

        if (financeiro.rowCount === 0) {
            await cliente.query("ROLLBACK");
            return res.status(404).json({
                erro: "Produto financeiro nÃ£o encontrado."
            });
        }

        if (produtoComercialId !== null) {
            const comercial = await cliente.query(
                "SELECT id FROM produtos WHERE id = $1",
                [produtoComercialId]
            );

            if (comercial.rowCount === 0) {
                await cliente.query("ROLLBACK");
                return res.status(404).json({
                    erro: "Produto comercial nÃ£o encontrado."
                });
            }

            const duplicado = await cliente.query(
                `SELECT id FROM financeiro_produtos
                 WHERE produto_comercial_id = $1 AND id <> $2
                 LIMIT 1`,
                [produtoComercialId, idFinanceiro]
            );

            if (duplicado.rowCount > 0) {
                await cliente.query("ROLLBACK");
                return res.status(409).json({
                    erro: "Este produto comercial jÃ¡ estÃ¡ vinculado a outra composiÃ§Ã£o financeira."
                });
            }
        }

        const resultado = await cliente.query(
            `UPDATE financeiro_produtos
             SET produto_comercial_id = $1, atualizado_em = NOW()
             WHERE id = $2
             RETURNING id, nome, produto_comercial_id`,
            [produtoComercialId, idFinanceiro]
        );

        await cliente.query("COMMIT");
        return res.json(resultado.rows[0]);
    } catch (erro) {
        await cliente.query("ROLLBACK");
        console.error("Erro ao vincular produto financeiro:", erro);
        return res.status(500).json({
            erro: "NÃ£o foi possÃ­vel salvar o vÃ­nculo do produto."
        });
    } finally {
        cliente.release();
    }
});

router.get("/produtos-financeiro", async (req, res) => {
    try {
        const resultado = await pool.query(`
            SELECT
                id,
                nome,
                descricao,
                produto_comercial_id,
                markup_percentual,
                ativo,
                criado_em,
                atualizado_em
            FROM financeiro_produtos
            ORDER BY id DESC
        `);

        res.json(resultado.rows);
    } catch (erro) {
        console.error(
            "Erro ao listar produtos financeiros:",
            erro
        );

        res.status(500).json({
            erro: "NÃ£o foi possÃ­vel listar os produtos financeiros.",
        });
    }
});


// CRIAR PRODUTO FINANCEIRO
router.post("/produtos-financeiro", async (req, res) => {
    try {
        const {
            nome,
            descricao = "",
            markup_percentual = 0,
        } = req.body;

        if (!nome || !nome.trim()) {
            return res.status(400).json({
                erro: "Informe o nome do produto.",
            });
        }

        const markupNumerico = Number(markup_percentual);

        if (
            markup_percentual === null ||
            markup_percentual === "" ||
            !Number.isFinite(markupNumerico) ||
            markupNumerico < 0
        ) {
            return res.status(400).json({
                erro: "O markup deve ser um número válido e não negativo.",
            });
        }

        const resultado = await pool.query(
            `
            INSERT INTO financeiro_produtos
                (
                    nome,
                    descricao,
                    markup_percentual
                )
            VALUES
                ($1, $2, $3)
            RETURNING *
            `,
            [
                nome.trim(),
                descricao || "",
                markupNumerico,
            ]
        );

        res.status(201).json(resultado.rows[0]);
    } catch (erro) {
        console.error(
            "Erro ao criar produto financeiro:",
            erro
        );

        res.status(500).json({
            erro: "NÃ£o foi possÃ­vel criar o produto financeiro.",
        });
    }
});


// ATUALIZAR PRODUTO FINANCEIRO EXISTENTE (não cria novo registro)
router.put("/produtos-financeiro/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { nome, descricao = "", markup_percentual = 0 } = req.body;
        const markup = Number(markup_percentual);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: "ID de produto inválido." });
        }
        if (typeof nome !== "string" || !nome.trim()) {
            return res.status(400).json({ erro: "Informe o nome do produto." });
        }
        if (!Number.isFinite(markup) || markup < 0) {
            return res.status(400).json({ erro: "O markup deve ser um número válido e não negativo." });
        }

        const resultado = await pool.query(
            `UPDATE financeiro_produtos
             SET nome = $1, descricao = $2, markup_percentual = $3, atualizado_em = NOW()
             WHERE id = $4
             RETURNING id, nome, descricao, produto_comercial_id, markup_percentual, ativo, criado_em, atualizado_em`,
            [nome.trim(), String(descricao || ""), markup, id]
        );

        if (resultado.rowCount === 0) {
            return res.status(404).json({ erro: "Produto financeiro não encontrado." });
        }
        return res.json(resultado.rows[0]);
    } catch (erro) {
        console.error("Erro ao atualizar produto financeiro:", erro);
        return res.status(500).json({ erro: "Não foi possível atualizar o produto financeiro." });
    }
});

// DETALHES DO PRODUTO FINANCEIRO
router.get(
    "/produtos-financeiro/:id",
    async (req, res) => {
        try {
            const { id } = req.params;

            const produto = await pool.query(
                `
                SELECT
                    id,
                    nome,
                    descricao,
                    produto_comercial_id,
                    markup_percentual,
                    ativo,
                    criado_em,
                    atualizado_em
                FROM financeiro_produtos
                WHERE id = $1
                `,
                [id]
            );

            if (produto.rows.length === 0) {
                return res.status(404).json({
                    erro: "Produto financeiro nÃ£o encontrado.",
                });
            }

            const materiais = await pool.query(
                `
                SELECT
                    pm.id,
                    pm.quantidade,
                    i.id AS insumo_id,
                    i.nome AS insumo_nome,
                    i.unidade,
                    i.custo_unitario,

                    (
                        pm.quantidade *
                        i.custo_unitario
                    ) AS custo_total

                FROM financeiro_produto_materiais pm

                INNER JOIN financeiro_insumos i
                    ON i.id = pm.insumo_id

                WHERE pm.produto_financeiro_id = $1

                ORDER BY pm.id
                `,
                [id]
            );

            res.json({
                produto: produto.rows[0],
                materiais: materiais.rows,
            });
        } catch (erro) {
            console.error(
                "Erro ao buscar produto financeiro:",
                erro
            );

            res.status(500).json({
                erro:
                    "NÃ£o foi possÃ­vel carregar o produto financeiro.",
            });
        }
    }
);


// ADICIONAR MATERIAL AO PRODUTO
router.post(
    "/produtos-financeiro/:id/materiais",
    async (req, res) => {
        try {
            const { id } = req.params;

            const {
                insumo_id,
                quantidade = 1,
            } = req.body;

            if (!insumo_id) {
                return res.status(400).json({
                    erro: "Selecione um insumo.",
                });
            }

            const quantidadeNumerica =
                Number(quantidade);

            if (
                !Number.isFinite(
                    quantidadeNumerica
                ) ||
                quantidadeNumerica <= 0
            ) {
                return res.status(400).json({
                    erro:
                        "Informe uma quantidade vÃ¡lida.",
                });
            }

            const produto = await pool.query(
                `
                SELECT id
                FROM financeiro_produtos
                WHERE id = $1
                `,
                [id]
            );

            if (produto.rows.length === 0) {
                return res.status(404).json({
                    erro:
                        "Produto financeiro nÃ£o encontrado.",
                });
            }

            const insumo = await pool.query(
                `
                SELECT
                    id,
                    nome,
                    unidade,
                    custo_unitario
                FROM financeiro_insumos
                WHERE id = $1
                AND ativo = TRUE
                `,
                [insumo_id]
            );

            if (insumo.rows.length === 0) {
                return res.status(404).json({
                    erro:
                        "Insumo nÃ£o encontrado ou estÃ¡ inativo.",
                });
            }

            const resultado = await pool.query(
                `
                INSERT INTO financeiro_produto_materiais
                    (
                        produto_financeiro_id,
                        insumo_id,
                        quantidade
                    )
                VALUES
                    ($1, $2, $3)
                RETURNING *
                `,
                [
                    id,
                    insumo_id,
                    quantidadeNumerica,
                ]
            );

            res.status(201).json({
                material:
                    resultado.rows[0],
                insumo:
                    insumo.rows[0],
            });
        } catch (erro) {
            console.error(
                "Erro ao adicionar material:",
                erro
            );

            res.status(500).json({
                erro:
                    "NÃ£o foi possÃ­vel adicionar o material.",
            });
        }
    }
);


// REMOVER MATERIAL DO PRODUTO
router.delete(
    "/produtos-financeiro/:produtoId/materiais/:materialId",
    async (req, res) => {
        try {
            const {
                produtoId,
                materialId,
            } = req.params;

            const resultado = await pool.query(
                `
                DELETE FROM financeiro_produto_materiais

                WHERE id = $1
                AND produto_financeiro_id = $2

                RETURNING *
                `,
                [
                    materialId,
                    produtoId,
                ]
            );

            if (resultado.rows.length === 0) {
                return res.status(404).json({
                    erro:
                        "Material nÃ£o encontrado.",
                });
            }

            res.json({
                sucesso: true,
                mensagem:
                    "Material removido do produto.",
            });
        } catch (erro) {
            console.error(
                "Erro ao remover material:",
                erro
            );

            res.status(500).json({
                erro:
                    "NÃ£o foi possÃ­vel remover o material.",
            });
        }
    }
);


// CALCULAR CUSTO DO PRODUTO
router.get(
    "/produtos-financeiro/:id/calcular",
    async (req, res) => {
        try {
            const { id } = req.params;

            const produto = await pool.query(
                `
                SELECT
                    id,
                    nome,
                    markup_percentual
                FROM financeiro_produtos
                WHERE id = $1
                `,
                [id]
            );

            if (produto.rows.length === 0) {
                return res.status(404).json({
                    erro:
                        "Produto financeiro nÃ£o encontrado.",
                });
            }

            const materiais = await pool.query(
                `
                SELECT
                    pm.id,
                    pm.quantidade,

                    i.id AS insumo_id,
                    i.nome AS insumo_nome,
                    i.unidade,
                    i.custo_unitario,

                    (
                        pm.quantidade *
                        i.custo_unitario
                    ) AS custo_material

                FROM financeiro_produto_materiais pm

                INNER JOIN financeiro_insumos i
                    ON i.id = pm.insumo_id

                WHERE pm.produto_financeiro_id = $1

                ORDER BY pm.id
                `,
                [id]
            );

            let custoTotal = 0;

            const materiaisCalculados =
                materiais.rows.map((material) => {
                    const custo =
                        Number(
                            material.custo_material
                        ) || 0;

                    custoTotal += custo;

                    return {
                        ...material,
                        custo_material:
                            Number(
                                custo.toFixed(2)
                            ),
                    };
                });

            const markup =
                Number(
                    produto.rows[0]
                        .markup_percentual
                ) || 0;

            // MARKUP:
            // custo + percentual de markup
            const precoVenda =
                custoTotal *
                (1 + markup / 100);

            res.json({
                produto: produto.rows[0],

                materiais:
                    materiaisCalculados,

                custo_total:
                    Number(
                        custoTotal.toFixed(2)
                    ),

                markup_percentual:
                    markup,

                preco_venda_sugerido:
                    Number(
                        precoVenda.toFixed(2)
                    ),
            });
        } catch (erro) {
            console.error(
                "Erro ao calcular produto financeiro:",
                erro
            );

            res.status(500).json({
                erro:
                    "NÃ£o foi possÃ­vel calcular o produto.",
            });
        }
    }
);
