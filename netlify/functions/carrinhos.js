const sql = require("mssql");

const dbConfig = {
  user: "sa",
  password: process.env.VTEX_DB_PASSWORD,
  server: "31.97.85.55",
  database: "master",
  options: {
    encrypt: true,
    trustServerCertificate: true,
    requestTimeout: 15000,
  },
};

// Variável global para manter a conexão ativa entre chamadas (Cache de conexão)
let poolPromise;

exports.handler = async (event, context) => {
  // Habilita CORS para o frontend não bloquear a resposta
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };

  // Em requisições OPTIONS (pre-flight), retorna ok imediatamente
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ message: "Method Not Allowed" }),
    };
  }

  try {
    // Lógica de reconexão do Pool
    if (!poolPromise) {
      console.log("🔌 Abrindo nova conexão SQL...");
      poolPromise = sql.connect(dbConfig);
    }
    const pool = await poolPromise;

    const params = event.queryStringParameters || {};

    // Helper para pegar data
    const today = new Date().toISOString().split("T")[0];
    const from = params.from || today;
    const to = params.to || today;

    const sqlFrom = `${from} 00:00:00`;
    const sqlTo = `${to} 23:59:59.999`;

    console.log(`🔎 Buscando no SQL de: ${sqlFrom} até: ${sqlTo}`);

    const result = await pool
      .request()
      .input("startDate", sql.VarChar, sqlFrom)
      .input("endDate", sql.VarChar, sqlTo)
      .query(`
        WITH Ranked AS (
          SELECT
              EventId,
              MasterDataId,
              Email,
              FirstName,
              Phone,
              HomePhone,
              BusinessPhone,
              RCLastCart,
              RCLastCartValue,
              RCLastSessionDate,
              CreatedIn,
              ContactedAt,
              ContactedBy,
              Document,      -- CPF do cliente
              ReceivedAt,
              ROW_NUMBER() OVER (
                  PARTITION BY MasterDataId
                  ORDER BY 
                      RCLastSessionDate DESC,
                      CreatedIn DESC,
                      ReceivedAt DESC,
                      EventId DESC
              ) AS rn
          FROM dbo.AbandonedCartEvents
          WHERE 
              ReceivedAt BETWEEN @startDate AND @endDate
              AND (
                  (Phone IS NOT NULL AND LEN(Phone) > 5) OR
                  (HomePhone IS NOT NULL AND LEN(HomePhone) > 5) OR
                  (BusinessPhone IS NOT NULL AND LEN(BusinessPhone) > 5)
              )
        )
        SELECT 
            MasterDataId,
            Email,
            FirstName,
            Phone,
            HomePhone,
            BusinessPhone,
            RCLastCart,
            RCLastCartValue,
            RCLastSessionDate,
            CreatedIn,
            ContactedAt,
            ContactedBy,
            Document
        FROM Ranked
        WHERE rn = 1
        ORDER BY CreatedIn DESC;
      `);

    console.log(
      `✅ Registros encontrados (dedup por MasterDataId): ${result.recordset.length}`
    );

    const processedData = result.recordset.map((row) => {
      const rawPhone =
        row.Phone || row.HomePhone || row.BusinessPhone || "";
      const cleanPhone = rawPhone.replace(/\D/g, "");

      let cartUrl = null;
      if (row.RCLastCart && row.RCLastCart.trim() !== "") {
        const path = row.RCLastCart.startsWith("/")
          ? row.RCLastCart.substring(1)
          : row.RCLastCart;

        // URL base do carrinho
        const baseUrl = `https://www.alphabeto.com/checkout/cart/${path}`;

        const cpf = row.Document || ""; // CPF do cliente

        try {
          // Usa URL para tratar querystring (caso já exista ? na URL)
          const url = new URL(baseUrl);
          url.searchParams.set("utm_source", "AtendimentoCarrinho");
          url.searchParams.set("utm_medium", cpf);
          cartUrl = url.toString();
        } catch (e) {
          // fallback simples se der algum erro com URL()
          const sep = baseUrl.includes("?") ? "&" : "?";
          cartUrl = `${baseUrl}${sep}utm_source=AtendimentoCarrinho&utm_medium=${encodeURIComponent(
            cpf
          )}`;
        }
      }

      // Tratamento para garantir campos string e numéricos corretos
      return {
        MasterDataId: row.MasterDataId,
        FirstName: row.FirstName,
        LastName: row.LastName,
        Email: row.Email,
        RCLastCartValue: row.RCLastCartValue,
        RCLastSessionDate: row.RCLastSessionDate,
        CreatedIn: row.CreatedIn,
        ContactedAt: row.ContactedAt,
        ContactedBy: row.ContactedBy,
        TelefoneLimpo: cleanPhone,
        CartUrl: cartUrl,
        Document: row.Document, // CPF retornando pro front
      };
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(processedData),
    };
  } catch (err) {
    console.error("❌ Erro SQL:", err);
    // Se der erro de conexão, zera a pool para tentar reconectar na próxima
    poolPromise = null;
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};