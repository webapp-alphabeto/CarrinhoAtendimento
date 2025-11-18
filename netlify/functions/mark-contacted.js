import sql from "mssql";

const dbConfig = {
  user: "sa",
  password: process.env.VTEX_DB_PASSWORD,
  server: process.env.VTEX_DB_HOST || "31.97.85.55",
  database: process.env.VTEX_DB_NAME || "master",
  options: {
    encrypt: true,
    trustServerCertificate: true,
  }
};

let poolPromise;

export const handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") {
      return { statusCode: 405, body: JSON.stringify({ error: "Use POST" }) };
    }

    if (!process.env.VTEX_DB_PASSWORD) {
      return { statusCode: 500, body: JSON.stringify({ error: "VTEX_DB_PASSWORD não configurada" }) };
    }

    let payload;
    try {
      payload = JSON.parse(event.body || "{}");
    } catch (err) {
      return { statusCode: 400, body: JSON.stringify({ error: "JSON inválido" }) };
    }

    const { MasterDataId, ContactedBy } = payload;
    if (!MasterDataId) {
      return { statusCode: 400, body: JSON.stringify({ error: "MasterDataId é obrigatório" }) };
    }

    const contactedBySafe = (ContactedBy && String(ContactedBy).slice(0, 100)) || "Operador";

    if (!poolPromise) {
      poolPromise = sql.connect(dbConfig);
    }
    const pool = await poolPromise;

    const request = pool.request();
    request.input("MasterDataId", sql.UniqueIdentifier, MasterDataId);
    request.input("ContactedBy", sql.NVarChar(100), contactedBySafe);

    // Atualiza a data para agora (UTC do servidor SQL)
    const updateQuery = `
      UPDATE dbo.AbandonedCartEvents
      SET ContactedAt = SYSUTCDATETIME(), ContactedBy = @ContactedBy
      WHERE MasterDataId = @MasterDataId;
    `;

    await request.query(updateQuery);

    return {
      statusCode: 200,
      body: JSON.stringify({ status: "ok", updatedId: MasterDataId }),
    };
  } catch (err) {
    console.error("Erro na function mark-contacted:", err);
    poolPromise = null; // Reseta conexão em caso de erro
    return { statusCode: 500, body: JSON.stringify({ error: err.message || String(err) }) };
  }
};