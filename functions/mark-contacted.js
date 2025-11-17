// functions/mark-contacted.js
// Atualiza ContactedAt e ContactedBy para um MasterDataId
const sql = require("mssql");

const dbConfig = {
  user: "sa",
  password: process.env.VTEX_DB_PASSWORD,
  server: process.env.VTEX_DB_HOST || "31.97.85.55",
  database: process.env.VTEX_DB_NAME || "master",
  options: {
    encrypt: true,
    // leave true se você estiver usando certificado autoassinado e já configurou trustServerCertificate
    trustServerCertificate: true,
  },
  // se precisar de port: port: 1433
};

exports.handler = async (event) => {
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

    // se ContactedBy não informado, use 'Operador' genérico
    const contactedBySafe = (ContactedBy && String(ContactedBy).slice(0, 100)) || "Operador";

    let pool;
    try {
      pool = await sql.connect(dbConfig);

      // UPDATE e retorna o registro atualizado (SELECT após UPDATE)
      const updateQuery = `
        UPDATE dbo.AbandonedCartEvents
        SET ContactedAt = SYSUTCDATETIME(), ContactedBy = @ContactedBy
        WHERE MasterDataId = @MasterDataId;

        SELECT TOP 1
          MasterDataId, Email, FirstName, LastName, Document,
          RCLastCart, RCLastCartValue, RCLastSessionDate, CreatedIn,
          ContactedAt, ContactedBy
        FROM dbo.AbandonedCartEvents
        WHERE MasterDataId = @MasterDataId;
      `;

      const request = pool.request();
      request.input("MasterDataId", sql.UniqueIdentifier, MasterDataId);
      request.input("ContactedBy", sql.NVarChar(100), contactedBySafe);

      const result = await request.query(updateQuery);
      const rec = result.recordset && result.recordset[0] ? result.recordset[0] : null;

      return {
        statusCode: 200,
        body: JSON.stringify({ status: "ok", record: rec }),
      };
    } catch (err) {
      console.error("Erro DB mark-contacted:", err);
      return { statusCode: 500, body: JSON.stringify({ error: err.message || String(err) }) };
    } finally {
      if (pool) pool.close();
    }
  } catch (err) {
    console.error("Erro na function mark-contacted:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message || String(err) }) };
  }
};