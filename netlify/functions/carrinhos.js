const sql = require("mssql");

const dbConfig = {
  user: "sa",
  password: process.env.VTEX_DB_PASSWORD,
  server: "31.97.85.55",
  database: "master",
  options: {
    encrypt: true,
    trustServerCertificate: true,
    requestTimeout: 15000
  }
};

// Variável global para manter a conexão ativa entre chamadas (Cache de conexão)
let poolPromise;

exports.handler = async (event, context) => {
  // Habilita CORS para o frontend não bloquear a resposta
  const headers = {
     "Access-Control-Allow-Origin": "*",
     "Access-Control-Allow-Headers": "Content-Type",
     "Content-Type": "application/json"
  };

  // Em requisições OPTIONS (pre-flight), retorna ok imediatamente
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, headers, body: "" };
  }

  if (event.httpMethod !== "GET") {
    return { statusCode: 405, headers, body: JSON.stringify({ message: "Method Not Allowed" }) };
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
    const today = new Date().toISOString().split('T')[0];
    const from = params.from || today;
    const to = params.to || today;

    const sqlFrom = `${from} 00:00:00`;
    const sqlTo = `${to} 23:59:59.999`;

    console.log(`🔎 Buscando no SQL de: ${sqlFrom} até: ${sqlTo}`);

    const result = await pool.request()
      .input('startDate', sql.VarChar, sqlFrom)
      .input('endDate', sql.VarChar, sqlTo)
      .query(`
        SELECT 
            MasterDataId, Email, FirstName, LastName, Phone, HomePhone, BusinessPhone,
            RCLastCart, RCLastCartValue, RCLastSessionDate, CreatedIn,
            ContactedAt, ContactedBy, Document -- Documento adicionado
        FROM dbo.AbandonedCartEvents
        WHERE 
            ReceivedAt BETWEEN @startDate AND @endDate
            AND
            (
                (Phone IS NOT NULL AND LEN(Phone) > 5) OR
                (HomePhone IS NOT NULL AND LEN(HomePhone) > 5) OR
                (BusinessPhone IS NOT NULL AND LEN(BusinessPhone) > 5)
            )
        ORDER BY CreatedIn DESC
      `);

    console.log(`✅ Registros encontrados: ${result.recordset.length}`);

    const processedData = result.recordset.map(row => {
      const rawPhone = row.Phone || row.HomePhone || row.BusinessPhone || "";
      const cleanPhone = rawPhone.replace(/\D/g, "");

      let cartUrl = null;
      if (row.RCLastCart && row.RCLastCart.trim() !== "") {
        const path = row.RCLastCart.startsWith('/') ? row.RCLastCart.substring(1) : row.RCLastCart;
        cartUrl = `https://www.alphabeto.com/checkout/cart/${path}`;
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
        Document: row.Document // Documento mapeado
      };
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(processedData)
    };

  } catch (err) {
    console.error("❌ Erro SQL:", err);
    // Se der erro de conexão, zera a pool para tentar reconectar na próxima
    poolPromise = null; 
    return { 
        statusCode: 500, 
        headers,
        body: JSON.stringify({ error: err.message }) 
    };
  }
};