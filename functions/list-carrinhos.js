const sql = require("mssql");

const dbConfig = {
  user: "sa",
  password: process.env.VTEX_DB_PASSWORD,
  server: "31.97.85.55",
  database: "master",
  options: {
    encrypt: true,
    trustServerCertificate: true
  }
};

exports.handler = async (event) => {
  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      body: JSON.stringify({ message: "Método não permitido" })
    };
  }

  if (!process.env.VTEX_DB_PASSWORD) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "VTEX_DB_PASSWORD não configurada" })
    };
  }

  let pool;
  try {
    pool = await sql.connect(dbConfig);

    const result = await pool.request().query(`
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
          Document,

          -- Telefone limpo (só dígitos, pegando na ordem Phone > HomePhone > BusinessPhone)
          CASE 
            WHEN Phone IS NOT NULL AND LTRIM(RTRIM(Phone)) <> '' 
              THEN REPLACE(REPLACE(REPLACE(REPLACE(Phone, ' ', ''), '-', ''), '(', ''), ')', '')
            WHEN HomePhone IS NOT NULL AND LTRIM(RTRIM(HomePhone)) <> '' 
              THEN REPLACE(REPLACE(REPLACE(REPLACE(HomePhone, ' ', ''), '-', ''), '(', ''), ')', '')
            WHEN BusinessPhone IS NOT NULL AND LTRIM(RTRIM(BusinessPhone)) <> '' 
              THEN REPLACE(REPLACE(REPLACE(REPLACE(BusinessPhone, ' ', ''), '-', ''), '(', ''), ')', '')
            ELSE NULL
          END AS TelefoneLimpo,

          -- URL completa do carrinho
          CASE 
            WHEN RCLastCart IS NOT NULL AND LTRIM(RTRIM(RCLastCart)) <> '' THEN
              'https://www.alphabeto.com/checkout/cart/' +
              CASE 
                WHEN LEFT(RCLastCart, 1) = '/' THEN SUBSTRING(RCLastCart, 2, LEN(RCLastCart))
                ELSE RCLastCart
              END
            ELSE NULL
          END AS CartUrl

      FROM dbo.AbandonedCartEvents
      WHERE 
          (
              Phone IS NOT NULL 
              AND LTRIM(RTRIM(Phone)) <> ''
          )
          OR
          (
              HomePhone IS NOT NULL
              AND LTRIM(RTRIM(HomePhone)) <> ''
          )
      ORDER BY 
          TRY_CONVERT(datetime2, CreatedIn, 127) DESC;
    `);

    return {
      statusCode: 200,
      body: JSON.stringify(result.recordset)
    };
  } catch (err) {
    console.error("Erro ao buscar carrinhos:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message })
    };
  } finally {
    if (pool) {
      pool.close();
    }
  }
};